import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/auth/firebase/route";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";

test("Firebase notebook exchange checks the sign-in provider and isolates user keys", async (t) => {
  const projectId = "demo-nib";
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = projectId;
  process.env.NIB_VAULT_SECRET = "test-only".repeat(5);
  const app = initializeApp({ projectId }, "nib");
  t.after(() => deleteApp(app));
  const auth = getAuth(app);
  t.mock.method(auth, "verifyIdToken", async (token: string) => {
    if (token === "bad") throw Error("invalid");
    return {
      uid: token,
      email: "demo@example.com",
      email_verified: token !== "unverified",
      firebase: {
        sign_in_provider:
          token === "other"
            ? "anonymous"
            : token === "local"
              ? "password"
              : "google.com",
      },
    } as DecodedIdToken;
  });
  const exchange = (token: string) =>
    POST(
      new Request("https://example.test/api/auth/firebase", {
        method: "POST",
        headers: { authorization: "Bearer " + token },
      }),
    );
  assert.equal((await exchange("bad")).status, 401);
  assert.equal((await exchange("local")).status, 200);
  assert.equal((await exchange("other")).status, 403);
  assert.equal((await exchange("unverified")).status, 403);
  const a = await (await exchange("one")).json();
  assert.equal(a.password.length, 64);
  assert.deepEqual(a, await (await exchange("one")).json());
  assert.notEqual(a.password, (await (await exchange("two")).json()).password);
});
