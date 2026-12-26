# Krikbuzz Live — System Architecture

## 1. High-Level Overview

Krikbuzz Live is a real-time, mobile-first cricket match centre engineered around **strict delivery ordering**, **sub-second WebSocket fan-out**, **atomic prediction integrity**, **moderated realtime fan chat**, and **grounded, non-blocking AI**.

```mermaid
flowchart LR
    Client["React + Vite Client<br/>(Mobile-first PWA)"]
    REST["Express REST API<br/>(JWT, Zod Validation, RBAC)"]
    WS["WebSocket Hub (/ws)<br/>(Replay + Live Fan-out)"]
    Sim["Persistent Simulator<br/>(demo match, <= 3s/ball)"]
    Engine["Deterministic Scoring Engine<br/>(Pure Functions)"]
    Pred["Prediction & Leaderboard Service"]
    Chat["Chat Service<br/>(5 msg / 10s + Moderation)"]
    AI["AI Service & Async Queue<br/>(Gemini Provider Abstraction)"]
    Mongo[("MongoDB Atlas<br/>(Mongoose)")]
    Redis[("Redis Pub/Sub<br/>(Optional G1 Scaling)")]

    Client -->|"HTTP /api/*"| REST
    Client <-->|"ws /ws?matchId=demo&since=seq"| WS
    REST --> Mongo
    REST --> Pred
    REST --> Chat
    REST --> AI
    Sim --> Engine
    Sim -->|"1. Atomic seq + Persist"| Mongo
    Sim -->|"2. Broadcast ball"| WS
    Sim -.->|"3. Async commentary / summary"| AI
    AI -->|"Grounded enrichment"| Mongo
    AI -->|"commentary / inningsSummary event"| WS
    WS <-->|"Multi-instance fan-out"| Redis
```

## 2. Core Engineering Guarantees

### 2.1 Strictly Increasing Sequence Numbers (`seq`)
- Every delivery for a match receives a strictly increasing integer `seq` (`1, 2, 3, ...`) stored atomically on the `Match` document (`lastSeq`) via MongoDB `$inc`.
- `seq` **never resets** when an innings ends or when the `"demo"` match rolls over to a new cycle.
- A unique compound index `{ matchId: 1, seq: 1 }` on `Ball` guarantees no duplicate sequence numbers even under concurrent writers or crash recovery.
- On server startup, the simulator reads the persisted `Match` document and continues directly from `lastSeq`.

### 2.2 Persist-Before-Broadcast
1. Compute next delivery & deterministic scorecard transition via pure `scoringEngine`.
2. Atomically claim next `seq` and insert `Ball` + update `Match` (and `OverSummary` if over ended).
3. Only **after** MongoDB write confirmation, broadcast `{ type: "ball", seq, ... }` to all subscribed WebSocket clients.
4. Enqueue async AI commentary (and innings summary on innings end) **without awaiting** it in the delivery loop.

### 2.3 Gap-Free, Ordered Reconnect Replay (Walkthrough Topic #1)
When a client connects to `/ws?matchId=demo&since=42`:
1. Socket enters **`replaying`** mode and attaches a temporary per-socket `buffer = []`.
2. Hub immediately subscribes the socket to live broadcasts for `demo` — any live balls arriving *during* the DB read are pushed to `buffer` instead of sent immediately.
3. Hub queries MongoDB: `Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 })`.
4. Hub streams every historical ball in ascending `seq` order, tracking `lastSentSeq`.
5. Hub drains `buffer`, dropping any event with `seq <= lastSentSeq` and sending the rest in strictly increasing `seq` order.
6. Socket transitions to **`live`** mode.
7. On the client, `useMatchSocket` tracks `lastSeqRef` (also persisted in memory/session) and ignores duplicate `seq <= lastSeq`, automatically reconnecting with exponential backoff + jitter and passing `?matchId=<id>&since=<lastSeq>`.

### 2.4 Deterministic Scorecard & Grounded AI (Walkthrough Topic #2)
- All runs, extras, wickets, **legal-ball-only overs** (`Math.floor(legalBalls / 6).${legalBalls % 6}`), run rate (`(runs * 6) / legalBalls`), batter stats, bowler figures, partnerships, and fall-of-wickets are computed deterministically by backend pure functions.
- **Ball commentary (M6a):** prompt receives *only* that single ball's structured JSON fields; outputs one crisp line with strict timeout and deterministic fallback commentary if the LLM fails.
- **"Ask the match" (M6b) & Innings Summary (G2):** backend builds verified facts directly from MongoDB (`cycleNumber` + `lastSeq`). System prompt strictly forbids inventing numbers or external history and requires explicit refusal when the data cannot answer (e.g., player career stats, weather, future outcomes, toss details not recorded). A post-check (`extractNumericTokens`) validates **every numeric claim as a whole token** (preventing substring false positives like `"42"` inside `"142"`) and checks player initials against the active roster; any unverified AI output falls back cleanly to the exact deterministic text.

### 2.4.1 Key Design Trade-offs
| Decision | Trade-off | Why Chosen |
|---|---|---|
| Native `ws` over Socket.IO | Manual reconnect/replay logic instead of built-in rooms | Smaller framing overhead, single `JSON.stringify` fan-out across sockets, exact contract URL `/ws?matchId=<id>&since=<seq>` |
| Persist-before-broadcast | Slight extra DB write latency before WS emit (~1–5ms) | Guarantees no client ever sees an uncommitted ball that disappears on reconnect replay |
| Fail-closed AI moderation (`503`) | Chat pauses briefly if Gemini quota/outage occurs | Safer than failing open and letting unmoderated abuse reach fans |
| Whole-token numeric verifier + deterministic fallback | Rejects creative paraphrasing that introduces extra numbers | Eliminates hallucinated stats in "Ask the match" and innings highlights |
| Single always-on writer instance for `demo` | Not serverless-compatible (cannot use Vercel Functions) | Required so the `2.5s` simulator loop and persistent WebSockets never drop or double-write |

### 2.5 Prediction Locking, Integrity & Scoring (M4)
- Buckets: `"0-5"`, `"6-10"`, `"11+"` (ordered index `0, 1, 2`).
- Scoring: `Math.abs(predictedIdx - actualIdx)`: `0` → **10 pts**, `1` → **3 pts**, `2` → **0 pts**.
- Unique compound index `{ matchId: 1, userId: 1, cycleNumber: 1, innings: 1, over: 1 }` prevents double submissions even under simultaneous HTTP requests (`11000` duplicate key → `HTTP 409`).
- Server rejects predictions for any over that has already started (`over <= currentOver` once a ball in that over exists) or already finished (`HTTP 409`).
- Over settlement marks `OverSummary.settled = true` atomically (`findOneAndUpdate` with `{ settled: false }`) so each over is scored at most once, even across restarts.

#### 2.5.1 Linearizable Concurrency Guarantees (Eliminating Phantom-Row Races)
`submitPrediction`, `stepBall`, and `settleCompletedOver` all execute through a shared **`matchCoordinator`** (`server/src/utils/matchCoordinator.js`):
1. **Single-instance standalone MongoDB:** FIFO per-match mutex (`withMatchLock`) guarantees strict mutual exclusion — a late prediction is rejected **before** `Prediction.create` ever runs (zero phantom visibility, zero premature settlement).
2. **Multi-instance with Redis (`REDIS_URL`):** Distributed Redis mutex (`SET krikbuzz:lock:match:<id> <token> NX PX 5000` with atomic Lua release-if-owner) serializes all competing operations across backend replicas.
3. **Replica Set / MongoDB Atlas:** `submitPrediction` additionally runs inside a MongoDB multi-document transaction writing to the shared authoritative `Match` document (`$inc: { predictionRevision: 1 }` conditioned on `{ cycleNumber, $or: [{ innings: { $lt: innings } }, { innings, startedOver: { $lt: over } }] }`).
4. **Honest deployment limitation:** On a multi-instance deployment running against standalone MongoDB **without** Redis and **without** replica-set transactions, MongoDB alone cannot serialize cross-document writes; Atlas (replica set) or `REDIS_URL` is required for cross-instance strict serializability.
5. **Defense-in-depth:** Unique compound index `{ matchId, userId, cycleNumber, innings, over }` + atomic `OverSummary.settled: false -> true` flip prevent duplicates and double-scoring under any condition.

### 2.6 Fan Chat Rate Limiting & Moderation (M5)
- Sliding-window rate limit per authenticated user: **5 messages per 10 seconds** (`HTTP 429` with `Retry-After`). Uses Redis sorted set when `REDIS_URL` is set, otherwise bounded in-memory sliding window map.
- Moderation runs before persisting/broadcasting:
  - Fast deterministic profanity/abuse/spam filter immediately blocks obvious abuse with `HTTP 422`.
  - When Gemini is configured and enabled, AI moderation evaluates nuanced harassment/hate/toxicity and blocks abusive text with `HTTP 422`.
  - Clean messages persist to `ChatMessage` and broadcast live as `{ type: "chat", message: ... }`.

### 2.7 What Breaks First at 100,000 Fans? (Walkthrough Topic #3)
1. **Single-node WebSocket fan-out & memory/file descriptors:** 100k concurrent TCP/WS connections saturate one Node.js event loop, NIC egress, and `JSON.stringify` CPU if serialized per socket.
   - *Mitigation:* Pre-serialize each ball payload **once**, shard WS hubs across multiple instances behind an L4/L7 load balancer, and fan out across nodes via Redis Pub/Sub (G1) or Kafka/NATS.
2. **Reconnect "thundering herd" hitting MongoDB:** A brief carrier outage disconnects tens of thousands of Indian mobile fans simultaneously; reconnecting with `?since=N` floods MongoDB with `Ball.find` queries.
   - *Mitigation:* Keep a hot ring buffer of the last 200–500 balls in Redis/memory per match so 99% of reconnect replays avoid MongoDB completely; add jittered exponential backoff on client reconnects.
3. **Chat & prediction write spikes:** Popular wickets/overs trigger bursty writes.
   - *Mitigation:* Redis-backed distributed rate limiting, batched leaderboard reads cached for 1–2s (or Redis sorted sets `ZADD`/`ZREVRANGE`), and indexed MongoDB read replicas.
4. **LLM rate limits / latency:**
   - *Mitigation:* Never call the LLM per fan for commentary — generate commentary **once per ball** and fan out the single line. Cache common Q&A answers or rate-limit `/ask` per user.

## 3. Database Schema (MongoDB / Mongoose)

| Model | Primary Fields | Critical Indexes |
|---|---|---|
| `User` | `name`, `email`, `passwordHash`, `role` (`"fan"` \| `"admin"`), `createdAt` | Unique `{ email: 1 }` |
| `Match` | `matchId`, `title`, `teams`, `oversPerInnings`, `status`, `cycleNumber`, `innings` (`1`\|`2`), `currentOver`, `legalBallsInOver`, `totalLegalBalls`, `target`, `lastSeq`, `scorecard`, `inningsSummaries[]`, `simulatorConfig`, `result` | Unique `{ matchId: 1 }` |
| `Ball` | `matchId`, `seq`, `cycleNumber`, `innings`, `over`, `ballInOver`, `isLegal`, `runsOffBat`, `extras`, `totalRuns`, `isWicket`, `wicketType`, `batter`, `bowler`, `dismissedPlayer`, `outcome`, `commentary`, `aiCommentary`, `snapshot`, `createdAt` | Unique `{ matchId: 1, seq: 1 }`; `{ matchId: 1, cycleNumber: 1, innings: 1, over: 1 }` |
| `OverSummary` | `matchId`, `cycleNumber`, `innings`, `over`, `runs`, `wickets`, `bucket`, `legalBalls`, `settled`, `settledAt` | Unique `{ matchId: 1, cycleNumber: 1, innings: 1, over: 1 }` |
| `Prediction` | `matchId`, `userId`, `cycleNumber`, `innings`, `over`, `bucket`, `status` (`"pending"`\|`"scored"`), `actualRuns`, `actualBucket`, `pointsAwarded`, `settledAt` | Unique `{ matchId: 1, userId: 1, cycleNumber: 1, innings: 1, over: 1 }` |
| `LeaderboardEntry` | `matchId`, `userId`, `userName`, `points`, `exactHits`, `adjacentHits`, `totalScored`, `updatedAt` | Unique `{ matchId: 1, userId: 1 }`; `{ matchId: 1, points: -1, exactHits: -1, updatedAt: 1 }` |
| `ChatMessage` | `matchId`, `userId`, `userName`, `role`, `text`, `moderationStatus` (`"approved"`), `createdAt` | `{ matchId: 1, createdAt: -1 }` |

## 4. Folder Structure

```text
krikbuzz-live/
├── ASSIGNMENT.md
├── ARCHITECTURE.md
├── API_CONTRACT.md
├── IMPLEMENTATION_PLAN.md
├── PROGRESS.md
├── TEST_REPORT.md
├── README.md
├── .env.example
├── .gitignore
├── package.json
├── server/
│   ├── package.json
│   ├── vitest.config.js
│   ├── src/
│   │   ├── config/          # env.js, db.js, redis.js
│   │   ├── models/          # Mongoose models
│   │   ├── middleware/      # auth.js, validate.js, errorHandler.js, rateLimit.js
│   │   ├── engine/          # scoringEngine.js, teams.js, fallbackCommentary.js, bucketUtils.js
│   │   ├── simulator/       # matchSimulator.js, demoBootstrap.js
│   │   ├── ws/              # wsHub.js, pubSub.js
│   │   ├── ai/              # aiProvider.js, geminiProvider.js, commentaryService.js,
│   │   │                    # moderationService.js, askService.js, summaryService.js
│   │   ├── services/        # authService.js, matchService.js, predictionService.js,
│   │   │                    # leaderboardService.js, chatService.js
│   │   ├── routes/          # health, auth, matches, predictions, chat, ask, simulate
│   │   ├── scripts/         # seedAdmin.js, loadTestWs.js
│   │   ├── app.js
│   │   └── server.js
│   └── tests/
└── client/
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    ├── public/              # manifest.json, sw.js, icon.svg (PWA bonus)
    ├── src/
    │   ├── api/
    │   ├── context/
    │   ├── hooks/
    │   ├── components/
    │   ├── pages/
    │   ├── utils/
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    └── e2e/
```
