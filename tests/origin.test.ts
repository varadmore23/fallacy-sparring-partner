import assert from "node:assert/strict";
import test from "node:test";
import { handle } from "../lib/api";

test("proxied arena accepts its configured origin and rejects unrelated sites before generation", async () => {
  const prior = process.env.ARENA_PUBLIC_ORIGIN;
  process.env.ARENA_PUBLIC_ORIGIN = "https://arena.example";
  try {
    for (const mode of ["turn", "dispute"] as const) {
      const submit = (origin: string) =>
        handle(
          new Request("http://localhost:3000/api/" + mode, {
            method: "POST",
            headers: {
              origin,
              host: "localhost:3000",
              "x-forwarded-host": "other.example",
              "content-type": "application/json",
            },
            body: "{}",
          }),
          mode,
        );
      // Empty JSON reaches input validation only for allowed origins.
      assert.equal((await submit("https://arena.example")).status, 400);
      assert.equal((await submit("http://localhost:3000")).status, 400);
      assert.equal((await submit("https://other.example")).status, 403);
      assert.equal((await submit("null")).status, 403);
    }
  } finally {
    if (prior === undefined) delete process.env.ARENA_PUBLIC_ORIGIN;
    else process.env.ARENA_PUBLIC_ORIGIN = prior;
  }
});
