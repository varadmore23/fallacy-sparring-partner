"use client";
import Link from "next/link";
import { Theme } from "./theme";
import dynamic from "next/dynamic";
const FirebaseLogin = dynamic(
  () => import("./firebase-login").then((m) => m.FirebaseLogin),
  { ssr: false, loading: () => <p>Loading sign-in options…</p> },
);
import { Nib } from "./nib";
import { useRef, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
} from "recharts";
import { backup, metrics, example, type Duel } from "../lib/profile";
import { persist, unlock, type Account } from "../lib/vault";
function Dashboard({ duels, demo }: { duels: Duel[]; demo: boolean }) {
  const m = metrics(duels);
  const lastWeek = metrics(
    duels.map((d) => ({
      ...d,
      moves: d.moves.filter((move) => {
        const date = new Date(move.at);
        const today = new Date();
        const age =
          (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
            Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())) /
          86400000;
        return age >= 7 && age < 14;
      }),
    })),
  );
  const current = m.weeks[7],
    previous = m.weeks[6];
  return (
    <>
      <h2>{demo ? "Demo notebook" : "Reasoning profile"}</h2>
      {!demo && (
        <div className="coach">
          <Nib mood={m.streak >= 2 ? "celebrating" : "impressed"} />
          <p>
            {m.streak >= 2 && <strong>{m.streak} days in a row! </strong>}
            {lastWeek.common !== "None"
              ? "Last week your most frequent flag was " +
                lastWeek.common +
                ". Let’s see how you handle it this week."
              : m.total
                ? "For your next move, try naming one thing that would change your mind."
                : "I’ll keep track of the turns you save here."}
          </p>
        </div>
      )}
      <div className="stats">
        <div>
          Reasoning Score<strong>{m.score ?? "—"}</strong>
        </div>
        <div>
          Day streak<strong>{m.streak}</strong>
        </div>
        <div>
          Most frequent<strong>{m.common}</strong>
        </div>
      </div>
      <p>
        Score = 100 × unflagged turns ({m.clean}) ÷ analyzed turns ({m.total}),
        rounded. Excluded flags don’t count.
      </p>
      <p className="notice">
        {!current.count
          ? "No turns in the last seven days."
          : `This week you scored ${current.score} across ${current.count} turns. ` +
            (previous.score === null
              ? "One more week unlocks a comparison."
              : `Last week you scored ${previous.score} across ${previous.count} turns. Change: ${current.score! - previous.score} points.`)}
      </p>
      <h3>Daily flags · eight weeks</h3>
      <div className="heat">
        {m.days.map((d) => (
          <span
            key={d.date}
            title={d.date + " · " + d.count + " turns"}
            data-level={d.count ? Math.min(3, d.flags) : -1}
          >
            <span className="sr-only">{d.date} flags </span>
            {d.count ? d.flags : "–"}
          </span>
        ))}
      </div>
      <div className="charts">
        <section>
          <h3>Weekly score</h3>
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={m.weeks}>
              <XAxis
                dataKey="week"
                tick={{ fill: "var(--ink)", fontSize: 11 }}
              />
              <YAxis
                width={38}
                domain={[0, 100]}
                tick={{ fill: "var(--ink)" }}
              />
              <Line
                dataKey="score"
                stroke="var(--teal)"
                strokeWidth={3}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
          <p className="fine">
            {m.weeks.map((w) => w.week + " " + (w.score ?? "—")).join(" · ")}
          </p>
        </section>
        <section>
          <h3>Fallacy frequency</h3>
          <ResponsiveContainer width="100%" height={230}>
            <RadarChart data={m.types}>
              <PolarGrid />
              <PolarAngleAxis
                dataKey="label"
                tick={{ fill: "var(--ink)", fontSize: 11 }}
              />
              <Radar
                dataKey="count"
                stroke="var(--red)"
                fill="var(--red)"
                fillOpacity={0.3}
                isAnimationActive={false}
              />
            </RadarChart>
          </ResponsiveContainer>
        </section>
      </div>
      <ol className="key">
        {m.types.map((t) => (
          <li key={t.name}>
            {t.name} · {t.count}
          </li>
        ))}
      </ol>
      {!demo && (
        <>
          <h3>Saved duels</h3>
          {!duels.length && <p>Save a duel to start your notebook.</p>}
          {[...duels].reverse().map((d) => (
            <details key={d.id}>
              <summary>
                {d.topic} · {d.moves.length} turns ·{" "}
                {new Date(d.moves[0].at).toLocaleDateString()}
              </summary>
              {d.moves.map((m, i) => (
                <div key={i} className="slip">
                  <b>You</b> {m.message}
                  <p>
                    <b>Nib</b> {m.reply}
                  </p>
                  {m.flags.map((f, j) => (
                    <p key={j}>
                      {f.id} {f.excluded ? "(excluded)" : ""} · {f.explanation}
                    </p>
                  ))}
                </div>
              ))}
            </details>
          ))}
        </>
      )}
    </>
  );
}
export function Notebook({
  getDuel,
  disabled,
}: {
  getDuel: () => Duel | null;
  disabled: boolean;
}) {
  const [opened, setOpened] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [account, setAccount] = useState<Account | null>(null),
    [demo, setDemo] = useState(false),
    [create, setCreate] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false);
  async function run(task: () => Promise<void>) {
    dialog.current?.scrollTo(0, 0);
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch (e) {
      setMessage(
        e instanceof Error && e.message.length < 150
          ? e.message
          : "Unable to update the notebook. Check your file and browser storage.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function save(a: Account) {
    const duel = getDuel();
    if (!duel) return;
    setAccount(await persist(a, [duel], true));
    setSaving(false);
    setMessage("Progress saved. Save again after new moves or corrections.");
  }
  function open(saveNow: boolean) {
    setMessage("");
    setDemo(false);
    setSaving(saveNow);
    setOpened(true);
    dialog.current?.showModal();
    if (saveNow && account) void run(() => save(account));
  }
  return (
    <>
      <header>
        <Link href="/">✒ Fallacy Sparring Partner</Link>
        <nav className="booknav" aria-label="Notebook and appearance">
          <Theme />

          <button disabled={disabled || busy} onClick={() => open(false)}>
            ▤ Profile
          </button>
          {getDuel() && (
            <button
              disabled={disabled || busy}
              className="primary"
              onClick={() => open(true)}
            >
              Save progress
            </button>
          )}
          <button
            disabled={disabled || busy}
            className="accountLink"
            onClick={() => {
              setCreate(false);
              open(false);
            }}
          >
            {account ? (account.displayName ?? account.name) : "Sign in"}{" "}
            <span className="penArrow" aria-hidden="true" />
          </button>
        </nav>
      </header>
      <dialog
        onClose={(e) => {
          e.currentTarget
            .querySelectorAll("form")
            .forEach((form) => form.reset());
          setOpened(false);
          setCreate(false);
        }}
        aria-label="Reasoning notebook"
        data-login={!account && !demo}
        ref={dialog}
        className="sheet notebook"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="duelhead">
          <label>
            <input
              type="checkbox"
              checked={demo}
              disabled={busy}
              onChange={(e) => {
                setDemo(e.target.checked);
                setMessage("");
              }}
            />{" "}
            Demo data
          </label>
          <button disabled={busy} onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <p role="status">{busy ? "Opening notebook…" : message}</p>
        {demo ? (
          <Dashboard demo duels={example()} />
        ) : !account ? (
          <>
            <h2>
              {create
                ? "Create local profile"
                : saving
                  ? "Sign in to save"
                  : "Sign in to your notebook"}
            </h2>
            <p>
              Your notebook is encrypted on this browser. Export a backup before
              switching devices.
            </p>
            {opened && (
              <FirebaseLogin
                disabled={busy}
                run={run}
                notify={setMessage}
                connect={async (a) => {
                  setAccount(a);
                  if (saving) await save(a);
                }}
              />
            )}
            <details className="localLogin">
              <summary>Use a local profile</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget);
                  void run(async () => {
                    const a = await unlock(
                      String(form.get("name")).trim(),
                      String(form.get("password")),
                      create,
                    );
                    setAccount(a);
                    if (saving) await save(a);
                  });
                }}
              >
                <label>
                  Profile name
                  <input
                    name="name"
                    required
                    pattern=".*\S.*"
                    maxLength={50}
                    autoComplete="username"
                  />
                </label>
                <label>
                  Password (10+ characters)
                  <input
                    name="password"
                    required
                    type="password"
                    minLength={10}
                    autoComplete={create ? "new-password" : "current-password"}
                  />
                </label>
                <button disabled={busy} className="primary">
                  {create ? "Create profile" : "Sign in"}
                </button>{" "}
                <button
                  disabled={busy}
                  type="button"
                  onClick={() => {
                    setCreate(!create);
                    setMessage("");
                  }}
                >
                  {create ? "Use existing profile" : "Create local profile"}
                </button>
              </form>
            </details>
          </>
        ) : (
          <>
            <div className="duelhead">
              <b>{account.displayName ?? account.name}</b>
              <button
                disabled={busy}
                onClick={() => {
                  setAccount(null);
                  setCreate(false);
                  setMessage("");
                }}
              >
                Sign out
              </button>
            </div>
            <Dashboard demo={false} duels={account.duels} />
            <h3>Backups</h3>
            <p>
              JSON contains readable debate text. Import adds new duels and
              skips matching IDs.
            </p>
            <button
              onClick={() => {
                const link = document.createElement("a");
                link.href = URL.createObjectURL(
                  new Blob(
                    [JSON.stringify({ version: 1, duels: account.duels })],
                    { type: "application/json" },
                  ),
                );
                link.download = "nib.json";
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href), 1000);
              }}
            >
              Export JSON
            </button>
            <label>
              Import JSON
              <input
                type="file"
                accept=".json"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file)
                    void run(async () => {
                      const data = backup.parse(JSON.parse(await file.text()));
                      const next = await persist(account, data.duels);
                      setAccount(next);
                      setMessage(
                        "Imported " +
                          (next.duels.length - account.duels.length) +
                          " duels.",
                      );
                      dialog.current?.scrollTo(0, 0);
                    });
                }}
              />
            </label>
          </>
        )}
      </dialog>
    </>
  );
}
