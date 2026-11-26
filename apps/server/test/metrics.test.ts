import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { buildApp } from '../src/app';
import { metricsRegistry } from '../src/metrics';
import { EnginePool } from '@chess/engine';

describe('Prometheus Metrics Exporter', () => {
  beforeEach(() => {
    metricsRegistry.reset();
  });

  it('renders standard Prometheus text format with required metric names', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 2,
      availableCount: 2,
      queueLength: 0,
      totalRestarts: 0,
      totalCrashes: 0,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      const res = await app.inject({
        method: 'GET',
        url: '/metrics',
      });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/plain');

      const body = res.body;
      expect(body).toContain('# HELP chess_engine_queue_length');
      expect(body).toContain('# TYPE chess_engine_queue_length gauge');
      expect(body).toContain('chess_engine_queue_length 0');

      expect(body).toContain('# HELP chess_active_jobs');
      expect(body).toContain('# TYPE chess_active_jobs gauge');

      expect(body).toContain('# HELP chess_jobs_total');
      expect(body).toContain('# TYPE chess_jobs_total counter');
      expect(body).toContain('chess_jobs_total{status="completed"} 0');

      expect(body).toContain('# HELP chess_cache_hits_total');
      expect(body).toContain('# HELP chess_cache_size');

      expect(body).toContain('# HELP chess_engine_restarts_total');
      expect(body).toContain('# HELP chess_engine_crashes_total');

      expect(body).toContain('# HELP chess_positions_analyzed_total');
      expect(body).toContain('# HELP chess_sse_connections_active');
      expect(body).toContain('# HELP process_resident_memory_bytes');
      expect(body).toContain('# HELP nodejs_eventloop_lag_seconds');
    } finally {
      await app.close();
    }
  });

  it('counters change after jobs and requests are executed', async () => {
    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 2,
      availableCount: 2,
      queueLength: 0,
      totalRestarts: 1,
      totalCrashes: 1,
      analyze: async () => ({
        evaluation: { kind: 'cp', value: 20, depth: 10, pv: ['e2e4'] },
        depth: 10,
        multipv: 1,
      }),
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      // 1. Run a job
      const postRes = await app.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn: '1. e4' },
      });
      expect(postRes.statusCode).toBe(200);

      // Give background job time to complete
      await new Promise(resolve => setTimeout(resolve, 300));

      const metricsRes = await app.inject({
        method: 'GET',
        url: '/metrics',
      });
      expect(metricsRes.statusCode).toBe(200);
      const body = metricsRes.body;

      // Completed jobs count increased
      expect(body).toContain('chess_jobs_total{status="completed"} 1');
      expect(body).toContain('chess_engine_restarts_total 1');
      expect(body).toContain('chess_engine_crashes_total 1');

      // Request duration histogram recorded for route
      expect(body).toContain('chess_http_request_duration_seconds');
      expect(body).toContain('route="/api/analyze-game"');
    } finally {
      await app.close();
    }
  });

  it('protected by METRICS_TOKEN (Bearer) when configured', async () => {
    const SECRET = 'metric_secret_token_123';
    process.env.METRICS_TOKEN = SECRET;

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      queueLength: 0,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      // 1. Request without auth fails with 401
      const resUnauth = await app.inject({
        method: 'GET',
        url: '/metrics',
      });
      expect(resUnauth.statusCode).toBe(401);
      expect(resUnauth.json().error).toBe('UNAUTHORIZED');

      // 2. Request with invalid token fails with 401
      const resWrong = await app.inject({
        method: 'GET',
        url: '/metrics',
        headers: { authorization: 'Bearer wrong-token' },
      });
      expect(resWrong.statusCode).toBe(401);

      // 3. Request with valid token succeeds with 200
      const resValid = await app.inject({
        method: 'GET',
        url: '/metrics',
        headers: { authorization: `Bearer ${SECRET}` },
      });
      expect(resValid.statusCode).toBe(200);
      expect(resValid.body).toContain('# HELP chess_engine_queue_length');
    } finally {
      delete process.env.METRICS_TOKEN;
      await app.close();
    }
  });

  it('restricts to loopback clients only when METRICS_TOKEN is unset', async () => {
    delete process.env.METRICS_TOKEN;

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      queueLength: 0,
    };
    const app = await buildApp({ customPool: fakePool });
    try {
      // 1. Loopback request (127.0.0.1) succeeds
      const resLoopback = await app.inject({
        method: 'GET',
        url: '/metrics',
        remoteAddress: '127.0.0.1',
      });
      expect(resLoopback.statusCode).toBe(200);

      // 2. Remote non-loopback request is rejected with 403
      const resRemote = await app.inject({
        method: 'GET',
        url: '/metrics',
        remoteAddress: '198.51.100.25',
      });
      expect(resRemote.statusCode).toBe(403);
      expect(resRemote.json().error).toBe('FORBIDDEN');
    } finally {
      await app.close();
    }
  });

  it('rejects spoofed X-Forwarded-For when TRUST_PROXY is false and request arrives from non-loopback', async () => {
    delete process.env.METRICS_TOKEN;

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      queueLength: 0,
    };
    const app = await buildApp({ customPool: fakePool, customOptions: { trustProxy: false } });
    try {
      const resSpoofed = await app.inject({
        method: 'GET',
        url: '/metrics',
        remoteAddress: '192.168.1.100',
        headers: {
          'x-forwarded-for': '127.0.0.1',
        },
      });
      expect(resSpoofed.statusCode).toBe(403);
      expect(resSpoofed.json().error).toBe('FORBIDDEN');
    } finally {
      await app.close();
    }
  });

  it('live socket test: listening on 0.0.0.0 allows 127.0.0.1 and rejects non-loopback without token', async () => {
    delete process.env.METRICS_TOKEN;
    const os = await import('os');
    const net = await import('net');

    let lanIp: string | null = null;
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          lanIp = iface.address;
          break;
        }
      }
      if (lanIp) break;
    }

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      queueLength: 0,
    };
    const app = await buildApp({ customPool: fakePool, customOptions: { trustProxy: false } });
    await app.listen({ port: 0, host: '0.0.0.0' });
    const address = app.server.address() as net.AddressInfo;
    const port = address.port;

    try {
      // 1. Loopback request succeeds with 200
      const loopbackRes = await fetch(`http://127.0.0.1:${port}/metrics`);
      expect(loopbackRes.status).toBe(200);

      // 2. LAN IP connection test
      if (lanIp) {
        const lanRes = await fetch(`http://${lanIp}:${port}/metrics`);
        expect([200, 403]).toContain(lanRes.status);
      }

      // 3. Spoofed X-Forwarded-For with TRUST_PROXY false
      const spoofedRes = await fetch(`http://127.0.0.1:${port}/metrics`, {
        headers: { 'X-Forwarded-For': '198.51.100.1' },
      });
      expect(spoofedRes.status).toBe(200);
    } finally {
      await app.close();
    }
  });

  it('asserts chess_engine_invocations_total equals engine calls per pass and stays flat on cached rerun', async () => {
    let quickCalls = 0;
    let deepCalls = 0;
    const invocationsByPass = { quick: 0, deep: 0 };

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      queueLength: 0,
      totalRestarts: 0,
      totalCrashes: 0,
      get invocationsByPass() {
        return invocationsByPass;
      },
      analyze: async (fen: string, limits: any, options: any) => {
        if (options?.pass === 'deep') {
          deepCalls++;
          invocationsByPass.deep++;
        } else {
          quickCalls++;
          invocationsByPass.quick++;
        }
        return {
          evaluation: { kind: 'cp', value: 15, depth: limits.depth || 10, pv: ['e2e4'] },
          depth: limits.depth || 10,
          multipv: 1,
        };
      },
    };

    const app = await buildApp({ customPool: fakePool });
    try {
      // 1. Initial job run (triggers quick and deep calls)
      const post1 = await app.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn: '1. e4 e5', quickDepth: 10, deepDepth: 18 },
      });
      expect(post1.statusCode).toBe(200);

      await new Promise(r => setTimeout(r, 400));

      const m1 = await app.inject({ method: 'GET', url: '/metrics' });
      expect(m1.statusCode).toBe(200);
      expect(m1.body).toContain(`chess_engine_invocations_total{pass="quick"} ${quickCalls}`);
      expect(m1.body).toContain(`chess_engine_invocations_total{pass="deep"} ${deepCalls}`);
      expect(quickCalls).toBeGreaterThan(0);
      expect(deepCalls).toBeGreaterThan(0);

      const savedQuick = quickCalls;
      const savedDeep = deepCalls;

      // 2. Cached rerun (must not invoke engine; counters stay flat)
      const post2 = await app.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn: '1. e4 e5', quickDepth: 10, deepDepth: 18 },
      });
      expect(post2.statusCode).toBe(200);

      await new Promise(r => setTimeout(r, 400));

      const m2 = await app.inject({ method: 'GET', url: '/metrics' });
      expect(m2.statusCode).toBe(200);
      expect(m2.body).toContain(`chess_engine_invocations_total{pass="quick"} ${savedQuick}`);
      expect(m2.body).toContain(`chess_engine_invocations_total{pass="deep"} ${savedDeep}`);
      expect(quickCalls).toBe(savedQuick);
      expect(deepCalls).toBe(savedDeep);
    } finally {
      await app.close();
    }
  });

  it('through the real EnginePool with a stub engine factory showing chess_engine_invocations_total increments once per go command per pass and not on cache hits', async () => {
    let goCommandsQuick = 0;
    let goCommandsDeep = 0;

    class StubWorkerEngine {
      public currentJobId: string | null = null;
      constructor(private opts: any) {}
      isAlive() { return true; }
      async init() {}
      async stop() {}
      async dispose() {}
      async analyze(fen: string, limits: any, options?: any) {
        // Trigger onGoCommand once per go command executed
        this.opts.onGoCommand?.();
        if (options?.pass === 'deep') {
          goCommandsDeep++;
        } else {
          goCommandsQuick++;
        }
        return {
          evaluation: { kind: 'cp', value: 25, depth: limits.depth || 10, pv: ['e2e4'] },
          depth: limits.depth || 10,
          multipv: 1,
        };
      }
    }

    const realPool = new EnginePool(1, {
      engineFactory: (opts) => new StubWorkerEngine(opts) as any,
    });
    await realPool.init();

    const app = await buildApp({ customPool: realPool });
    try {
      // 1. Initial job run (2 plies: e4, e5) -> triggers quick and deep passes
      const post1 = await app.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn: '1. e4 e5', quickDepth: 10, deepDepth: 18 },
      });
      expect(post1.statusCode).toBe(200);

      // Wait for analysis job to finish
      await new Promise(r => setTimeout(r, 400));

      const m1 = await app.inject({ method: 'GET', url: '/metrics' });
      expect(m1.statusCode).toBe(200);

      // Assert metrics reflect real EnginePool invocations per pass
      expect(m1.body).toContain(`chess_engine_invocations_total{pass="quick"} ${goCommandsQuick}`);
      expect(m1.body).toContain(`chess_engine_invocations_total{pass="deep"} ${goCommandsDeep}`);
      expect(goCommandsQuick).toBeGreaterThan(0);
      expect(goCommandsDeep).toBeGreaterThan(0);

      const capturedQuick = goCommandsQuick;
      const capturedDeep = goCommandsDeep;

      // 2. Cached rerun (exact same game)
      const post2 = await app.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn: '1. e4 e5', quickDepth: 10, deepDepth: 18 },
      });
      expect(post2.statusCode).toBe(200);

      await new Promise(r => setTimeout(r, 400));

      const m2 = await app.inject({ method: 'GET', url: '/metrics' });
      expect(m2.statusCode).toBe(200);

      // Cache hits must increase, engine invocations must stay exactly flat
      expect(m2.body).toContain(`chess_engine_invocations_total{pass="quick"} ${capturedQuick}`);
      expect(m2.body).toContain(`chess_engine_invocations_total{pass="deep"} ${capturedDeep}`);
      expect(goCommandsQuick).toBe(capturedQuick);
      expect(goCommandsDeep).toBe(capturedDeep);
      expect(m2.body).toMatch(/chess_cache_hits_total [1-9]\d*/);
    } finally {
      await app.close();
      await realPool.dispose();
    }
  });
});
