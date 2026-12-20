import test from "node:test";
import assert from "node:assert/strict";
import { generateValidated, validateTurn } from "../lib/llm";
import { createLimiter } from "../lib/limits";
import { turnInput } from "../lib/contracts";
const flag = {
  id: "bandwagon",
  quote: "everyone agrees",
  confidence: 0.8,
  explanation: "Popularity is offered as proof.",
};
const turn = {
  reply: "What would make it true?",
  mood: "idle",
  summary: "é".repeat(100),
  flags: [flag],
};
test("quotes and confidence are checked against the user's own message", () => {
  const r = validateTurn(turn, "Well, everyone agrees");
  assert.equal(r.flags[0].start, 6);
  assert.ok(Buffer.byteLength(r.summary) <= 150);
  assert.equal(validateTurn(turn, "hello").flags.length, 0);
  assert.equal(
    validateTurn(
      { ...turn, flags: [{ ...flag, confidence: 0.69 }] },
      "everyone agrees",
    ).flags.length,
    0,
  );
  assert.throws(() =>
    validateTurn({ ...turn, flags: [{ ...flag, id: "invented" }] }, "hello"),
  );
});
test("invalid output and a throttle share one retry", async () => {
  let n = 0;
  await assert.rejects(
    generateValidated(
      "turn",
      {},
      (x) => x,
      () => n++,
      async () => {
        if (n === 1) return "{";
        throw { status: 429 };
      },
      async () => {},
    ),
    /napping/,
  );
  assert.equal(n, 2);
});
test("429 retry recovers and counts both attempts", async () => {
  let n = 0;
  const x = await generateValidated(
    "turn",
    {},
    (x) => x,
    () => n++,
    async () => {
      if (n === 1) throw { status: 429 };
      return "42";
    },
    async () => {},
  );
  assert.equal(x, 42);
  assert.equal(n, 2);
});
test("IP and UTC daily budgets apply to attempts", () => {
  const limit = createLimiter();
  for (let i = 0; i < 4; i++) limit("a", 0);
  assert.throws(() => limit("a", 0), /napping/);
  for (let i = 0; i < 8; i++) limit(String(i), 0);
  assert.throws(() => limit("new", 60001));
  limit("a", 86400000);
});
test("turn 21 and messages over 1200 characters are rejected", () => {
  const valid = {
    session: crypto.randomUUID(),
    request: crypto.randomUUID(),
    setup: { topic: "Homework", stance: "for", tone: "Playful Rival" },
    index: 19,
    message: "a",
  };
  assert.ok(turnInput.safeParse(valid).success);
  assert.ok(!turnInput.safeParse({ ...valid, index: 20 }).success);
  assert.ok(
    !turnInput.safeParse({ ...valid, message: "a".repeat(1201) }).success,
  );
});
test("combined response and counterpoint fit the sixty word ceiling", () => {
  const reply = "reason ".repeat(60).trim();
  assert.equal(validateTurn({ ...turn, reply }, "test").reply, reply);
  assert.throws(
    () => validateTurn({ ...turn, reply: reply + " more" }, "test"),
    /reply length/,
  );
});
import { combinePoints } from "../lib/llm";
test("keep one direct answer and a distinct affirmative counterpoint", () => {
  assert.equal(
    combinePoints(
      "Practice can help. A tangent.",
      "Class discussion gives immediate feedback. More.",
    ),
    "Practice can help. Class discussion gives immediate feedback.",
  );
  assert.throws(() =>
    combinePoints("Practice can help.", "What do you think?"),
  );
});
