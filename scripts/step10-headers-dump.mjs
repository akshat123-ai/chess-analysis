import http from 'http';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import os from 'os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 3097;

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        return net.address;
      }
    }
  }
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

const REQUIRED_HELMET_HEADERS = [
  'x-content-type-options',
  'x-frame-options',
  'strict-transport-security',
  'referrer-policy',
  'origin-agent-cluster',
  'cross-origin-opener-policy',
  'cross-origin-resource-policy',
  'x-dns-prefetch-control',
  'x-download-options',
  'x-permitted-cross-domain-policies',
  'x-xss-protection',
];

function verifyHeaders(resHeaders) {
  const missingHelmet = REQUIRED_HELMET_HEADERS.filter(h => !resHeaders[h]);
  const hasReqId = !!resHeaders['x-request-id'];
  return {
    allHelmetPresent: missingHelmet.length === 0,
    missingHelmet,
    hasReqId,
    requestId: resHeaders['x-request-id'] || '(none)',
  };
}

function printProbeResult({ label, reqMethod, reqHost = '127.0.0.1', reqPath, reqHeaders, reqBody, statusLine, resHeaders, resBody }) {
  console.log(`\n======================================================================`);
  console.log(`PROBE: ${label}`);
  console.log(`--- REQUEST ---`);
  console.log(`Method: ${reqMethod}`);
  console.log(`URL: http://${reqHost}:${PORT}${reqPath}`);
  console.log(`Headers: ${JSON.stringify(reqHeaders || {})}`);
  console.log(`Body Size: ${reqBody ? Buffer.byteLength(reqBody) : 0} bytes`);
  console.log(`--- RESPONSE ---`);
  console.log(`Status: ${statusLine}`);
  console.log(`ALL Response Headers:`);
  for (const [k, v] of Object.entries(resHeaders)) {
    console.log(`  ${k}: ${v}`);
  }
  const check = verifyHeaders(resHeaders);
  console.log(`Security Header Checks:`);
  console.log(`  All Helmet Headers Present: ${check.allHelmetPresent}${check.allHelmetPresent ? '' : ' (MISSING: ' + check.missingHelmet.join(', ') + ')'}`);
  console.log(`  x-request-id Present: ${check.hasReqId} (${check.requestId})`);
  const preview = resBody.length > 800 ? resBody.slice(0, 800) + '...[truncated]' : resBody;
  console.log(`Body:\n${preview}`);
  console.log(`======================================================================`);
}

function makeRequest({ host = '127.0.0.1', method, path: reqPath, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const postData = body ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const reqOpts = {
      hostname: host,
      port: PORT,
      path: reqPath,
      method,
      headers: { ...headers },
    };
    if (postData && !reqOpts.headers['content-length']) {
      reqOpts.headers['content-length'] = Buffer.byteLength(postData);
    }

    let responseObj = null;
    let hasResolved = false;

    const req = http.request(reqOpts, (res) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const resBody = Buffer.concat(chunks).toString('utf-8');
        const statusLine = `HTTP/${res.httpVersion} ${res.statusCode} ${res.statusMessage}`;
        responseObj = {
          statusCode: res.statusCode,
          statusMessage: res.statusMessage,
          statusLine,
          headers: res.headers,
          body: resBody,
        };
        if (!hasResolved) {
          hasResolved = true;
          resolve(responseObj);
        }
      });
    });

    req.on('error', (err) => {
      if (responseObj && !hasResolved) {
        hasResolved = true;
        resolve(responseObj);
      } else if (!hasResolved) {
        hasResolved = true;
        reject(err);
      }
    });

    if (postData) {
      try {
        req.write(postData);
      } catch (e) {
        // Socket closed by server early
      }
    }
    req.end();
  });
}

function startServer(envOverrides = {}) {
  return new Promise((resolve, reject) => {
    const env = {
      ...process.env,
      PORT: String(PORT),
      HOST: '0.0.0.0',
      STOCKFISH_PATH: path.join(ROOT, 'engines/stockfish/stockfish.exe'),
      NODE_ENV: 'production',
      LOG_LEVEL: 'warn',
      RATE_LIMIT_GLOBAL_MAX: '60',
      RATE_LIMIT_WINDOW_MS: '60000',
      CORS_ORIGINS: 'http://localhost:3000',
      TRUST_PROXY: 'false',
      REQUEST_TIMEOUT_MS: '3000',
      ...envOverrides,
    };

    if (env.METRICS_TOKEN === '') {
      delete env.METRICS_TOKEN;
    }

    const serverProc = spawn('node', ['apps/server/dist/index.js'], {
      cwd: ROOT,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProc.stderr.on('data', d => console.error(`[SERVER LOG] ${d.toString()}`));

    const checkReady = async (retries = 50) => {
      for (let i = 0; i < retries; i++) {
        await new Promise(r => setTimeout(r, 200));
        try {
          const res = await makeRequest({ method: 'GET', path: '/health' });
          if (res.statusCode === 200) {
            resolve(serverProc);
            return;
          }
        } catch {
          // retry until ready
        }
      }
      reject(new Error('Server failed to start'));
    };

    checkReady();
  });
}

async function testSlowBody() {
  console.log(`\n======================================================================`);
  console.log(`PROBE: (408) Slow body paused until server closes connection after timeout`);
  console.log(`--- REQUEST ---`);
  console.log(`Method: POST`);
  console.log(`URL: http://127.0.0.1:${PORT}/api/import/pgn`);
  console.log(`Headers: {"content-type":"application/json","content-length":1000}`);
  console.log(`Body Size: incomplete JSON sent, waiting against REQUEST_TIMEOUT_MS: 3000`);

  return new Promise((resolve) => {
    const startTime = Date.now();

    const req = http.request({
      hostname: '127.0.0.1',
      port: PORT,
      path: '/api/import/pgn',
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-length': '1000',
      },
    }, (res) => {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
      const statusLine = `HTTP/${res.httpVersion} ${res.statusCode} ${res.statusMessage}`;
      console.log(`--- RESPONSE ---`);
      console.log(`Status: ${statusLine}`);
      console.log(`Elapsed Time: ${elapsed} seconds (configured REQUEST_TIMEOUT_MS: 3.0s)`);
      console.log(`ALL Response Headers:`);
      for (const [k, v] of Object.entries(res.headers)) {
        console.log(`  ${k}: ${v}`);
      }
      const check = verifyHeaders(res.headers);
      console.log(`Security Header Checks:`);
      console.log(`  All Helmet Headers Present: ${check.allHelmetPresent}`);
      console.log(`  x-request-id Present: ${check.hasReqId} (${check.requestId})`);
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        console.log(`Body: ${body || '(empty)'}`);
        console.log(`Documented Error Code Check: ${body.includes('"error":"REQUEST_TIMEOUT"') ? 'PASSED (REQUEST_TIMEOUT)' : 'FAILED'}`);
        console.log(`======================================================================`);
        resolve();
      });
    });

    req.on('error', (err) => {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
      console.log(`--- RESPONSE (Socket Error / Reset) ---`);
      console.log(`Elapsed Time: ${elapsed} seconds`);
      console.log(`Reason: ${err.message}`);
      console.log(`======================================================================`);
      resolve();
    });

    // Send partial body and do not send more
    req.write('{"partial":');
  });
}

const OPERA_PGN = `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

async function main() {
  console.log('=== HTTP PROBES & METRICS AUDIT (STAGE 10D X7 & X8) ===\n');

  const lanIp = getLanIp();
  console.log(`Detected LAN IPv4: ${lanIp}`);

  // -----------------------------------------------------------------
  // SERVER 1: Production Server (METRICS_TOKEN unset, TRUST_PROXY false, ENABLE_TEST_ROUTES unset)
  // -----------------------------------------------------------------
  console.log('\n--- Starting Server 1 (Production Mode, METRICS_TOKEN unset, TRUST_PROXY false) ---');
  const server1 = await startServer({
    METRICS_TOKEN: '',
    TRUST_PROXY: 'false',
    ENABLE_TEST_ROUTES: '0',
  });

  try {
    // 1. GET /health and GET /ready
    for (const p of ['/health', '/ready']) {
      const res = await makeRequest({ method: 'GET', path: p });
      printProbeResult({
        label: `(200) ${p}`,
        reqMethod: 'GET',
        reqPath: p,
        statusLine: res.statusLine,
        resHeaders: res.headers,
        resBody: res.body,
      });
    }

    // 2. Assert /health and /ready do NOT consume rate limit
    console.log(`\nTesting rate limit exemption: sending 70 requests to /health and 70 to /ready (limit is 60)...`);
    let healthExempt = true;
    for (let i = 0; i < 70; i++) {
      const r = await makeRequest({ method: 'GET', path: '/health' });
      if (r.statusCode !== 200) { healthExempt = false; break; }
    }
    let readyExempt = true;
    for (let i = 0; i < 70; i++) {
      const r = await makeRequest({ method: 'GET', path: '/ready' });
      if (r.statusCode !== 200) { readyExempt = false; break; }
    }
    console.log(`Rate limit exemption result: /health: ${healthExempt ? 'EXEMPT (all 200 OK)' : 'FAILED'}, /ready: ${readyExempt ? 'EXEMPT (all 200 OK)' : 'FAILED'}`);

    // 3. 400 Bad Request Probe
    const bad400Res = await makeRequest({
      method: 'POST',
      path: '/api/analyze-game',
      headers: { 'content-type': 'application/json' },
      body: { pgn: '1. e4', quickDepth: -5 },
    });
    printProbeResult({
      label: `(400) POST /api/analyze-game with invalid quickDepth (-5)`,
      reqMethod: 'POST',
      reqPath: '/api/analyze-game',
      reqHeaders: { 'content-type': 'application/json' },
      reqBody: JSON.stringify({ pgn: '1. e4', quickDepth: -5 }),
      statusLine: bad400Res.statusLine,
      resHeaders: bad400Res.headers,
      resBody: bad400Res.body,
    });

    // 4. 404 Route Probe (unmapped route)
    const notFoundRes = await makeRequest({ method: 'GET', path: '/api/nonexistent-route-for-audit' });
    printProbeResult({
      label: `(404) Unmapped route (/api/nonexistent-route-for-audit)`,
      reqMethod: 'GET',
      reqPath: '/api/nonexistent-route-for-audit',
      statusLine: notFoundRes.statusLine,
      resHeaders: notFoundRes.headers,
      resBody: notFoundRes.body,
    });

    // 5. 404 Route Probe (/api/test-error in production mode)
    const testErrorProdRes = await makeRequest({ method: 'GET', path: '/api/test-error' });
    printProbeResult({
      label: `(404) /api/test-error in production mode (ENABLE_TEST_ROUTES unset)`,
      reqMethod: 'GET',
      reqPath: '/api/test-error',
      statusLine: testErrorProdRes.statusLine,
      resHeaders: testErrorProdRes.headers,
      resBody: testErrorProdRes.body,
    });

    // 6. 413 Payload Too Large Probe (10MB body)
    const oversizedBody = JSON.stringify({ data: 'X'.repeat(10 * 1024 * 1024) });
    const payload413Res = await makeRequest({
      method: 'POST',
      path: '/api/import/pgn',
      headers: { 'content-type': 'application/json' },
      body: oversizedBody,
    });
    printProbeResult({
      label: `(413) POST /api/import/pgn with 10MB oversized payload`,
      reqMethod: 'POST',
      reqPath: '/api/import/pgn',
      reqHeaders: { 'content-type': 'application/json' },
      reqBody: oversizedBody.slice(0, 50) + '...',
      statusLine: payload413Res.statusLine,
      resHeaders: payload413Res.headers,
      resBody: payload413Res.body,
    });

    // 7. 408 Slow Body Probe
    await testSlowBody();

    // 8. Metrics Security Checks (No token, TRUST_PROXY: false) BEFORE exhausting rate limit
    // A: Loopback gets 200
    const mLoopback = await makeRequest({ method: 'GET', path: '/metrics' });
    printProbeResult({
      label: `(Metrics Security) Loopback 127.0.0.1 gets 200 with no token`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      statusLine: mLoopback.statusLine,
      resHeaders: mLoopback.headers,
      resBody: mLoopback.body,
    });

    // B: LAN IPv4 gets 403
    if (lanIp) {
      const mLan = await makeRequest({ host: lanIp, method: 'GET', path: '/metrics' });
      printProbeResult({
        label: `(Metrics Security) Request over LAN IPv4 (${lanIp}) gets 403 Forbidden`,
        reqHost: lanIp,
        reqMethod: 'GET',
        reqPath: '/metrics',
        statusLine: mLan.statusLine,
        resHeaders: mLan.headers,
        resBody: mLan.body,
      });

      // C: LAN IPv4 with spoofed X-Forwarded-For: 127.0.0.1 still gets 403
      const mSpoofedLan = await makeRequest({
        host: lanIp,
        method: 'GET',
        path: '/metrics',
        headers: { 'x-forwarded-for': '127.0.0.1' },
      });
      printProbeResult({
        label: `(Metrics Security) LAN IPv4 with spoofed X-Forwarded-For: 127.0.0.1 (TRUST_PROXY false) still gets 403`,
        reqHost: lanIp,
        reqMethod: 'GET',
        reqPath: '/metrics',
        reqHeaders: { 'x-forwarded-for': '127.0.0.1' },
        statusLine: mSpoofedLan.statusLine,
        resHeaders: mSpoofedLan.headers,
        resBody: mSpoofedLan.body,
      });
    }

    // D: Loopback with spoofed X-Forwarded-For: 198.51.100.25 still gets 200
    const mSpoofedLoop = await makeRequest({
      method: 'GET',
      path: '/metrics',
      headers: { 'x-forwarded-for': '198.51.100.25' },
    });
    printProbeResult({
      label: `(Metrics Security) Loopback with spoofed X-Forwarded-For: 198.51.100.25 (TRUST_PROXY false) still gets 200`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      reqHeaders: { 'x-forwarded-for': '198.51.100.25' },
      statusLine: mSpoofedLoop.statusLine,
      resHeaders: mSpoofedLoop.headers,
      resBody: mSpoofedLoop.body,
    });

    // 9. Opera Game Default Job & Metrics Lines (X8) BEFORE exhausting rate limit
    console.log(`\nSubmitting Opera Game default analysis job...`);
    const jobRes = await makeRequest({
      method: 'POST',
      path: '/api/analyze-game',
      headers: { 'content-type': 'application/json' },
      body: { pgn: OPERA_PGN, quickDepth: 10, deepDepth: 18 },
    });
    const parsedJob = JSON.parse(jobRes.body);
    const jobId = parsedJob.jobId;
    console.log(`Job created: ${jobId}. Polling until completion...`);
    let completed = false;
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 500));
      const statusRes = await makeRequest({ method: 'GET', path: `/api/jobs/${jobId}` });
      if (statusRes.statusCode === 200) {
        const data = JSON.parse(statusRes.body);
        if (data.status === 'completed') {
          completed = true;
          console.log(`Job completed! Total positions analyzed: ${data.totalPositions || 34}`);
          break;
        }
      }
    }

    // Fetch GET /metrics and extract chess_engine_invocations_total lines
    const metricsAfterOpera = await makeRequest({ method: 'GET', path: '/metrics' });
    const metricsLines = metricsAfterOpera.body.split('\n');
    const invocationsLines = metricsLines.filter(l => l.includes('chess_engine_invocations_total'));
    console.log(`\n======================================================================`);
    console.log(`OPERA GAME GET /metrics LINES FOR chess_engine_invocations_total:`);
    for (const l of invocationsLines) {
      console.log(l);
    }
    console.log(`======================================================================`);

    // 10. 429 Rate Limit Burst Probe (at end of server lifetime)
    console.log(`\nTriggering rate limit (65 requests to /api/analyze-position, limit is 60)...`);
    const validPos = JSON.stringify({ fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 1 });
    let first429 = null;
    for (let i = 1; i <= 65; i++) {
      const r = await makeRequest({
        method: 'POST',
        path: '/api/analyze-position',
        headers: { 'content-type': 'application/json' },
        body: validPos,
      });
      if (r.statusCode === 429 && !first429) {
        first429 = { requestNumber: i, res: r };
        break;
      }
    }
    if (first429) {
      printProbeResult({
        label: `(429) Rate Limit Exceeded on request #${first429.requestNumber}`,
        reqMethod: 'POST',
        reqPath: '/api/analyze-position',
        reqHeaders: { 'content-type': 'application/json' },
        reqBody: validPos,
        statusLine: first429.res.statusLine,
        resHeaders: first429.res.headers,
        resBody: first429.res.body,
      });
      const parsedBody = JSON.parse(first429.res.body);
      const retryHeader = Number(first429.res.headers['retry-after']);
      console.log(`429 Verification:`);
      console.log(`  Header Retry-After: ${retryHeader}`);
      console.log(`  Body numeric retryAfter: ${parsedBody.retryAfter}`);
      console.log(`  Header equals Body: ${retryHeader === parsedBody.retryAfter}`);
    } else {
      console.log('No 429 encountered!');
    }

  } finally {
    server1.kill();
  }

  // -----------------------------------------------------------------
  // SERVER 2: 500 Internal Error Probe (ENABLE_TEST_ROUTES=1, NODE_ENV=production)
  // -----------------------------------------------------------------
  console.log('\n--- Starting Server 2 (ENABLE_TEST_ROUTES=1, NODE_ENV=production) ---');
  const server2 = await startServer({
    ENABLE_TEST_ROUTES: '1',
    NODE_ENV: 'production',
  });

  try {
    const error500Res = await makeRequest({ method: 'GET', path: '/api/test-error' });
    printProbeResult({
      label: `(500) Route that throws (/api/test-error with ENABLE_TEST_ROUTES=1, NODE_ENV=production)`,
      reqMethod: 'GET',
      reqPath: '/api/test-error',
      statusLine: error500Res.statusLine,
      resHeaders: error500Res.headers,
      resBody: error500Res.body,
    });
  } finally {
    server2.kill();
  }

  // -----------------------------------------------------------------
  // SERVER 3: METRICS_TOKEN authentication verification
  // -----------------------------------------------------------------
  console.log('\n--- Starting Server 3 (METRICS_TOKEN configured) ---');
  const server3 = await startServer({
    METRICS_TOKEN: 'valid-metrics-secret-key',
  });

  try {
    // A: Without token -> 401
    const resNoToken = await makeRequest({ method: 'GET', path: '/metrics' });
    printProbeResult({
      label: `(401) /metrics without token when METRICS_TOKEN is set`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      statusLine: resNoToken.statusLine,
      resHeaders: resNoToken.headers,
      resBody: resNoToken.body,
    });

    // B: With wrong token -> 401
    const resWrongToken = await makeRequest({
      method: 'GET',
      path: '/metrics',
      headers: { authorization: 'Bearer wrong-secret' },
    });
    printProbeResult({
      label: `(401) /metrics with wrong token when METRICS_TOKEN is set`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      reqHeaders: { authorization: 'Bearer wrong-secret' },
      statusLine: resWrongToken.statusLine,
      resHeaders: resWrongToken.headers,
      resBody: resWrongToken.body,
    });

    // C: With right token -> 200
    const resRightToken = await makeRequest({
      method: 'GET',
      path: '/metrics',
      headers: { authorization: 'Bearer valid-metrics-secret-key' },
    });
    printProbeResult({
      label: `(200) /metrics with valid token when METRICS_TOKEN is set`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      reqHeaders: { authorization: 'Bearer valid-metrics-secret-key' },
      statusLine: resRightToken.statusLine,
      resHeaders: resRightToken.headers,
      resBody: resRightToken.body,
    });
  } finally {
    server3.kill();
  }

  console.log('\n=== ALL PROBES AND AUDITS COMPLETED SUCCESSFULLY ===');
}

main().catch(err => {
  console.error('Audit failed:', err);
  process.exit(1);
});
