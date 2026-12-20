import test from "node:test";
import assert from "node:assert/strict";
import { metrics, example, backup } from "../lib/profile";
import { validateTurn } from "../lib/contracts";
test("local calendar streaks, weeks, exclusions and empty scores", () => {
  const rows = example();
  assert.equal(metrics(rows).streak, 56);
  assert.equal(metrics(rows).weeks[7].count, 21);
  assert.equal(metrics([]).score, null);
  const d = rows[0];
  d.moves = [d.moves[0]];
  assert.equal(metrics([d]).score, 0);
  d.moves[0].flags[0].excluded = true;
  assert.equal(metrics([d]).score, 100);
  assert.equal(backup.safeParse({ version: 1, duels: [d] }).success, false);
});
test("unsupported evidence patterns trigger revalidation", () => {
  assert.throws(() =>
    validateTurn(
      { reply: "Studies show 90% agree", flags: [], summary: "", mood: "idle" },
      "test",
    ),
  );
});
