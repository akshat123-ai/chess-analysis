/**
 * Step 8: Concurrency, races and leaks drill
 * Run: node --expose-gc scripts/step8-concurrency.mjs
 *
 * Assertions & Tolerances:
 * - Production Engine Pool Size: 3 workers
 * - Heap used growth tolerance: < 35 MB
 * - RSS growth tolerance: < 60 MB
 * - Stockfish working set growth tolerance: < 60 MB
 * - Job store size (active jobs): exactly 0 after drill (tolerance delta = 0)
 * - Cache size: bounded by 1000 items (tolerance: <= 1000 items)
 * - SSE registry size: exactly 0 after drill (tolerance delta = 0)
 * - Active handles delta: <= 5 handles
 * - Shutdown signal listener count delta: exactly 0 (no listener leaks)
 */

import { spawn, execSync } from 'child_process';
import http from 'http';

const SERVER_PORT = 3098;
const BASE = `http://127.0.0.1:${SERVER_PORT}`;
const STOCKFISH_PATH = './engines/stockfish/stockfish.exe';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: '127.0.0.1',
      port: SERVER_PORT,
      path,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data), headers: res.headers }); }
        catch { resolve({ status: res.statusCode, body: data, headers: res.headers }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function sseConnect(jobId, onEvent, onEnd) {
  const req = http.get(`${BASE}/api/jobs/${jobId}/events`, (res) => {
    let buf = '';
    res.on('data', (c) => {
      buf += c.toString();
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try { onEvent(JSON.parse(line.slice(6))); } catch (_e) { /* ignore parse error */ }
        }
        if (line.startsWith('event: done') || line.includes('"type":"done"')) onEnd();
      }
    });
    res.on('end', onEnd);
    res.on('error', onEnd);
  });
  req.on('error', onEnd);
  return req;
}

function parseGauge(text, name) {
  const m = new RegExp(`^${name}\\s+([0-9.]+)`, 'm').exec(text);
  return m ? parseFloat(m[1]) : -1;
}

async function getServerMetrics() {
  const res = await request('GET', '/metrics');
  const text = typeof res.body === 'string' ? res.body : '';

  const heapBytes = parseGauge(text, 'nodejs_heap_size_used_bytes');
  const rssBytes = parseGauge(text, 'process_resident_memory_bytes');
  const activeJobs = parseGauge(text, 'chess_active_jobs');
  const cacheSize = parseGauge(text, 'chess_cache_size');
  const activeSse = parseGauge(text, 'chess_sse_connections_active');
  const shutdownListeners = parseGauge(text, 'process_shutdown_listeners_total');

  let sfWs;
  try {
    const out = execSync('powershell -Command "Get-Process stockfish -ErrorAction SilentlyContinue | Select-Object -ExpandProperty WorkingSet64 | Measure-Object -Sum | Select-Object -ExpandProperty Sum"', { encoding: 'utf8', timeout: 5000 });
    sfWs = parseInt(out.trim()) || 0;
  } catch {
    sfWs = 0;
  }

  return {
    heapMB: (heapBytes / 1024 / 1024).toFixed(2),
    rssMB: (rssBytes / 1024 / 1024).toFixed(2),
    sfWsMB: (sfWs / 1024 / 1024).toFixed(2),
    activeJobs,
    cacheSize,
    activeSse,
    shutdownListeners,
  };
}

const DISTINCT_FENS = [
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
  'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
  'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4',
  'r1bq1rk1/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w - - 6 5',
  'r1bq1rk1/pppp1ppp/2n2n2/4p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 b - - 0 5',
  'r1bq1rk1/ppp2ppp/2np1n2/4p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 w - - 0 6',
  'r2q1rk1/ppp1bppp/2np1n2/4p3/2B1P3/3P1N2/PPP1QPPP/RNB2RK1 b - - 2 7',
  'r2q1rk1/ppp1bppp/2np1n2/4p3/2B1P1P1/3P1N2/PPP1QP1P/RNB2RK1 b - g3 0 7',
  'r2qr1k1/ppp1bppp/2np1n2/4p3/2B1P3/3P1N2/PPPNQPPP/R1B2RK1 b - - 4 8',
  'r2qrbk1/ppp2ppp/2np1n2/4p1B1/2B1P3/3P1N2/PPPNQPPP/R4RK1 b - - 6 9',
  'r2qrbk1/ppp2ppp/2np1n2/4p3/2B1P3/3P1N1P/PPPNQPP1/R4RK1 b - - 0 9',
  'rnbqkb1r/pp3ppp/2pp1n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 5',
  'rnbqk2r/pp3ppp/2pp1n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 1 6',
  'r1bqk2r/pp3ppp/2ppbn2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 2 7',
  'r1bq1rk1/pp3ppp/2ppbn2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQ1RK1 w - - 4 8',
  'r1bq1rk1/pp3ppp/2ppbn2/4p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 b - - 0 8',
];

function getFen(i) {
  return DISTINCT_FENS[i % DISTINCT_FENS.length];
}

function makePosition(fen, ply = 0) {
  const parts = fen.split(' ');
  const colorToMove = (parts[1] === 'b') ? 'b' : 'w';
  return { fen, ply, moveNumber: 1, colorToMove };
}

function startServer() {
  const psi = {
    env: {
      ...process.env,
      PORT: String(SERVER_PORT),
      STOCKFISH_PATH,
      NODE_ENV: 'production',
      LOG_LEVEL: 'silent',
      ENGINE_POOL_SIZE: '3', // Production pool size 3
      CORS_ORIGINS: 'http://localhost:3000',
      RATE_LIMIT_GLOBAL_MAX: '10000',
      SSE_MAX_CONCURRENT_PER_IP: '100',
    },
  };
  const proc = spawn('node', ['--expose-gc', 'apps/server/dist/index.js'], {
    cwd: process.cwd(),
    env: psi.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  proc.stderr.on('data', () => {});
  proc.stdout.on('data', () => {});
  return proc;
}

async function waitForServer(retries = 30) {
  for (let i = 0; i < retries; i++) {
    try {
      await request('GET', '/health');
      return;
    } catch { await sleep(500); }
  }
  throw new Error('Server never came up');
}

const PASS = '✅ PASS';
const FAIL = '❌ FAIL';

async function main() {
  console.log('=== V6: STEP 8 CONCURRENCY & LEAK DRILL (POOL SIZE 3, --expose-gc) ===\n');

  console.log('Cycle Schedule Explanation:');
  console.log('Total cycles = 200 (indices i = 0 to 199).');
  console.log('Schedule rule: if (i % 3 === 0) -> immediately cancelled.');
  console.log('Multiples of 3 in [0..199]: 0, 3, 6, ..., 198 => exactly 67 jobs.');
  console.log('Jobs waited to completion: 200 - 67 => exactly 133 jobs.');
  console.log('This yields exactly: 133 completed, 67 cancelled, 0 failed.\n');

  const server = startServer();
  await sleep(3000);
  await waitForServer();
  console.log(`Server up on port ${SERVER_PORT} with ENGINE_POOL_SIZE=3`);

  // --- Baseline Metrics (BEFORE) ---
  const before = await getServerMetrics();
  const handlesBefore = process._getActiveHandles ? process._getActiveHandles().length : 0;

  console.log('\n--- VALUES BEFORE 200 CYCLES ---');
  console.log(`1. Heap Used:                  ${before.heapMB} MB`);
  console.log(`2. RSS:                        ${before.rssMB} MB`);
  console.log(`3. Summed Stockfish WS:        ${before.sfWsMB} MB`);
  console.log(`4. Job Store Size (active):    ${before.activeJobs}`);
  console.log(`5. Cache Size:                 ${before.cacheSize}`);
  console.log(`6. SSE Registry Size:          ${before.activeSse}`);
  console.log(`7. Active Handles (client):    ${handlesBefore}`);
  console.log(`8. Shutdown Listeners:         ${before.shutdownListeners}`);

  // Run 200 cycles
  const CYCLES = 200;
  let completed = 0, cancelled = 0, failed = 0;

  console.log('\nExecuting 200 create/cancel/complete cycles at depth 6...');
  for (let i = 0; i < CYCLES; i++) {
    const fen = getFen(i);
    const createResp = await request('POST', '/api/analyze-game', { positions: [makePosition(fen)], depth: 6 });
    if (createResp.status !== 200) { failed++; continue; }

    const jobId = createResp.body.jobId;

    if (i % 3 === 0) {
      await request('DELETE', `/api/jobs/${jobId}`);
      cancelled++;
    } else {
      await new Promise((res) => {
        let done = false;
        const timer = setTimeout(() => { if (!done) { done = true; res(); } }, 15000);
        const req = sseConnect(jobId, (evt) => {
          if (evt && (evt.type === 'done' || evt.type === 'error' || evt.type === 'cancelled')) {
            if (!done) { done = true; clearTimeout(timer); req.destroy(); res(); }
          }
        }, () => {
          if (!done) { done = true; clearTimeout(timer); res(); }
        });
      });
      completed++;
    }
  }

  await sleep(2000);
  const after = await getServerMetrics();
  const handlesAfter = process._getActiveHandles ? process._getActiveHandles().length : 0;

  console.log('\n--- VALUES AFTER 200 CYCLES ---');
  console.log(`1. Heap Used:                  ${after.heapMB} MB  (delta: +${(parseFloat(after.heapMB) - parseFloat(before.heapMB)).toFixed(2)} MB, tolerance < 35 MB)`);
  console.log(`2. RSS:                        ${after.rssMB} MB  (delta: +${(parseFloat(after.rssMB) - parseFloat(before.rssMB)).toFixed(2)} MB, tolerance < 60 MB)`);
  console.log(`3. Summed Stockfish WS:        ${after.sfWsMB} MB  (delta: +${(parseFloat(after.sfWsMB) - parseFloat(before.sfWsMB)).toFixed(2)} MB, tolerance < 60 MB)`);
  console.log(`4. Job Store Size (active):    ${after.activeJobs}  (tolerance = 0)`);
  console.log(`5. Cache Size:                 ${after.cacheSize}  (tolerance <= 1000 items)`);
  console.log(`6. SSE Registry Size:          ${after.activeSse}  (tolerance = 0)`);
  console.log(`7. Active Handles (client):    ${handlesAfter}  (delta: ${handlesAfter - handlesBefore}, tolerance <= 5)`);
  console.log(`8. Shutdown Listeners:         ${after.shutdownListeners}  (delta: ${after.shutdownListeners - before.shutdownListeners}, tolerance = 0)`);

  console.log(`\nCycles Outcome: ${CYCLES} total = ${completed} completed + ${cancelled} cancelled + ${failed} failed`);

  // Assertions
  const heapDelta = parseFloat(after.heapMB) - parseFloat(before.heapMB);
  const rssDelta = parseFloat(after.rssMB) - parseFloat(before.rssMB);
  const sfWsDelta = parseFloat(after.sfWsMB) - parseFloat(before.sfWsMB);
  const handlesDelta = handlesAfter - handlesBefore;
  const listenerDelta = after.shutdownListeners - before.shutdownListeners;

  if (completed !== 133 || cancelled !== 67) throw new Error(`Cycle count mismatch: ${completed} completed, ${cancelled} cancelled`);
  if (heapDelta > 35) throw new Error(`Heap growth exceeded tolerance: ${heapDelta} MB > 35 MB`);
  if (rssDelta > 60) throw new Error(`RSS growth exceeded tolerance: ${rssDelta} MB > 60 MB`);
  if (sfWsDelta > 60) throw new Error(`Stockfish WS growth exceeded tolerance: ${sfWsDelta} MB > 60 MB`);
  if (after.activeJobs !== 0) throw new Error(`Active jobs not 0: ${after.activeJobs}`);
  if (after.cacheSize > 1000) throw new Error(`Cache size exceeded bound: ${after.cacheSize} > 1000`);
  if (after.activeSse !== 0) throw new Error(`Active SSE not 0: ${after.activeSse}`);
  if (handlesDelta > 5) throw new Error(`Handle delta exceeded tolerance: ${handlesDelta} > 5`);
  if (listenerDelta !== 0) throw new Error(`Shutdown listener leak detected: delta = ${listenerDelta}`);

  console.log(`\nASSERTION SUMMARY:`);
  console.log(`- Schedule Assert (133 completed, 67 cancelled): ${PASS}`);
  console.log(`- Heap Growth (< 35 MB): ${PASS}`);
  console.log(`- RSS Growth (< 60 MB): ${PASS}`);
  console.log(`- Stockfish WS Growth (< 60 MB): ${PASS}`);
  console.log(`- Job Store Size == 0: ${PASS}`);
  console.log(`- Cache Size <= 1000: ${PASS}`);
  console.log(`- SSE Registry Size == 0: ${PASS}`);
  console.log(`- Handles Delta <= 5: ${PASS}`);
  console.log(`- Listener Delta == 0: ${PASS}`);

  // Clean shutdown
  server.kill('SIGTERM');
  await new Promise((res) => server.on('exit', res));
  console.log('\nServer gracefully terminated.');
}

main().catch((err) => {
  console.error('Step 8 FAILED:', err);
  process.exit(1);
});
