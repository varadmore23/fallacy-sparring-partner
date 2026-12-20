import test from "node:test";
import assert from "node:assert/strict";
import { voiceInput } from "../lib/contracts";
import { pcmFrames } from "../lib/pcm";
test("voice is limited to an existing turn reference and accepts no arbitrary text", () => {
  const request = { session: crypto.randomUUID(), voiceTurn: 0 };
  assert.ok(voiceInput.safeParse(request).success);
  assert.ok(!voiceInput.safeParse({ ...request, text: "extra" }).success);
  assert.ok(!voiceInput.safeParse({ ...request, voiceTurn: 20 }).success);
});
test("PCM playback starts before completion and carries split samples", async () => {
  const bytes = new Uint8Array(5001);
  bytes[5000] = 19;
  const stream = new ReadableStream({
    start(c) {
      c.enqueue(bytes);
      c.enqueue(new Uint8Array([32]));
      c.close();
    },
  });
  const frames = pcmFrames(stream);
  assert.equal((await frames.next()).value?.length, 5000);
  assert.deepEqual((await frames.next()).value, new Uint8Array([19, 32]));
});
