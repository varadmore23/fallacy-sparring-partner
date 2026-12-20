"use client";
import { useEffect, useRef, useState } from "react";

export function useVoice() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState<number | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [error, setError] = useState("");
  const context = useRef<AudioContext | null>(null);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const generation = useRef(0);
  const cache = useRef(new Map<number, ArrayBuffer>());
  const [ready, setReady] = useState<number[]>([]);
  const preference = useRef(false);
  function invalidate() {
    generation.current += 1;
  }
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        preference.current = localStorage.getItem("nib-speech") === "on";
        setEnabled(preference.current);
      } catch {}
    });
    return () => {
      cancelAnimationFrame(id);
      invalidate();
      void context.current?.close();
      context.current = null;
    };
  }, []);
  function prepare() {
    try {
      const ctx = (context.current ??= new AudioContext());
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      return ctx;
    } catch {
      return null;
    }
  }
  function stop() {
    invalidate();
    source.current?.stop();
    source.current = null;
    setPlaying(null);
    setError("");
  }
  function toggle() {
    preference.current = !preference.current;
    setEnabled(preference.current);
    if (preference.current) prepare();
    else stop();
    try {
      localStorage.setItem("nib-speech", preference.current ? "on" : "off");
    } catch {}
  }
  function clear() {
    stop();
    cache.current = new Map();
    setReady([]);
    setLoading(null);
  }
  async function play(index: number, session: string) {
    if (loading !== null) return;
    stop();
    const id = generation.current;
    const ctx = prepare();
    if (!ctx) {
      setError("Audio playback is unavailable in this browser.");
      return;
    }
    const recordings = cache.current;
    setLoading(index);
    try {
      let bytes = recordings.get(index);
      if (!bytes) {
        const res =
          index === -1
            ? await fetch("/nib-demo.mp3")
            : await fetch("/api/turn", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ session, voiceTurn: index }),
                signal: AbortSignal.timeout(52000),
              });
        if (!res.ok) {
          const result = await res.json();
          if (id === generation.current)
            setError(result.error || "My voice is resting.");
          return;
        }
        bytes = await res.arrayBuffer();
        recordings.set(index, bytes);
        if (recordings === cache.current) setReady([...recordings.keys()]);
      }
      if (id !== generation.current) return;
      const buffer = await ctx.decodeAudioData(bytes.slice(0));
      if (id !== generation.current) return;
      if (ctx.state !== "running") {
        setError("Tap Listen to start audio.");
        return;
      }
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      node.onended = () => {
        if (source.current === node) {
          source.current = null;
          setPlaying(null);
        }
      };
      source.current = node;
      node.start();
      setPlaying(index);
    } catch {
      if (id === generation.current)
        setError("Audio interrupted. Your text reply is still here.");
    } finally {
      if (recordings === cache.current) setLoading(null);
    }
  }
  function control(index: number, session: string, busy: boolean) {
    const active = playing === index;
    const label = active
      ? "Stop"
      : loading === index
        ? "Preparing voice…"
        : index === -1
          ? "Hear Nib"
          : ready.includes(index)
            ? "Replay"
            : "Listen";
    return (
      <button
        type="button"
        className="voicePlay"
        disabled={busy || loading !== null}
        onClick={() => (active ? stop() : void play(index, session))}
      >
        <span className={active ? "bars live" : "bars"} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        {label}
      </button>
    );
  }
  return {
    control,
    prepare,
    stop,
    clear,
    loading,
    playing,
    enabled,
    error,
    isEnabled: () => preference.current,
    play,
    toggle: (
      <button
        className="voiceSwitch"
        type="button"
        aria-pressed={enabled}
        onClick={toggle}
      >
        Voice replies <b>{enabled ? "On" : "Off"}</b>
      </button>
    ),
  };
}
