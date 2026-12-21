import { WebSocket } from 'ws';

/**
 * Native WebSocket load test verifying M3:
 * 50 concurrent clients connected to /ws?matchId=demo receive every live ball
 * within 1 second (1000ms) with strictly increasing seq and zero duplicates.
 *
 * Usage:
 *   node server/src/scripts/loadTestWs.js [wsBaseUrl] [clients] [durationMs]
 */
const wsBase = process.argv[2] || process.env.WS_URL || 'ws://localhost:4000';
const clientCount = Number.parseInt(process.argv[3] || '50', 10);
const waitMs = Number.parseInt(process.argv[4] || '12000', 10);
const matchId = process.env.MATCH_ID || 'demo';

async function run() {
  const httpBase = wsBase.replace(/^ws:/, 'http:').replace(/^wss:/, 'https:');
  let startSeq = 0;
  try {
    const res = await fetch(`${httpBase}/api/matches/${encodeURIComponent(matchId)}`);
    if (res.ok) {
      const data = await res.json();
      startSeq = data?.match?.lastSeq || 0;
    }
  } catch {
    startSeq = 0;
  }

  console.log(`Connecting ${clientCount} WebSocket clients to ${wsBase}/ws?matchId=${matchId}&since=${startSeq}...`);

  const ballArrivals = new Map(); // seq -> [timestamps]
  const clientStates = [];
  const openPromises = [];

  for (let i = 0; i < clientCount; i += 1) {
    const ws = new WebSocket(`${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${startSeq}`);
    const state = { id: i, seqs: [], duplicates: 0, orderErrors: 0, errors: 0 };
    clientStates.push(state);

    openPromises.push(
      new Promise((resolve, reject) => {
        ws.once('open', resolve);
        ws.once('error', reject);
      })
    );

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball' && Number.isInteger(msg.seq)) {
          const now = performance.now();
          const prev = state.seqs[state.seqs.length - 1];
          if (prev !== undefined) {
            if (msg.seq === prev) state.duplicates += 1;
            else if (msg.seq < prev) state.orderErrors += 1;
          }
          state.seqs.push(msg.seq);

          if (!ballArrivals.has(msg.seq)) ballArrivals.set(msg.seq, []);
          ballArrivals.get(msg.seq).push(now);
        }
      } catch {
        state.errors += 1;
      }
    });

    ws.on('error', () => {
      state.errors += 1;
    });
  }

  await Promise.all(openPromises);
  console.log(`All ${clientCount} clients connected. Observing live balls for ${waitMs}ms...`);

  await new Promise((r) => setTimeout(r, waitMs));

  const spreads = [];
  let incompleteBalls = 0;

  for (const [seq, times] of ballArrivals.entries()) {
    if (times.length < clientCount) {
      incompleteBalls += 1;
      console.warn(`seq ${seq}: received by ${times.length}/${clientCount} clients`);
      continue;
    }
    const min = Math.min(...times);
    const max = Math.max(...times);
    spreads.push({ seq, spreadMs: Number((max - min).toFixed(2)) });
  }

  const maxSpread = spreads.length ? Math.max(...spreads.map((s) => s.spreadMs)) : 0;
  const totalDuplicates = clientStates.reduce((a, c) => a + c.duplicates, 0);
  const totalOrderErrors = clientStates.reduce((a, c) => a + c.orderErrors, 0);
  const totalErrors = clientStates.reduce((a, c) => a + c.errors, 0);

  console.log('\n--- Load Test Summary ---');
  console.log(`Clients: ${clientCount}`);
  console.log(`Balls observed: ${ballArrivals.size}`);
  console.log(`Incomplete broadcasts: ${incompleteBalls}`);
  console.log(`Max fan-out spread across all ${clientCount} clients: ${maxSpread} ms`);
  console.log(`Duplicates: ${totalDuplicates}, Order errors: ${totalOrderErrors}, Socket errors: ${totalErrors}`);
  console.log(`Spread per ball:`, spreads);

  const passed =
    ballArrivals.size > 0 &&
    incompleteBalls === 0 &&
    maxSpread <= 1000 &&
    totalDuplicates === 0 &&
    totalOrderErrors === 0 &&
    totalErrors === 0;

  process.exit(passed ? 0 : 1);
}

run().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
