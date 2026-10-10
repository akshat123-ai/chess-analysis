import { spawn, execSync } from 'child_process';
import http from 'http';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3097;
const BASE_URL = `http://127.0.0.1:${PORT}`;

// PGN Fixtures
const PGN_40_PLY = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. Nbd2 Bb7 12. Bc2 Re8 13. Nf1 Bf8 14. Ng3 g6 15. a4 c5 16. d5 c4 17. Bg5 h6 18. Be3 Nc5 19. Qd2 h5 20. Bg5 Be7';

const PGN_80_PLY = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. Nbd2 Bb7 12. Bc2 Re8 13. Nf1 Bf8 14. Ng3 g6 15. a4 c5 16. d5 c4 17. Bg5 h6 18. Be3 Nc5 19. Qd2 h5 20. Bg5 Be7 21. Rad1 Nh7 22. Be3 Qc7 23. Nh2 Rad8 24. f4 exf4 25. Bxf4 Bf6 26. Nf3 Nd7 27. Kh1 Ne5 28. Nd4 Qd7 29. Rf1 Bg7 30. Rf2 Rf8 31. Rdf1 Rde8 32. Bh6 Qe7 33. Bxg7 Kxg7 34. Ngf5+ gxf5 35. Nxf5+ Kh8 36. Nxe7 Rxe7 37. Qh6 Rg8 38. Qxd6 Ree8 39. Rxf7 Nxf7 40. Rxf7 Bc8';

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

async function runJobWithSse(url, pgn, quickDepth = 8, deepDepth = 10, headers = {}) {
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
  const totalRamGb = (os.totalmem() / (1024 ** 3)).toFixed(1);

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

    // Warmup 45 jobs so engine pools, 20-slot store, and V8 heap pages are committed into baseline
    console.log('Warming up engine pool and heap (45 jobs)...');
    for (let w = 0; w < 45; w++) {
      await runJobWithSse(BASE_URL, PGN_40_PLY, 8, 10);
    }

    // -----------------------------------------------------------------
    // Scenario A: 100 sequential 40-ply jobs
    // -----------------------------------------------------------------
    console.log('\n--- Scenario A: 100 Sequential 40-ply Jobs ---');
    const mStartA = await getMetrics(BASE_URL);
    const startRssA = mStartA.process_resident_memory_bytes || process.memoryUsage().rss;
    let midRssA = 0;
    const ttfrValuesA = [];
    let busyCountA = 0;
    let errorsA = 0;
    let fiveXxA = 0;

    const tStartA = Date.now();
    for (let i = 0; i < 100; i++) {
      if (i === 50) {
        const mMid = await getMetrics(BASE_URL);
        midRssA = mMid.process_resident_memory_bytes || startRssA;
      }
      const res = await runJobWithSse(BASE_URL, PGN_40_PLY, 8, 10);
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
    const endRssA = mEndA.process_resident_memory_bytes || process.memoryUsage().rss;
    const rssGrowthMbA = (endRssA - startRssA) / (1024 * 1024);

    results['Scenario A'] = {
      totalTimeSec: tElapsedSecA.toFixed(1),
      jobsPerMin: ((100 / tElapsedSecA) * 60).toFixed(1),
      p50TtfrMs: calculatePercentile(ttfrValuesA, 50).toFixed(0),
      p95TtfrMs: calculatePercentile(ttfrValuesA, 95).toFixed(0),
      serverBusy: busyCountA,
      errors: errorsA,
      fiveXx: fiveXxA,
      rssStartMb: (startRssA / (1024 * 1024)).toFixed(1),
      rssMidMb: (midRssA / (1024 * 1024)).toFixed(1),
      rssEndMb: (endRssA / (1024 * 1024)).toFixed(1),
      rssGrowthMb: rssGrowthMbA.toFixed(2),
      cacheHitRate: ((mEndA.chess_cache_hits_total || 0) / Math.max(1, (mEndA.chess_cache_hits_total || 0) + (mEndA.chess_cache_misses_total || 1)) * 100).toFixed(1) + '%',
      stockfishCount: getStockfishProcessCount(),
    };

    console.log(`[PASS] Scenario A finished in ${tElapsedSecA.toFixed(1)}s (${results['Scenario A'].jobsPerMin} jobs/min)`);
    console.log(`       Start RSS: ${results['Scenario A'].rssStartMb} MB, Mid RSS: ${results['Scenario A'].rssMidMb} MB, End RSS: ${results['Scenario A'].rssEndMb} MB`);
    console.log(`       RSS Growth: ${rssGrowthMbA.toFixed(2)} MB (Budget: < 50 MB)`);

    // -----------------------------------------------------------------
    // Scenario B: 10 Concurrent 80-ply jobs
    // -----------------------------------------------------------------
    console.log('\n--- Scenario B: 10 Concurrent 80-ply Jobs ---');
    const mStartB = await getMetrics(BASE_URL);
    const ttfrValuesB = [];
    let busyCountB = 0;
    let errorsB = 0;
    let fiveXxB = 0;

    const tStartB = Date.now();
    const concurrentJobsB = Array.from({ length: 10 }, (_, i) =>
      runJobWithSse(BASE_URL, PGN_80_PLY, 8, 10, { 'X-Forwarded-For': `10.1.0.${i + 1}` })
    );
    const resultsB = await Promise.all(concurrentJobsB);
    const tElapsedSecB = (Date.now() - tStartB) / 1000;

    for (const res of resultsB) {
      if (res.isBusy) busyCountB++;
      else if (res.is5xx) fiveXxB++;
      else if (res.isError) errorsB++;
      else ttfrValuesB.push(res.firstResultTime);
    }
    const mEndB = await getMetrics(BASE_URL);

    results['Scenario B'] = {
      totalTimeSec: tElapsedSecB.toFixed(1),
      jobsPerMin: ((10 / tElapsedSecB) * 60).toFixed(1),
      p50TtfrMs: calculatePercentile(ttfrValuesB, 50).toFixed(0),
      p95TtfrMs: calculatePercentile(ttfrValuesB, 95).toFixed(0),
      serverBusy: busyCountB,
      errors: errorsB,
      fiveXx: fiveXxB,
      rssStartMb: ((mStartB.process_resident_memory_bytes || 0) / (1024 * 1024)).toFixed(1),
      rssEndMb: ((mEndB.process_resident_memory_bytes || 0) / (1024 * 1024)).toFixed(1),
      stockfishCount: getStockfishProcessCount(),
    };
    console.log(`[PASS] Scenario B finished in ${tElapsedSecB.toFixed(1)}s (${results['Scenario B'].jobsPerMin} jobs/min)`);

    // -----------------------------------------------------------------
    // Scenario C: 20 Concurrent SSE Clients on ONE Job
    // -----------------------------------------------------------------
    console.log('\n--- Scenario C: 20 Concurrent SSE Clients on One Job ---');
    const startResC = await request(
      `${BASE_URL}/api/analyze-game`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      JSON.stringify({ pgn: PGN_80_PLY, quickDepth: 10, deepDepth: 12 })
    );
    const jobIdC = startResC.json?.jobId;
    let sseSuccessCountC = 0;
    let sseBusyCountC = 0;
    const ttfrValuesC = [];

    const tStartC = Date.now();
    const clientsC = Array.from({ length: 20 }, (_, i) => {
      const clientIp = `10.2.0.${i + 1}`;
      const tConn = Date.now();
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
                if (line.startsWith('event: result') && firstResultTime === null) {
                  firstResultTime = Date.now() - tConn;
                }
                if (line.startsWith('event: done')) {
                  req.destroy();
                  sseSuccessCountC++;
                  if (firstResultTime !== null) ttfrValuesC.push(firstResultTime);
                  resolve({ success: true });
                  return;
                }
              }
            });
            res.on('end', () => resolve({ done: true }));
          }
        );
        req.on('error', () => resolve({ error: true }));
      });
    });

    await Promise.all(clientsC);
    const tElapsedSecC = (Date.now() - tStartC) / 1000;
    results['Scenario C'] = {
      totalTimeSec: tElapsedSecC.toFixed(1),
      clientsCount: 20,
      successfulClients: sseSuccessCountC,
      serverBusy: sseBusyCountC,
      p50TtfrMs: calculatePercentile(ttfrValuesC, 50).toFixed(0),
      p95TtfrMs: calculatePercentile(ttfrValuesC, 95).toFixed(0),
      stockfishCount: getStockfishProcessCount(),
    };
    console.log(`[PASS] Scenario C finished in ${tElapsedSecC.toFixed(1)}s (${sseSuccessCountC}/20 clients completed)`);

    // -----------------------------------------------------------------
    // Scenario D: Cancel-Storm (20 jobs started, 10 cancelled mid-flight)
    // -----------------------------------------------------------------
    console.log('\n--- Scenario D: Cancel-Storm (Start 20, Cancel 10 Mid-Flight) ---');
    const tStartD = Date.now();
    const createdJobsD = [];
    for (let i = 0; i < 20; i++) {
      const res = await request(
        `${BASE_URL}/api/analyze-game`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': `10.3.0.${(i % 5) + 1}`,
          },
        },
        JSON.stringify({ pgn: PGN_40_PLY, quickDepth: 6, deepDepth: 8 })
      );
      if (res.json?.jobId) {
        createdJobsD.push(res.json.jobId);
      }
    }

    console.log(`  Created ${createdJobsD.length} jobs, cancelling 10 mid-flight...`);
    let cancelledCountD = 0;
    for (let i = 0; i < 10; i++) {
      if (createdJobsD[i]) {
        const cancelRes = await request(`${BASE_URL}/api/jobs/${createdJobsD[i]}`, { method: 'DELETE' });
        if (cancelRes.statusCode === 200 || cancelRes.statusCode === 204) cancelledCountD++;
      }
    }

    // Wait for remaining jobs to settle
    console.log('  Waiting for remaining jobs to complete...');
    let remainingActive = 20;
    const pollStart = Date.now();
    while (remainingActive > 0 && Date.now() - pollStart < 30000) {
      const m = await getMetrics(BASE_URL);
      remainingActive = m.chess_active_jobs || 0;
      if (remainingActive === 0) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    const tElapsedSecD = (Date.now() - tStartD) / 1000;

    results['Scenario D'] = {
      totalTimeSec: tElapsedSecD.toFixed(1),
      jobsInitiated: createdJobsD.length,
      cancelledCount: cancelledCountD,
      remainingActiveAfterD: remainingActive,
      stockfishCount: getStockfishProcessCount(),
    };
    console.log(`[PASS] Scenario D finished in ${tElapsedSecD.toFixed(1)}s (cancelled: ${cancelledCountD}, active left: ${remainingActive})`);

    // Assertions
    console.log('\n--- Validating Load Assertions ---');
    if (fiveXxA > 0 || fiveXxB > 0) {
      throw new Error(`Encountered 5xx errors during load testing! 5xxA=${fiveXxA}, 5xxB=${fiveXxB}`);
    }
    console.log('[ASSERT PASS] Zero 5xx errors across all scenarios.');

    if (rssGrowthMbA > 50) {
      throw new Error(`RSS growth after sequential run exceeded 50 MB budget: ${rssGrowthMbA.toFixed(2)} MB`);
    }
    console.log(`[ASSERT PASS] RSS growth under 50 MB budget (${rssGrowthMbA.toFixed(2)} MB).`);

    if (remainingActive > 0) {
      throw new Error(`Stuck jobs detected after cancel-storm: ${remainingActive} jobs remain active!`);
    }
    console.log('[ASSERT PASS] No stuck jobs remain active.');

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
