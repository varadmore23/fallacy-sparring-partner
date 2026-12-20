# Fallacy Sparring Partner
Guest debate arena built with Next.js App Router and TypeScript. Use Node 24 and npm. Run `npm ci`, copy `.env.example` to `.env.local` when configuring Gemini, and start `npm run dev`. Check with `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Fonts are served locally. See PROGRESS.md for phase scope and the sign-in-to-save milestone.

## Gemini and quotas
Use a free-tier project and check its current AI Studio limits before enabling live traffic. The default model is the stable gemini-3.1-flash-lite, with free input/output and structured outputs per Google's [model card](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite) and [pricing](https://ai.google.dev/gemini-api/docs/pricing). No explicit cache is created. Keep the API key server-side. One structured response carries the reply, flags, mood and rolling summary to conserve requests. The client progressively reveals validated text.

The default daily budget of 12 attempts per UTC day is deliberately small. Set NIB_DAILY_BUDGET below the actual project's available daily allowance (0 pauses calls). Four attempts per minute per IP, including retries and disputes. Local runs share one bucket. SDK retries are disabled. A 429 waits briefly and retries once; malformed output shares the same two-attempt allowance. Dev logs contain usage counts only. Typical session token usage has not been measured with a live key. A full duel uses up to 20 accepted turns; default daily budget can interrupt it earlier.

Session scratchpads, locks and counters live in process memory. A cold start or a different serverless instance can expire a duel or reset a quota bucket. These limits are best-effort. Before relying on a hard project-wide cap, move session state and atomic TTL counters/locks to a shared store such as Redis. Anonymous session IDs are random bearer identifiers; chats expire after one idle hour on the next request. No durable chat storage in Phases 1–3.

## Phase 4
Choose Save progress to sign in or create a local profile. Save again after editing flags or adding moves. Signing out locks the notebook. Close or clear the active guest duel separately on a shared device. Each profile is encrypted in Dexie using Web Crypto AES-GCM with a fresh IV per write and PBKDF2-SHA256 (600,000 iterations, random salt). Profile names are visible locally. There is no hosted identity, password recovery or automatic cross-device sync. Plain JSON export is portable. Import validates schema version 1, merges new IDs and skips duplicates. Demo fixtures never enter storage.

Score is the rounded percentage of analyzed turns without included flags. Weeks roll back seven local calendar days at a time. Streaks count consecutive active days ending today or yesterday. Explicit instruction overrides can be rejected before scoring. Evidence pattern checks and prompts reduce unsupported claims but cannot verify all facts.

## Phase 5
Nib requests two separate fields in one Gemini call. The app takes one sentence from the direct response and one from the counterpoint, rejects identical points and question-only counterpoints, and limits the combined reply to 60 words. Structure and length checks cannot guarantee semantic quality. The optional nickname and tone are remembered separately from encrypted notebook data in browser local storage on duel start. The nickname stays on the device. The signed-in notebook uses local calendar weeks for coaching and streak reactions.

Run the production server on port 3000 and use `npx playwright test tests/arena.spec.ts` with Chromium installed. Set CHROMIUM_PATH to use a system Chromium binary. For a reverse proxy that changes Host, configure ARENA_PUBLIC_ORIGIN to the exact public origin.
