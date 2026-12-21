import { WebSocket } from 'ws';

/**
 * Native WebSocket load test verifying M3 / Phase 4:
 * 50 concurrent clients connected to /ws?matchId=demo receive every live ball
 * within 1 second (1000ms) with strictly increasing seq and zero duplicates.
 * Reports REAL measured p50, p95, p99, and max broadcast-to-receipt latencies.
 *
 * Usage:
 *   node server/src/scripts/loadTestWs.js [wsBaseUrl] [clients] [durationMs]
 */
const wsBase = process.argv[2] || process.env.WS_URL || 'ws://localhost:4000';
const clientCount = Number.parseInt(process.argv[3] || '50', 10);
const waitMs = Number.parseInt(process.argv[4] || '10000', 10);
const matchId = process.env.MATCH_ID || 'demo';

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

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

  const ballArrivals = new Map(); // seq -> [latenciesFromBroadcastMs]
  const ballSpreads = new Map(); // seq -> [perfNowTimestamps]
  const allLatencies = [];
  const clientStates = [];
  const openPromises = [];
  const sockets = [];

  for (let i = 0; i < clientCount; i += 1) {
    const ws = new WebSocket(`${wsBase}/ws?matchId=${encodeURIComponent(matchId)}&since=${startSeq}`);
    sockets.push(ws);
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
        if (msg.type === 'ball' && Number.isInteger(msg.seq) && !msg.replayed) {
          const receivedWall = Date.now();
          const receivedPerf = performance.now();
          const prev = state.seqs[state.seqs.length - 1];
          if (prev !== undefined) {
            if (msg.seq === prev) state.duplicates += 1;
            else if (msg.seq < prev) state.orderErrors += 1;
          }
          state.seqs.push(msg.seq);

          if (typeof msg.broadcastAt === 'number') {
            const lat = Math.max(0, receivedWall - msg.broadcastAt);
            allLatencies.push(lat);
            if (!ballArrivals.has(msg.seq)) ballArrivals.set(msg.seq, []);
            ballArrivals.get(msg.seq).push(lat);
          }

          if (!ballSpreads.has(msg.seq)) ballSpreads.set(msg.seq, []);
          ballSpreads.get(msg.seq).push(receivedPerf);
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

  for (const ws of sockets) {
    try {
      ws.close();
    } catch {
      // noop
    }
  }

  const spreads = [];
  let incompleteBalls = 0;

  for (const [seq, times] of ballSpreads.entries()) {
    if (times.length < clientCount) {
      incompleteBalls += 1;
      console.warn(`seq ${seq}: received by ${times.length}/${clientCount} clients`);
      continue;
    }
    spreads.push({
      seq,
      spreadMs: Number((Math.max(...times) - Math.min(...times)).toFixed(2))
    });
  }

  const sortedLatencies = [...allLatencies].sort((a, b) => a - b);
  const p50 = percentile(sortedLatencies, 50);
  const p95 = percentile(sortedLatencies, 95);
  const p99 = percentile(sortedLatencies, 99);
  const maxLatency = sortedLatencies.length ? Number(sortedLatencies[sortedLatencies.length - 1].toFixed(2)) : 0;
  const maxSpread = spreads.length ? Math.max(...spreads.map((s) => s.spreadMs)) : 0;
  const totalDuplicates = clientStates.reduce((a, c) => a + c.duplicates, 0);
  const totalOrderErrors = clientStates.reduce((a, c) => a + c.orderErrors, 0);
  const totalErrors = clientStates.reduce((a, c) => a + c.errors, 0);

  console.log('\n--- Load Test Summary ---');
  console.log(`Clients: ${clientCount}`);
  console.log(`Balls observed: ${ballSpreads.size}`);
  console.log(`Samples measured: ${sortedLatencies.length}`);
  console.log(`Incomplete broadcasts: ${incompleteBalls}`);
  console.log(`Latency (broadcast->receipt): p50=${p50}ms  p95=${p95}ms  p99=${p99}ms  max=${maxLatency}ms`);
  console.log(`Max fan-out spread across all ${clientCount} clients: ${maxSpread}ms`);
  console.log(`Duplicates: ${totalDuplicates}, Order errors: ${totalOrderErrors}, Socket errors: ${totalErrors}`);
  console.log('Spread per ball:', spreads);

  const passed =
    ballSpreads.size > 0 &&
    incompleteBalls === 0 &&
    maxLatency <= 1000 &&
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
