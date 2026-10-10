import { execSync, spawnSync } from 'child_process';
import http from 'http';

function isDockerAvailable() {
  try {
    const res = spawnSync('docker', ['--version'], { encoding: 'utf-8', shell: true });
    return res.status === 0;
  } catch {
    return false;
  }
}

async function fetchHttp(url, options = {}, body = null) {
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
          resolve({
            statusCode: res.statusCode || 0,
            headers: res.headers,
            body: data,
          });
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function waitForReady(baseUrl, maxAttempts = 60) {
  console.log(`Waiting for ${baseUrl}/ready to return 200...`);
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await fetchHttp(`${baseUrl}/ready`);
      if (res.statusCode === 200) {
        console.log(`[PASS] Engine pool is ready (${res.body.trim()})`);
        return true;
      }
    } catch {
      // not yet reachable
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timeout waiting for ${baseUrl}/ready`);
}

async function runSseJob(baseUrl) {
  console.log('Testing PGN analysis job and SSE events via proxy...');
  const payload = JSON.stringify({
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6',
    quickDepth: 8,
    deepDepth: 12,
  });

  const startRes = await fetchHttp(`${baseUrl}/api/analyze-game`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    },
  }, payload);

  if (startRes.statusCode !== 200) {
    throw new Error(`POST /api/analyze-game failed with status ${startRes.statusCode}: ${startRes.body}`);
  }

  const { jobId } = JSON.parse(startRes.body);
  console.log(`Job created: ${jobId}, listening to SSE events...`);

  return new Promise((resolve, reject) => {
    const parsed = new URL(`${baseUrl}/api/jobs/${jobId}/events`);
    let resultsReceived = 0;
    let jobCompleted = false;

    const req = http.get(
      {
        hostname: parsed.hostname,
        port: parsed.port || 80,
        path: parsed.pathname,
      },
      (res) => {
        if (res.statusCode !== 200) {
          return reject(new Error(`SSE connection failed with ${res.statusCode}`));
        }

        let buffer = '';
        res.on('data', (chunk) => {
          buffer += chunk.toString();
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('event: result')) {
              resultsReceived++;
            }
            if (line.startsWith('event: done')) {
              jobCompleted = true;
              req.destroy();
              resolve({ resultsReceived, jobCompleted });
            }
          }
        });

        res.on('end', () => {
          if (!jobCompleted) {
            reject(new Error('SSE stream ended before done event received'));
          }
        });
      }
    );

    req.on('error', (err) => {
      if (jobCompleted) return;
      reject(err);
    });

    setTimeout(() => {
      if (!jobCompleted) {
        req.destroy();
        reject(new Error('SSE job timed out after 30 seconds'));
      }
    }, 30000);
  });
}

async function main() {
  console.log('=== Docker Smoke Test ===');

  if (!isDockerAvailable()) {
    console.log('[DOCKER SMOKE SKIPPED] Docker / Docker Compose is not installed or available on this system.');
    console.log('Marking docker smoke execution as BLOCKED (no docker daemon in environment).');
    process.exit(0);
  }

  const proxyPort = process.env.PORT || 8080;
  const baseUrl = `http://127.0.0.1:${proxyPort}`;

  try {
    console.log(`1. Starting docker compose on port ${proxyPort}...`);
    execSync(`docker compose -f docker-compose.yml up -d --build`, {
      stdio: 'inherit',
      env: { ...process.env, PORT: String(proxyPort) },
    });

    // 2. Wait for /ready through proxy
    await waitForReady(baseUrl);

    // 3. Test /api/analyze-position
    console.log('2. Testing POST /api/analyze-position through proxy...');
    const posPayload = JSON.stringify({
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      depth: 10,
    });
    const posRes = await fetchHttp(`${baseUrl}/api/analyze-position`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(posPayload),
      },
    }, posPayload);

    if (posRes.statusCode !== 200) {
      throw new Error(`Analyze position failed with ${posRes.statusCode}: ${posRes.body}`);
    }
    const posData = JSON.parse(posRes.body);
    if (typeof posData.eval?.score !== 'number') {
      throw new Error(`Analyze position returned unexpected evaluation: ${posRes.body}`);
    }
    console.log(`[PASS] Position analysis returned eval ${posData.eval.score}`);

    // 4. Test PGN analysis job and SSE events
    const sseResult = await runSseJob(baseUrl);
    console.log(`[PASS] SSE job completed successfully: ${sseResult.resultsReceived} results received`);

    // 5. Test metrics auth through proxy (should fail without METRICS_TOKEN)
    console.log('4. Testing /metrics unauthorized access through proxy...');
    const metricsRes = await fetchHttp(`${baseUrl}/metrics`);
    if (metricsRes.statusCode === 200) {
      throw new Error('Expected /metrics to require authentication when accessed through reverse proxy!');
    }
    console.log(`[PASS] /metrics returned expected protection status ${metricsRes.statusCode}`);

    console.log('=== All Docker Smoke Tests Passed Successfully ===');
  } finally {
    console.log('Tearing down docker compose stack...');
    try {
      execSync('docker compose down -v', { stdio: 'inherit' });
    } catch {
      // ignore
    }
  }
}

main().catch((err) => {
  console.error('[FAIL] Docker smoke test failed:', err);
  process.exit(1);
});
