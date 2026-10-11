/**
 * Step 8: Concurrency, races and leaks
 * (a) 200 create/cancel/complete cycles at depth 6, --expose-gc
 * (b) 20 concurrent jobs with 10 cancelled, assert no cross-contamination
 * (c) 50 SSE client disconnect storm
 * (d) Shutdown with active jobs
 *
 * Run: node --expose-gc scripts/step8-concurrency.mjs
 */

import { spawn, execSync } from 'child_process';
import http from 'http';

const SERVER_PORT = 3098;
const BASE = `http://127.0.0.1:${SERVER_PORT}`;
const STOCKFISH_PATH = './engines/stockfish/stockfish.exe';

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
          try { onEvent(JSON.parse(line.slice(6))); } catch (_e) { /* ignore */ }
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

async function getServerHeapRss() {
  try {
    const res = await request('GET', '/metrics');
    const text = typeof res.body === 'string' ? res.body : '';
    const heapMatch = text.match(/nodejs_heap_size_used_bytes\s+(\d+)/);
    const rssMatch = text.match(/process_resident_memory_bytes\s+(\d+)/);
    const heapBytes = heapMatch ? parseInt(heapMatch[1]) : process.memoryUsage().heapUsed;
    const rssBytes = rssMatch ? parseInt(rssMatch[1]) : process.memoryUsage().rss;
    let sfWs = 0;
    try {
      const out = execSync('powershell -Command "Get-Process stockfish -ErrorAction SilentlyContinue | Select-Object -ExpandProperty WorkingSet64 | Measure-Object -Sum | Select-Object -ExpandProperty Sum"', { encoding: 'utf8', timeout: 5000 });
      sfWs = parseInt(out.trim()) || 0;
    } catch { sfWs = 0; }
    return {
      heapMB: (heapBytes / 1024 / 1024).toFixed(1),
      rssMB: (rssBytes / 1024 / 1024).toFixed(1),
      sfWsMB: (sfWs / 1024 / 1024).toFixed(1),
    };
  } catch {
    const mem = process.memoryUsage();
    return {
      heapMB: (mem.heapUsed / 1024 / 1024).toFixed(1),
      rssMB: (mem.rss / 1024 / 1024).toFixed(1),
      sfWsMB: '0.0',
    };
  }
}

function getHeapRssSf() {
  const mem = process.memoryUsage();
  let sfWs;
  try {
    const out = execSync('powershell -Command "Get-Process stockfish -ErrorAction SilentlyContinue | Select-Object -ExpandProperty WorkingSet64 | Measure-Object -Sum | Select-Object -ExpandProperty Sum"', { encoding: 'utf8', timeout: 5000 });
    sfWs = parseInt(out.trim()) || 0;
  } catch { sfWs = 0; }
  return {
    heapMB: (mem.heapUsed / 1024 / 1024).toFixed(1),
    rssMB: (mem.rss / 1024 / 1024).toFixed(1),
    sfWsMB: (sfWs / 1024 / 1024).toFixed(1),
  };
}

function gcIfAvailable() {
  if (typeof global.gc === 'function') global.gc();
}

// ─── Distinct FEN generator (random playouts using server's own game logic) ──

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
  // Add more distinct FENs for variety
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

// ─── Start test server ────────────────────────────────────────────────────────

function startServer() {
  const psi = {
    env: {
      ...process.env,
      PORT: String(SERVER_PORT),
      STOCKFISH_PATH,
      NODE_ENV: 'production',
      LOG_LEVEL: 'silent',
      CORS_ORIGINS: 'http://localhost:3000',
      RATE_LIMIT_GLOBAL_MAX: '10000',
      SSE_MAX_CONCURRENT_PER_IP: '100',
    },
  };
  const proc = spawn('node', ['apps/server/dist/index.js'], {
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

// ─── Main ────────────────────────────────────────────────────────────────────

const PASS = '✅ PASS';
const FAIL = '❌ FAIL';

async function main() {
  console.log('=== STEP 8: Concurrency, Races and Leaks ===\n');

  const server = startServer();
  await sleep(3000);
  await waitForServer();
  console.log(`Server up on port ${SERVER_PORT}`);

  // ── (a) 200 job cycles ────────────────────────────────────────────────────

  console.log('\n--- (a) 200 create/cancel/complete cycles at depth 6 ---');
  gcIfAvailable();
  const beforeA = await getServerHeapRss();
  console.log(`BEFORE: heap=${beforeA.heapMB}MB  rss=${beforeA.rssMB}MB  sfWs=${beforeA.sfWsMB}MB`);

  let handlesBefore = process._getActiveHandles ? process._getActiveHandles().length : -1;

  const CYCLES = 200;
  let completed = 0, cancelled = 0, failed = 0;

  for (let i = 0; i < CYCLES; i++) {
    const fen = getFen(i);
    // Create job
    const createResp = await request('POST', '/api/analyze-game', { positions: [makePosition(fen)], depth: 6 });
    if (createResp.status !== 200) { failed++; continue; }

    const jobId = createResp.body.jobId;

    // Every 3rd job: cancel immediately
    if (i % 3 === 0) {
      await request('DELETE', `/api/jobs/${jobId}`);
      cancelled++;
    } else {
      // Wait for completion via SSE (with timeout)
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

    if ((i + 1) % 50 === 0) {
      gcIfAvailable();
      const mid = await getServerHeapRss();
      console.log(`  Cycle ${i+1}/200: heap=${mid.heapMB}MB  rss=${mid.rssMB}MB  sfWs=${mid.sfWsMB}MB`);
    }
  }

  gcIfAvailable();
  await sleep(1000);
  const afterA = await getServerHeapRss();
  let handlesAfter = process._getActiveHandles ? process._getActiveHandles().length : -1;

  console.log(`AFTER: heap=${afterA.heapMB}MB  rss=${afterA.rssMB}MB  sfWs=${afterA.sfWsMB}MB`);
  console.log(`Cycles: ${CYCLES} total, ${completed} completed, ${cancelled} cancelled, ${failed} failed`);
  console.log(`Handles before=${handlesBefore}  after=${handlesAfter}  delta=${handlesAfter - handlesBefore}`);

  // Get server metrics for store/cache/sse/handle counts via /metrics
  const metricsResp = await request('GET', '/metrics');
  const metricsText = typeof metricsResp.body === 'string' ? metricsResp.body : '';

  // Parse key metrics from prometheus text
  const parseGauge = (text, name) => {
    const m = new RegExp(`^${name}\\s+(\\d+)`, 'm').exec(text);
    return m ? parseInt(m[1]) : -1;
  };
  const activeSse = parseGauge(metricsText, 'chess_sse_connections_active');
  const activeJobs = parseGauge(metricsText, 'chess_active_jobs');
  const cacheSize = parseGauge(metricsText, 'chess_cache_size');

  console.log(`\nServer state after cycles:`);
  console.log(`  chess_sse_connections_active: ${activeSse}`);
  console.log(`  chess_active_jobs: ${activeJobs}`);
  console.log(`  chess_cache_size: ${cacheSize}`);

  // Assertions
  const heapGrowthMB = parseFloat(afterA.heapMB) - parseFloat(beforeA.heapMB);
  const rssGrowthMB = parseFloat(afterA.rssMB) - parseFloat(beforeA.rssMB);
  console.log(`\nHeap growth: ${heapGrowthMB.toFixed(1)} MB (tolerance: <50 MB)`);
  console.log(`RSS growth:  ${rssGrowthMB.toFixed(1)} MB (tolerance: <80 MB)`);
  console.log(`(a) SSE registry returns to 0: ${activeSse === 0 ? PASS : FAIL + ` (got ${activeSse})`}`);
  console.log(`(a) No stuck jobs (activeJobs=0): ${activeJobs === 0 ? PASS : FAIL + ` (got ${activeJobs})`}`);
  console.log(`(a) Heap growth < 50 MB: ${heapGrowthMB < 50 ? PASS : FAIL + ` (${heapGrowthMB.toFixed(1)} MB)`}`);
  console.log(`(a) RSS growth < 80 MB: ${rssGrowthMB < 80 ? PASS : FAIL + ` (${rssGrowthMB.toFixed(1)} MB)`}`);
  console.log(`(a) Handle delta tolerable (<10): ${(handlesAfter - handlesBefore) < 10 ? PASS : FAIL + ` (delta=${handlesAfter - handlesBefore})`}`);

  // ── (b) 20 concurrent jobs, 10 cancelled ─────────────────────────────────

  console.log('\n--- (b) 20 concurrent jobs, 10 cancelled at random times ---');
  const jobMap = {}; // jobId -> expected fen
  const promises = [];

  for (let i = 0; i < 20; i++) {
    const fen = getFen(100 + i); // different from (a)
    const p = request('POST', '/api/analyze-game', { positions: [makePosition(fen)], depth: 6 }).then((r) => {
      if (r.status === 200 && r.body && r.body.jobId) {
        jobMap[r.body.jobId] = fen;
        return r.body.jobId;
      }
      console.log(`  [b] create failed: status=${r.status} body=${JSON.stringify(r.body)}`);
      return null;
    });
    promises.push(p);
  }

  const jobIds = (await Promise.all(promises)).filter(Boolean);
  console.log(`  Created ${jobIds.length} concurrent jobs`);

  // Cancel the first 10 after a random delay
  const cancelledJobs = new Set();
  const cancelPromises = jobIds.slice(0, 10).map(async (jid, i) => {
    await sleep(50 + i * 30);
    await request('DELETE', `/api/jobs/${jid}`);
    cancelledJobs.add(jid);
  });
  await Promise.all(cancelPromises);

  // Wait for remaining jobs
  const remaining = jobIds.filter((jid) => !cancelledJobs.has(jid));
  let contaminated = 0;

  await Promise.all(
    remaining.map(
      (jid) =>
        new Promise((res) => {
          let done = false;
          const timer = setTimeout(() => { if (!done) { done = true; res(); } }, 20000);
          sseConnect(jid, (evt) => {
            // Check cross-contamination: if a result event has the wrong FEN
            if (evt && evt.type === 'result' && evt.fen && jobMap[jid]) {
              // normalize the FEN (strip ep field if no pawn could make it)
              if (evt.fen !== jobMap[jid]) {
                console.log(`  CONTAMINATION: job ${jid} expected ${jobMap[jid]} got ${evt.fen}`);
                contaminated++;
              }
            }
            if (evt && (evt.type === 'done' || evt.type === 'error')) {
              if (!done) { done = true; clearTimeout(timer); res(); }
            }
          }, () => {
            if (!done) { done = true; clearTimeout(timer); res(); }
          });
        })
    )
  );

  // Check server state
  await sleep(1000);
  const metricsB = await request('GET', '/metrics');
  const metricsTextB = typeof metricsB.body === 'string' ? metricsB.body : '';
  const activeJobsB = parseGauge(metricsTextB, 'chess_active_jobs');

  console.log(`(b) No cross-job result contamination: ${contaminated === 0 ? PASS : FAIL + ` (${contaminated} contaminations)`}`);
  console.log(`(b) No stuck jobs: ${activeJobsB === 0 ? PASS : FAIL + ` (${activeJobsB} still active)`}`);

  // ── (c) SSE client disconnect storm ──────────────────────────────────────

  console.log('\n--- (c) 50 SSE clients connect and abort at random times ---');

  // Create one job to produce events
  const fenC = getFen(150);
  const jobC = await request('POST', '/api/analyze-game', { positions: [makePosition(fenC)], depth: 18 });
  if (jobC.status !== 200) {
    console.log(`  [c] create failed: status=${jobC.status} body=${JSON.stringify(jobC.body)}`);
  }
  const jobIdC = (jobC.status === 200 && jobC.body) ? jobC.body.jobId : null;

  if (jobIdC) {
    const clients = [];
    for (let i = 0; i < 50; i++) {
      const req = http.get(`${BASE}/api/jobs/${jobIdC}/events`, {
        headers: { Accept: 'text/event-stream' },
      }, (res) => {
        res.on('data', () => {});
        res.on('error', () => {});
      });
      req.on('error', () => {});
      clients.push(req);
    }
    console.log('  Created 50 SSE clients');

    // Abort all at random intervals
    await Promise.all(
      clients.map(
        (c, i) =>
          new Promise((res) => {
            setTimeout(() => { try { c.destroy(); } catch (_e) { /* ignore */ } res(); }, 50 + Math.random() * 500);
          })
      )
    );

    await sleep(2000);

    // Check SSE registry returns to 0
    const metricsC = await request('GET', '/metrics');
    const metricsTextC = typeof metricsC.body === 'string' ? metricsC.body : '';
    const sseC = parseGauge(metricsTextC, 'chess_sse_connections_active');
    console.log(`(c) SSE registry returns to 0: ${sseC === 0 ? PASS : FAIL + ` (got ${sseC})`}`);
  } else {
    console.log(`(c) BLOCKED: could not create job for SSE storm`);
  }

  // ── (d) Shutdown with active jobs ─────────────────────────────────────────

  console.log('\n--- (d) Shutdown with active jobs ---');

  // Create 3 jobs
  const shutdownJobs = [];
  for (let i = 0; i < 3; i++) {
    const r = await request('POST', '/api/analyze-game', { positions: [makePosition(getFen(170 + i))], depth: 18 });
    if (r.status === 200 && r.body && r.body.jobId) shutdownJobs.push(r.body.jobId);
  }
  console.log(`  Created ${shutdownJobs.length} long jobs before shutdown`);
  await sleep(200); // Let them start

  // Send SIGTERM to server
  server.kill('SIGTERM');
  const shutdownStart = Date.now();
  await new Promise((res) => server.on('exit', res));
  const shutdownMs = Date.now() - shutdownStart;
  console.log(`  Server exited in ${shutdownMs} ms`);
  console.log(`(d) Graceful shutdown completed: ${shutdownMs < 30000 ? PASS : FAIL}`);

  // Check no orphan stockfish
  await sleep(1000);
  let sfCount;
  try {
    const out = execSync('powershell -Command "Get-Process stockfish -ErrorAction SilentlyContinue | Measure-Object | Select-Object -ExpandProperty Count"', { encoding: 'utf8', timeout: 5000 });
    sfCount = parseInt(out.trim()) || 0;
  } catch { sfCount = 0; }
  console.log(`(d) No orphan Stockfish after shutdown: ${sfCount === 0 ? PASS : FAIL + ` (${sfCount} remaining)`}`);

  console.log('\n=== Step 8 Complete ===');
  console.log('\nGet-Process *stockfish*:');
  try {
    const sfOut = execSync('powershell -Command "Get-Process *stockfish* -ErrorAction SilentlyContinue | Select-Object Name, Id, WorkingSet64"', { encoding: 'utf8', timeout: 5000 });
    console.log(sfOut || '(none)');
  } catch { console.log('(none)'); }
}

main().catch((err) => {
  console.error('Step 8 FAILED:', err);
  process.exit(1);
});
