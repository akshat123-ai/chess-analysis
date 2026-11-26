import { describe, it, expect, afterEach } from 'vitest';
import http from 'http';
import { buildApp, getJobStore } from '../src/app';

describe('SSE Robustness & Connection Management', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('heartbeat comment appears and proxy buffering headers are set', async () => {
    process.env.SSE_HEARTBEAT_MS = '1000'; // 1 second heartbeat

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      queueLength: 0,
      analyze: () => new Promise(() => {}), // stays pending
    };

    const app = await buildApp({ customPool: fakePool });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const port = (app.server.address() as any).port;

    try {
      const jobStore = getJobStore()!;
      const job = jobStore.createJob({
        positions: [{ fen: '8/8/8/8/8/8/8/8 w - - 0 1' } as any],
      });

      const heartbeatReceived = await new Promise<boolean>((resolve, reject) => {
        let receivedHeartbeat = false;
        const req = http.get(
          {
            hostname: '127.0.0.1',
            port,
            path: `/api/jobs/${job.id}/events`,
          },
          (res) => {
            expect(res.headers['x-accel-buffering']).toBe('no');
            expect(res.headers['cache-control']).toContain('no-transform');
            expect(res.headers['content-type']).toBe('text/event-stream');

            res.on('data', (chunk) => {
              const text = chunk.toString();
              if (text.includes(': heartbeat\n\n')) {
                receivedHeartbeat = true;
                req.destroy();
                resolve(true);
              }
            });
          }
        );

        req.on('error', (err) => {
          if (!receivedHeartbeat) reject(err);
        });

        setTimeout(() => {
          if (!receivedHeartbeat) {
            req.destroy();
            resolve(false);
          }
        }, 2500);
      });

      expect(heartbeatReceived).toBe(true);
    } finally {
      await app.close();
    }
  });

  it('per-IP concurrent SSE cap returns SERVER_BUSY and client abort frees slot', async () => {
    process.env.SSE_MAX_CONCURRENT_PER_IP = '2';

    const fakePool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      queueLength: 0,
      analyze: () => new Promise(() => {}),
    };

    const app = await buildApp({ customPool: fakePool });
    await app.listen({ port: 0, host: '127.0.0.1' });
    const port = (app.server.address() as any).port;

    try {
      const jobStore = getJobStore()!;
      const job = jobStore.createJob({
        positions: [{ fen: '8/8/8/8/8/8/8/8 w - - 0 1' } as any],
      });

      const ip = '198.51.100.42';

      // Connect client 1
      const req1 = http.request({
        hostname: '127.0.0.1',
        port,
        path: `/api/jobs/${job.id}/events`,
        headers: { 'x-forwarded-for': ip },
      });
      req1.end();

      // Connect client 2
      const req2 = http.request({
        hostname: '127.0.0.1',
        port,
        path: `/api/jobs/${job.id}/events`,
        headers: { 'x-forwarded-for': ip },
      });
      req2.end();

      // Wait a moment for connection handlers
      await new Promise(r => setTimeout(r, 100));

      // Connect client 3 - should get 503 SERVER_BUSY
      const client3Status = await new Promise<number>((resolve, reject) => {
        const req3 = http.request({
          hostname: '127.0.0.1',
          port,
          path: `/api/jobs/${job.id}/events`,
          headers: { 'x-forwarded-for': ip },
        }, (res) => {
          resolve(res.statusCode || 0);
        });
        req3.on('error', reject);
        req3.end();
      });

      expect(client3Status).toBe(503);

      // Now destroy client 1 (simulating client abort)
      req1.destroy();
      await new Promise(r => setTimeout(r, 100));

      // Now client 4 can connect because slot was freed
      const client4Status = await new Promise<number>((resolve, reject) => {
        const req4 = http.request({
          hostname: '127.0.0.1',
          port,
          path: `/api/jobs/${job.id}/events`,
          headers: { 'x-forwarded-for': ip },
        }, (res) => {
          resolve(res.statusCode || 0);
          req4.destroy();
        });
        req4.on('error', reject);
        req4.end();
      });

      expect(client4Status).toBe(200);

      req2.destroy();
    } finally {
      await app.close();
    }
  });
});
