import { readFileSync } from "node:fs";
import { flag } from "../lib/contracts";
export const cases = readFileSync("evals/golden.txt", "utf8")
  .trim()
  .split("\n")
  .map((line, id) => {
    const [label, message] = line.split("|");
    if (!message) throw Error("Missing example");
    return {
      id,
      message,
      label,
      expected: ["near", "negative"].includes(label)
        ? null
        : flag.shape.id.parse(label),
    };
  });
export type Row = { id: number; predicted: string[] };
export function score(rows: Row[]) {
  let tp = 0,
    fp = 0,
    fn = 0;
  for (const { id, predicted } of rows) {
    const expected = cases[id].expected;
    const hit = expected !== null && predicted.includes(expected);
    tp += Number(hit);
    fp += predicted.length - Number(hit);
    fn += Number(expected !== null && !hit);
  }
  return {
    coverage: rows.length,
    total: cases.length,
    tp,
    fp,
    fn,
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
  };
}
