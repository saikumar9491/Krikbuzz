# Krikbuzz Live

Real-time, mobile-first AI-powered cricket match centre built with **React + Vite + Tailwind CSS**, **Node.js + Express + Mongoose**, **native `ws` WebSockets**, **Google Gemini**, and optional **Redis Pub/Sub**.

## What's Implemented

| Requirement | Status | Implementation |
|---|---|---|
| **M1** Auth & Roles (`fan`, `admin`) | Implemented | JWT + bcrypt, public signup always assigns `fan`, `POST /api/matches/:id/simulate` requires `admin` (`401`/`403`) |
| **M2** Live Feed & Scorecard | Implemented | Pure deterministic `scoringEngine.js` (legal-ball-only overs, run rate, extras, wickets, strike rotation, cycle rollover), strictly increasing `seq` persisted on MongoDB |
| **M3** Realtime & Replay | Implemented | Native `ws` hub on `/ws?matchId=<id>&since=<seq>`, single JSON serialization per broadcast, buffered catch-up replay before live events |
| **M4** Predictions & Leaderboard | Implemented | Buckets `0-5`, `6-10`, `11+`, unique index prevents duplicates, locked once over starts, idempotent `10`/`3`/`0` scoring, live leaderboard push |
| **M5** Fan Chat & Moderation | Implemented | Realtime chat, sliding-window rate limit (`5` messages / `10s` → `429`), rule + AI moderation (`422`) |
| **M6** Grounded AI | Implemented | Non-blocking async 1-line commentary per ball (`fallback` + Gemini), grounded `POST /api/matches/:id/ask` that refuses out-of-scope questions |
| **M7** Product Quality | Implemented | Mobile-first dark stadium UI, loading/empty/offline/error states, skip link, ARIA live regions, semantic tabs, focus rings |
| **G1** Multi-Instance WS Scaling | Implemented | Optional Redis Pub/Sub adapter (`REDIS_URL`) + distributed Redis rate limiter |
| **G2** AI Innings Summary | Implemented | 3-highlight summary emitted & persisted when each innings completes |
| **Bonus** | Implemented | PWA (`manifest.json` + offline scorecard `sw.js`), opt-in wicket browser notifications, Web Speech voice input for Ask AI |

## Quick Start (Local Development)

### 1. Environment Variables
```bash
cp .env.example .env
```
Fill in `MONGODB_URI`, `JWT_SECRET`, and (optionally) `GEMINI_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `REDIS_URL`.

### 2. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### 3. Seed Admin Account (Optional, for `/simulate` Controls)
```bash
npm run seed:admin
```

### 4. Run Backend & Frontend
```bash
# Terminal 1 — API + WebSocket + Always-live "demo" simulator (<= 3s/ball)
npm run dev:server

# Terminal 2 — React + Vite client
npm run dev:client
```
Open `http://localhost:5173`. The backend listens on `http://localhost:4000` (`ws://localhost:4000/ws?matchId=demo&since=0`).

### 5. Running 2 Instances with Redis Pub/Sub (G1)
```bash
REDIS_URL=redis://localhost:6379 INSTANCE_ID=api-1 PORT=4001 SIMULATOR_AUTOSTART=true npm --prefix server start
REDIS_URL=redis://localhost:6379 INSTANCE_ID=api-2 PORT=4002 SIMULATOR_AUTOSTART=false npm --prefix server start
```

## Testing & Verification
```bash
# Server unit + Supertest contract + WS replay + 50-client fan-out tests
npm run test:server

# Client unit tests & production build
npm run test:client
npm run build

# Native WebSocket 50-client load test against running server
npm run loadtest:ws

# Playwright E2E tests (requires server + client running)
npm run test:e2e
```

## Deployment
- **Frontend (Vercel):** Set root directory to `client`, configure `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` (using `https://` / `wss://`). [client/vercel.json](./client/vercel.json) handles SPA routing and service worker headers.
- **Backend (Render / Railway):** Use [render.yaml](./render.yaml) or [server/Dockerfile](./server/Dockerfile). Health check path is `/api/health`.

## Walkthrough Quick Reference
- **How reconnect replay works:** See [ARCHITECTURE.md §2.3](./ARCHITECTURE.md#23-gap-free-ordered-reconnect-replay-walkthrough-topic-1) (`buffer` during MongoDB `seq > since` read, drain with dedupe, then switch to `live`).
- **How AI hallucination is prevented:** See [ARCHITECTURE.md §2.4](./ARCHITECTURE.md#24-deterministic-scorecard--grounded-ai-walkthrough-topic-2) (deterministic backend stats, out-of-scope regex guardrails, strict facts-only JSON prompt, deterministic fallback).
- **What breaks first at 100,000 fans:** See [ARCHITECTURE.md §2.7](./ARCHITECTURE.md#27-what-breaks-first-at-100000-fans-walkthrough-topic-3) (single-node WS event loop/egress, reconnect thundering herd on MongoDB, write bursts, per-fan LLM calls).

## Documentation
- [ASSIGNMENT.md](./ASSIGNMENT.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [API_CONTRACT.md](./API_CONTRACT.md)
- [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)
- [PROGRESS.md](./PROGRESS.md)
- [TEST_REPORT.md](./TEST_REPORT.md)
