import { z } from "zod";
import { setup, flag, verdict } from "./contracts";
import { taxonomy } from "./taxonomy";
const annotation = flag.extend({
  start: z.int().nonnegative(),
  end: z.int().positive(),
  review: verdict.optional(),
  excluded: z.boolean().optional(),
});
const move = z
  .object({
    at: z.number().int().positive().max(8640000000000000),
    message: z.string().min(1).max(1200),
    reply: z.string().min(1).max(2000),
    flags: z.array(annotation).max(2),
  })
  .refine((m) =>
    m.flags.every(
      (f) =>
        f.confidence >= 0.7 &&
        m.message.slice(f.start, f.end) === f.quote &&
        f.end <= m.message.length,
    ),
  );
export const duel = setup.extend({
  id: z.uuid(),
  moves: z.array(move).min(1).max(20),
});
export const backup = z.object({
  version: z.literal(1),
  duels: z.array(duel).max(10000),
});
export type Duel = z.infer<typeof duel>;
export type Move = z.infer<typeof move>;
function day(at: number) {
  const d = new Date(at);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
export function metrics(duels: Duel[], now = Date.now()) {
  const turns = duels
    .flatMap((d) => d.moves)
    .map((m) => ({
      age: day(now) - day(m.at),
      flags: m.flags.filter((f) => !f.excluded && f.review?.upheld !== false),
    }));
  const score = (rows: typeof turns) =>
    rows.length
      ? Math.round(
          (100 * rows.filter((t) => !t.flags.length).length) / rows.length,
        )
      : null;
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const rows = turns.filter((t) => Math.floor(t.age / 7) === 7 - i);
    return {
      week: i === 7 ? "Now" : i - 7 + "w",
      score: score(rows),
      count: rows.length,
    };
  });
  const days = Array.from({ length: 56 }, (_, i) => {
    const rows = turns.filter((t) => t.age === 55 - i);
    const date = new Date(now);
    date.setDate(date.getDate() - 55 + i);
    return {
      date: date.toLocaleDateString(),
      count: rows.length,
      flags: rows.reduce((s, r) => s + r.flags.length, 0),
    };
  });
  const active = new Set(turns.map((t) => t.age));
  let streak = 0;
  const first = active.has(0) ? 0 : 1;
  while (active.has(first + streak)) streak++;
  const flags = turns.flatMap((t) => t.flags);
  const types = taxonomy.map(([id], i) => ({
    name: id.replaceAll("-", " "),
    label: String(i + 1),
    count: flags.filter((f) => f.id === id).length,
  }));
  const common = [...types].sort((a, b) => b.count - a.count)[0];
  return {
    weeks,
    days,
    streak,
    types,
    common: common.count ? common.name : "None",
    score: score(turns),
    total: turns.length,
    clean: turns.filter((t) => !t.flags.length).length,
  };
}
export function example(now = Date.now()): Duel[] {
  return Array.from({ length: 56 }, (_, i) => {
    const at = new Date(now);
    at.setDate(at.getDate() - i);
    return {
      id: "demo" + i,
      topic: "Practice",
      stance: "for",
      tone: "Playful Rival",
      moves: Array.from({ length: 3 }, (_, j) => ({
        at: at.getTime(),
        message: "Sample",
        reply: "Sample",
        flags:
          (i * 7 + j * 3) % 11 < 2 + Math.floor(i / 9)
            ? [
                {
                  id: taxonomy[(i * j + i) % 18][0],
                  quote: "Sample",
                  start: 0,
                  end: 6,
                  confidence: 1,
                  explanation: "Example",
                },
              ]
            : [],
      })),
    };
  });
}
