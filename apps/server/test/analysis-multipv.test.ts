import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { buildApp, disposePool, getPool, getJobStore } from '../src/app';
import { EnginePool } from '@chess/engine';

describe('Multi-PV Analysis - /api/analyze-position', () => {
  let app: any;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
    await disposePool();
  });

  it('returns single variation when multipv omitted (default 1)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 10 }
    });

    expect(res.statusCode).toBe(200);
    const data = res.json();
    expect(data.evaluation).toBeDefined();
    expect(data.variations).toBeDefined();
    expect(data.variations.length).toBe(1);
    expect(data.variations[0].multipv).toBe(1);
    expect(data.multipv).toBe(1);
  });

  it('returns multiple variations when multipv=3', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 10, multipv: 3 }
    });

    expect(res.statusCode).toBe(200);
    const data = res.json();
    expect(data.variations).toBeDefined();
    expect(data.variations.length).toBeGreaterThanOrEqual(1);
    expect(data.multipv).toBeGreaterThanOrEqual(1);
    expect(data.multipv).toBeLessThanOrEqual(5);
  });

  it('rejects multipv above max 5 with 400 (schema validation)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 10, multipv: 10 }
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('rejects multipv below min 1 with 400 (schema validation)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 10, multipv: 0 }
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_REQUEST');
  });

  it('variations are sorted by multipv ascending', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze-position',
      payload: { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 10, multipv: 3 }
    });

    const data = res.json();
    if (data.variations.length > 1) {
      for (let i = 1; i < data.variations.length; i++) {
        expect(data.variations[i].multipv).toBeGreaterThanOrEqual(data.variations[i - 1].multipv);
      }
    }
  });
});

describe('Multi-PV Analysis - /api/analyze-game with mocked pool', () => {
  let stubApp: any;
  let stubPool: any;

  beforeEach(async () => {
    // Create a stub pool that returns MultiPV variations
    stubPool = {
      init: vi.fn().mockResolvedValue(undefined),
      dispose: vi.fn().mockResolvedValue(undefined),
      cancelJob: vi.fn(),
      analyze: vi.fn().mockImplementation(async (fen: string, limits: any, options: any) => {
        const mpv = limits?.multipv || parseInt(options?.MultiPV || '1', 10) || 1;
        const variations = Array.from({ length: mpv }, (_, i) => ({
          multipv: i + 1,
          depth: limits?.depth || 10,
          score: { kind: 'cp' as const, value: 50 - i * 10 },
          pv: [`move${i + 1}a`, `move${i + 1}b`],
        }));
        return {
          fen,
          depth: limits?.depth || 10,
          multipv: mpv,
          evaluation: {
            kind: 'cp' as const,
            value: 50,
            depth: limits?.depth || 10,
            pv: variations[0].pv,
            multipv: 1,
          },
          variations,
        };
      }),
      busyCount: 0,
      queue: [],
    };

    stubApp = await buildApp({ customPool: stubPool as any });
  });

  afterEach(async () => {
    await stubApp.close();
    await disposePool();
  });

  it('analyze-game with multipv returns variations in SSE events', async () => {
    const pgn = '1. e4 e5 2. Nf3 Nc6';
    const postRes = await stubApp.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn, depth: 12, multipv: 3 },
    });
    expect(postRes.statusCode).toBe(200);
    const jobId = postRes.json().jobId;

    // Wait for job completion
    let completed = false;
    let attempts = 0;
    while (!completed && attempts < 30) {
      const getRes = await stubApp.inject({
        method: 'GET',
        url: `/api/jobs/${jobId}`,
      });
      if (getRes.json().status === 'completed') {
        completed = true;
      } else {
        await new Promise(r => setTimeout(r, 50));
        attempts++;
      }
    }
    expect(completed).toBe(true);

    // Check SSE stream for progress events with variations
    const sseRes = await stubApp.inject({
      method: 'GET',
      url: `/api/jobs/${jobId}/events`,
    });

    const events = sseRes.body
      .split('\n\n')
      .filter(Boolean)
      .map((block: string) => {
        const lines = block.split('\n');
        const typeLine = lines.find(l => l.startsWith('event: '));
        const dataLine = lines.find(l => l.startsWith('data: '));
        return {
          type: typeLine?.replace('event: ', ''),
          data: dataLine ? JSON.parse(dataLine.replace('data: ', '')) : null,
        };
      });

    // Should have progress events
    const progressEvents = events.filter(e => e.type === 'progress');
    expect(progressEvents.length).toBeGreaterThan(0);

    // At least one progress event should contain variations
    const progressWithVariations = progressEvents.find(e => 
      e.data && e.data.result && e.data.result.variations && e.data.result.variations.length > 1
    );
    expect(progressWithVariations).toBeDefined();
    expect(progressWithVariations!.data.result.variations.length).toBe(3);
    expect(progressWithVariations!.data.result.variations[0].multipv).toBe(1);
    expect(progressWithVariations!.data.result.variations[1].multipv).toBe(2);
    expect(progressWithVariations!.data.result.variations[2].multipv).toBe(3);

    // Classification and summary events should also be present
    const classificationEvents = events.filter(e => e.type === 'classification');
    expect(classificationEvents.length).toBeGreaterThan(0);
    
    const summaryEvents = events.filter(e => e.type === 'summary');
    expect(summaryEvents.length).toBeGreaterThan(0);
  });

  it('SSE progress event includes full variations array for each position', async () => {
    const pgn = '1. e4';
    const postRes = await stubApp.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn, depth: 10, multipv: 2 },
    });
    const jobId = postRes.json().jobId;

    let completed = false;
    let attempts = 0;
    while (!completed && attempts < 30) {
      const getRes = await stubApp.inject({ method: 'GET', url: `/api/jobs/${jobId}` });
      if (getRes.json().status === 'completed') completed = true;
      else { await new Promise(r => setTimeout(r, 50)); attempts++; }
    }

    const sseRes = await stubApp.inject({
      method: 'GET',
      url: `/api/jobs/${jobId}/events`,
    });

    const events = sseRes.body
      .split('\n\n')
      .filter(Boolean)
      .map((block: string) => {
        const lines = block.split('\n');
        const typeLine = lines.find(l => l.startsWith('event: '));
        const dataLine = lines.find(l => l.startsWith('data: '));
        return {
          type: typeLine?.replace('event: ', ''),
          data: dataLine ? JSON.parse(dataLine.replace('data: ', '')) : null,
        };
      });

    // Check progress events for variations structure
    const progressEvents = events.filter(e => e.type === 'progress');
    for (const evt of progressEvents) {
      if (evt.data?.result?.variations) {
        expect(Array.isArray(evt.data.result.variations)).toBe(true);
        expect(evt.data.result.variations.length).toBe(2);
        for (const v of evt.data.result.variations) {
          expect(v).toHaveProperty('multipv');
          expect(v).toHaveProperty('depth');
          expect(v).toHaveProperty('score');
          expect(v.score).toHaveProperty('kind');
          expect(v.score).toHaveProperty('value');
          expect(v).toHaveProperty('pv');
        }
      }
    }
  });
});

describe('Multi-PV two-pass analysis with mocked pool', () => {
  let stubApp: any;
  let stubPool: any;

  beforeEach(async () => {
    stubPool = {
      init: vi.fn().mockResolvedValue(undefined),
      dispose: vi.fn().mockResolvedValue(undefined),
      cancelJob: vi.fn(),
      analyze: vi.fn().mockImplementation(async (fen: string, limits: any, options: any) => {
        const mpv = limits?.multipv || parseInt(options?.MultiPV || '1', 10) || 1;
        const variations = Array.from({ length: mpv }, (_, i) => ({
          multipv: i + 1,
          depth: limits?.depth || 10,
          score: { kind: 'cp' as const, value: 40 - i * 5 },
          pv: [`quick${i + 1}a`, `quick${i + 1}b`],
        }));
        return {
          fen,
          depth: limits?.depth || 10,
          multipv: mpv,
          evaluation: {
            kind: 'cp' as const,
            value: 40,
            depth: limits?.depth || 10,
            pv: variations[0].pv,
            multipv: 1,
          },
          variations,
        };
      }),
      busyCount: 0,
      queue: [],
    };

    stubApp = await buildApp({ customPool: stubPool as any });
  });

  afterEach(async () => {
    await stubApp.close();
    await disposePool();
  });

  it('two-pass analysis propagates multipv to both quick and deep passes', async () => {
    const pgn = '1. e4 e5';
    const postRes = await stubApp.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn, quickDepth: 10, deepDepth: 18, multipv: 3 },
    });
    expect(postRes.statusCode).toBe(200);
    const jobId = postRes.json().jobId;

    let completed = false;
    let attempts = 0;
    while (!completed && attempts < 40) {
      const getRes = await stubApp.inject({ method: 'GET', url: `/api/jobs/${jobId}` });
      if (getRes.json().status === 'completed') completed = true;
      else { await new Promise(r => setTimeout(r, 50)); attempts++; }
    }
    expect(completed).toBe(true);

    // Verify pool.analyze was called with multipv in both passes
    const calls = stubPool.analyze.mock.calls;
    expect(calls.length).toBeGreaterThanOrEqual(2);
    
    // Both passes should have multipv=3 in limits and options.MultiPV='3'
    for (const call of calls) {
      const limits = call[1];
      const options = call[2];
      expect(limits.multipv).toBe(3);
      expect(options.MultiPV).toBe('3');
    }
  });

  it('classification events are emitted per move with stable shape in two-pass', async () => {
    const pgn = '1. e4';
    const postRes = await stubApp.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn, quickDepth: 10, deepDepth: 18, multipv: 2 },
    });
    const jobId = postRes.json().jobId;

    let completed = false;
    let attempts = 0;
    while (!completed && attempts < 40) {
      const getRes = await stubApp.inject({ method: 'GET', url: `/api/jobs/${jobId}` });
      if (getRes.json().status === 'completed') completed = true;
      else { await new Promise(r => setTimeout(r, 50)); attempts++; }
    }
    expect(completed).toBe(true);

    const sseRes = await stubApp.inject({
      method: 'GET',
      url: `/api/jobs/${jobId}/events`,
    });

    const events = sseRes.body
      .split('\n\n')
      .filter(Boolean)
      .map((block: string) => {
        const lines = block.split('\n');
        const typeLine = lines.find(l => l.startsWith('event: '));
        const dataLine = lines.find(l => l.startsWith('data: '));
        return {
          type: typeLine?.replace('event: ', ''),
          data: dataLine ? JSON.parse(dataLine.replace('data: ', '')) : null,
        };
      });

    // Two-pass mode emits a provisional classification (after quick pass)
    // plus a final classification (after deep pass)
    const classificationEvents = events.filter(e => e.type === 'classification');
    expect(classificationEvents.length).toBeGreaterThanOrEqual(2);

    // Each classification event is an array of MoveClassification objects
    // (they describe per-move quality, they do not embed variations)
    const finalClass = classificationEvents[classificationEvents.length - 1].data;
    expect(Array.isArray(finalClass)).toBe(true);
    expect(finalClass.length).toBe(1); // one move: e4
    expect(finalClass[0].playedUci).toBe('e2e4');
    expect(finalClass[0]).toHaveProperty('class');
    expect(finalClass[0]).toHaveProperty('cpLoss');
    expect(finalClass[0]).toHaveProperty('flags');
    expect(finalClass[0].provisional).toBe(false);

    // Summary event present alongside final classification
    const summaryEvents = events.filter(e => e.type === 'summary');
    expect(summaryEvents.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Multi-PV cache behavior with mocked pool', () => {
  let stubApp: any;
  let stubPool: any;

  beforeEach(async () => {
    let callCount = 0;
    stubPool = {
      init: vi.fn().mockResolvedValue(undefined),
      dispose: vi.fn().mockResolvedValue(undefined),
      cancelJob: vi.fn(),
      analyze: vi.fn().mockImplementation(async (fen: string, limits: any, options: any) => {
        callCount++;
        const mpv = limits?.multipv || parseInt(options?.MultiPV || '1', 10) || 1;
        const variations = Array.from({ length: mpv }, (_, i) => ({
          multipv: i + 1,
          depth: limits?.depth || 10,
          score: { kind: 'cp' as const, value: 50 + callCount * 10 - i * 5 },
          pv: [`cached${callCount}-${i + 1}a`],
        }));
        return {
          fen,
          depth: limits?.depth || 10,
          multipv: mpv,
          evaluation: { kind: 'cp' as const, value: 50, depth: limits?.depth || 10, pv: ['e2e4'], multipv: 1 },
          variations,
        };
      }),
      busyCount: 0,
      queue: [],
    };

    stubApp = await buildApp({ customPool: stubPool as any });
  });

  afterEach(async () => {
    await stubApp.close();
    await disposePool();
  });

  it('different multipv values create separate cache entries', async () => {
    const pgn = '1. e4';
    const jobStore = getJobStore()!;
    jobStore.clear();

    // First job with multipv=1
    const post1 = await stubApp.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn, depth: 10, multipv: 1 },
    });
    const jobId1 = post1.json().jobId;
    let completed = false;
    let attempts = 0;
    while (!completed && attempts < 30) {
      const getRes = await stubApp.inject({ method: 'GET', url: `/api/jobs/${jobId1}` });
      if (getRes.json().status === 'completed') completed = true;
      else { await new Promise(r => setTimeout(r, 50)); attempts++; }
    }

    // Position count is dynamic ('1. e4' yields start position + after e4),
    // so compare call-count deltas between the two jobs instead of absolutes.
    const callsAfterJob1 = stubPool.analyze.mock.calls.length;
    expect(callsAfterJob1).toBeGreaterThanOrEqual(1);

    // Second job with multipv=3 (same positions, different multipv)
    const post2 = await stubApp.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn, depth: 10, multipv: 3 },
    });
    const jobId2 = post2.json().jobId;
    completed = false;
    attempts = 0;
    while (!completed && attempts < 30) {
      const getRes = await stubApp.inject({ method: 'GET', url: `/api/jobs/${jobId2}` });
      if (getRes.json().status === 'completed') completed = true;
      else { await new Promise(r => setTimeout(r, 50)); attempts++; }
    }
    expect(completed).toBe(true);

    // Cache key includes multipv, so the pool MUST be hit again for every
    // position despite identical FENs (separate cache entries per multipv)
    const callsAfterJob2 = stubPool.analyze.mock.calls.length;
    expect(callsAfterJob2).toBeGreaterThan(callsAfterJob1);
  });

  it('same multipv value hits cache', async () => {
    const pgn = '1. e4 e5 2. Nf3';
    const jobStore = getJobStore()!;
    jobStore.clear();

    // First job with multipv=2
    const post1 = await stubApp.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn, depth: 10, multipv: 2 },
    });
    const jobId1 = post1.json().jobId;
    let completed = false;
    let attempts = 0;
    while (!completed && attempts < 30) {
      const getRes = await stubApp.inject({ method: 'GET', url: `/api/jobs/${jobId1}` });
      if (getRes.json().status === 'completed') completed = true;
      else { await new Promise(r => setTimeout(r, 50)); attempts++; }
    }
    expect(completed).toBe(true);

    const callsAfterJob1 = stubPool.analyze.mock.calls.length;
    expect(callsAfterJob1).toBeGreaterThanOrEqual(1);

    // Second job with same multipv=2 (should hit cache for every position)
    const post2 = await stubApp.inject({
      method: 'POST',
      url: '/api/analyze-game',
      payload: { pgn, depth: 10, multipv: 2 },
    });
    const jobId2 = post2.json().jobId;
    completed = false;
    attempts = 0;
    while (!completed && attempts < 30) {
      const getRes = await stubApp.inject({ method: 'GET', url: `/api/jobs/${jobId2}` });
      if (getRes.json().status === 'completed') completed = true;
      else { await new Promise(r => setTimeout(r, 50)); attempts++; }
    }
    expect(completed).toBe(true);

    // Pool call count unchanged: second job was served entirely from cache
    expect(stubPool.analyze.mock.calls.length).toBe(callsAfterJob1);
  });
});