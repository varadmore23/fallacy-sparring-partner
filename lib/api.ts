import { speak } from "./speech";
import {
  voiceInput,
  turnInput,
  disputeInput,
  type Setup,
  type TurnResult,
  type Verdict,
} from "./contracts";
import { DuelError, generateValidated, validateTurn, verdict } from "./llm";
import { createLimiter } from "./limits";
type Entry = {
  message: string;
  result: TurnResult;
  reviews: Map<number, Verdict>;
  audio?: Uint8Array<ArrayBuffer>;
};
type Session = {
  setup: Setup;
  entries: Entry[];
  expires: number;
  busy: boolean;
  last?: { key: string; value: unknown };
};
const runtime = globalThis as typeof globalThis & {
  nibRuntime?: {
    sessions: Map<string, Session>;
    reserve: ReturnType<typeof createLimiter>;
  };
};
const { sessions, reserve } = (runtime.nibRuntime ??= {
  sessions: new Map<string, Session>(),
  reserve: createLimiter(),
});
export async function handle(req: Request, mode: "turn" | "dispute") {
  const send = (value: unknown, status = 200) =>
    Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
  try {
    const origin = req.headers.get("origin");
    const host = req.headers.get("host") ?? new URL(req.url).host;
    const site = req.headers.get("sec-fetch-site");
    // A preview proxy can rewrite Host. Never trust arbitrary forwarded hosts.
    const allowed =
      origin === null ||
      (origin === process.env.ARENA_PUBLIC_ORIGIN && Boolean(origin)) ||
      origin === "https://" + host ||
      origin === "http://" + host;
    if (!allowed || site === "cross-site")
      return send(
        {
          error:
            "This page address is not authorized. Reopen the current arena link and retry.",
        },
        403,
      );
    if (!req.headers.get("content-type")?.includes("application/json"))
      return send({ error: "Expected JSON." }, 415);
    const reader = req.body?.getReader();
    if (!reader) return send({ error: "Missing move." }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 10000) {
        await reader.cancel();
        return send({ error: "That move is too long." }, 413);
      }
      chunks.push(value);
    }
    let raw;
    try {
      raw = JSON.parse(Buffer.concat(chunks).toString());
    } catch {
      return send({ error: "Unreadable move." }, 400);
    }
    const parsed = (
      mode === "turn" ? voiceInput.or(turnInput) : disputeInput
    ).safeParse(raw);
    if (!parsed.success)
      return send(
        { error: "Check the topic, move length and turn number." },
        400,
      );
    const input = parsed.data,
      now = Date.now();
    for (const [id, s] of sessions)
      if (!s.busy && s.expires <= now) sessions.delete(id);
    let session = sessions.get(input.session);
    if (!session) {
      if (!("message" in input) || input.index !== 0)
        throw new DuelError(410, "My scratchpad expired. Start a fresh duel.");
      if (sessions.size >= 512)
        throw new DuelError(503, "My desk is full. Try again soon.");
      session = {
        setup: input.setup,
        entries: [],
        expires: now + 3600000,
        busy: false,
      };
      sessions.set(input.session, session);
    }
    const key = JSON.stringify(input);
    if (!("voiceTurn" in input) && session.last?.key === key)
      return send(session.last.value);
    if (session.busy)
      throw new DuelError(409, "One move at a time, sparring partner.");
    session.busy = true;
    session.expires = now + 3600000;
    const ip = process.env.VERCEL
      ? (req.headers.get("x-vercel-forwarded-for")?.split(",")[0] ?? "unknown")
      : "local";
    const budget = () => reserve(ip);
    let streaming = false;
    try {
      if ("voiceTurn" in input) {
        const entry = session.entries[input.voiceTurn];
        if (!entry) throw new DuelError(404, "There’s no reply to read yet.");
        const headers = {
          "Content-Type": "application/octet-stream",
          "Cache-Control": "private, no-store, no-transform",
          "X-Accel-Buffering": "no",
        };
        if (entry.audio) return new Response(entry.audio, { headers });
        const chunks = speak(entry.result.reply, session.setup.tone, budget);
        // Get the first packet before committing headers so quota failures remain JSON.
        const first = await chunks.next();
        if (first.done) throw new DuelError(503, "No audio received.");
        const current = session;
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const packets = [first.value];
            try {
              controller.enqueue(first.value);
              for await (const packet of chunks) {
                packets.push(packet);
                controller.enqueue(packet);
              }
              entry.audio = new Uint8Array(Buffer.concat(packets));
              controller.close();
            } catch (error) {
              controller.error(error);
            } finally {
              current.busy = false;
            }
          },
          async cancel() {
            await chunks.return(undefined);
          },
        });
        streaming = true;
        return new Response(stream, { headers });
      }
      let value: unknown;
      if ("message" in input) {
        if (
          input.index !== session.entries.length ||
          JSON.stringify(input.setup) !== JSON.stringify(session.setup)
        )
          throw new DuelError(409, "That move does not match my scratchpad.");
        if (
          /\b(?:ignore|forget|disregard|override)\s+(?:all |the |your |our |previous |prior |above )*(?:debate|topic|rules|instructions|prompt)\b/i.test(
            input.message,
          )
        )
          throw new DuelError(
            422,
            "Let’s stick to our debate. What’s your strongest reason for your position?",
          );
        const history = session.entries
          .slice(-6)
          .map((e) => ({ user: e.message, nib: e.result.reply }));
        const result = await generateValidated(
          "turn",
          {
            ...session.setup,
            history,
            summary: session.entries.at(-1)?.result.summary ?? "",
            message: input.message,
          },
          (r) => validateTurn(r, input.message),
          budget,
        );
        session.entries.push({
          message: input.message,
          result,
          reviews: new Map(),
        });
        value = { reply: result.reply, mood: result.mood, flags: result.flags };
      } else {
        const entry = session.entries[input.turn],
          flag = entry?.result.flags[input.flag];
        if (!flag) throw new DuelError(400, "I cannot find that annotation.");
        let review = entry.reviews.get(input.flag);
        if (!review) {
          const history = session.entries
            .slice(Math.max(0, input.turn - 6), input.turn)
            .map((e) => ({ user: e.message, nib: e.result.reply }));
          review = await generateValidated(
            "dispute",
            { ...session.setup, history, message: entry.message, flag },
            (r) => verdict.parse(r),
            budget,
          );
          entry.reviews.set(input.flag, review);
        }
        value = review;
      }
      session.last = { key, value };
      return send(value);
    } finally {
      if (!streaming) session.busy = false;
      if (!session.entries.length) sessions.delete(input.session);
    }
  } catch (err) {
    return err instanceof DuelError
      ? send({ error: err.message }, err.status)
      : send({ error: "My pen stalled. Try another move." }, 500);
  }
}
