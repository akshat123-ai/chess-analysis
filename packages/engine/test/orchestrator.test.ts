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
      undefined
    );
    expect(results[0].result?.evaluation.kind).toBe('mate');
  });
});
