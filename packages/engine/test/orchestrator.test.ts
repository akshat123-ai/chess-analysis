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
    // They are returned with error: 'Job cancelled'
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
});
