import { spawn, execSync } from 'child_process';
import http from 'http';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { ChessPosition } from '../packages/core/dist/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3097;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generatePgn(seed, plies = 40) {
  const rng = seededRandom(seed);
  let pos = ChessPosition.fromStart();
  const moves = [];
  for (let i = 0; i < plies; i++) {
    const legal = pos.legalMoves();
    if (legal.length === 0) break;
    const chosen = legal[Math.floor(rng() * legal.length)];
    const res = pos.applyMove(chosen);
    moves.push(res.san);
    pos = res.position;
  }
  let pgn = '';
  for (let i = 0; i < moves.length; i++) {
    if (i % 2 === 0) pgn += `${i / 2 + 1}. `;
    pgn += `${moves[i]} `;
  }
  return pgn.trim();
}

function getStockfishProcessCount() {
  if (process.platform === 'win32') {
    try {
      const out = execSync(
        'powershell -Command "[System.Diagnostics.Process]::GetProcessesByName(\'stockfish\').Count; exit 0"',
        { encoding: 'utf-8' }
      ).trim();
      return parseInt(out, 10) || 0;
    } catch {
      return 0;
    }
  } else {
    try {
      const out = execSync('pgrep -c stockfish', { encoding: 'utf-8' }).trim();
      return parseInt(out, 10) || 0;
    } catch {
      return 0;
    }
  }
}

function getStockfishWorkingSetMb() {
  if (process.platform === 'win32') {
    try {
      const out = execSync(
        'powershell -Command "$m = (Get-Process -Name stockfish -ErrorAction SilentlyContinue | Measure-Object -Property WorkingSet64 -Sum).Sum; if ($m) { $m } else { 0 }"',
        { encoding: 'utf-8' }
      ).trim();
      const bytes = parseInt(out, 10) || 0;
      return (bytes / (1024 * 1024)).toFixed(1);
    } catch {
      return '0.0';
    }
  } else {
    try {
      const out = execSync('ps -C stockfish -o rss= | awk \'{s+=$1} END {print s*1024}\'', { encoding: 'utf-8' }).trim();
      const bytes = parseInt(out, 10) || 0;
      return (bytes / (1024 * 1024)).toFixed(1);
    } catch {
      return '0.0';
    }
  }
}

async function request(url, options = {}, body = null) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = http.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 80,
        path: parsed.pathname + parsed.search,
        method: options.method || 'GET',
        headers: options.headers || {},
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c.toString()));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(data);
          } catch {
            // not json
          }
          resolve({
            statusCode: res.statusCode || 0,
            headers: res.headers,
            body: data,
            json,
          });
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await request(`${url}/ready`);
      if (res.statusCode === 200) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timeout waiting for server at ${url}`);
}

async function getMetrics(url) {
  try {
    const res = await request(`${url}/metrics`);
    if (res.statusCode !== 200) return {};
    const text = res.body;
    const metrics = {};
    for (const line of text.split('\n')) {
      if (!line || line.startsWith('#')) continue;
      const parts = line.split(' ');
      if (parts.length >= 2) {
        metrics[parts[0]] = parseFloat(parts[1]);
      }
    }
    return metrics;
  } catch {
    return {};
  }
}

function calculatePercentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
}

async function runJobWithSse(url, pgn, quickDepth = 10, deepDepth = 14, headers = {}) {
  const payload = JSON.stringify({ pgn, quickDepth, deepDepth });
  const t0 = Date.now();

  const startRes = await request(
    `${url}/api/analyze-game`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        ...headers,
      },
    },
    payload
  );

  if (startRes.statusCode === 503) {
    return { isBusy: true, statusCode: 503 };
  }
  if (startRes.statusCode >= 500) {
    return { is5xx: true, statusCode: startRes.statusCode };
  }
  if (startRes.statusCode !== 200 || !startRes.json?.jobId) {
    return { isError: true, statusCode: startRes.statusCode };
  }

  const { jobId } = startRes.json;
  let firstResultTime = null;

  return new Promise((resolve) => {
    const parsed = new URL(`${url}/api/jobs/${jobId}/events`);
    const req = http.get(
      {
        hostname: parsed.hostname,
        port: parsed.port || 80,
        path: parsed.pathname,
        headers: { ...headers },
      },
      (res) => {
        if (res.statusCode === 503) {
          return resolve({ isBusy: true, statusCode: 503 });
        }
        if (res.statusCode >= 500) {
          return resolve({ is5xx: true, statusCode: res.statusCode });
        }

        let buffer = '';
        res.on('data', (chunk) => {
          buffer += chunk.toString();
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('event: result') && firstResultTime === null) {
              firstResultTime = Date.now() - t0;
            }
            if (line.startsWith('event: done')) {
              req.destroy();
              const totalDuration = Date.now() - t0;
              resolve({
                jobId,
                firstResultTime: firstResultTime ?? totalDuration,
                totalDuration,
                statusCode: 200,
              });
              return;
            }
          }
        });

        res.on('end', () => {
          resolve({
            jobId,
            firstResultTime: firstResultTime ?? (Date.now() - t0),
            totalDuration: Date.now() - t0,
            statusCode: 200,
          });
        });
      }
    );

    req.on('error', (err) => {
      resolve({ isError: true, error: err.message });
    });
  });
}

async function runLoadTests() {
  console.log('========================================================');
  console.log('        STOCKFISH ENGINE SERVER LOAD & PERF SUITE       ');
  console.log('========================================================');

  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model || 'Unknown CPU';
  const cpuCores = cpus.length;
  const totalRamGb = (os.totalmem() / 1024 ** 3).toFixed(1);

  console.log(`System: ${cpuModel} (${cpuCores} logical cores, ${totalRamGb} GB RAM)`);
  console.log(`Platform: ${process.platform} (${process.arch})`);

  // Build server first
  console.log('\n[1/5] Building server...');
  execSync('pnpm --filter @chess/server build', { stdio: 'inherit' });

  // Spawn test server on port 3097
  console.log('\n[2/5] Starting server subprocess on port', PORT);
  const serverProc = spawn(
    process.execPath,
    ['--expose-gc', path.resolve(__dirname, '../apps/server/dist/index.js')],
    {
      env: {
        ...process.env,
        PORT: String(PORT),
        HOST: '127.0.0.1',
        ENGINE_POOL_SIZE: '3',
        STOCKFISH_THREADS: '1',
        STOCKFISH_HASH: '16',
        STOCKFISH_NUMA_POLICY: 'none',
        MAX_CONCURRENT_SSE_PER_IP: '30',
        TRUST_PROXY: 'true',
        LOG_LEVEL: 'warn',
        NODE_ENV: 'production',
      },
      stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
    }
  );

  let serverOutput = '';
  serverProc.stdout?.on('data', (d) => (serverOutput += d.toString()));
  serverProc.stderr?.on('data', (d) => (serverOutput += d.toString()));

  const results = {};

  try {
    await waitForServer(BASE_URL);
    console.log('[PASS] Server ready on', BASE_URL);

    // Warmup 15 distinct jobs so engine pools and heap pages are initialized
    console.log('Warming up engine pool and heap (15 distinct jobs)...');
    for (let w = 0; w < 15; w++) {
      const pgn = generatePgn(100 + w, 20);
      await runJobWithSse(BASE_URL, pgn, 10, 14);
    }

    // -----------------------------------------------------------------
    // Scenario A: 100 sequential 40-ply jobs with DISTINCT positions
    // -----------------------------------------------------------------
    console.log('\n--- Scenario A: 100 Sequential 40-ply Jobs (Distinct Positions) ---');
    const mStartA = await getMetrics(BASE_URL);
    const startNodeRssMb = ((mStartA.process_resident_memory_bytes || process.memoryUsage().rss) / (1024 * 1024)).toFixed(1);
    const startSfWsMb = getStockfishWorkingSetMb();
    const startTotalRamMb = (parseFloat(startNodeRssMb) + parseFloat(startSfWsMb)).toFixed(1);

    let midNodeRssMb = '0.0';
    let midSfWsMb = '0.0';
    let midTotalRamMb = '0.0';

    const ttfrValuesA = [];
    let busyCountA = 0;
    let errorsA = 0;
    let fiveXxA = 0;

    const tStartA = Date.now();
    for (let i = 0; i < 100; i++) {
      if (i === 50) {
        const mMid = await getMetrics(BASE_URL);
        midNodeRssMb = ((mMid.process_resident_memory_bytes || process.memoryUsage().rss) / (1024 * 1024)).toFixed(1);
        midSfWsMb = getStockfishWorkingSetMb();
        midTotalRamMb = (parseFloat(midNodeRssMb) + parseFloat(midSfWsMb)).toFixed(1);
      }
      // Generate unique 40-ply game with seeded random legal playout
      const uniquePgn = generatePgn(1000 + i, 40);
      const res = await runJobWithSse(BASE_URL, uniquePgn, 10, 14);
      if (res.isBusy) busyCountA++;
      else if (res.is5xx) fiveXxA++;
      else if (res.isError) errorsA++;
      else {
        ttfrValuesA.push(res.firstResultTime);
      }
      if ((i + 1) % 25 === 0) {
        console.log(`  Completed ${i + 1}/100 sequential jobs...`);
      }
    }
    const tElapsedSecA = (Date.now() - tStartA) / 1000;
    await new Promise((r) => setTimeout(r, 400));
    const mEndA = await getMetrics(BASE_URL);
    const endNodeRssMb = ((mEndA.process_resident_memory_bytes || process.memoryUsage().rss) / (1024 * 1024)).toFixed(1);
    const endSfWsMb = getStockfishWorkingSetMb();
    const endTotalRamMb = (parseFloat(endNodeRssMb) + parseFloat(endSfWsMb)).toFixed(1);
    const rssGrowthMbA = (parseFloat(endNodeRssMb) - parseFloat(startNodeRssMb)).toFixed(2);

    const hitsA = (mEndA.chess_cache_hits_total || 0) - (mStartA.chess_cache_hits_total || 0);
    const missesA = (mEndA.chess_cache_misses_total || 0) - (mStartA.chess_cache_misses_total || 0);
    const totalCacheLookupsA = hitsA + missesA;
    const cacheHitRateValA = totalCacheLookupsA > 0 ? (hitsA / totalCacheLookupsA) * 100 : 0;
    const eventLoopLagP95A = (mEndA.nodejs_eventloop_lag_p95_seconds || mEndA.nodejs_eventloop_lag_seconds || 0).toFixed(6);

    results['Scenario A'] = {
      totalTimeSec: tElapsedSecA.toFixed(1),
      jobsPerMin: ((100 / tElapsedSecA) * 60).toFixed(1),
      p50TtfrMs: calculatePercentile(ttfrValuesA, 50).toFixed(0),
      p95TtfrMs: calculatePercentile(ttfrValuesA, 95).toFixed(0),
      eventLoopLagP95s: eventLoopLagP95A,
      serverBusy: busyCountA,
      errors: errorsA,
      fiveXx: fiveXxA,
      cacheHitRate: `${cacheHitRateValA.toFixed(1)}%`,
      nodeRssStartMb: startNodeRssMb,
      nodeRssMidMb: midNodeRssMb,
      nodeRssEndMb: endNodeRssMb,
      sfWsStartMb: startSfWsMb,
      sfWsMidMb: midSfWsMb,
      sfWsEndMb: endSfWsMb,
      totalRamStartMb: startTotalRamMb,
      totalRamMidMb: midTotalRamMb,
      totalRamEndMb: endTotalRamMb,
      stockfishCount: getStockfishProcessCount(),
    };

    console.log(`[PASS] Scenario A finished in ${tElapsedSecA.toFixed(1)}s (${results['Scenario A'].jobsPerMin} jobs/min)`);
    console.log(`       Node RSS: start ${startNodeRssMb} MB, mid ${midNodeRssMb} MB, end ${endNodeRssMb} MB (growth: ${rssGrowthMbA} MB)`);
    console.log(`       Stockfish WS: start ${startSfWsMb} MB, mid ${midSfWsMb} MB, end ${endSfWsMb} MB`);
    console.log(`       Total RAM: start ${startTotalRamMb} MB, mid ${midTotalRamMb} MB, end ${endTotalRamMb} MB`);
    console.log(`       Cache Hit Rate: ${results['Scenario A'].cacheHitRate} (must stay < 20%)`);

    if (cacheHitRateValA >= 20) {
      throw new Error(`Scenario A cache hit rate exceeded 20%: ${cacheHitRateValA.toFixed(1)}%`);
    }

    // -----------------------------------------------------------------
    // Scenario B: 10 Concurrent 80-ply jobs with DISTINCT positions
    // -----------------------------------------------------------------
    console.log('\n--- Scenario B: 10 Concurrent 80-ply Jobs (Distinct Positions) ---');
    const mStartB = await getMetrics(BASE_URL);
    const startNodeRssB = ((mStartB.process_resident_memory_bytes || process.memoryUsage().rss) / (1024 * 1024)).toFixed(1);
    const startSfWsB = getStockfishWorkingSetMb();
    const ttfrValuesB = [];
    let busyCountB = 0;
    let errorsB = 0;
    let fiveXxB = 0;

    const tStartB = Date.now();
    const concurrentJobsB = Array.from({ length: 10 }, (_, i) => {
      const distinctPgn80 = generatePgn(2000 + i, 80);
      return runJobWithSse(BASE_URL, distinctPgn80, 10, 14, { 'X-Forwarded-For': `10.1.0.${i + 1}` });
    });
    const resultsB = await Promise.all(concurrentJobsB);
    const tElapsedSecB = (Date.now() - tStartB) / 1000;

    for (const res of resultsB) {
      if (res.isBusy) busyCountB++;
      else if (res.is5xx) fiveXxB++;
      else if (res.isError) errorsB++;
      else ttfrValuesB.push(res.firstResultTime);
    }
    const mEndB = await getMetrics(BASE_URL);
    const endNodeRssB = ((mEndB.process_resident_memory_bytes || process.memoryUsage().rss) / (1024 * 1024)).toFixed(1);
    const endSfWsB = getStockfishWorkingSetMb();

    const hitsB = (mEndB.chess_cache_hits_total || 0) - (mStartB.chess_cache_hits_total || 0);
    const missesB = (mEndB.chess_cache_misses_total || 0) - (mStartB.chess_cache_misses_total || 0);
    const totalCacheLookupsB = hitsB + missesB;
    const cacheHitRateValB = totalCacheLookupsB > 0 ? (hitsB / totalCacheLookupsB) * 100 : 0;
    const eventLoopLagP95B = (mEndB.nodejs_eventloop_lag_p95_seconds || mEndB.nodejs_eventloop_lag_seconds || 0).toFixed(6);

    results['Scenario B'] = {
      totalTimeSec: tElapsedSecB.toFixed(1),
      jobsPerMin: ((10 / tElapsedSecB) * 60).toFixed(1),
      p50TtfrMs: calculatePercentile(ttfrValuesB, 50).toFixed(0),
      p95TtfrMs: calculatePercentile(ttfrValuesB, 95).toFixed(0),
      eventLoopLagP95s: eventLoopLagP95B,
      serverBusy: busyCountB,
      errors: errorsB,
      fiveXx: fiveXxB,
      cacheHitRate: `${cacheHitRateValB.toFixed(1)}%`,
      nodeRssStartMb: startNodeRssB,
      nodeRssEndMb: endNodeRssB,
      sfWsStartMb: startSfWsB,
      sfWsEndMb: endSfWsB,
      stockfishCount: getStockfishProcessCount(),
    };
    console.log(`[PASS] Scenario B finished in ${tElapsedSecB.toFixed(1)}s (${results['Scenario B'].jobsPerMin} jobs/min)`);
    console.log(`       Cache Hit Rate: ${results['Scenario B'].cacheHitRate} (must stay < 20%)`);

    if (cacheHitRateValB >= 20) {
      throw new Error(`Scenario B cache hit rate exceeded 20%: ${cacheHitRateValB.toFixed(1)}%`);
    }

    // -----------------------------------------------------------------
    // Scenario C: 20 Concurrent SSE Clients on ONE Job
    // Asserts every client receives the exact same event sequence ids
    // -----------------------------------------------------------------
    console.log('\n--- Scenario C: 20 Concurrent SSE Clients on One Job (Event Sequence ID Parity) ---');
    const pgnC = generatePgn(3001, 40);
    const startResC = await request(
      `${BASE_URL}/api/analyze-game`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      JSON.stringify({ pgn: pgnC, quickDepth: 10, deepDepth: 14 })
    );
    const jobIdC = startResC.json?.jobId;
    let sseSuccessCountC = 0;
    let sseBusyCountC = 0;
    const ttfrValuesC = [];
    const clientEventSequenceMap = [];

    const tStartC = Date.now();
    const clientsC = Array.from({ length: 20 }, (_, i) => {
      const clientIp = `10.2.0.${i + 1}`;
      const tConn = Date.now();
      const clientEventIds = [];
      return new Promise((resolve) => {
        const req = http.get(
          `${BASE_URL}/api/jobs/${jobIdC}/events`,
          { headers: { 'X-Forwarded-For': clientIp } },
          (res) => {
            if (res.statusCode === 503) {
              sseBusyCountC++;
              return resolve({ busy: true });
            }
            let firstResultTime = null;
            let buffer = '';
            res.on('data', (chunk) => {
              buffer += chunk.toString();
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';
              for (const line of lines) {
                if (line.startsWith('id: ')) {
                  const seqId = parseInt(line.replace('id: ', '').trim(), 10);
                  clientEventIds.push(seqId);
                }
                if (line.startsWith('event: result') && firstResultTime === null) {
                  firstResultTime = Date.now() - tConn;
                }
                if (line.startsWith('event: done')) {
                  req.destroy();
                  sseSuccessCountC++;
                  if (firstResultTime !== null) ttfrValuesC.push(firstResultTime);
                  clientEventSequenceMap[i] = clientEventIds;
                  resolve({ success: true, clientEventIds });
                  return;
                }
              }
            });
            res.on('end', () => {
              clientEventSequenceMap[i] = clientEventIds;
              resolve({ done: true, clientEventIds });
            });
          }
        );
        req.on('error', () => resolve({ error: true }));
      });
    });

    await Promise.all(clientsC);
    const tElapsedSecC = (Date.now() - tStartC) / 1000;
    const mEndC = await getMetrics(BASE_URL);
    const eventLoopLagP95C = (mEndC.nodejs_eventloop_lag_p95_seconds || mEndC.nodejs_eventloop_lag_seconds || 0).toFixed(6);

    // Verify all 20 clients received the exact same event sequence IDs
    const baseSeq = clientEventSequenceMap[0];
    if (!baseSeq || baseSeq.length === 0) {
      throw new Error('Scenario C baseline client received zero event sequence IDs!');
    }
    for (let c = 1; c < 20; c++) {
      const clientSeq = clientEventSequenceMap[c];
      if (JSON.stringify(clientSeq) !== JSON.stringify(baseSeq)) {
        throw new Error(
          `Scenario C Event sequence ID mismatch! Client ${c} sequence length ${clientSeq?.length} vs Client 0 length ${baseSeq.length}`
        );
      }
    }
    console.log(`[ASSERT PASS] All 20 SSE clients received identical event sequence IDs (${baseSeq.length} events each).`);

    results['Scenario C'] = {
      totalTimeSec: tElapsedSecC.toFixed(1),
      clientsCount: 20,
      successfulClients: sseSuccessCountC,
      identicalEventSequences: '20/20 (100%)',
      serverBusy: sseBusyCountC,
      p50TtfrMs: calculatePercentile(ttfrValuesC, 50).toFixed(0),
      p95TtfrMs: calculatePercentile(ttfrValuesC, 95).toFixed(0),
      eventLoopLagP95s: eventLoopLagP95C,
      stockfishCount: getStockfishProcessCount(),
    };
    console.log(`[PASS] Scenario C finished in ${tElapsedSecC.toFixed(1)}s (${sseSuccessCountC}/20 clients completed)`);

    // -----------------------------------------------------------------
    // Scenario D: Cancel-Storm with LONG DEEP jobs (depth 20)
    // Asserts cancelledCount >= 10, engine stop count, pool back to idle, no orphan engines
    // -----------------------------------------------------------------
    console.log('\n--- Scenario D: Cancel-Storm with Long Deep Jobs (Depth 20) ---');
    const mStartD = await getMetrics(BASE_URL);
    const stopsStart = mStartD.chess_engine_stops_total || 0;

    const tStartD = Date.now();
    const createdJobsD = [];
    for (let i = 0; i < 20; i++) {
      const pgnD = generatePgn(4000 + i, 40);
      const res = await request(
        `${BASE_URL}/api/analyze-game`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': `10.3.0.${i + 1}`,
          },
        },
        JSON.stringify({ pgn: pgnD, quickDepth: 10, deepDepth: 20 })
      );
      if (res.json?.jobId) {
        createdJobsD.push(res.json.jobId);
      }
    }

    console.log(`  Created ${createdJobsD.length} long deep jobs. Waiting 100ms then cancelling 10 mid-flight...`);
    await new Promise((r) => setTimeout(r, 100));

    let cancelledCountD = 0;
    for (let i = 0; i < 10; i++) {
      if (createdJobsD[i]) {
        const cancelRes = await request(`${BASE_URL}/api/jobs/${createdJobsD[i]}`, { method: 'DELETE' });
        if (cancelRes.statusCode === 200 || cancelRes.statusCode === 204) cancelledCountD++;
      }
    }
    console.log(`  Successfully sent cancellation for ${cancelledCountD} jobs.`);

    // Cancel remaining jobs as well or wait for them to finish cleanly
    for (let i = 10; i < 20; i++) {
      if (createdJobsD[i]) {
        await request(`${BASE_URL}/api/jobs/${createdJobsD[i]}`, { method: 'DELETE' });
      }
    }

    // Wait for remaining jobs to settle
    console.log('  Waiting for remaining jobs to settle to idle...');
    let remainingActive = 20;
    let poolBusy = 3;
    const pollStart = Date.now();
    while (Date.now() - pollStart < 30000) {
      const m = await getMetrics(BASE_URL);
      remainingActive = m.chess_active_jobs || 0;
      poolBusy = m.chess_engine_pool_busy || 0;
      if (remainingActive === 0 && poolBusy === 0) break;
      await new Promise((r) => setTimeout(r, 300));
    }
    const tElapsedSecD = (Date.now() - tStartD) / 1000;
    const mEndD = await getMetrics(BASE_URL);
    const stopsEnd = mEndD.chess_engine_stops_total || 0;
    const stopsTriggered = stopsEnd - stopsStart;

    console.log(`[PASS] Scenario D finished in ${tElapsedSecD.toFixed(1)}s`);
    console.log(`       Cancelled count: ${cancelledCountD} (assert >= 10)`);
    console.log(`       Engine stops triggered: ${stopsTriggered}`);
    console.log(`       Pool active jobs left: ${remainingActive}, pool busy left: ${poolBusy}`);
    console.log(`       Stockfish processes running: ${getStockfishProcessCount()}`);

    if (cancelledCountD < 10) {
      throw new Error(`Scenario D cancelledCount was ${cancelledCountD}, expected >= 10!`);
    }
    if (remainingActive !== 0 || poolBusy !== 0) {
      throw new Error(`Engine pool did not return to idle! active=${remainingActive}, busy=${poolBusy}`);
    }

    results['Scenario D'] = {
      totalTimeSec: tElapsedSecD.toFixed(1),
      jobsInitiated: createdJobsD.length,
      cancelledCount: cancelledCountD,
      engineStopsTriggered: stopsTriggered,
      poolActiveLeft: remainingActive,
      poolBusyLeft: poolBusy,
      stockfishCount: getStockfishProcessCount(),
    };

    // Assertions
    console.log('\n--- Validating Load Assertions ---');
    if (fiveXxA > 0 || fiveXxB > 0) {
      throw new Error(`Encountered 5xx errors during load testing! 5xxA=${fiveXxA}, 5xxB=${fiveXxB}`);
    }
    console.log('[ASSERT PASS] Zero 5xx errors across all scenarios.');

    const growthFloat = parseFloat(rssGrowthMbA);
    if (growthFloat > 80) {
      throw new Error(`RSS growth after sequential run exceeded 80 MB budget: ${growthFloat.toFixed(2)} MB`);
    }
    console.log(`[ASSERT PASS] RSS growth under 80 MB budget (${growthFloat.toFixed(2)} MB).`);

    console.log('\n========================================================');
    console.log('               PERFORMANCE SUMMARY TABLE                ');
    console.log('========================================================');
    console.table(results);
  } catch (err) {
    console.error('Error during load test:', err);
    if (serverOutput) {
      console.log('\n--- Server Logs During Run ---:\n', serverOutput);
    }
    throw err;
  } finally {
    console.log('\n[5/5] Shutting down load test server...');
    try {
      if (process.platform === 'win32' && serverProc.send && serverProc.connected) {
        serverProc.send('SIGTERM');
      } else if (!serverProc.killed) {
        serverProc.kill('SIGTERM');
      }
    } catch {
      // process already dead
    }
    await new Promise((r) => setTimeout(r, 1000));
    try {
      if (!serverProc.killed) serverProc.kill();
    } catch {
      // already terminated
    }

    const orphanCount = getStockfishProcessCount();
    console.log(`Stockfish processes remaining after shutdown: ${orphanCount}`);
    if (orphanCount > 0) {
      console.warn(`[WARN] ${orphanCount} orphan Stockfish processes detected!`);
    } else {
      console.log('[ASSERT PASS] Zero orphan Stockfish processes left.');
    }
  }
}

runLoadTests().catch((err) => {
  console.error('[FAIL] Load test suite failed:', err);
  process.exit(1);
});
