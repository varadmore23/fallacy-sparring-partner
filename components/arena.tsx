"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  tones,
  type Mood,
  type Setup,
  type TurnResult,
  type Verdict,
} from "../lib/contracts";
import { taxonomy } from "../lib/taxonomy";
import { Notebook } from "./notebook";
import { Nib } from "./nib";
type Flag = TurnResult["flags"][number] & {
  review?: Verdict;
  excluded?: boolean;
};
type Move = { at: number; message: string; reply: string; flags: Flag[] };
const topics = [
  "A four-day workweek",
  "Homework in schools",
  "Free public transport",
];
const sample: Move = {
  at: 0,
  message: "Everyone wants a four-day week, so it must be the best schedule.",
  reply:
    "Popularity tells us what people want, not which schedule works best. A five-day rota could keep a small team available to customers all week.",
  flags: [
    {
      id: "bandwagon",
      quote: "Everyone wants a four-day week",
      start: 0,
      end: 30,
      confidence: 0.94,
      explanation:
        "Popularity alone doesn’t establish which schedule works best.",
    },
  ],
};
function Annotated({ move }: { move: Move }) {
  const edges = Array.from(
    new Set([
      0,
      move.message.length,
      ...move.flags.filter((f) => !f.excluded).flatMap((f) => [f.start, f.end]),
    ]),
  ).sort((a, b) => a - b);
  return (
    <p className="argument">
      {edges.slice(0, -1).map((start, i) => {
        const part = move.message.slice(start, edges[i + 1]);
        return move.flags.some(
          (f) => !f.excluded && f.start <= start && f.end > start,
        ) ? (
          <mark key={start}>{part}</mark>
        ) : (
          <span key={start}>{part}</span>
        );
      })}
    </p>
  );
}
function Reply({ text, animate }: { text: string; animate: boolean }) {
  const reduced = useReducedMotion();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!animate || reduced) return;
    const id = setInterval(
      () =>
        setCount((n) => {
          if (n + 12 >= text.length) clearInterval(id);
          return n + 12;
        }),
      25,
    );
    return () => clearInterval(id);
  }, [text, animate, reduced]);
  return (
    <p>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {animate && !reduced ? text.slice(0, count) : text}
      </span>
    </p>
  );
}
async function post<T>(path: string, data: unknown): Promise<T> {
  const res = await fetch("/api/" + path, {
    signal: AbortSignal.timeout(58000),
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw new Error(
      "The arena connection was interrupted. Your draft is still here. Try again.",
    );
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "I smudged that move. Try again.");
  return json;
}
import { useVoice } from "./voice";
export function Arena() {
  const voice = useVoice();
  const [setup, setSetup] = useState<Setup>({
    topic: "",
    stance: "for",
    tone: "Playful Rival",
  });
  const [active, setActive] = useState(false),
    [practice, setPractice] = useState(false),
    [moves, setMoves] = useState<Move[]>([]);
  const [draft, setDraft] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [mood, setMood] = useState<Mood>("idle");
  const [confirm, setConfirm] = useState(false),
    [egg, setEgg] = useState(false);
  const [session, setSession] = useState(""),
    lock = useRef(false),
    lastRequest = useRef({ signature: "", id: "" });
  const input = useRef<HTMLTextAreaElement>(null),
    topic = useRef<HTMLInputElement>(null),
    reduced = useReducedMotion();
  const [name, setName] = useState("");
  const [welcome, setWelcome] = useState("");
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(localStorage.getItem("nib-welcome") || "null");
        if (
          !saved ||
          typeof saved.name !== "string" ||
          !tones.includes(saved.tone)
        )
          return;
        setName(saved.name);
        setSetup((prev) => ({ ...prev, tone: saved.tone }));
        setWelcome(
          new Date().getDay() % 2 ? "Welcome back" : "Ready for another round",
        );
      } catch {}
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  function start(e: FormEvent) {
    e.preventDefault();
    if (!setup.topic.trim()) return;
    try {
      localStorage.setItem(
        "nib-welcome",
        JSON.stringify({ name: name.trim(), tone: setup.tone }),
      );
    } catch {}
    setWelcome("Ready for another round");
    voice.clear();
    setSession(crypto.randomUUID());
    setActive(true);
    setPractice(false);
    setMood("idle");
    requestAnimationFrame(() => input.current?.focus());
  }
  function reset() {
    voice.clear();
    setActive(false);
    setPractice(false);
    setMoves([]);
    setDraft("");
    setError("");
    setConfirm(false);
    setMood("idle");
    requestAnimationFrame(() => topic.current?.focus());
  }
  function patch(turn: number, index: number, change: Partial<Flag>) {
    setMoves((old) =>
      old.map((m, i) =>
        i !== turn
          ? m
          : {
              ...m,
              flags: m.flags.map((f, j) =>
                j === index ? { ...f, ...change } : f,
              ),
            },
      ),
    );
  }
  async function action(kind: "turn" | "dispute", turn = 0, flag = 0) {
    if (lock.current || voice.loading !== null) return;
    const message = draft.trim();
    if (kind === "turn" && (!message || moves.length >= 20)) return;
    voice.stop();
    if (voice.isEnabled()) voice.prepare();
    lock.current = true;
    setBusy(true);
    setError("");
    setMood("thinking");
    const data =
      kind === "turn"
        ? { setup, message, index: moves.length }
        : { turn, flag };
    const signature = JSON.stringify([session, kind, data]);
    if (signature !== lastRequest.current.signature)
      lastRequest.current = { signature, id: crypto.randomUUID() };
    const payload = {
      ...data,
      session: session,
      request: lastRequest.current.id,
    };
    try {
      if (kind === "turn") {
        const result = await post<Omit<TurnResult, "summary">>("turn", payload);
        setMoves((old) => [...old, { message, ...result, at: Date.now() }]);
        if (voice.isEnabled()) void voice.play(moves.length, session);
        setDraft("");
        requestAnimationFrame(() =>
          document.querySelector(".duel article:last-child")?.scrollIntoView({
            block: "nearest",
            behavior: reduced ? "instant" : "smooth",
          }),
        );
        setMood(moves.length === 19 ? "celebrating" : result.mood);
      } else {
        const review = practice
          ? {
              upheld: true,
              reason: "The conclusion still rests on how many people want it.",
            }
          : await post<Verdict>("dispute", payload);
        patch(turn, flag, { review, excluded: !review.upheld });
        setMood(review.upheld ? "thinking" : "oops");
      }
    } catch (err) {
      setError(
        err instanceof TypeError || err instanceof DOMException
          ? "I lost the connection. Your draft is safe. Try sending again."
          : err instanceof Error
            ? err.message
            : "My pen stalled. Try again.",
      );
      setMood("oops");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const displayed = active || practice;
  return (
    <>
      <a href="#debate" className="skip">
        Skip to debate
      </a>
      <Notebook
        disabled={busy}
        getDuel={() =>
          active && moves.length ? { ...setup, id: session, moves } : null
        }
      />
      <main>
        <section className={displayed ? "hero compact" : "hero"}>
          <div>
            <p className="tag">
              <span className="dot" /> The debate arena
            </p>
            <h1>
              Make your <em>case.</em>
            </h1>
            <p className="intro">
              {displayed
                ? "Your move. I’ll answer with one counterpoint."
                : "Pick a side. I’ll take the other and mark any slips in your reasoning as we go."}
            </p>
            <div className="voiceTools">
              {!practice && voice.toggle}
              {!displayed && voice.control(-1, "", busy)}
            </div>
            {!displayed && voice.error && <p role="status">{voice.error}</p>}
          </div>
          <figure
            className={
              voice.playing !== null ? "portrait speaking" : "portrait"
            }
          >
            <div className="halo" />
            <span aria-hidden="true" className="spark">
              ✦
            </span>
            <span aria-hidden="true" className="spark second">
              ✧
            </span>
            <Nib mood={mood} />
            <button
              className="signature"
              onClick={() => setEgg(!egg)}
              aria-label="Ask Nib about the monocle"
            >
              {egg ? "For fine print, naturally." : "Nib, in the margins"}{" "}
              <span className="penArrow" aria-hidden="true" />
            </button>
          </figure>
        </section>
        {!displayed && (
          <details className="field">
            <summary>Inside Nib’s field guide · 18 fallacies</summary>
            <div className="guide">
              {taxonomy.map(([id, meaning, exception]) => (
                <div key={id}>
                  <b>{id.replaceAll("-", " ")}</b>
                  <p>{meaning}</p>
                  <small>Exception · {exception}</small>
                </div>
              ))}
            </div>
          </details>
        )}
        {!displayed ? (
          <div className="columns">
            <form
              id="debate"
              tabIndex={-1}
              className="sheet setup"
              onSubmit={start}
            >
              <p className="tag">Duel setup</p>
              <h2>
                {welcome && name.trim()
                  ? welcome + ", " + name.trim() + "!"
                  : "Hi, I’m Nib."}
              </h2>
              <label htmlFor="nickname">
                What should I call you? (optional)
              </label>
              <input
                id="nickname"
                value={name}
                maxLength={32}
                placeholder="Your nickname"
                autoComplete="nickname"
                onChange={(e) => setName(e.target.value)}
              />
              <p className="fine remember">
                This browser remembers your nickname and tone when you start.
              </p>
              <label htmlFor="topic">Debate topic</label>
              <input
                ref={topic}
                id="topic"
                pattern=".*\S.*"
                maxLength={180}
                required
                placeholder="What’s worth debating?"
                value={setup.topic}
                onChange={(e) => setSetup({ ...setup, topic: e.target.value })}
              />
              <div className="chips">
                {topics.map((t) => (
                  <button
                    type="button"
                    key={t}
                    aria-pressed={setup.topic === t}
                    onClick={() => setSetup({ ...setup, topic: t })}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="pair">
                <label>
                  Your stance
                  <select
                    value={setup.stance}
                    onChange={(e) =>
                      setSetup({
                        ...setup,
                        stance: e.target.value as Setup["stance"],
                      })
                    }
                  >
                    <option value="for">Argue for</option>
                    <option value="against">Argue against</option>
                  </select>
                </label>
                <label>
                  Nib’s tone
                  <select
                    value={setup.tone}
                    onChange={(e) =>
                      setSetup({
                        ...setup,
                        tone: e.target.value as Setup["tone"],
                      })
                    }
                  >
                    {tones.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </div>
              <button className="primary">
                Enter the arena{" "}
                <span className="penArrow forward" aria-hidden="true" />
              </button>
              <p className="fine">
                Your debates are sent to Gemini. Don&apos;t share anything
                sensitive.
              </p>
            </form>
            <aside className="sample">
              <p className="tag">Scripted practice</p>
              <h2>Meet the red pen.</h2>
              <blockquote>
                “<mark>Everyone wants a four-day week</mark>, so it must be the
                best schedule.”
              </blockquote>
              <span className="stamp">Bandwagon</span>
              <p>
                Try disputing this flag in a practice exchange. No Gemini
                requests.
              </p>
              <button
                onClick={() => {
                  voice.clear();
                  setPractice(true);
                  setMoves([sample]);
                  requestAnimationFrame(() =>
                    document.getElementById("debate")?.focus(),
                  );
                  setMood("smug");
                }}
              >
                Try the sample <span className="penArrow" aria-hidden="true" />
              </button>
            </aside>
          </div>
        ) : (
          <section id="debate" tabIndex={-1} className="duel">
            <div className="duelhead">
              <div>
                <p className="tag">
                  {practice
                    ? "Scripted practice · no API usage"
                    : "Guest duel · " + moves.length + " / 20 turns"}
                </p>
                <h2>{practice ? topics[0] : setup.topic}</h2>
                <p>
                  {practice
                    ? "Your stance: for"
                    : "You argue " + setup.stance + " · " + setup.tone}
                </p>
              </div>
              <button
                disabled={busy}
                onClick={() =>
                  moves.length && !practice ? setConfirm(true) : reset()
                }
              >
                Leave duel
              </button>
            </div>
            {confirm && (
              <div className="notice">
                <p>Leave this guest duel? Its turns will be cleared.</p>
                <button onClick={reset}>Leave and clear</button>{" "}
                <button onClick={() => setConfirm(false)}>Keep debating</button>
              </div>
            )}
            {!moves.length && (
              <div className="slip">
                <p className="tag">Nib</p>
                <p>
                  {name.trim() && name.trim() + ", "}
                  {setup.tone === "Gentle Coach"
                    ? "Take your time. What’s your strongest reason?"
                    : setup.tone === "Ruthless Professor"
                      ? "State your thesis and defend your first premise."
                      : "My pen is ready. Give me your best reason."}
                </p>
              </div>
            )}
            <div
              role="log"
              aria-label="Debate transcript"
              aria-live="polite"
              aria-relevant="additions"
            >
              {moves.map((m, i) => (
                <article key={i}>
                  <div className="slip user">
                    <p className="tag">Your move · {i + 1}</p>
                    <Annotated move={m} />
                    {m.flags.length === 0 && <small>No fallacy found.</small>}
                    {m.flags.map((f, j) => (
                      <div className="margin" key={j}>
                        <motion.span
                          className="stamp"
                          initial={
                            reduced ? false : { scale: 1.18, rotate: -7 }
                          }
                          animate={{ scale: 1, rotate: -2 }}
                          transition={{
                            type: "spring",
                            stiffness: 400,
                            damping: 15,
                          }}
                        >
                          {f.id.replaceAll("-", " ")}
                        </motion.span>
                        <p>{f.explanation}</p>
                        {f.review && (
                          <p>
                            <b>Nib reconsidered.</b> {f.review.reason}
                          </p>
                        )}
                        {f.excluded ? (
                          <small>Marked wrong · excluded</small>
                        ) : (
                          <div className="actions">
                            {!f.review && (
                              <button
                                disabled={busy || voice.loading !== null}
                                onClick={() => action("dispute", i, j)}
                              >
                                Dispute this flag
                              </button>
                            )}
                            <button
                              disabled={busy}
                              onClick={() => {
                                patch(i, j, { excluded: true });
                                setMood("oops");
                              }}
                            >
                              Mark wrong
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="slip">
                    <div className="voiceRow">
                      <p className="tag">Nib’s counterargument</p>
                      {voice.control(practice ? -1 : i, session, busy)}
                    </div>
                    <Reply text={m.reply} animate={!practice} />
                  </div>
                </article>
              ))}
            </div>
            {voice.error && (
              <p className="notice" role="status">
                {voice.error}
              </p>
            )}
            {error && (
              <p role="alert" className="notice">
                {error}
              </p>
            )}
            {busy && (
              <p role="status" className="thinking">
                Nib is weighing your argument…
              </p>
            )}
            {practice ? (
              <button className="primary" onClick={reset}>
                Choose a live topic{" "}
                <span className="penArrow forward" aria-hidden="true" />
              </button>
            ) : moves.length === 20 ? (
              <p className="notice">
                Pens down! Twenty moves in the books. Start another duel when
                you’re ready.
              </p>
            ) : (
              <form
                className="composer sheet"
                onSubmit={(e) => {
                  e.preventDefault();
                  void action("turn");
                }}
              >
                <label htmlFor="move">Your argument</label>
                <textarea
                  ref={input}
                  id="move"
                  maxLength={1200}
                  rows={3}
                  value={draft}
                  disabled={busy}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="I’d argue that…"
                />
                <div className="duelhead">
                  <small>{draft.length} / 1,200</small>
                  <button
                    className="primary"
                    disabled={busy || voice.loading !== null || !draft.trim()}
                  >
                    Send move{" "}
                    <span className="penArrow forward" aria-hidden="true" />
                  </button>
                </div>
                <p className="fine">
                  Your debates are sent to Gemini. Don&apos;t share anything
                  sensitive.
                </p>
              </form>
            )}
          </section>
        )}
      </main>
    </>
  );
}
