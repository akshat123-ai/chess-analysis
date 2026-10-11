import http from 'http';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PORT = 3097;
const BASE = `http://127.0.0.1:${PORT}`;

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf-8');
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body
        });
      });
    });
    req.on('error', reject);
    if (postData) {
      if (Buffer.isBuffer(postData)) {
        req.write(postData);
      } else {
        req.write(postData);
      }
    }
    req.end();
  });
}

async function runProbes(serverName, token = null) {
  console.log(`\n===============================================================`);
  console.log(`RUNNING SECURITY PROBES AGAINST SERVER (${serverName}, token=${token})`);
  console.log(`===============================================================`);

  const results = [];

  const probe = async (category, name, method, path, headers = {}, body = null) => {
    const start = Date.now();
    try {
      const url = new URL(path, BASE);
      const reqHeaders = { ...headers };
      if (body && !reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/json';
      }
      const res = await makeRequest({
        hostname: '127.0.0.1',
        port: PORT,
        path: url.pathname + url.search,
        method,
        headers: reqHeaders
      }, body);

      const duration = Date.now() - start;
      const result = {
        category,
        name,
        method,
        path,
        statusCode: res.statusCode,
        headers: res.headers,
        bodySnippet: res.body.slice(0, 300),
        duration
      };
      results.push(result);
      console.log(`[PROBE] ${category} | ${name} -> HTTP ${res.statusCode} (${duration}ms)`);
      return result;
    } catch (err) {
      console.log(`[PROBE ERROR] ${category} | ${name} -> ${err.message}`);
      results.push({ category, name, method, path, error: err.message });
      return null;
    }
  };

  // 1. Security Headers on Standard Routes
  await probe('Headers', 'GET /health', 'GET', '/health');
  await probe('Headers', 'GET /ready', 'GET', '/ready');
  await probe('Headers', 'GET /metrics', 'GET', '/metrics');
  await probe('Headers', 'GET /nonexistent-404', 'GET', '/nonexistent-404');
  await probe('Headers', 'POST /api/analyze-position (valid)', 'POST', '/api/analyze-position', {}, JSON.stringify({
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    depth: 4
  }));

  // 2. Injection Payloads (SQLi, Command Injection, Path Traversal)
  await probe('Injection', 'SQLi username in Lichess games', 'GET', "/api/import/lichess/admin' OR '1'='1/games");
  await probe('Injection', 'Path Traversal in Lichess games', 'GET', '/api/import/lichess/..%2f..%2fetc%2fpasswd/games');
  await probe('Injection', 'Command Injection in Lichess games', 'GET', '/api/import/lichess/user;id;whoami/games');
  await probe('Injection', 'SQLi username in Chesscom games', 'GET', "/api/import/chesscom/admin' OR '1'='1/games");
  await probe('Injection', 'Path Traversal in Chesscom archives', 'GET', '/api/import/chesscom/..%2f..%2fetc%2fpasswd/archives');
  await probe('Injection', 'Path Traversal in Lichess game ID', 'GET', '/api/import/lichess/game/..%2f..%2fetc%2fpasswd');
  await probe('Injection', 'Command Injection in query params', 'GET', '/health?cmd=$(whoami)');
  await probe('Injection', 'SQLi in query params', 'GET', "/health?filter=' OR '1'='1");

  // 3. SSRF Probes
  await probe('SSRF', 'Internal loopback URL in Lichess game ID', 'GET', '/api/import/lichess/game/http:%2f%2f127.0.0.1:3097%2fmetrics');
  await probe('SSRF', 'Cloud metadata URL in Lichess game ID', 'GET', '/api/import/lichess/game/http:%2f%2f169.254.169.254%2flatest');
  await probe('SSRF', 'Internal loopback Site in PGN import', 'POST', '/api/import/pgn', {}, JSON.stringify({
    pgn: '[Event "Test"]\n[Site "http://127.0.0.1:3097/metrics"]\n1. e4 e5 2. Nf3 *'
  }));
  await probe('SSRF', 'Cloud metadata Site in PGN import', 'POST', '/api/import/pgn', {}, JSON.stringify({
    pgn: '[Event "Test"]\n[Site "http://169.254.169.254/latest/meta-data"]\n1. d4 d5 *'
  }));

  // 4. Malformed Inputs
  await probe('Malformed', 'Invalid FEN text', 'POST', '/api/analyze-position', {}, JSON.stringify({
    fen: 'not-a-valid-fen',
    depth: 4
  }));
  await probe('Malformed', 'Impossible FEN board pieces', 'POST', '/api/analyze-position', {}, JSON.stringify({
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    depth: 4
  }));
  await probe('Malformed', 'Invalid PGN text in game analysis', 'POST', '/api/analyze-game', {}, JSON.stringify({
    pgn: 'invalid syntax garbage moves ???'
  }));
  await probe('Malformed', 'Non-UTF8 bytes in body', 'POST', '/api/analyze-position', { 'Content-Type': 'application/json' }, Buffer.from([0xff, 0xfe, 0xfd, 0x00]));
  
  // Deeply nested JSON
  let nested = '{"a": 1}';
  for (let i = 0; i < 500; i++) {
    nested = `{"a": ${nested}}`;
  }
  await probe('Malformed', 'Deeply nested JSON (depth 500)', 'POST', '/api/analyze-position', {}, nested);

  // 5. Payload Size Probes (1MB, 10MB)
  console.log('Generating 1MB payload...');
  const oneMbStr = JSON.stringify({ pgn: '1. e4 '.repeat(150000) }); // ~1MB
  await probe('PayloadSize', '1MB PGN in POST /api/import/pgn', 'POST', '/api/import/pgn', {}, oneMbStr);

  console.log('Generating 10MB payload...');
  const tenMbStr = JSON.stringify({ pgn: '1. e4 '.repeat(1500000) }); // ~9-10MB
  await probe('PayloadSize', '10MB PGN in POST /api/import/pgn (expect 413)', 'POST', '/api/import/pgn', {}, tenMbStr);

  // 6. Metrics Authentication
  if (token) {
    await probe('MetricsAuth', 'GET /metrics with NO token (expect 401)', 'GET', '/metrics');
    await probe('MetricsAuth', 'GET /metrics with WRONG token (expect 401)', 'GET', '/metrics', {
      'Authorization': 'Bearer wrong-token-123'
    });
    await probe('MetricsAuth', 'GET /metrics with VALID token (expect 200)', 'GET', '/metrics', {
      'Authorization': `Bearer ${token}`
    });
  } else {
    await probe('MetricsAuth', 'GET /metrics unauthenticated from loopback (expect 200)', 'GET', '/metrics');
  }

  // Verify server is STILL healthy after all attacks!
  const healthCheck = await probe('Resilience', 'GET /health post-attack verification', 'GET', '/health');
  if (healthCheck.statusCode !== 200) {
    throw new Error('Server crashed or unhealthy after security probes!');
  }

  return results;
}

async function testRateLimit() {
  console.log(`\n===============================================================`);
  console.log(`RUNNING RATE LIMIT BURST TEST (1000 requests)`);
  console.log(`===============================================================`);

  const totalReqs = 1000;
  const validBody = JSON.stringify({
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    depth: 1
  });

  let status429Count = 0;
  let retryAfterHeader = null;
  const statusCounts = {};

  const batchSize = 100;
  for (let b = 0; b < totalReqs / batchSize; b++) {
    const promises = Array.from({ length: batchSize }, () =>
      makeRequest({
        hostname: '127.0.0.1',
        port: PORT,
        path: '/api/analyze-position',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, validBody).catch(e => ({ statusCode: 0, error: e.message }))
    );

    const responses = await Promise.all(promises);
    for (const res of responses) {
      statusCounts[res.statusCode] = (statusCounts[res.statusCode] || 0) + 1;
      if (res.statusCode === 429) {
        status429Count++;
        if (!retryAfterHeader && res.headers['retry-after']) {
          retryAfterHeader = res.headers['retry-after'];
        }
      }
    }
  }

  console.log('Status code distribution across 1000 requests:', statusCounts);
  console.log(`Got ${status429Count} HTTP 429 responses. Sample Retry-After header: ${retryAfterHeader}`);
  return { statusCounts, status429Count, retryAfterHeader };
}

function startServer(envOverrides = {}) {
  return new Promise((resolve, reject) => {
    const env = {
      ...process.env,
      PORT: String(PORT),
      STOCKFISH_PATH: path.join(ROOT, 'engines/stockfish/stockfish.exe'),
      NODE_ENV: 'production',
      LOG_LEVEL: 'warn',
      ...envOverrides
    };

    const serverProc = spawn('node', ['apps/server/dist/index.js'], {
      cwd: ROOT,
      env,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    serverProc.stdout.on('data', d => {
      // console.log(`[SERVER STDOUT] ${d.toString()}`);
    });
    serverProc.stderr.on('data', d => {
      // console.log(`[SERVER STDERR] ${d.toString()}`);
    });

    const checkReady = async (retries = 30) => {
      for (let i = 0; i < retries; i++) {
        await new Promise(r => setTimeout(r, 300));
        try {
          const res = await makeRequest({
            hostname: '127.0.0.1',
            port: PORT,
            path: '/health',
            method: 'GET'
          });
          if (res.statusCode === 200) {
            resolve(serverProc);
            return;
          }
        } catch {
          // keep waiting
        }
      }
      reject(new Error('Server failed to start within timeout'));
    };

    checkReady();
  });
}

async function main() {
  console.log('--- STARTING STEP 10: SECURITY AUDIT ---');

  // Part 1: Default configuration (no METRICS_TOKEN)
  console.log('[1] Starting server with default config (no METRICS_TOKEN)...');
  const serverProc1 = await startServer();
  console.log('Server started successfully.');

  const defaultResults = await runProbes('Default Config', null);
  const rateLimitResults = await testRateLimit();

  console.log('Stopping server 1...');
  serverProc1.kill('SIGTERM');
  await new Promise(r => setTimeout(r, 2000));

  // Part 2: Configuration with METRICS_TOKEN
  console.log('[2] Starting server with METRICS_TOKEN configured...');
  const TEST_TOKEN = 'secret-token-xyz-789';
  const serverProc2 = await startServer({ METRICS_TOKEN: TEST_TOKEN });
  console.log('Server 2 started successfully.');

  const tokenResults = await runProbes('Token Auth Config', TEST_TOKEN);

  console.log('Stopping server 2...');
  serverProc2.kill('SIGTERM');
  await new Promise(r => setTimeout(r, 2000));

  console.log('\n--- SECURITY AUDIT COMPLETED SUCCESSFULLY ---');
  return { defaultResults, rateLimitResults, tokenResults };
}

main().catch(err => {
  console.error('Security audit fatal error:', err);
  process.exit(1);
});
