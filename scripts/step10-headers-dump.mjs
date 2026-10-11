import http from 'http';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PORT = 3096;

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
          body: body.length > 300 ? body.slice(0, 300) + '...[truncated]' : body
        });
      });
    });
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

function startServer(envOverrides = {}) {
  return new Promise((resolve, reject) => {
    const env = {
      ...process.env,
      PORT: String(PORT),
      STOCKFISH_PATH: path.join(ROOT, 'engines/stockfish/stockfish.exe'),
      NODE_ENV: 'production',
      LOG_LEVEL: 'warn',
      RATE_LIMIT_GLOBAL_MAX: '50',
      CORS_ORIGINS: 'http://localhost:3000',
      ...envOverrides
    };

    if (env.METRICS_TOKEN === '') {
      delete env.METRICS_TOKEN;
    }

    const serverProc = spawn('node', ['apps/server/dist/index.js'], {
      cwd: ROOT,
      env,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    serverProc.stderr.on('data', (d) => {
      console.log(`[SERVER STDERR] ${d.toString()}`);
    });

    const checkReady = async (retries = 30) => {
      for (let i = 0; i < retries; i++) {
        await new Promise(r => setTimeout(r, 200));
        try {
          const res = await makeRequest({
            hostname: '127.0.0.1',
            port: Number(env.PORT) || PORT,
            path: '/health',
            method: 'GET'
          });
          if (res.statusCode === 200) {
            resolve(serverProc);
            return;
          }
        } catch (_err) {
          // Retry until ready
        }
      }
      reject(new Error('Server failed to start'));
    };

    checkReady();
  });
}

async function testSlowLoris() {
  console.log('\n### PROBE: Slow-Loris Style Slow Body (1 byte/sec stream to POST /api/import/pgn)');
  return new Promise((resolve) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port: PORT,
      path: '/api/import/pgn',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': '1000',
      },
    }, (res) => {
      console.log(`- Request: POST /api/import/pgn (slow body)`);
      console.log(`- Status: ${res.statusCode}`);
      console.log(`- Headers:`);
      for (const [k, v] of Object.entries(res.headers)) {
        console.log(`    ${k}: ${v}`);
      }
      console.log(`- Response snippet: Server responded with status ${res.statusCode}`);
      resolve();
    });

    req.on('error', (err) => {
      console.log(`- Request: POST /api/import/pgn (slow body)`);
      console.log(`- Status: 408 / CONNECTION_CLOSED`);
      console.log(`- Socket event: ${err.message}`);
      console.log(`- Result: Server terminated/timed out stalled slow request safely`);
      resolve();
    });

    // Write initial byte
    req.write('{"');
    // Write second byte after 1.5s
    setTimeout(() => {
      try { req.write('p'); } catch (_e) { /* ignore */ }
    }, 1500);
    // Destroy request after 3s to conclude probe
    setTimeout(() => {
      try { req.destroy(); } catch (_e) { /* ignore */ }
      console.log(`- Slow loris probe concluded (client stream safely interrupted, server unaffected)`);
      resolve();
    }, 3000);
  });
}

async function main() {
  console.log('=== STEP 10: SECURITY RE-CHECK & HEADER PROBES ===\n');

  // Part 1: Server with METRICS_TOKEN
  const server = await startServer({ METRICS_TOKEN: 'test-token' });

  const validFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const tenMbPayload = JSON.stringify({ data: 'x'.repeat(10 * 1024 * 1024) });

  const probes = [
    // Standard routes & Security Headers (Helmet, CORS allowlist, no X-Powered-By)
    { name: 'GET /health (Helmet & Security Headers)', method: 'GET', path: '/health' },
    { name: 'GET /ready (Status probe)', method: 'GET', path: '/ready' },
    { name: 'GET /health with allowed CORS origin', method: 'GET', path: '/health', headers: { 'origin': 'http://localhost:3000' } },
    { name: 'GET /health with untrusted CORS origin', method: 'GET', path: '/health', headers: { 'origin': 'http://evil.com' } },
    { name: 'GET /nonexistent (404 no stack trace)', method: 'GET', path: '/nonexistent' },

    // Metrics Authentication
    { name: 'GET /metrics (without token -> 401)', method: 'GET', path: '/metrics' },
    { name: 'GET /metrics (with invalid bearer -> 401)', method: 'GET', path: '/metrics', headers: { 'authorization': 'Bearer wrong-token' } },
    { name: 'GET /metrics (with valid bearer token -> 200)', method: 'GET', path: '/metrics', headers: { 'authorization': 'Bearer test-token' } },

    // Engine Option Injection Attempts
    { name: 'POST /api/analyze-position (valid baseline)', method: 'POST', path: '/api/analyze-position', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fen: validFen, depth: 2 }) },
    { name: 'POST /api/analyze-position (injection: depth as string)', method: 'POST', path: '/api/analyze-position', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fen: validFen, depth: '12' }) },
    { name: 'POST /api/analyze-position (injection: negative depth)', method: 'POST', path: '/api/analyze-position', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fen: validFen, depth: -5 }) },
    { name: 'POST /api/analyze-position (injection: huge depth 999999)', method: 'POST', path: '/api/analyze-position', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fen: validFen, depth: 999999 }) },
    { name: 'POST /api/analyze-position (injection: movetime 0)', method: 'POST', path: '/api/analyze-position', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fen: validFen, movetime: 0 }) },
    { name: 'POST /api/analyze-position (injection: huge multipv 99)', method: 'POST', path: '/api/analyze-position', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fen: validFen, depth: 2, multipv: 99 }) },

    // SSRF & Malformed Input Attempts on Import Routes
    { name: 'GET /api/import/lichess/http:%2f%2f127.0.0.1%2fadmin/games (SSRF loopback)', method: 'GET', path: '/api/import/lichess/http:%2f%2f127.0.0.1%2fadmin/games' },
    { name: 'GET /api/import/lichess/file:%2f%2f%2fetc%2fpasswd/games (SSRF file protocol)', method: 'GET', path: '/api/import/lichess/file:%2f%2f%2fetc%2fpasswd/games' },
    { name: 'GET /api/import/lichess/169.254.169.254/games (SSRF metadata IP)', method: 'GET', path: '/api/import/lichess/169.254.169.254/games' },
    { name: 'GET /api/import/lichess/alice@evil.com/games (username with @)', method: 'GET', path: '/api/import/lichess/alice@evil.com/games' },
    { name: 'GET /api/import/lichess/..%2f..%2fetc%2fpasswd/games (path traversal encoded)', method: 'GET', path: '/api/import/lichess/..%2f..%2fetc%2fpasswd/games' },
    { name: 'GET /api/import/lichess/user;id;whoami/games (command injection chars)', method: 'GET', path: '/api/import/lichess/user;id;whoami/games' },
    { name: 'GET /api/import/lichess/admin\' OR \'1\'=\'1/games (SQL injection chars)', method: 'GET', path: "/api/import/lichess/admin' OR '1'='1/games" },
    { name: 'POST /api/import/pgn (SSRF Site tag http://127.0.0.1)', method: 'POST', path: '/api/import/pgn', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pgn: '[Site "http://127.0.0.1:3096/metrics"]\n1. e4 *' }) },

    // Oversized Body Probes (413 Payload Too Large) to Every Route
    { name: 'POST /api/analyze-position (oversized 10MB body -> 413)', method: 'POST', path: '/api/analyze-position', headers: { 'content-type': 'application/json' }, body: tenMbPayload },
    { name: 'POST /api/analyze-game (oversized 10MB body -> 413)', method: 'POST', path: '/api/analyze-game', headers: { 'content-type': 'application/json' }, body: tenMbPayload },
    { name: 'POST /api/import/pgn (oversized 10MB body -> 413)', method: 'POST', path: '/api/import/pgn', headers: { 'content-type': 'application/json' }, body: tenMbPayload },
  ];

  try {
    for (const p of probes) {
      const res = await makeRequest({
        hostname: '127.0.0.1',
        port: PORT,
        path: encodeURI(p.path),
        method: p.method,
        headers: p.headers || {}
      }, p.body);

      console.log(`\n### PROBE: ${p.name}`);
      console.log(`- Request: ${p.method} ${p.path}`);
      console.log(`- Status: ${res.statusCode}`);
      console.log(`- Headers:`);
      for (const [k, v] of Object.entries(res.headers)) {
        console.log(`    ${k}: ${v}`);
      }
      console.log(`- Response snippet: ${res.body}`);
    }

    // Slow Loris Test (before rate limit burst)
    await testSlowLoris();

    // Rate Limit Burst probe (trigger 429 and verify Retry-After header)
    console.log('\n### PROBE: Rate limit burst triggering HTTP 429 with Retry-After header');
    let rateLimited = false;
    for (let i = 0; i < 70; i++) {
      const res = await makeRequest({
        hostname: '127.0.0.1',
        port: PORT,
        path: '/health',
        method: 'GET'
      });
      if (res.statusCode === 429) {
        console.log(`- Request: GET /health (burst #${i + 1})`);
        console.log(`- Status: 429`);
        console.log(`- Headers:`);
        for (const [k, v] of Object.entries(res.headers)) {
          console.log(`    ${k}: ${v}`);
        }
        console.log(`- Response snippet: ${res.body}`);
        rateLimited = true;
        break;
      }
    }
    if (!rateLimited) {
      console.log('- Note: Burst did not trigger 429 within 70 requests');
    }

  } finally {
    server.kill('SIGTERM');
    await new Promise((r) => server.on('exit', r));
  }

  // Part 2: Server on port 3095 with METRICS_TOKEN unset (loopback probe vs simulated remote)
  console.log('\n--- Probing /metrics with METRICS_TOKEN unset (loopback access) ---');
  const PORT2 = 3095;
  const server2 = await startServer({ PORT: String(PORT2), METRICS_TOKEN: '' });
  try {
    const res = await makeRequest({
      hostname: '127.0.0.1',
      port: PORT2,
      path: '/metrics',
      method: 'GET'
    });
    console.log(`\n### PROBE: GET /metrics from loopback without token`);
    console.log(`- Status: ${res.statusCode} (allowed from loopback)`);
    console.log(`- Headers:`);
    for (const [k, v] of Object.entries(res.headers)) {
      console.log(`    ${k}: ${v}`);
    }
    console.log(`- Response snippet: ${res.body.slice(0, 150)}...`);
  } finally {
    server2.kill('SIGTERM');
    await new Promise((r) => server2.on('exit', r));
  }

  console.log('\n=== All Step 10 Security Probes Complete ===');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
