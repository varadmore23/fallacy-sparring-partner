"use client";
import { useSyncExternalStore } from "react";
function subscribe(listener: () => void) {
  window.addEventListener("ink-theme", listener);
  return () => window.removeEventListener("ink-theme", listener);
}
export function Theme() {
  const dark = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.theme === "dark",
    () => false,
  );
  return (
    <button
      className="theme"
      aria-pressed={dark}
      onClick={() => {
        document.documentElement.dataset.theme = dark ? "paper" : "dark";
        try {
          localStorage.setItem("ink-theme", dark ? "paper" : "dark");
        } catch {}
        window.dispatchEvent(new Event("ink-theme"));
      }}
    >
      {dark ? "☀  Paper" : "☾  Midnight ink"}
    </button>
  );
}
