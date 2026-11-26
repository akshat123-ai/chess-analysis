import { describe, it, expect, vi } from 'vitest';
import { AnalysisOrchestrator, OrchestratorResult } from '../src/orchestrator';
import { EnginePool } from '../src/pool';
import { AnalysisCache, AnalysisPosition, AnalysisResult } from '@chess/core';

describe('AnalysisOrchestrator', () => {
  const dummyResult: AnalysisResult = {
    evaluation: { kind: 'cp', value: 50, depth: 10, pv: [], multipv: 1 }
  };
  
  const dummyPositions: AnalysisPosition[] = [
    { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' },
    { fen: 'fen2', ply: 1, moveNumber: 1, colorToMove: 'b' }
  ];

  it('deduplicates concurrent requests for the same position and depth', async () => {
    const mockPool = {
      analyze: vi.fn().mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(dummyResult), 50)))
    } as unknown as EnginePool;
    const orchestrator = new AnalysisOrchestrator(mockPool);
    const pos = { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' };

    const p1 = orchestrator.analyzePositions([pos], { depth: 10 });
    const p2 = orchestrator.analyzePositions([pos], { depth: 10 });

    const results = await Promise.all([
      (async () => { const res = []; for await (const r of p1) res.push(r); return res; })(),
      (async () => { const res = []; for await (const r of p2) res.push(r); return res; })()
    ]);

    expect(mockPool.analyze).toHaveBeenCalledTimes(1);
    expect(results[0][0].result).toEqual(dummyResult);
    expect(results[1][0].result).toEqual(dummyResult);
  });

  it('reuses in-flight job if requested depth <= in-flight depth', async () => {
    const mockPool = {
      analyze: vi.fn().mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(dummyResult), 50)))
    } as unknown as EnginePool;
    const orchestrator = new AnalysisOrchestrator(mockPool);
    const pos = { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' };

    // Start deep analysis
    const gen1 = orchestrator.analyzePositions([pos], { depth: 20 });
    // Concurrent shallower analysis
    const gen2 = orchestrator.analyzePositions([pos], { depth: 10 });

    // Consume both generators to trigger processing
    await Promise.all([
      (async () => { for await (const _ of gen1) { void 0; } })(),
      (async () => { for await (const _ of gen2) { void 0; } })()
    ]);

    expect(mockPool.analyze).toHaveBeenCalledTimes(1);
  });

  it('starts new job if requested depth > in-flight depth', async () => {
    const mockPool = {
      analyze: vi.fn().mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(dummyResult), 50)))
    } as unknown as EnginePool;
    const orchestrator = new AnalysisOrchestrator(mockPool);
    const pos = { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' };

    // Start shallow analysis
    const gen1 = orchestrator.analyzePositions([pos], { depth: 10 });
    // Concurrent deeper analysis
    const gen2 = orchestrator.analyzePositions([pos], { depth: 20 });

    // Consume both generators to trigger processing
    await Promise.all([
      (async () => { for await (const _ of gen1) { void 0; } })(),
      (async () => { for await (const _ of gen2) { void 0; } })()
    ]);

    // Should have started 2 jobs because the first one couldn't satisfy the second request's depth
    expect(mockPool.analyze).toHaveBeenCalledTimes(2);
  });

  it('aborts underlying job only when all subscribers abort', async () => {
    const jobReject = vi.fn();
    const mockPool = {
      analyze: vi.fn().mockImplementation((_fen, _lim, _opt, signal) => {
        return new Promise((resolve, reject) => {
          jobReject.mockImplementation(reject);
          signal.addEventListener('abort', () => jobReject(new Error('Job cancelled')));
        });
      })
    } as unknown as EnginePool;
    const orchestrator = new AnalysisOrchestrator(mockPool);
    const pos = { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' };
    const ac1 = new AbortController();
    const ac2 = new AbortController();

    const gen1 = orchestrator.analyzePositions([pos], { depth: 10 }, {}, ac1.signal);
    const gen2 = orchestrator.analyzePositions([pos], { depth: 10 }, {}, ac2.signal);

    // Start consuming to trigger the job
    const p1 = (async () => { for await (const _ of gen1) { void 0; } })();
    const p2 = (async () => { for await (const _ of gen2) { void 0; } })();

    await new Promise(r => setTimeout(r, 10));
    ac1.abort(); // Unsubscribe 1st
    await new Promise(r => setTimeout(r, 10));
    expect(mockPool.analyze).toHaveBeenCalledTimes(1); // Still running

    ac2.abort(); // Unsubscribe 2nd - this should abort the underlying job
    // Wait for the job to be aborted and promises to settle
    await Promise.all([p1, p2].map(p => p.catch(() => {})));
    // Job should have been aborted (jobReject called)
    expect(jobReject).toHaveBeenCalled();
  });

  it('yields cached results immediately without calling pool', async () => {
    const mockPool = { analyze: vi.fn() } as unknown as EnginePool;
    const cache = new AnalysisCache();
    cache.set('fen1', dummyResult);

    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    const results = [];
    
    for await (const res of orchestrator.analyzePositions([dummyPositions[0]], { depth: 10 })) {
      results.push(res);
    }
    
    expect(results.length).toBe(1);
    expect(results[0].cached).toBe(true);
    expect(results[0].result).toBe(dummyResult);
    expect(mockPool.analyze).not.toHaveBeenCalled();
  });

  it('calls pool for uncached results and caches them', async () => {
    const mockPool = {
      analyze: vi.fn().mockResolvedValue(dummyResult)
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    const results = [];
    
    for await (const res of orchestrator.analyzePositions(dummyPositions, { depth: 10 })) {
      results.push(res);
    }
    
    expect(results.length).toBe(2);
    expect(mockPool.analyze).toHaveBeenCalledTimes(2);
    expect(results.every(r => !r.cached)).toBe(true);
    expect(cache.get('fen1')).toBe(dummyResult);
    expect(cache.get('fen2')).toBe(dummyResult);
  });

  it('retries on failure and returns error if it still fails (partial failure)', async () => {
    let calls = 0;
    const mockPool = {
      analyze: vi.fn().mockImplementation(async () => {
        calls++;
        throw new Error('Pool Error');
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    const results = [];
    
    for await (const res of orchestrator.analyzePositions([dummyPositions[0]], { depth: 10 })) {
      results.push(res);
    }
    
    expect(results.length).toBe(1);
    expect(results[0].error).toBe('Pool Error');
    expect(calls).toBe(2); // 1 initial + 1 retry
  });

  it('cancels mid-job and respects AbortSignal', async () => {
    const mockPool = {
      analyze: vi.fn().mockImplementation(async (fen, limits, options, signal) => {
        return new Promise((resolve, reject) => {
          if (signal?.aborted) return reject(new Error('Job cancelled'));
          signal?.addEventListener('abort', () => reject(new Error('Job cancelled')));
        });
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    const results: OrchestratorResult[] = [];
    
    const controller = new AbortController();
    
    const promise = (async () => {
      for await (const res of orchestrator.analyzePositions(dummyPositions, { depth: 10 }, {}, controller.signal)) {
        results.push(res);
      }
    })();
    
    // allow some time to start
    await new Promise(r => setTimeout(r, 10));
    controller.abort();
    
    await promise;
    expect(results.length).toBe(2);
    expect(results[0].error).toBe('Job cancelled');
    expect(results[1].error).toBe('Job cancelled');
  });

  it('two concurrent jobs do not contaminate each other', async () => {
    const mockPool = {
      analyze: vi.fn().mockImplementation(async (fen) => {
        return { evaluation: { kind: 'cp', value: fen === 'fen1' ? 10 : 20 } };
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    
    const p1 = (async () => {
      const res = [];
      for await (const r of orchestrator.analyzePositions([{ fen: 'fen1', ply: 1, moveNumber: 1, colorToMove: 'w' }], { depth: 10 })) res.push(r);
      return res;
    })();
    
    const p2 = (async () => {
      const res = [];
      for await (const r of orchestrator.analyzePositions([{ fen: 'fen2', ply: 2, moveNumber: 1, colorToMove: 'b' }], { depth: 10 })) res.push(r);
      return res;
    })();
    
    const [res1, res2] = await Promise.all([p1, p2]);
    expect(res1[0].result!.evaluation.value).toBe(10);
    expect(res2[0].result!.evaluation.value).toBe(20);
  });

  it('quick pass completes before the deep pass, and deep-pass order follows eval swing', async () => {
    const evals: Record<string, number> = {
      pos0: 20,   // ply 0: swing = 0
      pos1: 40,   // ply 1: swing = |40 - 20| = 20
      pos2: 400,  // ply 2: swing = |400 - 40| = 360 (largest swing)
      pos3: 380,  // ply 3: swing = |380 - 400| = 20
    };

    const mockPool = {
      analyze: vi.fn().mockImplementation(async (fen, limits) => {
        return {
          fen,
          depth: limits.depth,
          evaluation: { kind: 'cp', value: evals[fen] ?? 0, depth: limits.depth, pv: [], multipv: 1 },
          multipv: 1
        };
      })
    } as unknown as EnginePool;

    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);

    const positions: AnalysisPosition[] = [
      { fen: 'pos0', ply: 0, moveNumber: 1, colorToMove: 'w' },
      { fen: 'pos1', ply: 1, moveNumber: 1, colorToMove: 'b' },
      { fen: 'pos2', ply: 2, moveNumber: 2, colorToMove: 'w' },
      { fen: 'pos3', ply: 3, moveNumber: 2, colorToMove: 'b' },
    ];

    const results: any[] = [];
    for await (const res of orchestrator.analyzePositionsTwoPass(positions, { depth: 10 }, { depth: 18 })) {
      results.push(res);
    }

    // 4 quick pass + 4 deep pass = 8 results
    expect(results.length).toBe(8);

    // Quick pass completes before deep pass
    const quickResults = results.slice(0, 4);
    const deepResults = results.slice(4);

    expect(quickResults.every(r => r.pass === 'quick')).toBe(true);
    expect(deepResults.every(r => r.pass === 'deep')).toBe(true);

    // Deep pass order follows eval swing (pos2 with swing 360 must come first)
    expect(deepResults[0].position.fen).toBe('pos2');
    expect(deepResults[0].swing).toBe(360);
  });

  it('true terminal states bypass the engine pool', async () => {
    const mockPool = { analyze: vi.fn() } as unknown as EnginePool;
    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);

    // Scholar's mate checkmate FEN
    const checkmateFen = 'r1bqk1nr/pppp1Qpp/2n5/2b1p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4';
    const positions: AnalysisPosition[] = [
      { fen: checkmateFen, ply: 7, moveNumber: 4, colorToMove: 'b' }
    ];

    const results = [];
    for await (const res of orchestrator.analyzePositions(positions, { depth: 10 })) {
      results.push(res);
    }

    expect(results.length).toBe(1);
    expect(results[0].result?.evaluation.kind).toBe('mate');
    expect(results[0].result?.evaluation.value).toBe(0);
    expect(mockPool.analyze).not.toHaveBeenCalled();
  });

  it('claimable draw positions (halfmove 100, threefold) are sent to engine pool', async () => {
    const mockPool = {
      analyze: vi.fn().mockResolvedValue({
        evaluation: { kind: 'mate', value: 1, depth: 10, pv: ['a1a8'], multipv: 1 }
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);

    // Halfmove clock = 100: claimable draw, but White can mate in 1
    const halfmove100Fen = '7k/8/6K1/8/8/8/8/R7 w - - 100 1';
    const positions: AnalysisPosition[] = [
      { fen: halfmove100Fen, ply: 100, moveNumber: 51, colorToMove: 'w' }
    ];

    const results = [];
    for await (const res of orchestrator.analyzePositions(positions, { depth: 10 })) {
      results.push(res);
    }

    expect(results.length).toBe(1);
    expect(mockPool.analyze).toHaveBeenCalledWith(
      halfmove100Fen,
      expect.objectContaining({ depth: 10 }),
      expect.objectContaining({ MultiPV: '1' }),
      expect.any(AbortSignal)
    );
    expect(results[0].result?.evaluation.kind).toBe('mate');
  });

  // ===== Multi-PV tests =====

  it('cache key includes multipv - different multipv values are cached separately', async () => {
    const resultsMpv1 = {
      evaluation: { kind: 'cp', value: 50, depth: 10, pv: [], multipv: 1 },
      variations: [{ multipv: 1, depth: 10, score: { kind: 'cp', value: 50 }, pv: [] }],
      multipv: 1
    };
    const resultsMpv3 = {
      evaluation: { kind: 'cp', value: 45, depth: 10, pv: [], multipv: 1 },
      variations: [
        { multipv: 1, depth: 10, score: { kind: 'cp', value: 45 }, pv: [] },
        { multipv: 2, depth: 10, score: { kind: 'cp', value: 40 }, pv: [] },
        { multipv: 3, depth: 10, score: { kind: 'cp', value: 35 }, pv: [] }
      ],
      multipv: 3
    };

    let callCount = 0;
    const mockPool = {
      analyze: vi.fn().mockImplementation(async (fen, limits, options) => {
        callCount++;
        return options?.MultiPV === '3' ? resultsMpv3 : resultsMpv1;
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);

    const positions: AnalysisPosition[] = [
      { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' }
    ];

    // First call with multipv=1
    const results1 = [];
    for await (const res of orchestrator.analyzePositions(positions, { depth: 10, multipv: 1 })) {
      results1.push(res);
    }
    expect(results1[0].result?.multipv).toBe(1);
    expect(results1[0].cached).toBe(false);

    // Second call with same position but multipv=3 - should NOT hit cache (different key)
    const results3 = [];
    for await (const res of orchestrator.analyzePositions(positions, { depth: 10, multipv: 3 })) {
      results3.push(res);
    }
    expect(results3[0].result?.multipv).toBe(3);
    expect(results3[0].cached).toBe(false);
    expect(callCount).toBe(2); // Both calls went to pool

    // Third call with multipv=1 again - should hit cache
    const results1Again = [];
    for await (const res of orchestrator.analyzePositions(positions, { depth: 10, multipv: 1 })) {
      results1Again.push(res);
    }
    expect(results1Again[0].cached).toBe(true);
    expect(callCount).toBe(2); // No new pool call
  });

  it('passes multipv in options to pool and limits', async () => {
    const mockPool = {
      analyze: vi.fn().mockResolvedValue({
        evaluation: { kind: 'cp', value: 50, depth: 10, pv: [], multipv: 1 },
        variations: [{ multipv: 1, depth: 10, score: { kind: 'cp', value: 50 }, pv: [] }],
        multipv: 1
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);

    const positions: AnalysisPosition[] = [
      { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' }
    ];

    await (async () => {
      for await (const _ of orchestrator.analyzePositions(positions, { depth: 10, multipv: 4 })) { void 0; }
    })();

    // Pool should receive both limits.multipv and options.MultiPV, and an AbortSignal for cancellation
    expect(mockPool.analyze).toHaveBeenCalledWith(
      'fen1',
      expect.objectContaining({ depth: 10, multipv: 4 }),
      expect.objectContaining({ MultiPV: '4' }),
      expect.any(AbortSignal)
    );
  });

  it('returns variations array in result when multipv > 1', async () => {
    const mockPool = {
      analyze: vi.fn().mockResolvedValue({
        evaluation: { kind: 'cp', value: 50, depth: 10, pv: ['e2e4'], multipv: 1 },
        variations: [
          { multipv: 1, depth: 10, score: { kind: 'cp', value: 50 }, pv: ['e2e4'] },
          { multipv: 2, depth: 10, score: { kind: 'cp', value: 40 }, pv: ['d2d4'] }
        ],
        multipv: 2
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);

    const positions: AnalysisPosition[] = [
      { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' }
    ];

    const results = [];
    for await (const res of orchestrator.analyzePositions(positions, { depth: 10, multipv: 2 })) {
      results.push(res);
    }

    expect(results[0].result?.variations).toBeDefined();
    expect(results[0].result?.variations.length).toBe(2);
    expect(results[0].result?.variations[0].multipv).toBe(1);
    expect(results[0].result?.variations[1].multipv).toBe(2);
  });

  it('two-pass analysis propagates multipv to both passes', async () => {
    const quickResult = {
      evaluation: { kind: 'cp', value: 50, depth: 10, pv: [], multipv: 1 },
      variations: [
        { multipv: 1, depth: 10, score: { kind: 'cp', value: 50 }, pv: [] },
        { multipv: 2, depth: 10, score: { kind: 'cp', value: 45 }, pv: [] }
      ],
      multipv: 2
    };
    const deepResult = {
      evaluation: { kind: 'cp', value: 48, depth: 18, pv: [], multipv: 1 },
      variations: [
        { multipv: 1, depth: 18, score: { kind: 'cp', value: 48 }, pv: [] },
        { multipv: 2, depth: 18, score: { kind: 'cp', value: 44 }, pv: [] }
      ],
      multipv: 2
    };

    let callOrder = 0;
    const mockPool = {
      analyze: vi.fn().mockImplementation(async (fen, limits, options) => {
        callOrder++;
        // quick pass has depth 10, deep pass has depth 18
        return limits.depth === 10 ? quickResult : deepResult;
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);

    const positions: AnalysisPosition[] = [
      { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' }
    ];

    const results = [];
    for await (const res of orchestrator.analyzePositionsTwoPass(positions, { depth: 10, multipv: 2 }, { depth: 18, multipv: 2 })) {
      results.push(res);
    }

    // 2 results (1 quick + 1 deep)
    expect(results.length).toBe(2);
    expect(results[0].pass).toBe('quick');
    expect(results[1].pass).toBe('deep');

    // Both passes should have been called with multipv=2
    expect(mockPool.analyze).toHaveBeenCalledTimes(2);
    expect(mockPool.analyze.mock.calls[0][1]).toEqual(expect.objectContaining({ depth: 10, multipv: 2 }));
    expect(mockPool.analyze.mock.calls[0][2]).toEqual(expect.objectContaining({ MultiPV: '2' }));
    expect(mockPool.analyze.mock.calls[1][1]).toEqual(expect.objectContaining({ depth: 18, multipv: 2 }));
    expect(mockPool.analyze.mock.calls[1][2]).toEqual(expect.objectContaining({ MultiPV: '2' }));

    // Results should contain variations
    expect(results[0].result?.variations.length).toBe(2);
    expect(results[1].result?.variations.length).toBe(2);
  });

  it('clamps multipv to 1..5 range in options passed to pool', async () => {
    const mockPool = {
      analyze: vi.fn().mockResolvedValue({
        evaluation: { kind: 'cp', value: 50, depth: 10, pv: [], multipv: 1 },
        variations: [{ multipv: 1, depth: 10, score: { kind: 'cp', value: 50 }, pv: [] }],
        multipv: 1
      })
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);

    const positions: AnalysisPosition[] = [
      { fen: 'fen1', ply: 0, moveNumber: 1, colorToMove: 'w' }
    ];

    // multipv = 0 -> should clamp to 1 in options.MultiPV
    await (async () => {
      for await (const _ of orchestrator.analyzePositions(positions, { depth: 10, multipv: 0 })) { void 0; }
    })();
    // limits.multipv stays as passed (0), but options.MultiPV is clamped
    expect(mockPool.analyze.mock.calls[mockPool.analyze.mock.calls.length - 1][2]).toEqual(
      expect.objectContaining({ MultiPV: '1' })
    );

    // multipv = 10 -> should clamp to 5 in options.MultiPV
    await (async () => {
      for await (const _ of orchestrator.analyzePositions(positions, { depth: 10, multipv: 10 })) { void 0; }
    })();
    expect(mockPool.analyze.mock.calls[mockPool.analyze.mock.calls.length - 1][2]).toEqual(
      expect.objectContaining({ MultiPV: '5' })
    );

    // multipv = 3 -> should pass through as 3
    await (async () => {
      for await (const _ of orchestrator.analyzePositions(positions, { depth: 10, multipv: 3 })) { void 0; }
    })();
    expect(mockPool.analyze.mock.calls[mockPool.analyze.mock.calls.length - 1][2]).toEqual(
      expect.objectContaining({ MultiPV: '3' })
    );
  });
});
