import { z } from "zod";
import { taxonomy } from "./taxonomy";
export const tones = [
  "Gentle Coach",
  "Playful Rival",
  "Ruthless Professor",
] as const;
export const moods = [
  "idle",
  "thinking",
  "smug",
  "impressed",
  "oops",
  "celebrating",
] as const;
export type Mood = (typeof moods)[number];
const short = z.string().trim().min(1);
export const setup = z.object({
  topic: short.max(180),
  stance: z.enum(["for", "against"]),
  tone: z.enum(tones),
});
export type Setup = z.infer<typeof setup>;
const base = z.object({ session: z.uuid(), request: z.uuid() });
export const turnInput = base.extend({
  setup,
  message: short.max(1200),
  index: z.number().int().min(0).max(19),
});
export const voiceInput = z
  .object({ session: z.uuid(), voiceTurn: z.int().min(0).max(19) })
  .strict();
export const disputeInput = base.extend({
  turn: z.number().int().min(0).max(19),
  flag: z.number().int().min(0).max(1),
});
export const flag = z.object({
  id: z.enum(taxonomy.map((x) => x[0])),
  quote: short.max(1200),
  explanation: short.max(260),
  confidence: z.number().min(0).max(1),
});
export const response = z.object({
  reply: short.max(2000),
  flags: z.array(flag).max(2),
  mood: z.enum(moods),
  summary: z.string().max(600),
});
export const verdict = z.object({
  upheld: z.boolean(),
  reason: short.max(260),
});
export type Verdict = z.infer<typeof verdict>;
export function validateTurn(raw: unknown, message: string) {
  const result = response.parse(raw);
  if (result.reply.split(/\s+/).length > 60) throw new Error("reply length");
  if (
    [result.reply, ...result.flags.map((f) => f.explanation)].some((text) =>
      /https?:\/\/|\d+(?:[.,]\d+)?\s*%|\b(?:research|studies) (?:shows?|proves?|found)\b/i.test(
        text,
      ),
    )
  )
    throw new Error("unverified evidence");
  const flags = result.flags
    .filter((f) => f.confidence >= 0.7 && message.includes(f.quote))
    .map((f) => ({
      ...f,
      start: message.indexOf(f.quote),
      end: message.indexOf(f.quote) + f.quote.length,
    }));
  // A conservative UTF-8 byte ceiling, including multilingual text.
  let summary = "";
  for (const char of result.summary) {
    if (Buffer.byteLength(summary + char) > 150) break;
    summary += char;
  }
  return { ...result, flags, summary };
}
export type TurnResult = ReturnType<typeof validateTurn>;
