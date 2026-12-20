"use client";
import { pcmFrames } from "../lib/pcm";
import { useEffect, useRef, useState } from "react";

export function useVoice() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState<number | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [error, setError] = useState("");
  const context = useRef<AudioContext | null>(null);
  const sources = useRef(new Set<AudioBufferSourceNode>());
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
    for (const node of sources.current) node.stop();
    sources.current.clear();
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
      let nextTime = 0;
      let finished = false;
      function schedule(buffer: AudioBuffer) {
        if (id !== generation.current || !ctx || ctx.state !== "running")
          return;
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(ctx.destination);
        sources.current.add(node);
        node.onended = () => {
          sources.current.delete(node);
          if (finished && id === generation.current && !sources.current.size)
            setPlaying(null);
        };
        const at = Math.max(nextTime, ctx.currentTime + (nextTime ? 0 : 0.06));
        node.start(at);
        nextTime = at + buffer.duration;
        setPlaying(index);
      }
      function queuePCM(bytes: ArrayBuffer) {
        if (!ctx || id !== generation.current) return;
        const samples = new Int16Array(bytes);
        const buffer = ctx.createBuffer(1, samples.length, 24000);
        const channel = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
          channel[i] = samples[i] / 32768;
        schedule(buffer);
      }
      let bytes = recordings.get(index);
      if (index === -1) {
        bytes ??= await (await fetch("/nib-demo.mp3")).arrayBuffer();
        schedule(await ctx.decodeAudioData(bytes.slice(0)));
      } else if (bytes) queuePCM(bytes);
      else {
        const res = await fetch("/api/turn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session, voiceTurn: index }),
          signal: AbortSignal.timeout(52000),
        });
        if (!res.ok || !res.body) {
          const result = await res.json();
          if (id === generation.current)
            setError(result.error || "My voice is resting.");
          return;
        }
        const frames: Uint8Array<ArrayBuffer>[] = [];
        for await (const frame of pcmFrames(res.body)) {
          frames.push(frame);
          queuePCM(frame.buffer);
        }
        if (!frames.length) throw Error("No speech");
        bytes = await new Blob(frames).arrayBuffer();
      }
      finished = true;
      recordings.set(index, bytes);
      if (recordings === cache.current) setReady([...recordings.keys()]);
      if (id === generation.current) {
        if (!sources.current.size) setPlaying(null);
        if (!nextTime) setError("Tap Replay to start audio.");
      }
    } catch {
      if (id === generation.current) {
        stop();
        setError("Audio interrupted. Your text reply is still here.");
      }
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
        disabled={busy || (!active && loading !== null)}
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
