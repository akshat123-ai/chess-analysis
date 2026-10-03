import { describe, it, expect, vi } from 'vitest';
import { AnalysisOrchestrator } from '../src/orchestrator';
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

  it('retries on failure and returns error if it still fails', async () => {
    const mockPool = {
      analyze: vi.fn().mockRejectedValue(new Error('Pool Error'))
    } as unknown as EnginePool;
    const cache = new AnalysisCache();
    
    const orchestrator = new AnalysisOrchestrator(mockPool, cache);
    const results = [];
    
    for await (const res of orchestrator.analyzePositions([dummyPositions[0]], { depth: 10 })) {
      results.push(res);
    }
    
    expect(results.length).toBe(1);
    expect(results[0].error).toBe('Pool Error');
    expect(mockPool.analyze).toHaveBeenCalledTimes(2); // 1 initial + 1 retry
  });
});
