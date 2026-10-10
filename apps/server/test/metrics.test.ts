import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { buildApp } from '../src/app';
import { metricsRegistry } from '../src/metrics';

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
    const app = await buildApp(fakePool);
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
    const app = await buildApp(fakePool);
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
    const app = await buildApp(fakePool);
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
    const app = await buildApp(fakePool);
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
});
