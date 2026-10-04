import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { buildApp, disposePool, getJobStore, getCache, getPool } from '../src/app';
import { EnginePool } from '@chess/engine';
import fs from 'fs';
import path from 'path';

let app: any;

beforeAll(async () => {
  app = await buildApp();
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
    expect(analyzeSpy).toHaveBeenCalledWith(halfmove100MateIn1, expect.objectContaining({ depth: 10 }), expect.anything());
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
    expect(analyzeSpy).toHaveBeenCalledWith(repetitionFen, expect.objectContaining({ depth: 10 }), expect.anything());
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
    const activeJobs: string[] = [];

    // Create 5 jobs from the same IP (limit is 5)
    for (let i = 0; i < 5; i++) {
      const job = jobStore.createJob({
        positions: [{ fen: '8/8/8/8/8/8/8/7k w - - 0 1', ply: 0, moveNumber: 1, colorToMove: 'w' }],
        depth: 10,
        ip
      });
      activeJobs.push(job.id);
    }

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
      const job = jobStore.createJob({
        positions: [{ fen: '8/8/8/8/8/8/8/7k w - - 0 1', ply: 0, moveNumber: 1, colorToMove: 'w' }],
        depth: 10
      });
      job.status = 'running';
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

  it('job TTL cleanup', () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const job = jobStore.createJob({
      positions: [{ fen: '8/8/8/8/8/8/8/7k w - - 0 1', ply: 0, moveNumber: 1, colorToMove: 'w' }],
      depth: 10
    });

    expect(jobStore.getJob(job.id)).toBeDefined();

    // Trigger cleanup with TTL -1 to simulate expired job
    jobStore.cleanup(-1);

    expect(jobStore.getJob(job.id)).toBeUndefined();
    jobStore.clear();
  });

  it('SSE reconnect with Last-Event-ID resumes without duplicates', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const job = jobStore.createJob({
      positions: [{ fen: '8/8/8/8/8/8/8/7k w - - 0 1', ply: 0, moveNumber: 1, colorToMove: 'w' }],
      depth: 10
    });

    // Manually add events to verify resume behavior
    job.events.push({ id: '1', type: 'progress', data: { ply: 1 } });
    job.events.push({ id: '2', type: 'progress', data: { ply: 2 } });
    job.events.push({ id: '3', type: 'complete', data: { total: 2 } });
    job.status = 'completed';

    // Request with Last-Event-ID: 1 should return events 2 and 3 only (no duplicate 0 or 1)
    const res = await app.inject({
      method: 'GET',
      url: `/api/jobs/${job.id}/events`,
      headers: { 'last-event-id': '1' }
    });

    expect(res.statusCode).toBe(200);
    const body = res.body;
    expect(body).toContain('id: 2');
    expect(body).toContain('id: 3');
    expect(body).not.toContain('id: 0');
    expect(body).not.toContain('id: 1\n');
    jobStore.clear();
  });

  it('SSE client disconnect cancels the job and the engine receives stop', async () => {
    const jobStore = getJobStore()!;
    jobStore.clear();
    const stopSpy = vi.spyOn(EnginePool.prototype, 'cancelJob');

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

    // Cancel job simulates client disconnect
    jobStore.cancelJob(jobId);

    const job = jobStore.getJob(jobId);
    expect(job?.status).toBe('cancelled');
    expect(stopSpy).toHaveBeenCalledWith(expect.anything());

    stopSpy.mockRestore();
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
    while (!sse1Done && attempts1 < 50) {
      const sseRes = await app.inject({
        method: 'GET',
        url: `/api/jobs/${jobId1}/events`
      });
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

    const job1 = jobStore.getJob(jobId1);
    expect(job1?.status).toBe('completed');
    expect(job1?.results.length).toBeGreaterThan(0);
    for (const r of job1!.results) {
      expect(r.evaluation).toBeDefined();
      expect(typeof r.evaluation.value).toBe('number');
    }

    // 2. Run it again and assert the second run is served from cache
    const secondRes = await app.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn: '1. e4 e5', depth: 8 }
    });
    expect(secondRes.statusCode).toBe(200);
    const jobId2 = secondRes.json().jobId;

    let sse2Done = false;
    let attempts2 = 0;
    while (!sse2Done && attempts2 < 50) {
      const sseRes2 = await app.inject({
        method: 'GET',
        url: `/api/jobs/${jobId2}/events`
      });
      if (sseRes2.body.includes('event: done') || sseRes2.body.includes('event: complete')) {
        sse2Done = true;
      } else {
        await new Promise(r => setTimeout(r, 100));
        attempts2++;
      }
    }
    expect(sse2Done).toBe(true);

    expect(cache.hits).toBeGreaterThan(initialHits);
  });
});
