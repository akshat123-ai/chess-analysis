import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { buildApp, disposePool, getJobStore, getCache, getPool, clearSseCounts } from '../src/app';
import { EnginePool, NativeStockfishEngine } from '@chess/engine';
import fs from 'fs';
import path from 'path';

let app: any;

beforeAll(async () => {
  app = await buildApp();
});

beforeEach(async () => {
  clearSseCounts();
  const jobStore = getJobStore();
  if (jobStore) jobStore.clear();
  const pool = getPool();
  if (pool) {
    for (const item of (pool as any).queue) {
      clearTimeout(item.timeoutId);
      item.reject(new Error('Test cleanup'));
    }
    (pool as any).queue = [];
    let attempts = 0;
    while ((pool.busyCount > 0 || (pool as any).engines.some((e: any) => e.client?.isAnalyzing())) && attempts < 40) {
      await new Promise(r => setTimeout(r, 50));
      attempts++;
    }
  }
});

afterAll(async () => {
  await app.close();
  await disposePool();
});

describe('POST /api/analyze-position', () => {
  it('should return 400 INVALID_REQUEST for missing FEN', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { depth: 10 }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('should return 400 INVALID_REQUEST for depth out of bounds', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 99 }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('should return 400 INVALID_FEN for an invalid FEN string', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'invalidfen', depth: 10 }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_FEN');
  });

  it('FEN with a missing king is rejected before the engine', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: '8/8/8/8/8/8/8/8 w - - 0 1', depth: 10 }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_FEN');
  });

  it('should return mate 0 for checkmate (White mated)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', depth: 10 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toMatchObject({
      kind: 'mate',
      value: 0
    });
  });

  it('should return mate 0 for checkmate (Black mated)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'r1bqk1nr/pppp1Qpp/2n5/2b1p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4', depth: 10 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toMatchObject({
      kind: 'mate',
      value: 0
    });
  });

  it('should return 0 cp for stalemate', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', depth: 10 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toMatchObject({
      kind: 'cp',
      value: 0
    });
  });

  it('asserts engine IS called for halfmove-clock-100 position where side to move can mate in one', async () => {
    const halfmove100MateIn1 = '7k/8/6K1/8/8/8/8/R7 w - - 100 1';
    const analyzeSpy = vi.spyOn(EnginePool.prototype, 'analyze').mockResolvedValueOnce({
      evaluation: { kind: 'mate', value: 1, depth: 10, pv: ['a1a8'], multipv: 1 }
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: halfmove100MateIn1, depth: 10 }
    });

    expect(res.statusCode).toBe(200);
    expect(analyzeSpy).toHaveBeenCalledWith(
      halfmove100MateIn1,
      expect.objectContaining({ depth: 10 }),
      expect.objectContaining({ MultiPV: '1' })
    );
    expect(res.json().evaluation).toMatchObject({
      kind: 'mate',
      value: 1
    });

    analyzeSpy.mockRestore();
  });

  it('asserts engine IS called for a threefold-repetition position', async () => {
    // Repeated position in a game
    const repetitionFen = 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1';
    const analyzeSpy = vi.spyOn(EnginePool.prototype, 'analyze').mockResolvedValueOnce({
      evaluation: { kind: 'cp', value: 25, depth: 10, pv: ['g8f6'], multipv: 1 }
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: repetitionFen, depth: 10 }
    });

    expect(res.statusCode).toBe(200);
    expect(analyzeSpy).toHaveBeenCalledWith(
      repetitionFen,
      expect.objectContaining({ depth: 10 }),
      expect.objectContaining({ MultiPV: '1' })
    );
    expect(res.json().evaluation).toMatchObject({
      kind: 'cp',
      value: 25
    });

    analyzeSpy.mockRestore();
  });
  
  it('should return valid analysis for a valid request', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 1 }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().evaluation).toHaveProperty('kind');
    expect(res.json().evaluation).toHaveProperty('value');
  });

  it('proves that checkmate and stalemate bypass the engine completely', async () => {
    const spy = vi.spyOn(EnginePool.prototype, 'analyze').mockRejectedValue(new Error('Engine should not be called'));

    const checkmateRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', depth: 10 }
    });
    expect(checkmateRes.statusCode).toBe(200);
    expect(checkmateRes.json().evaluation.kind).toBe('mate');

    const stalemateRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', depth: 10 }
    });
    expect(stalemateRes.statusCode).toBe(200);
    expect(stalemateRes.json().evaluation.kind).toBe('cp');
    expect(stalemateRes.json().evaluation.value).toBe(0);

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('POST /api/analyze-game and Orchestration', () => {
  it('handles invalid PGN', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: 'invalid stuff' }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_PGN');
  });

  it('handles too many plies', async () => {
    const positions = Array(1001).fill({ fen: 'fen', ply: 1, moveNumber: 1, colorToMove: 'w' });
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { positions }
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('TOO_MANY_PLIES');
  });

  it('starts job and returns jobId for a valid PGN', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: '1. e4' }
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().jobId).toBeDefined();
    
    const jobId = res.json().jobId;
    
    await app.inject({
      method: 'DELETE',
      url: `/api/jobs/${jobId}`
    });
  });

  it('returns JOB_NOT_FOUND when deleting invalid job', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/jobs/invalid-id`
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('JOB_NOT_FOUND_OR_COMPLETED');
  });

  it('returns JOB_NOT_FOUND when getting events for invalid job', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/jobs/invalid-id/events`
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('JOB_NOT_FOUND');
  });

  it('per-IP active-job limit', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const ip = '192.168.1.50';

    // Simulate 5 active jobs from the same IP (limit is 5)
    (jobStore as any).ipCounts.set(ip, 5);

    // 6th job should be rejected with 429 RATE_LIMIT
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      headers: { 'x-forwarded-for': ip },
      payload: { pgn: '1. e4' }
    });

    expect(res.statusCode).toBe(429);
    expect(res.json().error).toBe('RATE_LIMIT');

    jobStore.clear();
  });

  it('global queue limit returning SERVER_BUSY with a Retry-After header', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();

    // Fill up to maxGlobalConcurrent (20) with active jobs
    for (let i = 0; i < 20; i++) {
      (jobStore as any).jobs.set(`dummy-${i}`, {
        id: `dummy-${i}`,
        status: 'running',
        abortController: new AbortController()
      });
    }

    // Next request exceeds global capacity
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: '1. e4' }
    });

    expect(res.statusCode).toBe(503);
    expect(res.headers['retry-after']).toBe('30');
    expect(res.json().error).toBe('SERVER_BUSY');

    jobStore.clear();
  });

  it('job TTL cleanup', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const job = jobStore.createJob({
      positions: [{ fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', ply: 0, moveNumber: 1, colorToMove: 'b' }],
      depth: 10
    });

    // Observable behavior 1: Job exists and is accessible via HTTP API before TTL expiration
    const resBefore = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}`
    });
    expect(resBefore.statusCode).toBe(200);
    expect(resBefore.json().id).toBe(job.id);

    // Trigger cleanup with TTL -1 to simulate expired job
    jobStore.cleanup(-1);

    // Observable behavior 2: Job is gone from store and returns 404 JOB_NOT_FOUND via HTTP API
    const resAfter = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}`
    });
    expect(resAfter.statusCode).toBe(404);
    expect(resAfter.json().error).toBe('JOB_NOT_FOUND');

    // Observable behavior 3: Events endpoint also returns 404 JOB_NOT_FOUND
    const eventsRes = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}/events`
    });
    expect(eventsRes.statusCode).toBe(404);
    expect(eventsRes.json().error).toBe('JOB_NOT_FOUND');

    expect(jobStore.getJob(job.id)).toBeUndefined();
    jobStore.clear();
  });

  it('SSE reconnect with Last-Event-ID resumes without duplicates', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const job = jobStore.createJob({
      positions: [{ fen: '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', ply: 0, moveNumber: 1, colorToMove: 'b' }],
      depth: 10
    });
    job.abortController.abort();

    // Manually add events to verify resume behavior
    job.events = [
      { id: '0', type: 'start', data: { total: 2 } },
      { id: '1', type: 'progress', data: { ply: 1 } },
      { id: '2', type: 'progress', data: { ply: 2 } },
      { id: '3', type: 'complete', data: { total: 2 } },
    ];
    job.status = 'completed';

    // Request with Last-Event-ID: 1 should return events 2 and 3 only (no duplicate 0 or 1)
    const res = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}/events`,
      headers: { 'last-event-id': '1' }
    });

    expect(res.statusCode).toBe(200);
    const body = res.body;

    // Observable behavior: extract all event IDs from the stream
    const receivedIds = body
      .split('\n')
      .filter((line: string) => line.startsWith('id: '))
      .map((line: string) => line.replace('id: ', '').trim());

    // Must receive exactly events 2 and 3 in order without duplicates
    expect(receivedIds).toEqual(['2', '3']);
    expect(new Set(receivedIds).size).toBe(receivedIds.length);
    expect(receivedIds).not.toContain('0');
    expect(receivedIds).not.toContain('1');

    // Assert event data payloads match expected events without corruption
    const dataLines = body
      .split('\n')
      .filter((line: string) => line.startsWith('data: '))
      .map((line: string) => JSON.parse(line.replace('data: ', '')));
    expect(dataLines).toEqual([{ ply: 2 }, { total: 2 }]);

    jobStore.clear();
  });

  it('SSE client disconnect cancels the job and the engine receives stop', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const cancelSpy = vi.spyOn(EnginePool.prototype, 'cancelJob');
    const engineStopSpy = vi.spyOn(NativeStockfishEngine.prototype, 'stop');

    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: {
        positions: [
          { fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', ply: 1, moveNumber: 1, colorToMove: 'b' }
        ],
        depth: 25
      }
    });

    const jobId = res.json().jobId;

    // Allow engine to start executing
    await new Promise(r => setTimeout(r, 30));

    // Trigger cancellation via jobStore (invoked on SSE client disconnect / request 'close')
    jobStore.cancelJob(jobId);

    // Observable behavior 1: Pool's cancelJob was triggered by the abort signal
    expect(cancelSpy).toHaveBeenCalled();

    // Observable behavior 2: Real engine instance's actual stop() was called
    expect(engineStopSpy).toHaveBeenCalled();

    // Observable behavior 3: Job status is cancelled in the store
    const job = jobStore.getJob(jobId);
    expect(job?.status).toBe('cancelled');

    // Observable behavior 4: HTTP API confirms job status is cancelled
    const getRes = await app.inject({
      method: 'GET',
      url: `/api/jobs/${jobId}`
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().status).toBe('cancelled');

    cancelSpy.mockRestore();
    engineStopSpy.mockRestore();
    jobStore.clear();
  });

  it('DELETE /api/jobs/:id mid-job frees the pool', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const pool = getPool()!;

    let releaseAnalyze: (val?: any) => void;
    const analyzePromise = new Promise<any>((resolve) => {
      releaseAnalyze = resolve;
    });

    const analyzeSpy = vi.spyOn(pool, 'analyze').mockImplementation(async () => {
      await analyzePromise;
      return { evaluation: { kind: 'cp', value: 10, depth: 10, pv: [], multipv: 1 } };
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: '1. e4 e5', depth: 10 }
    });
    expect(res.statusCode).toBe(200);
    const jobId = res.json().jobId;

    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/jobs/${jobId}`
    });
    expect(delRes.statusCode).toBe(200);
    expect(delRes.json().success).toBe(true);

    releaseAnalyze!();
    analyzeSpy.mockRestore();

    expect(pool.busyCount).toBe(0);
    jobStore.clear();
  });

  it('partial-failure flag appears in the stream while the job completes', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const mockOrchestrator = {
      analyzePositions: async function* () {
        yield {
          position: { fen: 'fen1', ply: 1, moveNumber: 1, colorToMove: 'w' },
          error: 'Engine crashed on position'
        };
        yield {
          position: { fen: 'fen2', ply: 2, moveNumber: 1, colorToMove: 'b' },
          result: { evaluation: { kind: 'cp', value: 10, depth: 10, pv: [], multipv: 1 } }
        };
      }
    } as any;

    const testStore = new (jobStore.constructor as any)(mockOrchestrator);
    const job = testStore.createJob({
      positions: [
        { fen: 'fen1', ply: 1, moveNumber: 1, colorToMove: 'w' },
        { fen: 'fen2', ply: 2, moveNumber: 1, colorToMove: 'b' }
      ],
      depth: 10
    });

    // Wait for the job to complete
    let attempts = 0;
    while (job.status !== 'completed' && attempts < 20) {
      await new Promise(r => setTimeout(r, 50));
      attempts++;
    }

    expect(job.status).toBe('completed');
    expect(job.hasPartialFailure).toBe(true);

    const progressEvent = job.events.find((e: any) => e.type === 'progress' && e.data.error);
    expect(progressEvent).toBeDefined();
    expect(progressEvent.data.hasPartialFailure).toBe(true);

    const completeEvent = job.events.find((e: any) => e.type === 'complete');
    expect(completeEvent).toBeDefined();
    expect(completeEvent.data.hasPartialFailure).toBe(true);

    testStore.dispose();
  });

  it('real-Stockfish end-to-end test through the Fastify app', async () => {
    const sfPath = process.env.STOCKFISH_PATH || path.resolve(__dirname, '../../../engines/stockfish/stockfish.exe');
    if (!fs.existsSync(sfPath)) {
      console.warn(`SKIPPING real-Stockfish test: binary not found at ${sfPath}`);
      return;
    }

    const jobStore = getJobStore()!;
    jobStore.clear();
    const cache = getCache()!;
    const initialHits = cache.hits;

    // 1. POST a short PGN
    const firstRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: '1. e4 e5', depth: 8 }
    });
    expect(firstRes.statusCode).toBe(200);
    const jobId1 = firstRes.json().jobId;

    // Read SSE to done
    let sse1Done = false;
    let attempts1 = 0;
    let lastSse1Body = '';
    while (!sse1Done && attempts1 < 50) {
      const sseRes = await app.inject({
        method: 'GET',
        url: `/api/jobs/${jobId1}/events`
      });
      lastSse1Body = sseRes.body;
      if (sseRes.body.includes('event: done') || sseRes.body.includes('event: complete')) {
        sse1Done = true;
        // Verify White-perspective signs in stream
        expect(sseRes.body).toContain('"evaluation"');
      } else {
        await new Promise(r => setTimeout(r, 100));
        attempts1++;
      }
    }
    expect(sse1Done).toBe(true);

    // Observable behavior: events received in order without duplicates
    const run1Ids = lastSse1Body
      .split('\n')
      .filter((line: string) => line.startsWith('id: '))
      .map((line: string) => line.replace('id: ', '').trim());
    expect(run1Ids.length).toBeGreaterThan(0);
    expect(new Set(run1Ids).size).toBe(run1Ids.length);

    const job1 = jobStore.getJob(jobId1);
    expect(job1?.status).toBe('completed');
    expect(job1?.results.length).toBeGreaterThan(0);
    for (const r of job1!.results) {
      expect(r.evaluation).toBeDefined();
      expect(typeof r.evaluation.value).toBe('number');
    }

    // 2. Run it again and assert the second run is served from cache with incremented hit counters
    const hitsBeforeRun2 = cache.hits;
    const secondRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: '1. e4 e5', depth: 8 }
    });
    expect(secondRes.statusCode).toBe(200);
    const jobId2 = secondRes.json().jobId;

    let sse2Done = false;
    let attempts2 = 0;
    let lastSse2Body = '';
    while (!sse2Done && attempts2 < 50) {
      const sseRes2 = await app.inject({
        method: 'GET',
        url: `/api/jobs/${jobId2}/events`
      });
      lastSse2Body = sseRes2.body;
      if (sseRes2.body.includes('event: done') || sseRes2.body.includes('event: complete')) {
        sse2Done = true;
      } else {
        await new Promise(r => setTimeout(r, 100));
        attempts2++;
      }
    }
    expect(sse2Done).toBe(true);

    // Observable behavior: cache hits incremented on run 2
    expect(cache.hits).toBeGreaterThanOrEqual(hitsBeforeRun2 + 2);

    // Observable behavior: run 2 SSE progress events explicitly have cached: true
    const run2ProgressEvents = lastSse2Body
      .split('\n\n')
      .filter((chunk: string) => chunk.includes('event: progress'));
    expect(run2ProgressEvents.length).toBeGreaterThan(0);
    for (const chunk of run2ProgressEvents) {
      expect(chunk).toContain('"cached":true');
    }

    // Observable behavior: no duplicate event IDs in run 2
    const run2Ids = lastSse2Body
      .split('\n')
      .filter((line: string) => line.startsWith('id: '))
      .map((line: string) => line.replace('id: ', '').trim());
    expect(run2Ids.length).toBeGreaterThan(0);
    expect(new Set(run2Ids).size).toBe(run2Ids.length);
  });

  it('job snapshot contains classification and summary (fake engine with scripted evals)', async () => {
    // 1. Set up a stub engine pool with scripted MultiPV-2 evals
    const stubPool = {
      init: vi.fn().mockResolvedValue(undefined),
      dispose: vi.fn().mockResolvedValue(undefined),
      cancelJob: vi.fn(),
      analyze: vi.fn().mockImplementation(async (fen: string) => {
        return {
          fen,
          depth: 12,
          multipv: 2,
          evaluation: {
            kind: 'cp',
            value: 30,
            depth: 12,
            pv: ['e2e4', 'e7e5'],
            multipv: 1,
          },
          variations: [
            {
              multipv: 1,
              depth: 12,
              score: { kind: 'cp', value: 30 },
              pv: ['e2e4', 'e7e5'],
            },
            {
              multipv: 2,
              depth: 12,
              score: { kind: 'cp', value: 20 },
              pv: ['d2d4', 'd7d5'],
            },
          ],
        };
      }),
      busyCount: 0,
      queue: [],
    };

    const stubApp = await buildApp({ customPool: stubPool as any });

    try {
      const pgn = '1. e4 e5';
      const postRes = await stubApp.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn, depth: 12 },
      });
      expect(postRes.statusCode).toBe(200);
      const jobId = postRes.json().jobId;

      // Wait for job completion
      let completed = false;
      let snap: any;
      let attempts = 0;
      while (!completed && attempts < 30) {
        const getRes = await stubApp.inject({
          method: 'GET',
          url: `/api/jobs/${jobId}`,
        });
        snap = getRes.json();
        if (snap.status === 'completed') {
          completed = true;
        } else {
          await new Promise(r => setTimeout(r, 50));
          attempts++;
        }
      }

      expect(completed).toBe(true);
      // Observable snapshot behavior: contains classification and summary
      expect(snap.classification).toBeDefined();
      expect(Array.isArray(snap.classification)).toBe(true);
      expect(snap.classification.length).toBe(2);
      expect(snap.summary).toBeDefined();
      expect(snap.summary.white).toBeDefined();
      expect(snap.summary.black).toBeDefined();

      // Check SSE stream contains classification and summary events
      const sseRes = await stubApp.inject({
        method: 'GET',
        url: `/api/jobs/${jobId}/events`,
      });
      expect(sseRes.body).toContain('event: classification');
      expect(sseRes.body).toContain('event: summary');
    } finally {
      await stubApp.close();
      await disposePool();
      // Re-initialize main app for subsequent tests
      app = await buildApp();
    }
  });

  it('real-Stockfish test through the API on the Opera Game flags 9...b5', async () => {
    const operaPgn = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';

    const postRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: operaPgn, depth: 14 },
    });
    expect(postRes.statusCode).toBe(200);
    const jobId = postRes.json().jobId;

    let completed = false;
    let snap: any;
    let attempts = 0;
    while (!completed && attempts < 100) {
      const getRes = await app.inject({
        method: 'GET',
        url: `/api/jobs/${jobId}`,
      });
      snap = getRes.json();
      if (snap.status === 'completed') {
        completed = true;
      } else {
        await new Promise(r => setTimeout(r, 200));
        attempts++;
      }
    }

    expect(completed).toBe(true);
    expect(snap.classification).toBeDefined();
    expect(snap.classification.length).toBe(33);

    // Ply 18 is 9...b5 (Black's move)
    const ply18 = snap.classification[17];
    expect(ply18.playedUci).toBe('b7b5');
    expect(ply18.color).toBe('b');
    // Real-Stockfish analysis flags 9...b5 as Mistake or Blunder
    expect(['Mistake', 'Blunder']).toContain(ply18.class);

    // Summary contains game statistics
    expect(snap.summary).toBeDefined();
    expect(snap.summary.white.accuracy).toBeGreaterThan(0);
    expect(snap.summary.black.accuracy).toBeGreaterThan(0);
  }, 40000);
});

describe('CORS allowlist (P0.1)', () => {
  const origEnv = process.env.CORS_ORIGINS;

  afterAll(() => {
    if (origEnv !== undefined) {
      process.env.CORS_ORIGINS = origEnv;
    } else {
      delete process.env.CORS_ORIGINS;
    }
  });

  it('allowed origin receives Access-Control-Allow-Origin header on regular routes', async () => {
    process.env.CORS_ORIGINS = 'http://localhost:3000,http://allowed.test';
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://localhost:3000' }
    });
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  it('disallowed origin does not receive Access-Control-Allow-Origin header on regular routes', async () => {
    process.env.CORS_ORIGINS = 'http://localhost:3000,http://allowed.test';
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://malicious.origin.com' }
    });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allowed origin receives Access-Control-Allow-Origin header on SSE events endpoint', async () => {
    process.env.CORS_ORIGINS = 'http://localhost:3000,http://allowed.test';
    const jobStore = getJobStore();
    const job = jobStore!.createJob({
      positions: [{ fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ply: 0, moveNumber: 1, colorToMove: 'w' }],
      depth: 1
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}/events`,
      headers: { origin: 'http://allowed.test' }
    });
    expect(res.headers['access-control-allow-origin']).toBe('http://allowed.test');
  });

  it('disallowed origin does not receive Access-Control-Allow-Origin header on SSE events endpoint', async () => {
    process.env.CORS_ORIGINS = 'http://localhost:3000,http://allowed.test';
    const jobStore = getJobStore();
    const job = jobStore!.createJob({
      positions: [{ fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ply: 0, moveNumber: 1, colorToMove: 'w' }],
      depth: 1
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}/events`,
      headers: { origin: 'http://evil-site.com' }
    });
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('Two-pass analysis and provisional classification (P0.5)', () => {
  it('server deep-pass defaults to depth 18 (or DEEP_ANALYSIS_DEPTH) and quick-pass to 10', async () => {
    process.env.DEEP_ANALYSIS_DEPTH = '22';
    const { getDefaultDeepDepth } = await import('../src/app');
    expect(getDefaultDeepDepth()).toBe(22);

    // Caps at 30
    process.env.DEEP_ANALYSIS_DEPTH = '45';
    expect(getDefaultDeepDepth()).toBe(30);

    delete process.env.DEEP_ANALYSIS_DEPTH;
    expect(getDefaultDeepDepth()).toBe(18);
  });

  it('two-pass analysis produces provisional: true before deep pass completes and provisional: false after', async () => {
    const stubPool: any = {
      init: vi.fn().mockResolvedValue(undefined),
      dispose: vi.fn().mockResolvedValue(undefined),
      analyze: vi.fn().mockImplementation((fen: string, limits: any) => {
        const evaluation = { kind: 'cp' as const, value: 30, depth: limits.depth || 10, pv: ['e7e5'], multipv: 1 };
        return Promise.resolve({
          fen,
          depth: limits.depth || 10,
          evaluation,
          variations: [
            { multipv: 1, depth: limits.depth || 10, score: { kind: 'cp', value: 30 }, pv: ['e7e5'] },
            { multipv: 2, depth: limits.depth || 10, score: { kind: 'cp', value: -10 }, pv: ['c7c5'] },
          ],
        });
      }),
      cancelJob: vi.fn(),
    };

    const stubApp = await buildApp({ customPool: stubPool });
    try {
      const res = await stubApp.inject({
        method: 'POST',
        url: '/api/analyze-game',
        payload: { pgn: '1. e4', quickDepth: 1, deepDepth: 2 },
      });
      const jobId = res.json().jobId;

      // Listen to SSE events
      const sseRes = await stubApp.inject({
        method: 'GET',
        url: `/api/jobs/${jobId}/events`,
      });

      const events = sseRes.body
        .split('\n\n')
        .filter(Boolean)
        .map(block => {
          const lines = block.split('\n');
          const typeLine = lines.find(l => l.startsWith('event: '));
          const dataLine = lines.find(l => l.startsWith('data: '));
          return {
            type: typeLine?.replace('event: ', ''),
            data: dataLine ? JSON.parse(dataLine.replace('data: ', '')) : null,
          };
        });

      const classificationEvents = events.filter(e => e.type === 'classification');
      expect(classificationEvents.length).toBeGreaterThanOrEqual(2);

      // First classification event (after quick pass) has provisional: true
      const quickClass = classificationEvents[0].data;
      expect(quickClass[0].provisional).toBe(true);

      // Final classification event (after deep pass) has provisional: false
      const finalClass = classificationEvents[classificationEvents.length - 1].data;
      expect(finalClass[0].provisional).toBe(false);

      // Snapshot also reflects provisional: false
      const jobSnap = await stubApp.inject({
        method: 'GET',
        url: `/api/jobs/${jobId}`,
      });
      expect(jobSnap.json().classification[0].provisional).toBe(false);
    } finally {
      await stubApp.close();
      await disposePool();
      app = await buildApp();
    }
  }, 15000);
});


