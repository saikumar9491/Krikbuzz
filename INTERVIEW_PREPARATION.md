# Krikbuzz Live — Technical Interview Preparation Guide

A plain-English walkthrough of how Krikbuzz Live works, why every architectural choice was made, and how to answer the toughest evaluator questions confidently.

---

## 1. 30-Second Elevator Pitch
"Krikbuzz Live is a real-time, mobile-first T20 cricket match centre built on **React + Vite + Tailwind**, **Node.js + Express + MongoDB**, **native `ws` WebSockets**, and **Google Gemini** (with optional Redis Pub/Sub). Every delivery is calculated deterministically, persisted with a strictly increasing sequence number *before* broadcasting, fanned out to 50 clients in ~4ms locally, and supports gap-free reconnect replay, race-safe over predictions, moderated fan chat, and grounded non-blocking AI."

---

## 2. Important Files Cheat Sheet

| Layer | Key File | Responsibility |
|---|---|---|
| Entry & Wiring | `server/src/server.js` | Boots DB, indexes, Express, WS hub, AI queue, demo simulator, graceful shutdown |
| HTTP Middleware | `server/src/app.js` | Helmet, CORS, `64kb` limit, structured `requestLogger`, routes, centralized error handler |
| Scoring Engine | `server/src/engine/scoringEngine.js` | Pure deterministic cricket state machine (zero WS/AI imports) |
| Simulator | `server/src/simulator/matchSimulator.js` | Per-match mutex, `2500ms` loop, optimistic `lastSeq` write + rollback, restart recovery |
| WS Hub | `server/src/ws/wsHub.js` | Param validation (`1008`), 8-step replay, single JSON serialize, `1 MB` backpressure, heartbeat |
| Multi-instance | `server/src/ws/pubSub.js` | Optional Redis Pub/Sub fan-out deduplicating own `instanceId` |
| Predictions | `server/src/services/predictionService.js` | Unique index + post-insert lock check + idempotent settlement + void incomplete overs |
| Leaderboard | `server/src/services/leaderboardService.js` | MongoDB aggregation over scored `Prediction` docs with deterministic tie-breaking |
| Chat & Mod | `server/src/services/chatService.js`, `ai/moderationService.js` | `5/10s` sliding-window limiter (`429`), EN/HI/Hinglish/TE rules + fail-closed AI (`503`) |
| AI Commentary | `server/src/ai/commentaryService.js` | Bounded queue (`2`), retries, fact validator, startup recovery |
| Grounded Q&A | `server/src/ai/askService.js`, `ai/matchStats.js` | 12 deterministic stats, intent classifier, prompt-injection guard, claim verifier |
| Client WS Hook | `client/src/hooks/useMatchSocket.js` | Exponential backoff reconnect, `lastSeq` dedupe, gap detection + REST backfill |
| Match Centre UI | `client/src/pages/MatchCentre.jsx` | Desktop 3-column dashboard, mobile 5 tabs, live state sync |

---

## 3. Core Flows & Algorithms (Simple Mental Models)

### A. Persist-Before-Broadcast + Strictly Increasing `seq`
1. `scoringEngine.applyDelivery()` computes the exact next ball & scorecard purely in memory.
2. `Ball.create()` persists the delivery (protected by unique `{ matchId: 1, seq: 1 }`).
3. `Match.findOneAndUpdate({ matchId, lastSeq: expectedPrevSeq }, ...)` advances match state atomically (with compensating `Ball.deleteOne` rollback if another writer raced us).
4. **Only after MongoDB confirms**, `wsHub.broadcastBall()` sends `{ type: "ball", seq, broadcastAt, ball, scorecard }`.
5. `seq` **never resets** when innings end or when `"demo"` rolls from cycle 1 → cycle 2.

### B. Walkthrough Q1: How Does a Reconnecting Fan Get Missed Balls Without Gaps or Duplicates?
1. Client connects to `/ws?matchId=demo&since=42`.
2. Hub puts the socket in **`replaying`** mode *before* any async DB read, so incoming live balls go into a bounded per-socket `buffer` (max `500`).
3. Hub reads committed `highWaterSeq` from `Match.lastSeq`.
4. Hub queries `Ball.find({ matchId, seq: { $gt: 42, $lte: highWaterSeq } }).sort({ seq: 1 })`.
5. Hub sends historical balls in ascending `seq` order, tracking `lastSentSeq`.
6. Hub sorts and deduplicates `buffer`, keeping only `seq > lastSentSeq`, and flushes them synchronously.
7. In the exact same JS turn (zero race window!), hub flips socket state to **`live`** and emits `{ type: "sync", replayed, lastSeq }`.
8. On the client, `useMatchSocket` ignores `seq <= lastSeqRef.current` and triggers REST catch-up (`GET /api/matches/:id/balls?since=...`) if it ever sees `seq > lastSeqRef.current + 1`.

### C. Walkthrough Q2: How Do You Stop the AI From Inventing Stats?
Three layered defences:
1. **Deterministic Backend First:** All 12 cricket metrics (score, top scorer, batter/bowler figures, CRR, RRR, boundaries, over-by-over, highest over, last wicket, recent balls, result) are computed from MongoDB — **never** by the LLM.
2. **Controlled Prompt & Isolation:** User questions sit inside `<user_question>...</user_question>` (stripping closing tags). Prompt-injection attempts and out-of-scope topics (weather, toss, career history, predictions) immediately return `"I don't have enough match data to answer that question."`.
3. **Structured Output + Claim Verifier:** AI must reply with `{ answerable, factIds, summary }`. Before returning `summary`, the backend checks that **every numeric token** and **every player initial name (`X. Last`)** exists verbatim in the verified facts snapshot. If anything looks invented, we silently fall back to the exact deterministic backend answer.
- Same philosophy for **ball commentary**: runs *after* broadcast in a bounded retry queue; a fact validator blocks invented shot directions (`extra cover`, `mid-wicket`), crowd reactions, and ungrounded numbers.

### D. Walkthrough Q3: What Breaks First at 100,000 Fans?
1. **Single-node WebSocket event loop, memory, and NIC egress:** One Node process slows down holding 100k TLS sockets.
   - *Fix:* Already serialize JSON once per broadcast; shard WS hubs horizontally behind an L4/L7 load balancer connected via **Redis Pub/Sub** (G1) or NATS/Kafka.
2. **Reconnect "Thundering Herd" hitting MongoDB:** When a carrier drops 30,000 mobile phones at once, all reconnect with `?since=N` simultaneously.
   - *Fix:* Keep a hot ring buffer of the last 200–500 balls in Redis/memory per match so ~99% of replays never touch MongoDB; add jittered exponential backoff on clients (already implemented!).
3. **Write & Read Bursts on Wickets:** Fans slam chat, predictions, and leaderboard refreshes.
   - *Fix:* Redis-backed distributed rate limiting (`ioredis` already wired), short 1–2s leaderboard cache (or Redis sorted sets), MongoDB read replicas.
4. **LLM Cost / Rate Limits:** Never call Gemini *per fan* for commentary — generate **once per ball** and fan out the single line. Rate-limit `/ask` (`20/60s`).

### E. Prediction Concurrency & Idempotency
- **Duplicate submission race:** Unique compound index `{ matchId, userId, cycleNumber, innings, over }` makes MongoDB reject parallel duplicates with `11000` → `HTTP 409`.
- **Late prediction lock race:** Locks on the very first ball (including wides/no-balls) via `startedOver`. A post-insert `Match.exists` check deletes the doc and returns `409` if the over started mid-request.
- **Double scoring:** `OverSummary.findOneAndUpdate({ ..., settled: false }, { $set: { settled: true } })` flips settlement atomically so each over is scored at most once.
- **Incomplete over policy:** If an innings ends mid-over (`legalBalls < 6`), predictions are marked `void` (`0` pts, excluded from leaderboard).
- **Leaderboard drift:** Aggregated directly from persisted `Prediction` docs where `status: 'scored'`.

### F. Security Highlights
- `passwordHash` uses bcrypt, `select: false`, stripped in `toJSON`.
- Public signup ignores any client-supplied `role` (always `'fan'`).
- Admin route (`POST /api/matches/:id/simulate`) enforces `requireAuth` (`401`) + `requireRole('admin')` (`403`).
- Chat moderation runs *after* rate limiting (protects LLM quota) and **fails closed (`503`)** when AI times out or returns invalid JSON.
- `router.param('id')` and WS `validateWsParams` reject malformed IDs/seqs before querying MongoDB.
- React renders all user messages as escaped text (no `dangerouslySetInnerHTML`).

---

## 4. Likely Rapid-Fire Interview Questions & Crisp Answers

- **Q: Why native `ws` instead of Socket.IO?**
  - *A:* Lower framing overhead, direct standard WebSocket URL matching the contract (`/ws?matchId=demo&since=seq`), easy single-JSON pre-serialization across thousands of sockets, and no hidden polling fallback surprises.
- **Q: Why does a wide not advance the over?**
  - *A:* By cricket rules, wides and no-balls add runs/extras to the team total and bowler runs conceded, but only **legal deliveries** increment `legalBalls` and advance `overs` (`Math.floor(legalBalls / 6).${legalBalls % 6}`).
- **Q: Why shouldn't the simulator run on Vercel serverless?**
  - *A:* Serverless functions are short-lived and stateless — they freeze/terminate between HTTP requests, so a 2.5s loop and long-lived WebSockets require an always-running Node container (Render Starter, Railway, Fly.io, or ECS).
- **Q: What happens if Gemini goes down mid-match?**
  - *A:* Ball generation and WS broadcast are completely unaffected. Commentary falls back to deterministic single-line text (queued for recovery when AI returns). Ask the Match falls back to the 12 deterministic MongoDB answers. Chat moderation **fails closed (`503`)** so unmoderated abuse is never published.
- **Q: Why compute leaderboard via MongoDB aggregation?**
  - *A:* It derives rankings straight from the source of truth (`Prediction` docs where `status: 'scored'`), guaranteeing zero drift from double-updates or partial failures. At 100k users, we'd cache the result for 1–2s or maintain a Redis Sorted Set (`ZADD`/`ZREVRANGE`).
- **Q: Why do you validate `stillOpen` *after* `Prediction.create`?**
  - *A:* Checking before inserting alone leaves a tiny TOCTOU gap where ball 1 lands right before the insert finishes. Verifying right after insert and deleting on race win eliminates that gap even on standalone MongoDB without multi-document transactions.
