import test from "node:test";
import assert from "node:assert/strict";
import { voiceInput } from "../lib/contracts";
import { readWave } from "../lib/speech";
test("voice is limited to an existing turn reference and accepts no arbitrary text", () => {
  const request = { session: crypto.randomUUID(), voiceTurn: 0 };
  assert.ok(voiceInput.safeParse(request).success);
  assert.ok(!voiceInput.safeParse({ ...request, text: "extra" }).success);
  assert.ok(!voiceInput.safeParse({ ...request, voiceTurn: 20 }).success);
});
test("invalid speech cannot masquerade as playable audio", () => {
  assert.throws(() => readWave());
  assert.throws(() => readWave(Buffer.alloc(100).toString("base64")));
});
