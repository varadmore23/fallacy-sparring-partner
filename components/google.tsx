"use client";
import { getApps, initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  signInWithPopup,
  signOut,
  browserPopupRedirectResolver,
} from "firebase/auth";
import { z } from "zod";
import { unlock, type Account } from "../lib/vault";
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
export const enabled = Object.values(config).every(Boolean);
async function login() {
  const app =
    getApps().find((a) => a.name === "nib") ?? initializeApp(config, "nib");
  const auth = initializeAuth(app, {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const { user } = await signInWithPopup(auth, provider);
  try {
    const res = await fetch("/api/auth/firebase", {
      method: "POST",
      headers: { Authorization: "Bearer " + (await user.getIdToken()) },
      cache: "no-store",
    });
    if (!res.ok) throw Error("Google verification failed. Please try again.");
    const data = z
      .object({ id: z.string().length(64), password: z.string().length(64) })
      .parse(await res.json());
    const account = await unlock("google:" + data.id, data.password, "google");
    return { ...account, displayName: user.email ?? "Google profile" };
  } finally {
    await signOut(auth);
  }
}
export function GoogleButton({
  disabled,
  connect,
}: {
  disabled: boolean;
  connect: (login: () => Promise<Account>) => void;
}) {
  return (
    <>
      <button
        type="button"
        className="google"
        disabled={disabled || !enabled}
        onClick={() => connect(login)}
      >
        Continue with Google
      </button>
      {!enabled && (
        <p className="fine">
          Google sign-in is awaiting Firebase setup. Use a local profile below.
        </p>
      )}
    </>
  );
}
