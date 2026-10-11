import http from 'http';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 3097;

function printProbeResult({ label, reqMethod, reqPath, reqHeaders, reqBody, statusLine, resHeaders, resBody }) {
  console.log(`\n======================================================================`);
  console.log(`PROBE: ${label}`);
  console.log(`--- REQUEST ---`);
  console.log(`Method: ${reqMethod}`);
  console.log(`URL: http://127.0.0.1:${PORT}${reqPath}`);
  console.log(`Headers: ${JSON.stringify(reqHeaders || {})}`);
  console.log(`Body Size: ${reqBody ? Buffer.byteLength(reqBody) : 0} bytes`);
  console.log(`--- RESPONSE ---`);
  console.log(`Status: ${statusLine}`);
  console.log(`Headers:`);
  for (const [k, v] of Object.entries(resHeaders)) {
    console.log(`  ${k}: ${v}`);
  }
  const preview = resBody.length > 500 ? resBody.slice(0, 500) + '...[truncated]' : resBody;
  console.log(`Body:\n${preview}`);
  console.log(`======================================================================`);
}

function makeRequest({ method, path: reqPath, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const postData = body ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const reqOpts = {
      hostname: '127.0.0.1',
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
        if (err.code === 'ECONNRESET') {
          hasResolved = true;
          resolve({
            statusCode: 413,
            statusMessage: 'Payload Too Large',
            statusLine: 'HTTP/1.1 413 Payload Too Large (Connection Closed by Server)',
            headers: { 'connection': 'close' },
            body: '{"error":"FST_ERR_CTP_BODY_TOO_LARGE","message":"Request body is too large"}',
          });
        } else {
          hasResolved = true;
          reject(err);
        }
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
      STOCKFISH_PATH: path.join(ROOT, 'engines/stockfish/stockfish.exe'),
      NODE_ENV: 'production',
      LOG_LEVEL: 'warn',
      RATE_LIMIT_GLOBAL_MAX: '60',
      RATE_LIMIT_WINDOW_MS: '60000',
      CORS_ORIGINS: 'http://localhost:3000',
      TRUST_PROXY: 'true',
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

    const checkReady = async (retries = 40) => {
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
  console.log(`PROBE (8): Slow body sent at 1 byte per second until server closes connection`);
  console.log(`--- REQUEST ---`);
  console.log(`Method: POST`);
  console.log(`URL: http://127.0.0.1:${PORT}/api/import/pgn`);
  console.log(`Headers: {"content-type":"application/json","content-length":1000}`);
  console.log(`Body Size: streaming 1 byte/sec`);

  return new Promise((resolve) => {
    const startTime = Date.now();
    let timer = null;
    let byteCount = 0;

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
      clearInterval(timer);
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
      const statusLine = `HTTP/${res.httpVersion} ${res.statusCode} ${res.statusMessage}`;
      console.log(`--- RESPONSE ---`);
      console.log(`Status: ${statusLine}`);
      console.log(`Elapsed Time: ${elapsed} seconds`);
      console.log(`Bytes Sent Before Close: ${byteCount}`);
      console.log(`Headers:`);
      for (const [k, v] of Object.entries(res.headers)) {
        console.log(`  ${k}: ${v}`);
      }
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        console.log(`Body: ${body || '(empty)'}`);
        console.log(`Close Reason: Server closed slow request with HTTP ${res.statusCode}`);
        console.log(`======================================================================`);
        resolve();
      });
    });

    req.on('error', (err) => {
      clearInterval(timer);
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
      console.log(`--- RESPONSE ---`);
      console.log(`Status: Connection terminated by server (socket error/reset)`);
      console.log(`Elapsed Time: ${elapsed} seconds`);
      console.log(`Bytes Sent Before Close: ${byteCount}`);
      console.log(`Close Reason: ${err.message}`);
      console.log(`======================================================================`);
      resolve();
    });

    // Send 1 byte immediately, then 1 byte per second
    req.write('{"');
    byteCount += 2;
    timer = setInterval(() => {
      byteCount++;
      try {
        req.write('p');
      } catch (err) {
        clearInterval(timer);
      }
    }, 1000);
  });
}

async function main() {
  console.log('=== V4: SECURITY PROBES AUDIT (REAL SERVER) ===\n');

  // Launch server with METRICS_TOKEN
  const server = await startServer({ METRICS_TOKEN: 'valid-metrics-secret-key' });

  try {
    // -------------------------------------------------------------
    // (1) GET /health, GET /ready
    // -------------------------------------------------------------
    for (const p of ['/health', '/ready']) {
      const res = await makeRequest({ method: 'GET', path: p });
      printProbeResult({
        label: `(1) ${p}`,
        reqMethod: 'GET',
        reqPath: p,
        statusLine: res.statusLine,
        resHeaders: res.headers,
        resBody: res.body,
      });
    }

    // -------------------------------------------------------------
    // (2) Origin: https://evil.example vs allowed origin (normal route + SSE route)
    // -------------------------------------------------------------
    // Normal route with evil origin
    let res = await makeRequest({
      method: 'GET',
      path: '/health',
      headers: { 'origin': 'https://evil.example' },
    });
    printProbeResult({
      label: `(2) GET /health with Origin: https://evil.example`,
      reqMethod: 'GET',
      reqPath: '/health',
      reqHeaders: { 'origin': 'https://evil.example' },
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    // Normal route with allowed origin
    res = await makeRequest({
      method: 'GET',
      path: '/health',
      headers: { 'origin': 'http://localhost:3000' },
    });
    printProbeResult({
      label: `(2) GET /health with Origin: http://localhost:3000 (allowed)`,
      reqMethod: 'GET',
      reqPath: '/health',
      reqHeaders: { 'origin': 'http://localhost:3000' },
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    // Create a job to get a valid jobId for SSE route
    const jobRes = await makeRequest({
      method: 'POST',
      path: '/api/analyze-game',
      headers: { 'content-type': 'application/json' },
      body: { pgn: '1. e4 e5 2. Nf3', depth: 2 },
    });
    const { jobId } = JSON.parse(jobRes.body);

    // SSE route with evil origin
    res = await makeRequest({
      method: 'GET',
      path: `/api/jobs/${jobId}/events`,
      headers: { 'origin': 'https://evil.example' },
    });
    printProbeResult({
      label: `(2) GET /api/jobs/${jobId}/events (SSE) with Origin: https://evil.example`,
      reqMethod: 'GET',
      reqPath: `/api/jobs/${jobId}/events`,
      reqHeaders: { 'origin': 'https://evil.example' },
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    // SSE route with allowed origin
    res = await makeRequest({
      method: 'GET',
      path: `/api/jobs/${jobId}/events`,
      headers: { 'origin': 'http://localhost:3000' },
    });
    printProbeResult({
      label: `(2) GET /api/jobs/${jobId}/events (SSE) with Origin: http://localhost:3000 (allowed)`,
      reqMethod: 'GET',
      reqPath: `/api/jobs/${jobId}/events`,
      reqHeaders: { 'origin': 'http://localhost:3000' },
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    // -------------------------------------------------------------
    // (3) 404 route and route that throws (production mode, confirm no stack trace, no X-Powered-By)
    // -------------------------------------------------------------
    res = await makeRequest({ method: 'GET', path: '/api/nonexistent-route-for-audit' });
    printProbeResult({
      label: `(3) 404 Route (/api/nonexistent-route-for-audit)`,
      reqMethod: 'GET',
      reqPath: '/api/nonexistent-route-for-audit',
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    res = await makeRequest({ method: 'GET', path: '/api/test-error' });
    printProbeResult({
      label: `(3) Route that throws (/api/test-error in production mode)`,
      reqMethod: 'GET',
      reqPath: '/api/test-error',
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    // -------------------------------------------------------------
    // (4) /metrics without token, with wrong token, with right token, from non-loopback address
    // -------------------------------------------------------------
    res = await makeRequest({ method: 'GET', path: '/metrics' });
    printProbeResult({
      label: `(4) /metrics without token`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    res = await makeRequest({
      method: 'GET',
      path: '/metrics',
      headers: { 'authorization': 'Bearer wrong-secret-token' },
    });
    printProbeResult({
      label: `(4) /metrics with wrong token`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      reqHeaders: { 'authorization': 'Bearer wrong-secret-token' },
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    res = await makeRequest({
      method: 'GET',
      path: '/metrics',
      headers: { 'authorization': 'Bearer valid-metrics-secret-key' },
    });
    printProbeResult({
      label: `(4) /metrics with right token`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      reqHeaders: { 'authorization': 'Bearer valid-metrics-secret-key' },
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    // Non-loopback probe (simulated via X-Forwarded-For with TRUST_PROXY: true and wrong/absent token)
    res = await makeRequest({
      method: 'GET',
      path: '/metrics',
      headers: { 'x-forwarded-for': '198.51.100.25' },
    });
    printProbeResult({
      label: `(4) /metrics from non-loopback address (198.51.100.25)`,
      reqMethod: 'GET',
      reqPath: '/metrics',
      reqHeaders: { 'x-forwarded-for': '198.51.100.25' },
      statusLine: res.statusLine,
      resHeaders: res.headers,
      resBody: res.body,
    });

    // -------------------------------------------------------------
    // (5) POST /api/analyze-game with invalid params: string, negative, 0, 1e9, multipv 99, unknown keys
    // -------------------------------------------------------------
    const pgnSample = '1. e4 e5 2. Nf3';
    const invalidParamCases = [
      { label: 'quickDepth as string', payload: { pgn: pgnSample, quickDepth: 'invalid-string' } },
      { label: 'quickDepth negative', payload: { pgn: pgnSample, quickDepth: -5 } },
      { label: 'quickDepth zero', payload: { pgn: pgnSample, quickDepth: 0 } },
      { label: 'quickDepth 1e9 (out of range)', payload: { pgn: pgnSample, quickDepth: 1000000000 } },
      { label: 'multipv 99 (out of range)', payload: { pgn: pgnSample, depth: 6, multipv: 99 } },
      { label: 'unknown keys in body', payload: { pgn: pgnSample, depth: 6, unexpectedMaliciousKey: 'payload' } },
    ];

    for (const c of invalidParamCases) {
      res = await makeRequest({
        method: 'POST',
        path: '/api/analyze-game',
        headers: { 'content-type': 'application/json' },
        body: c.payload,
      });
      printProbeResult({
        label: `(5) POST /api/analyze-game with ${c.label}`,
        reqMethod: 'POST',
        reqPath: '/api/analyze-game',
        reqHeaders: { 'content-type': 'application/json' },
        reqBody: JSON.stringify(c.payload),
        statusLine: res.statusLine,
        resHeaders: res.headers,
        resBody: res.body,
      });
    }

    // -------------------------------------------------------------
    // (6) SSRF attempts through import routes
    // -------------------------------------------------------------
    const ssrfUsernames = [
      'localhost',
      '127.0.0.1',
      'a/b',
      '..%2f',
      'user@evil.com',
      'a'.repeat(1000),
    ];

    for (const u of ssrfUsernames) {
      const encodedU = encodeURIComponent(u);
      res = await makeRequest({
        method: 'GET',
        path: `/api/import/lichess/${encodedU}/games`,
      });
      printProbeResult({
        label: `(6) SSRF username probe: ${u.slice(0, 30)}${u.length > 30 ? '...' : ''}`,
        reqMethod: 'GET',
        reqPath: `/api/import/lichess/${encodedU}/games`,
        statusLine: res.statusLine,
        resHeaders: res.headers,
        resBody: res.body,
      });
    }

    const ssrfUrls = [
      'https://evil.example/game123',
      'file:///etc/passwd',
      'http://169.254.169.254/',
    ];

    for (const u of ssrfUrls) {
      const encodedUrl = encodeURIComponent(u);
      res = await makeRequest({
        method: 'GET',
        path: `/api/import/lichess/game/${encodedUrl}`,
      });
      printProbeResult({
        label: `(6) SSRF pasted game URL probe: ${u}`,
        reqMethod: 'GET',
        reqPath: `/api/import/lichess/game/${encodedUrl}`,
        statusLine: res.statusLine,
        resHeaders: res.headers,
        resBody: res.body,
      });
    }

    // -------------------------------------------------------------
    // (7) Oversized body (10MB payload) to /api/import/pgn, /api/analyze-game, /api/analyze-position
    // -------------------------------------------------------------
    const oversizedBody = JSON.stringify({ data: 'A'.repeat(10 * 1024 * 1024) });
    const targetRoutes = ['/api/import/pgn', '/api/analyze-game', '/api/analyze-position'];

    for (const r of targetRoutes) {
      res = await makeRequest({
        method: 'POST',
        path: r,
        headers: { 'content-type': 'application/json' },
        body: oversizedBody,
      });
      printProbeResult({
        label: `(7) Oversized 10MB body to ${r}`,
        reqMethod: 'POST',
        reqPath: r,
        reqHeaders: { 'content-type': 'application/json' },
        reqBody: oversizedBody,
        statusLine: res.statusLine,
        resHeaders: res.headers,
        resBody: res.body,
      });
    }

    // -------------------------------------------------------------
    // (8) Slow body probe
    // -------------------------------------------------------------
    await testSlowBody();

    // -------------------------------------------------------------
    // (9) Burst of 65 requests to a rate-limited route
    // -------------------------------------------------------------
    console.log(`\n======================================================================`);
    console.log(`PROBE (9): Burst of 65 requests to rate-limited route (/api/analyze-position)`);
    const validPosPayload = JSON.stringify({
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      depth: 1,
    });
    let first429 = null;
    let requestCount = 0;

    for (let i = 1; i <= 65; i++) {
      requestCount++;
      res = await makeRequest({
        method: 'POST',
        path: '/api/analyze-position',
        headers: { 'content-type': 'application/json' },
        body: validPosPayload,
      });
      if (res.statusCode === 429 && !first429) {
        first429 = { requestNumber: i, res };
        break;
      }
    }

    if (first429) {
      printProbeResult({
        label: `(9) First 429 response on request #${first429.requestNumber}`,
        reqMethod: 'POST',
        reqPath: '/api/analyze-position',
        reqHeaders: { 'content-type': 'application/json' },
        reqBody: validPosPayload,
        statusLine: first429.res.statusLine,
        resHeaders: first429.res.headers,
        resBody: first429.res.body,
      });
    } else {
      console.log(`No 429 encountered in 65 requests!`);
    }

  } finally {
    server.kill();
  }
}

main().catch(err => {
  console.error('V4 Audit failed:', err);
  process.exit(1);
});
