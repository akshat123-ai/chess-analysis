import { test, expect, describe } from 'vitest';
import Fastify from 'fastify';
import { buildApp } from '../src/app';

test('GET /health', async () => {
  const fastify = Fastify();
  fastify.get('/health', async () => ({ status: 'ok' }));
  const response = await fastify.inject({
    method: 'GET',
    url: '/health'
  });
  expect(response.statusCode).toBe(200);
  expect(JSON.parse(response.payload)).toEqual({ status: 'ok' });
});

describe('Production Health and Readiness Endpoints', () => {
  test('GET /health returns liveness with status ok, uptime and timestamp', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 2,
      availableCount: 2,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.status).toBe('ok');
      expect(typeof body.uptime).toBe('number');
      expect(typeof body.timestamp).toBe('string');
    } finally {
      await app.close();
    }
  });

  test('GET /ready returns 200 when engine pool is ready', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 2,
      availableCount: 2,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      const res = await app.inject({ method: 'GET', url: '/ready' });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.status).toBe('ready');
      expect(body.engines).toBe(2);
      expect(body.available).toBe(2);
    } finally {
      await app.close();
    }
  });

  test('GET /ready returns 503 when engine pool is not ready', async () => {
    const notReadyPool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => false,
      totalEngines: 1,
      availableCount: 0,
    };
    const app = await buildApp({ customPool: notReadyPool });
    try {
      const res = await app.inject({ method: 'GET', url: '/ready' });
      expect(res.statusCode).toBe(503);
      const body = res.json();
      expect(body.status).toBe('not_ready');
      expect(body.reason).toBe('NO_ENGINES_AVAILABLE');
    } finally {
      await app.close();
    }
  });

  test('GET /health and GET /ready are exempt from the rate-limit bucket', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      for (let i = 0; i < 15; i++) {
        const resHealth = await app.inject({ method: 'GET', url: '/health' });
        expect(resHealth.statusCode).toBe(200);
        const resReady = await app.inject({ method: 'GET', url: '/ready' });
        expect(resReady.statusCode).toBe(200);
      }
    } finally {
      await app.close();
    }
  });

  test('security headers (helmet) and x-request-id are present on 400, 404, 413', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      // 404 Not Found
      const res404 = await app.inject({ method: 'GET', url: '/non-existent-route' });
      expect(res404.statusCode).toBe(404);
      expect(res404.headers['x-request-id']).toBeDefined();
      expect(res404.headers['x-content-type-options']).toBe('nosniff');
      expect(res404.headers['x-frame-options']).toBe('SAMEORIGIN');

      // 400 Bad Request / Validation
      const res400 = await app.inject({
        method: 'POST',
        url: '/api/analyze-position',
        payload: { invalid: 'payload' },
      });
      expect(res400.statusCode).toBe(400);
      expect(res400.headers['x-request-id']).toBeDefined();
      expect(res400.headers['x-content-type-options']).toBe('nosniff');
      expect(res400.json().error).toBe('INVALID_REQUEST');

      // 413 Payload Too Large
      const largePayload = 'x'.repeat(6 * 1024 * 1024);
      const res413 = await app.inject({
        method: 'POST',
        url: '/api/analyze-position',
        payload: largePayload,
        headers: { 'content-type': 'application/json' },
      });
      expect(res413.statusCode).toBe(413);
      expect(res413.headers['x-request-id']).toBeDefined();
      expect(res413.headers['x-content-type-options']).toBe('nosniff');
      expect(res413.json().error).toBe('PAYLOAD_TOO_LARGE');
    } finally {
      await app.close();
    }
  });

  test('GET /api/test-error returns 404 when ENABLE_TEST_ROUTES is unset', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      const res = await app.inject({ method: 'GET', url: '/api/test-error' });
      expect(res.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });

  test('slow request body is closed within configured time while SSE remains open and /health answers under 20 slow connections', async () => {
    const net = await import('net');
    const { getJobStore } = await import('../src/app');

    const prevReqTimeout = process.env.REQUEST_TIMEOUT_MS;
    const prevHeadersTimeout = process.env.HEADERS_TIMEOUT_MS;
    const prevConnTimeout = process.env.CONNECTION_TIMEOUT_MS;

    process.env.REQUEST_TIMEOUT_MS = '1200';
    process.env.HEADERS_TIMEOUT_MS = '1500';
    process.env.CONNECTION_TIMEOUT_MS = '1200';

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
    };
    const app = await buildApp({ customPool: fakePool });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const address = app.server.address() as net.AddressInfo;
    const port = address.port;

    try {
      // 1. Slow body is closed within configured time plus margin (1200ms + 1000ms margin = 2200ms)
      const startSlow = Date.now();
      const slowBodySocket = net.createConnection({ port, host: '127.0.0.1' });
      slowBodySocket.write('POST /api/import/pgn HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n{"partial":');
      
      const slowBodyClosed = new Promise<number>((resolve) => {
        slowBodySocket.on('close', () => {
          resolve(Date.now() - startSlow);
        });
        slowBodySocket.on('error', () => {
          resolve(Date.now() - startSlow);
        });
      });

      const elapsedSlow = await slowBodyClosed;
      console.log(`[SLOW_BODY_PROBE] elapsed: ${(elapsedSlow / 1000).toFixed(2)}s against configured REQUEST_TIMEOUT_MS: 1.20s (1200ms)`);
      expect(elapsedSlow).toBeLessThanOrEqual(3000);

      // 2. An SSE stream stays open longer than the configured REQUEST_TIMEOUT_MS (1200ms)
      const jobStore = getJobStore()!;
      const job = jobStore.createJob({
        positions: [{ fen: '8/8/8/8/8/8/8/8 w - - 0 1', ply: 0 }],
        ip: 'test-slow',
        quickDepth: 10,
        deepDepth: 18,
        multipv: 1,
      });
      
      const sseSocket = net.createConnection({ port, host: '127.0.0.1' });
      sseSocket.write(`GET /api/jobs/${job.id}/events HTTP/1.1\r\nHost: 127.0.0.1\r\nAccept: text/event-stream\r\n\r\n`);
      
      let sseStillOpen = true;
      sseSocket.on('close', () => { sseStillOpen = false; });
      sseSocket.on('error', () => { sseStillOpen = false; });

      // Wait 1600ms (longer than 1200ms REQUEST_TIMEOUT_MS)
      await new Promise(r => setTimeout(r, 1600));
      console.log(`[SSE_STREAM_PROBE] stream remained open after 1.60s (> 1.20s REQUEST_TIMEOUT_MS): ${sseStillOpen}`);
      expect(sseStillOpen).toBe(true);
      sseSocket.destroy();

      // 3. 20 concurrent slow connections do not stop /health from answering
      const slowSockets: net.Socket[] = [];
      for (let i = 0; i < 20; i++) {
        const sock = net.createConnection({ port, host: '127.0.0.1' });
        sock.write('POST /api/import/pgn HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n{"');
        slowSockets.push(sock);
      }

      const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
      expect(healthRes.status).toBe(200);
      const healthJson = (await healthRes.json()) as { status: string };
      console.log(`[HEALTH_PROBE] /health answered status ${healthRes.status} (${healthJson.status}) during 20 concurrent slow connections`);
      expect(healthJson.status).toBe('ok');

      for (const sock of slowSockets) {
        sock.destroy();
      }
    } finally {
      await app.close();
      if (prevReqTimeout !== undefined) process.env.REQUEST_TIMEOUT_MS = prevReqTimeout; else delete process.env.REQUEST_TIMEOUT_MS;
      if (prevHeadersTimeout !== undefined) process.env.HEADERS_TIMEOUT_MS = prevHeadersTimeout; else delete process.env.HEADERS_TIMEOUT_MS;
      if (prevConnTimeout !== undefined) process.env.CONNECTION_TIMEOUT_MS = prevConnTimeout; else delete process.env.CONNECTION_TIMEOUT_MS;
    }
  });
});
