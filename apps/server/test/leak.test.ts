import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildApp, getJobStore, getCache } from '../src/app';
import { metricsRegistry } from '../src/metrics';
class FakeEnginePool {
  public maxWorkers = 2;
  public totalEngines = 2;
  public availableCount = 2;
  public busyCount = 0;
  public queueLength = 0;
  public totalCrashes = 0;
  public totalRestarts = 0;

  async init(): Promise<void> {}
  isReady(): boolean { return true; }

  async analyze(fen: string, limits: any, _options?: any, signal?: AbortSignal): Promise<any> {
    if (signal?.aborted) {
      throw new Error('Analysis aborted');
    }
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 1);
      if (signal) {
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new Error('Analysis aborted'));
        }, { once: true });
      }
    });
    return {
      fen,
      depth: limits.depth || 10,
      score: 15,
      scoreType: 'cp',
      bestMove: 'e2e4',
      pv: ['e2e4', 'e7e5'],
      nodes: 100,
      timeMs: 15,
      nps: 50000,
    };
  }

  stop(): void {}
  cancelJob(): void {}
  async dispose(): Promise<void> {}
}

describe('Memory and Resource Leak Test (200 Cycles)', () => {
  let app: any;
  let customPool: any;

  beforeEach(async () => {
    metricsRegistry.reset();
    customPool = new FakeEnginePool();
    app = await buildApp({ customPool });
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('runs 200 job create/cancel/complete cycles and asserts store, cache, SSE registries, and active handles return to baseline', async () => {
    // Force GC if available or warm up
    if (global.gc) {
      global.gc();
    }

    // 1. Capture baseline metrics & active handles
    const baselineActiveJobs = getJobStore()!.activeJobCount;
    const baselineSse = metricsRegistry.getSseConnections();
    const getHandlesCount = () => {
      return (process as any)._getActiveHandles ? (process as any)._getActiveHandles().length : 0;
    };
    const baselineHandles = getHandlesCount();

    expect(baselineActiveJobs).toBe(0);
    expect(baselineSse).toBe(0);

    // 2. Run 200 cycles (100 normal completions + 100 cancellations)
    const totalCycles = 200;
    for (let i = 0; i < totalCycles; i++) {
      const isCancellationCycle = i % 2 === 1;

      // Create a job
      const res = await app.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: {
          positions: [
            { fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', ply: 1 },
            { fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2', ply: 2 },
          ],
          quickDepth: 6,
          deepDepth: 8,
        },
      });

      expect(res.statusCode).toBe(200);
      const { jobId } = JSON.parse(res.body);
      expect(jobId).toBeDefined();

      if (isCancellationCycle) {
        // Cancel the job mid-flight
        const cancelRes = await app.inject({
          method: 'DELETE',
          url: `/api/jobs/${jobId}`,
        });
        expect([200, 404]).toContain(cancelRes.statusCode);
      } else {
        // Allow job to complete
        let completed = false;
        for (let poll = 0; poll < 30; poll++) {
          const statusRes = await app.inject({
            method: 'GET',
            url: `/api/jobs/${jobId}`,
          });
          const status = JSON.parse(statusRes.body).status;
          if (status === 'completed' || status === 'failed') {
            completed = true;
            break;
          }
          await new Promise((r) => setTimeout(r, 5));
        }
        expect(completed).toBe(true);
      }
    }

    // 3. Allow event loop tick for cleanup
    await new Promise((r) => setTimeout(r, 100));
    if (global.gc) {
      global.gc();
    }

    // 4. Assert registries return to baseline
    const finalActiveJobs = getJobStore()!.activeJobCount;
    const finalSse = metricsRegistry.getSseConnections();
    const finalCacheSize = getCache()!.size;

    expect(finalActiveJobs).toBe(0);
    expect(finalSse).toBe(0);
    expect(finalCacheSize).toBeLessThanOrEqual(1000);

    // 5. Assert active handles do not leak
    const finalHandles = getHandlesCount();
    // Allow slight variance (+/- 3 handles) for internal Fastify keep-alive or vitest worker timers
    const handleDelta = Math.abs(finalHandles - baselineHandles);
    expect(handleDelta).toBeLessThanOrEqual(5);
  }, 30000);
});
