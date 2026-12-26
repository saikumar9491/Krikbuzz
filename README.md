# Krikbuzz Live — Real-Time AI-Powered Cricket Match Centre

A mobile-first, real-time cricket match centre engineered for **sub-second WebSocket fan-out**, **gap-free reconnect replay**, **race-safe over predictions**, **moderated realtime fan chat**, and **grounded, non-blocking AI commentary & Q&A**.

---

## Deployment URLs

> **Status:** All production deployment configs (`client/vercel.json`, `render.yaml`, `railway.json`, `server/Dockerfile`, `server/.dockerignore`) are prepared and tested locally. Live cloud URLs will be added here **only after** you connect your cloud accounts and verify the deployed services.

- **Live Frontend URL (Vercel):** *(Pending deployment — requires Vercel login + production backend URL)*
- **Live Backend URL (Railway / Render):** *(Pending deployment — requires GitHub remote + MongoDB Atlas URI + Gemini API key + Railway/Render account)*
- **Live WebSocket URL:** `wss://<your-backend-domain>/ws?matchId=demo&since=0` *(Pending deployment)*
- **Note on Origin Separation:** Vercel hosts static/SPA builds and **cannot** proxy persistent WebSockets (`/ws`) or run a continuous 2.5s simulator. Always point automated API & WebSocket contract tests directly to the Railway HTTPS/WSS backend URL, and set `VITE_API_BASE_URL` + `VITE_WS_BASE_URL` on Vercel. *(REST-only `/api/:path*` can optionally be rewritten in `client/vercel.json`, while `/ws` must connect directly to `wss://<your-backend-domain>`.)*

---

## Screenshots (Captured from Live Localhost Stack)

### Desktop — Sports Landing & Live Match Preview (`/`)
![Krikbuzz Live Desktop Matches](./docs/screenshots/desktop-matches.png)

### Desktop — Broadcast 12-Column Live Match Centre (`/matches/demo`)
![Krikbuzz Live Desktop Match Centre](./docs/screenshots/desktop-match-centre.png)

### Mobile — Match Centre (`390×844`)
![Krikbuzz Live Mobile Match Centre](./docs/screenshots/mobile-match-centre.png)

---

## Technology Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS 3, React Router 7, Lucide React
- **Backend:** Node.js 22 (ES Modules), Express 4, Zod validation, Helmet, CORS
- **Database:** MongoDB (Mongoose 8) — MongoDB Atlas in production, local MongoDB or `mongodb-memory-server` in dev/tests
- **Auth:** JWT (`jsonwebtoken`) + bcrypt (`bcryptjs`) with `fan` and `admin` roles
- **Realtime:** Native `ws` WebSocket library attached to the Express HTTP server
- **AI:** Google Gemini via configurable server-side REST provider abstraction (with retry/backoff, timeout, validation, and deterministic fallback)
- **Optional Scaling:** Redis Pub/Sub & distributed rate limiting (`ioredis`)
- **Testing:** Vitest, Supertest, React Testing Library, Playwright (Chromium), native `ws` load test script
- **Deployment:** Vercel (frontend SPA), Render or Railway (always-on backend Docker/Node container — **not** serverless)

---

## Architecture Diagram

```mermaid
flowchart LR
    Client["React + Vite Client<br/>(Mobile-first PWA)"]
    REST["Express REST API<br/>(JWT, Zod, RBAC, Helmet)"]
    WS["WebSocket Hub (/ws)<br/>(8-step Replay + Fan-out)"]
    Sim["Persistent Simulator<br/>(demo match, 2.5s/ball)"]
    Engine["Deterministic Scoring Engine<br/>(Pure Functions)"]
    Pred["Prediction & Leaderboard Service"]
    Chat["Chat Service<br/>(5 msg / 10s + Moderation)"]
    AI["AI Worker Queue & Q&A<br/>(Gemini Provider Abstraction)"]
    Mongo[("MongoDB Atlas<br/>(Persistent Store)")]
    Redis[("Redis Pub/Sub<br/>(Optional G1 Scaling)")]

    Client -->|"HTTPS /api/*"| REST
    Client <-->|"WSS /ws?matchId=demo&since=seq"| WS
    REST --> Mongo
    REST --> Pred
    REST --> Chat
    REST --> AI
    Sim --> Engine
    Sim -->|"1. Persist Ball + Match"| Mongo
    Sim -->|"2. Broadcast Ball"| WS
    Sim -.->|"3. Async Commentary / Summary"| AI
    AI -->|"Validated enrichment"| Mongo
    AI -->|"commentary / innings_summary"| WS
    WS <-->|"Multi-instance fan-out"| Redis
```

---

## Local Setup Instructions

```bash
# 1. Configure environment variables
cp .env.example .env
# Edit .env with your MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, and optional GEMINI_API_KEY

# 2. Install dependencies
npm --prefix server install
npm --prefix client install

# 3. Seed admin account (optional, for /admin controls)
npm run seed:admin

# 4. Run backend & frontend concurrently
npm run dev
# Or in separate terminals:
npm run dev:server   # http://127.0.0.1:4000 (auto-starts "demo" simulator)
npm run dev:client   # http://localhost:5173
```

---

## Environment Variables

See [.env.example](./.env.example) for the complete template. Never commit `.env` or real credentials.

| Variable | Purpose | Production Requirement |
|---|---|---|
| `NODE_ENV` | Runtime mode | `production` |
| `PORT` / `HOST` | HTTP listen port & bind host | Set by platform / `0.0.0.0` |
| `MONGODB_URI` | MongoDB Atlas connection string | Required |
| `JWT_SECRET` | Signing key for JWT auth tokens | Required (min 32 random chars) |
| `JWT_EXPIRES_IN` | Token lifetime | e.g. `7d` |
| `BCRYPT_SALT_ROUNDS` | bcrypt hashing cost | `10`+ |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | Admin seed credentials (`npm run seed:admin`) | Strong password (8+ chars) |
| `CORS_ORIGIN` | Allowed frontend origins (comma-separated) | Exact Vercel HTTPS URL |
| `DEMO_MATCH_ID` | Always-live demo match identifier | `demo` |
| `SIMULATOR_AUTOSTART` | Auto-start demo loop on boot | `true` (single writer instance) |
| `SIMULATOR_INTERVAL_MS` | Delivery interval (`<= 3000ms`) | `2500` |
| `DEMO_OVERS_PER_INNINGS` | Overs per innings | `20` |
| `AI_PROVIDER` | AI backend (`gemini` \| `none`) | `gemini` |
| `GEMINI_API_KEY` | Server-side Google Gemini API key | Required for live AI |
| `GEMINI_MODEL` | Gemini model name | `gemini-2.5-flash` |
| `AI_TIMEOUT_MS` | Per-request AI timeout | `6000` |
| `AI_COMMENTARY_ENABLED` / `AI_MODERATION_ENABLED` | Toggle async commentary & AI moderation | `true` |
| `CHAT_RATE_LIMIT_MAX` / `CHAT_RATE_LIMIT_WINDOW_MS` | Chat sliding-window limit | `5` / `10000` |
| `REDIS_URL` | Optional Redis Pub/Sub & distributed rate limiter | Optional (for G1 scaling) |
| `INSTANCE_ID` | Unique ID per backend replica | e.g. `api-1`, `api-2` |
| `VITE_API_BASE_URL` | Frontend REST API base URL (Vercel) | `https://<backend-domain>` |
| `VITE_WS_BASE_URL` | Frontend WebSocket base URL (Vercel) | `wss://<backend-domain>` |

---

## Database Models (MongoDB / Mongoose)

- **`User`** (`server/src/models/User.js`): `name`, normalized unique `email`, `passwordHash` (`select: false`), `role` (`fan` \| `admin`), timestamps.
- **`Match`** (`server/src/models/Match.js`): unique `matchId`, `isSimulated`, `teams`, `cycleNumber` (virtual `matchCycle`), `innings`, `startedOver`, `currentOver`, `legalBallsInOver`, `target`, `lastSeq` (virtual `nextSeq`), deterministic `scorecard`, `inningsData`, `inningsSummaries`, `simulatorConfig`.
- **`Ball`** (`server/src/models/Ball.js`): unique `{ matchId: 1, seq: 1 }`; `cycleNumber`, `innings`, `over`, `ballInOver`, `legalBallNumberInOver`, `isLegal`, `runsOffBat`, `extras`, `totalRuns`, `isWicket`, `wicketType`, `batter`, `bowler`, `outcome`, `commentary`, `aiCommentary`, `commentarySource`, `snapshot`, virtual aliases (`matchCycle`, `deliveryNumber`, `batterRuns`, `extrasType`, `dismissalType`, `commentaryStatus`, `timestamp`).
- **`OverSummary`** (`server/src/models/OverSummary.js`): unique `{ matchId, cycleNumber, innings, over }`; exact runs (including extras), wickets, legalBalls, bucket, atomic `settled` flag.
- **`Prediction`** (`server/src/models/Prediction.js`): unique `{ matchId, userId, cycleNumber, innings, over }`; `bucket` (`0-5` \| `6-10` \| `11+`), `status` (`pending` \| `scored` \| `void`), `actualRuns`, `actualBucket`, `pointsAwarded`, virtual aliases (`matchCycle`, `points`).
- **`LeaderboardEntry`** (`server/src/models/LeaderboardEntry.js`): cached summary updated alongside settlement; canonical leaderboard endpoint aggregates directly over persisted scored `Prediction` docs.
- **`ChatMessage`** (`server/src/models/ChatMessage.js`): `matchId`, `userId`, `userName`, `role`, `text`, `moderationStatus`, `moderatedBy`, timestamps.

---

## API & WebSocket Summary

Full contract in [API_CONTRACT.md](./API_CONTRACT.md).

- `GET /api/health` → exact `{"status":"ok"}`
- `POST /api/auth/signup` `{email, password, name}` → `201` `{token, user}` (always assigns `fan`)
- `POST /api/auth/login` `{email, password}` → `200` `{token, user}`
- `GET /api/matches` / `GET /api/matches/:id`
- `GET /api/matches/:id/balls?since=<seq>` → `200` `{"balls":[...]}`
- `WS /ws?matchId=<id>&since=<seq>` → `type: "ball"`, increasing integer `seq`, `broadcastAt`, `ball`, `scorecard`
- `POST /api/matches/:id/predictions` `{innings, over, bucket}` → `201` (auth required)
- `GET /api/matches/:id/leaderboard`
- `GET /api/matches/:id/chat` / `POST /api/matches/:id/chat` `{text}` (`429` over 5/10s, `422` abuse, `503` AI moderation outage)
- `POST /api/matches/:id/ask` `{question}` → `200` `{"answer":"..."}`
- `POST /api/matches/:id/simulate` (**admin only**: `401` unauth, `403` fan)

---

## Core Design Deep Dives

### Always-Live Simulator
On boot, `ensureDemoMatch` creates (or restores) match `"demo"` (`India vs Australia`, T20, clearly labelled **Simulated**) and starts a `2500ms` loop (under the `3000ms` ceiling). A per-match mutex + optimistic `{ matchId, lastSeq: expectedPrevSeq }` write + compensating rollback prevents overlapping ticks or partial writes. When an innings ends (`120` legal balls, `10` wickets, or target chased) it transitions automatically; after innings 2, it bumps `cycleNumber` and starts a new match **without changing `matchId: "demo"` or resetting `lastSeq`**.

### Prediction Scoring Rules
- Valid buckets: `"0-5"`, `"6-10"`, `"11+"`.
- Locked immediately on the **first delivery** of the over (including illegal wides/no-balls).
- **10 pts** exact match, **3 pts** adjacent bucket (`0-5`↔`6-10`, `6-10`↔`11+`), **0 pts** non-adjacent.
- Actual over runs include **all extras** in that over.
- **Incomplete-over policy:** if an innings ends mid-over (`legalBalls < 6`), pending predictions for that over are **voided** (`status: "void"`, `0` pts, excluded from leaderboard).
- Settlement flips `OverSummary.settled` atomically (`false → true`) so retries are strictly idempotent.

### Gap-Free Reconnect Replay
1. Register socket in `replaying` mode.
2. Buffer incoming live events (bounded at `500` events).
3. Read committed `highWaterSeq` from `Match.lastSeq`.
4. Query persisted `Ball` documents for `since < seq <= highWaterSeq` sorted ascending.
5. Stream historical balls.
6. Sort and deduplicate buffered live ball events (`seq > lastSentSeq`).
7. Flush remaining buffered events.
8. Switch synchronously to `live` mode and send `{ type: "sync", replayed, lastSeq }`.
The React hook (`useMatchSocket`) tracks `lastSeqRef`, suppresses duplicates, detects sequence gaps with automatic REST catch-up, and reconnects with jittered exponential backoff.

### AI Grounding & Moderation Strategy
- **Non-blocking commentary:** Balls persist and broadcast **first**; a bounded-concurrency worker (`maxConcurrency: 2`, exponential-backoff retries, startup pending-job recovery) generates 1 line strictly from single-ball facts. A validator rejects hallucinated shot directions, crowd reactions, or ungrounded numbers.
- **Ask the Match:** Controlled intent classifier + 12 deterministic MongoDB statistics functions (`cycleNumber` + `lastSeq` snapshot). Untrusted questions are isolated inside `<user_question>` delimiters. AI answers are verified for numeric and player-roster claims; any unverified output falls back to the exact deterministic answer. Unsupported/injection questions return `"I don't have enough match data to answer that question."`.
- **Moderation (fail-closed):** Multilingual deterministic filter (English, Hindi, Hinglish, transliterated Telugu) + prompt-injection-isolated Gemini check returning structured `{ allowed, category, reason }`. Abuse returns `422` (never persisted or broadcast). When AI moderation is enabled & configured, timeouts or invalid JSON return `503` instead of publishing unmoderated text.

### Scaling Approach (100,000 Fans)
See [ARCHITECTURE.md §2.7](./ARCHITECTURE.md#27-what-breaks-first-at-100000-fans-walkthrough-topic-3): single-node WS event loop/egress, reconnect thundering herd against MongoDB, write bursts, and per-fan LLM costs. Mitigations include single JSON serialization per broadcast, horizontal WS scaling via Redis Pub/Sub (`REDIS_URL` — G1), hot Redis/in-memory ring buffer for replay, Redis-backed rate limiting, and generating AI commentary once per ball.

---

## Test Logins

No secrets or default admin passwords are committed to the repository.

- **Fan account:** Sign up directly at `/signup` (or `POST /api/auth/signup`). Any client-supplied `role` is ignored; new accounts are always assigned `role: "fan"`.
- **Admin account:** Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (min 8 chars) in your local `.env` or hosting dashboard, then run `npm --prefix server run seed:admin` once to create/update the admin user for `/admin` and `POST /api/matches/:id/simulate`.

---

## Honest Feature Status

| Item | Status | Notes |
|---|---|---|
| **M1 — Auth & Roles** | Working | JWT + bcrypt, `fan`/`admin` enforced server-side (`auth.test.js` 6/6 passed). |
| **M2 — Live Feed & Scorecard** | Working | Sequenced balls, legal-ball overs, CRR/RRR, optimistic locking (`scoringEngine.test.js` 11/11 passed). |
| **M3 — Realtime & Replay** | Working | 8-step ordered reconnect replay (`wsReplay.test.js` 5/5 passed). 50 WS clients verified: **p50 1ms, p95 6ms, p99 6ms, max 7ms**, spread `5.72ms`, `0` drops/dupes. |
| **M4 — Predictions & Leaderboard** | Working | Atomic lock on over start, one per fan per over, `10`/`3`/`0` scoring, incomplete overs voided (`predictions.test.js` 5/5, `predictionConcurrency.test.js` 5/5). |
| **M5 — Fan Chat, Rate Limit & Moderation** | Working | 5 msgs / 10s (`429`), abuse filter + AI moderation (`422`), fail-closed `503` on AI outage (`chat.test.js` 7/7 passed). |
| **M6a — Non-Blocking AI Commentary** | Working | Broadcasts immediately before AI queue runs (`aiNonBlocking.test.js` 1/1, `aiSustainability.test.js` 3/3). |
| **M6b — Grounded "Ask the Match"** | Working | Out-of-scope/injection guardrails, deterministic stats, whole-token numeric verifier (`aiPhase7.test.js` 5/5, `aiGrounding.test.js` 5/5). |
| **M7 — Product Quality & Matchday UI** | Working | Responsive IPL-inspired light theme (`#F1F5FF` / `#FFFFFF` / `#111D48`) with orange-magenta-purple navbar, mobile-first (`320px+`), hero scoreboard, CurrentPlayStrip, Rankings (`/rankings`), News (`/news`), Predictions (`/predictions`), Leaderboard (`/leaderboard`), AI Innings Summaries (`/ai-insights`), Match Centre (`/matches/demo`), accessible keyboard-navigable tabs, reduced-motion support, and image credits in `ASSET_CREDITS.md`. |
| **G1 — Multi-Instance WS (Redis Pub/Sub)** | Working | Verified via simulated Redis pub/sub broker (`g1MultiInstance.test.js` 4/4 passed). Live multi-node Redis deployment pending `REDIS_URL`. |
| **G2 — AI Innings Summary (3 highlights)** | Working | Grounded whole-token numeric verifier added (`aiGrounding.test.js`). |
| **Live Gemini API** | Quota blocked locally | `tests/aiLiveGemini.test.js` hit **HTTP 429 (quota exceeded)** on the local key; Ask and Summary safely fall back to `deterministic`, and Moderation fails closed (`503`). |
| **Cloud Deployment** | Pending | `render.yaml`, `railway.json`, and `client/vercel.json` are ready; live URLs pending your hosting account setup. |

---

## Test Commands & Actual Local Results

```bash
npm --prefix server test          # 13/14 files, 70/74 passed (4 failed in aiLiveGemini.test.js due to Gemini HTTP 429 quota)
npm --prefix client test          # 2/2 files, 2/2 passed
npm --prefix client run build     # PASS (315.36 kB JS / 91.24 kB gzip, 48.45 kB CSS / 9.07 kB gzip)
node server/src/scripts/loadTestWs.js ws://127.0.0.1:<port> 50 6500
                                  # 50/50 clients, 6 balls (300 samples), p50=1ms p95=6ms p99=6ms max=7ms, spread=5.72ms, 0 errors
```

---

## AI Usage Log

- **Audit & Gap Fixes (Phase 1–2):** Used an AI coding assistant (Antigravity) to audit `krikbuzz-live/` against M1–M7, G1–G2, and the API/WS contract; identified and fixed substring numeric matching in `askService.js` and added whole-token numeric verification in `summaryService.js`, plus unit tests in `server/tests/aiGrounding.test.js`.
- **Frontend Redesign (Phase 3):** Redesigned the client theme (`tailwind.config.js`, `index.css`, `utils/format.js`), Home hero, sticky `ScoreHeader`, and 5-tab accessible `MatchCentre` into a mobile-first dark-navy layout. Reused existing Wikimedia Commons photographs already licensed and documented in `ASSET_CREDITS.md`.
- **Testing & Docs (Phase 4–5):** Executed the full server suite, client tests, Vite production build, and 50-client WS load test, recording only real measured results and updating `README.md` / `ARCHITECTURE.md`.
- **In-App Runtime AI:** Google Gemini REST provider (`server/src/ai/geminiProvider.js`) powers non-blocking commentary, nuanced chat moderation, "Ask the match" phrasing, and G2 innings summaries — strictly behind deterministic guardrails and whole-token factual checks.

---

## Known Limitations
- **Live Gemini API quota:** Local `GEMINI_API_KEY` returned HTTP `429` (`You exceeded your current quota`). Use an active-quota key (or set `AI_PROVIDER=none` for deterministic-only demos) before evaluation.
- **Live Redis Pub/Sub (G1):** Tested with a simulated broker (`g1MultiInstance.test.js`); live multi-instance deployment requires provisioning `REDIS_URL`.
- **Cloud deployment:** Live HTTPS/WSS URLs are pending account setup steps below.

---

## Bonus Features
- **G1:** Redis Pub/Sub multi-instance WS hub adapter & distributed rate limiter.
- **G2:** Automatic 3-highlight innings summary emitted & persisted on innings end.
- **PWA:** `manifest.json` + offline-capable `sw.js` caching the latest match scorecard.
- **Wicket Alerts:** Opt-in browser notifications for live wickets.
- **Voice Ask AI:** Web Speech API microphone input inside **Ask the Match**.

---

## Manual Production Deployment Steps (Your Accounts Required)

1. **MongoDB Atlas**
   - Create a cluster (M0+ works), create a database user, allow network access (`0.0.0.0/0` or platform egress IPs), and copy the `MONGODB_URI` connection string.
2. **Google Gemini API Key**
   - Generate an API key in Google AI Studio for `GEMINI_API_KEY`.
3. **Always-On Backend (Render Starter or Railway — do NOT use free sleep tier)**
   - Push this `krikbuzz-live/` repo to your GitHub.
   - **Option A — Render:** Create a Blueprint from [render.yaml](./render.yaml) (uses `plan: starter` so it stays awake continuously with WebSockets & simulator active). Set `MONGODB_URI`, `GEMINI_API_KEY`, `CORS_ORIGIN` (your Vercel URL), `ADMIN_EMAIL`, `ADMIN_PASSWORD` (and optional `REDIS_URL`).
   - **Option B — Railway:** Deploy from GitHub using [railway.json](./railway.json) / [server/Dockerfile](./server/Dockerfile) and configure the same env vars (`JWT_SECRET` = strong 64-char random string).
   - Once healthy, run `npm run seed:admin` against the backend environment (one-time) so your admin login works for `/admin`.
   - Verify `https://<backend-domain>/api/health` returns `{"status":"ok"}`.
4. **Frontend (Vercel)**
   - Import the repo in Vercel with **Root Directory** set to `client`.
   - Set environment variables:
     - `VITE_API_BASE_URL=https://<backend-domain>`
     - `VITE_WS_BASE_URL=wss://<backend-domain>`
   - Deploy and copy the resulting `https://<vercel-domain>` back into backend `CORS_ORIGIN`.
5. **Post-Deploy Live Verification**
   - Run `node server/src/scripts/loadTestWs.js wss://<backend-domain> 50 12000`
   - Run `E2E_BASE_URL=https://<vercel-domain> npm --prefix client run test:e2e`
   - Verify real Gemini commentary, chat moderation (`422`), Ask AI, and disconnect/reconnect replay.
   - Update the live URLs at the top of this `README.md`.
