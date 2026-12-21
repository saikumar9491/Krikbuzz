# Krikbuzz Live — Test Report

All results below reflect **actual executed commands** on Node `v22.20.0` (Windows).

| Suite | Command | Status | Actual Result |
|---|---|---|---|
| Server Unit & Integration (Vitest + Supertest + `mongodb-memory-server`) | `npm --prefix server test` | **PASS** | `9/9` active files passed (`1` live Gemini suite skipped — no `GEMINI_API_KEY`), **`52/52` tests passed** in `35.69s` |
| Live Google Gemini Provider Integration | `tests/aiLiveGemini.test.js` | **SKIPPED** | Skipped cleanly because `GEMINI_API_KEY` is not configured locally |
| Client Unit Tests (Vitest + React Testing Library) | `npm --prefix client test` | **PASS** | `2/2` test files passed, **`2/2` tests passed** (`ScoreHeader.test.jsx` + `FanChatPanel.test.jsx`, `6.40s`) |
| Client Production Build (Vite) | `npm --prefix client run build` | **PASS** | Built cleanly in `8.55s` (`1611` modules; JS `269.04 kB` / gzip `80.15 kB`, CSS `28.03 kB` / gzip `5.90 kB`) |
| Standalone 50-Client WS Load Script | `node server/src/scripts/loadTestWs.js ws://127.0.0.1:4000 50 10000` | **PASS** | `50/50` clients, `4` live balls (`seq 426–429`), `200` samples, `0` incomplete/duplicates/order/socket errors, **latency `p50=2ms`, `p95=3ms`, `p99=4ms`, `max=4ms`**, **max spread `3.45 ms`** (`3.45`, `2.41`, `2.03`, `2.63 ms`) |
| E2E Browser Tests (Playwright Chromium) | `npm --prefix client run test:e2e` | **PASS** | **`5/5` passed** in `7.0s` against live `localhost:5173` + `4000` (landing→match centre, Ask AI live reply, mobile 5 tabs, **zero horizontal overflow at `320px`, `375px`, `390px`, `768px`, `1024px`, `1440px`**, login/signup/admin-guard/404) |

## Verified Server Test Coverage (`52/52` passing, `1` live-key suite skipped)

0. `tests/aiPhase7.test.js` (**5/5** — `1494ms`)
   - Commentary fact validator rejects hallucinated shot directions (`extra cover`) and ungrounded numbers (`52`) while accepting facts-only lines
   - Post-restart pending commentary job recovery re-enqueues fallback ball `seq 1`, persists AI commentary, and broadcasts `type: "commentary"` referencing `seq 1`
   - All 12 deterministic match stat intents verified from MongoDB (score, top scorer, batter stats, leading wicket-taker, CRR, RRR, boundaries/sixes, over-by-over, last wicket, recent delivery, highest-scoring over, match result)
   - Unavailable data and malicious prompt injections return exact `"I don't have enough match data to answer that question."`
   - Hallucinated AI numbers (`999`) and unknown player names (`S. Tendulkar`) are rejected and replaced with verified deterministic facts
   - Separate `tests/aiLiveGemini.test.js` skips cleanly when `GEMINI_API_KEY` is absent

0. `tests/chat.test.js` (**7/7** — `3120ms`)
   - Authentication (`401`) and empty/oversized message validation (`400`)
   - Persists clean messages, returns history (`GET /api/matches/:id/chat`), broadcasts `type: "chat"` over WS
   - Blocks **English, Hindi/Hinglish, and Telugu** abuse (`422`) without persisting or broadcasting
   - Prompt-injection delimiter neutralization + structured `{ allowed, category, reason }` AI rejection (`422`)
   - **Fail-closed safety:** moderation timeout or invalid non-JSON AI output returns `503` without publishing
   - Sliding-window rate limit (`5` / `10s`, 6th → `429` with `Retry-After`)
   - XSS payload stored as plain text; React `FanChatPanel.test.jsx` confirms zero HTML/script injection

0. `tests/predictions.test.js` (**5/5** — `7509ms`)
   - Unauthorized requests (`401`) and invalid buckets (`400`) rejected
   - 5 concurrent duplicate submissions → single `201` + four `409`s; locks immediately after illegal first delivery (**wide**); upcoming over remains open
   - Exact (`10`), adjacent (`3`), non-adjacent (`0`) scoring including extras (wide + no-ball + runs = `12`, bucket `'11+'`); repeated settlement is strictly idempotent (`alreadySettled: true`)
   - **Incomplete over policy verified:** chase victory on ball 1 of innings 2 over 1 voids prediction (`status: "void"`, `0` points); match-cycle rollover allows fresh over 1 prediction in cycle 2
   - Broadcasts `prediction_locked`, `prediction_open`, `prediction_result`, and `leaderboard` WS events

0. `tests/wsReplay.test.js` (**5/5** — `2677ms`)
   - Rejects invalid `matchId` and `since` params (`bad!id`, `abc`, `-5`) with close code `1008`
   - Isolates match-specific subscriptions (`demo` vs `match-b`)
   - Buffers, sorts, deduplicates, and flushes live events generated **during** replay in strict order
   - Recovers cleanly across full HTTP + WebSocket server restart (`since=2` → `[3, 4, 5]`)
   - Delivers live balls with `broadcastAt` metadata to 50 simultaneous clients within 1 second

0. `tests/auth.test.js` (**6/6** — `3004ms`)
   - Signup always assigns `fan`, normalizes email, hashes password with bcrypt, and never exposes `passwordHash`
   - Duplicate normalized email returns `409`; invalid inputs return `400` (`VALIDATION_ERROR`)
   - Login succeeds with valid credentials (`200`) and rejects wrong password / unknown email (`401`)
   - Protected routes reject missing, malformed, forged-signature, and **expired** JWT tokens (`401`)
   - Public signup with `role: "admin"` stays `fan`; `fan` calling `/simulate` returns `403`; seeded `admin` returns `200`
   - Direct MongoDB unique compound index enforcement verified on `Ball` (`{ matchId, seq }`) and `Prediction` (`{ userId, matchId, cycleNumber, innings, over }`) throwing `11000`
1. `tests/scoringEngine.test.js` (**11/11** — `30ms`)
   - Legal-ball-only overs formatting (`formatOvers`), run rate, wides & no-balls, strike rotation & bowler rotation, `runOut` excluded from bowler wickets, innings transition & match cycle rollover preserving `lastSeq`, **120-legal-ball T20 innings end with extras**, **10-wicket innings end**, **batter runs/balls faced across wides**, prediction bucket mapping (`0-5`, `6-10`, `11+`), and `10`/`3`/`0` scoring
1b. `tests/simulatorRecovery.test.js` (**3/3** — `2399ms`)
   - Persistent restart recovery (`sim1` stops → fresh `sim2` continues from `lastSeq + 1`)
   - Serialized concurrent `stepBall` calls produce exact `[1..8]` with zero gaps/duplicates
   - `OverSummary` total runs accurately include extras (1 wide + 6 singles = `7` runs, bucket `6-10`)
2. `tests/api.test.js` (**9/9** — `5946ms`)
   - `GET /api/health` returns exact `{"status":"ok"}`
   - **M1**: signup ignores client-supplied `role: "admin"` → assigns `"fan"`; `/simulate` returns `401` unauthenticated, `403` for `fan`, `200` for `admin`
   - **M2**: strictly increasing `seq`, legal-ball-only overs, `GET /api/matches/:id/balls?since=<seq>`
   - **M3**: WebSocket reconnect replay returns missed balls in exact order before live balls with zero duplicates
   - **M3**: **50 concurrent WebSocket clients** receive every live ball within 1 second (`495ms` total test runtime)
   - **M4**: 5 concurrent duplicate predictions → exactly one `201` + four `409`s; invalid bucket → `400`; started over locked → `409`; settlement awards `10` exact / `3` adjacent
   - **M5**: abusive message blocked with `422`; 5 clean messages succeed (`201`); 6th message within 10s returns `429` with `Retry-After`
   - **M6b**: `POST /api/matches/:id/ask` answers top scorer accurately from stored data and refuses out-of-scope weather/crowd questions
   - **M6a + G2**: completes innings 1 (18 legal balls), transitions to innings 2 with exact target `46`, persists and broadcasts `innings_summary` with 3 highlights
3. `tests/aiNonBlocking.test.js` (**1/1** — `1892ms`)
   - Mocked slow AI (`250ms` delay) does **not** block `stepBall` (`< 180ms`) or WebSocket ball delivery; `type: "commentary"` update arrives asynchronously afterwards and persists on the `Ball` document

## Bugs Found & Fixed During Verification
1. `server/src/config/db.js`: `ensureIndexes` iterated over `models/index.js` exports including constant arrays (`USER_ROLES`, `PREDICTION_BUCKETS`), throwing `model.init is not a function`. Fixed by filtering `typeof m?.init === 'function'`.
2. `server/tests/api.test.js`: M5 test sent an abusive message (`422`) and 5 clean messages from the same user within 10s, triggering `429` on the 5th clean message because the rate limiter intentionally runs *before* AI moderation to protect LLM quota from spam. Updated the test to send the abusive check from a second user.

## Security & Hygiene Notes
- `helmet`, explicit CORS allowlist, `64kb` JSON body limit, bcrypt password hashing, JWT verification, server-side RBAC (`fan`/`admin`), Zod input validation, and MongoDB unique compound indexes are active.
- No `.env` files, secrets, API keys, or `node_modules` are tracked by Git (enforced via `.gitignore`).
- Live Gemini API key and MongoDB Atlas URI must be supplied in deployment/local `.env`; the codebase falls back cleanly to deterministic commentary, rule-based moderation, and grounded deterministic Q&A when `GEMINI_API_KEY` is omitted.
- **Note on `npm audit`**: `npm install` reported transitive vulnerabilities inside dev/test dependencies (not runtime secrets); avoid `npm audit fix --force` blindly without checking major version breaks.
