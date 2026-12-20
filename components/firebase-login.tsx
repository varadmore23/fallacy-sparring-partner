"use client";
import { useState } from "react";
import { getApps, initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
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
function firebaseAuth() {
  const app =
    getApps().find((a) => a.name === "nib") ?? initializeApp(config, "nib");
  return initializeAuth(app, {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
}
async function login(email?: string, password?: string, create = false) {
  const auth = firebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const { user } =
    email && password
      ? await (
          create ? createUserWithEmailAndPassword : signInWithEmailAndPassword
        )(auth, email, password)
      : await signInWithPopup(auth, provider);
  try {
    const res = await fetch("/api/auth/firebase", {
      method: "POST",
      headers: { Authorization: "Bearer " + (await user.getIdToken()) },
      cache: "no-store",
    });
    if (!res.ok)
      throw Error("Could not unlock the notebook. Please sign in again.");
    const data = z
      .object({ id: z.string().length(64), password: z.string().length(64) })
      .parse(await res.json());
    const account = await unlock(
      "google:" + data.id,
      data.password,
      "firebase",
    );
    return { ...account, displayName: user.email ?? "Google profile" };
  } finally {
    await signOut(auth);
  }
}

function explain(e: unknown) {
  const code = (e as { code?: string })?.code;
  switch (code) {
    case "auth/unauthorized-domain":
      return "This site needs to be added to Firebase’s authorized domains. You can still use email.";
    case "auth/popup-closed-by-user":
      return "Google sign-in was cancelled.";
    case "auth/popup-blocked":
      return "Allow pop-ups for this site to sign in with Google.";
    case "auth/email-already-in-use":
      return "Try signing in with this email or resetting your password.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Choose a stronger password with letters, numbers and a symbol.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a moment before trying again.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Check your email and password or create an account.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    default:
      return "Unable to sign in. Check your connection and try again.";
  }
}
export function FirebaseLogin({
  disabled,
  connect,
  run,
  notify,
}: {
  disabled: boolean;
  connect: (a: Account) => Promise<void>;
  run: (task: () => Promise<void>) => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [mode, setMode] = useState<"login" | "create" | "reset">("login");
  const create = mode === "create",
    reset = mode === "reset";
  function switchMode(next: typeof mode) {
    setMode(next);
    notify("");
  }
  function submit(email?: string, password?: string) {
    void run(async () => {
      let account: Account;
      try {
        if (reset && email) {
          await sendPasswordResetEmail(firebaseAuth(), email);
          notify(
            "If this email is registered, check your inbox for the reset link.",
          );
          setMode("login");
          return;
        }
        account = await login(email, password, create);
      } catch (e) {
        throw Error(explain(e));
      }
      await connect(account);
    });
  }
  if (!enabled)
    return (
      <p>Firebase sign-in needs configuration. Use a local profile below.</p>
    );
  return (
    <form
      className="firebase"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        submit(
          String(data.get("email")).trim(),
          String(data.get("password") ?? ""),
        );
      }}
    >
      <button
        type="button"
        className="google"
        disabled={disabled}
        onClick={() => submit()}
      >
        Continue with Google
      </button>
      <p className="divider">
        {reset
          ? "Reset password"
          : create
            ? "Create an email account"
            : "Or use email"}
      </p>
      <label>
        Email address
        <input
          required
          type="email"
          autoComplete="email"
          name="email"
          disabled={disabled}
        />
      </label>
      {!reset && (
        <label>
          Password
          <input
            required
            type="password"
            name="password"
            minLength={create ? 6 : 1}
            autoComplete={create ? "new-password" : "current-password"}
            disabled={disabled}
          />
        </label>
      )}
      <button className="primary" disabled={disabled}>
        {reset
          ? "Send reset link"
          : create
            ? "Create email account"
            : "Sign in with email"}
      </button>
      <div className="authLinks">
        {mode === "login" ? (
          <>
            <button
              disabled={disabled}
              type="button"
              onClick={() => switchMode("create")}
            >
              Create account
            </button>
            <button
              disabled={disabled}
              type="button"
              onClick={() => switchMode("reset")}
            >
              Forgot password?
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => switchMode("login")}
          >
            Back to sign in
          </button>
        )}
      </div>
    </form>
  );
}
