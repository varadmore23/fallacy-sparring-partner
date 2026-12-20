import test from "node:test";
import assert from "node:assert/strict";
import { cases, score } from "../evals/score";
import { taxonomy } from "../lib/taxonomy";
test("golden set covers each type twice plus near misses and clean arguments", () => {
  assert.equal(new Set(cases.map((c) => c.message)).size, 60);
  for (const [id] of taxonomy)
    assert.equal(cases.filter((c) => c.expected === id).length, 2);
  assert.equal(cases.filter((c) => c.label === "near").length, 18);
  assert.equal(cases.filter((c) => c.label === "negative").length, 6);
});
test("wrong labels count as both missed and spurious", () => {
  const result = score([
    { id: 0, predicted: ["ad-hominem"] },
    { id: 1, predicted: ["bandwagon"] },
    { id: 2, predicted: ["post-hoc"] },
  ]);
  assert.equal(result.precision, 1 / 3);
  assert.equal(result.recall, 0.5);
  assert.equal(score([]).precision, null);
});
