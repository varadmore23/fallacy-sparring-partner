import { createHmac } from "node:crypto";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const json = (body: object, status = 200) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const secret = process.env.NIB_VAULT_SECRET,
    projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId || !secret || secret.length < 32)
    return json({ error: "Firebase sign-in needs server setup." }, 503);
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return json({ error: "Missing sign-in token." }, 401);
  try {
    const app =
      getApps().find((a) => a.name === "nib") ??
      initializeApp({ projectId }, "nib");
    const identity = await getAuth(app).verifyIdToken(token);
    const provider = identity.firebase.sign_in_provider;
    if (
      !identity.email ||
      !(
        provider === "password" ||
        (provider === "google.com" && identity.email_verified)
      )
    )
      return json(
        { error: "Use email and password or a verified Google account." },
        403,
      );
    // Stable per-project identity. Email addresses can change.
    const derive = (purpose: string) =>
      createHmac("sha256", secret)
        .update(JSON.stringify([purpose, projectId, identity.uid]))
        .digest("hex");
    return json({ id: derive("profile"), password: derive("vault") });
  } catch {
    return json(
      { error: "Could not verify Google sign-in. Please try again." },
      401,
    );
  }
}
