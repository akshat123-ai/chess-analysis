import { describe, it, expect } from 'vitest';
import { AnalysisCache } from '../src/cache';
import { AnalysisResult } from '../src/types';

describe('AnalysisCache', () => {
  const dummyResult: AnalysisResult = {
    evaluation: { kind: 'cp', value: 100, depth: 1, pv: [], multipv: 1 }
  };

  it('stores and retrieves evaluations', () => {
    const cache = new AnalysisCache();
    cache.set('fen1', dummyResult);
    expect(cache.get('fen1')).toBe(dummyResult);
    expect(cache.get('fen2')).toBeUndefined();
  });

  it('evicts the least recently used item when capacity is reached', () => {
    const cache = new AnalysisCache(3);
    cache.set('fen1', dummyResult);
    cache.set('fen2', dummyResult);
    cache.set('fen3', dummyResult);
    
    expect(cache.size).toBe(3);
    
    // Adding 4th item evicts the oldest (fen1)
    cache.set('fen4', dummyResult);
    expect(cache.size).toBe(3);
    expect(cache.get('fen1')).toBeUndefined();
    expect(cache.get('fen2')).toBeDefined();
    
    // Accessing fen2 makes it most recently used
    cache.get('fen2');
    
    // Adding 5th item evicts fen3 (which is now the oldest)
    cache.set('fen5', dummyResult);
    expect(cache.get('fen3')).toBeUndefined();
    expect(cache.get('fen2')).toBeDefined(); // Still there
  });

  it('satisfies request if cached depth is >= requested depth', () => {
    const cache = new AnalysisCache();
    const result10: AnalysisResult = { evaluation: { kind: 'cp', value: 10, depth: 10, pv: [], multipv: 1 } };
    cache.set('fen1', result10);
    
    // Request depth 10 should hit
    expect(cache.get('fen1', 10)).toBeDefined();
    // Request depth 8 should hit
    expect(cache.get('fen1', 8)).toBeDefined();
    // Request depth 12 should miss
    expect(cache.get('fen1', 12)).toBeUndefined();
  });

  it('never mixes different engine ids', () => {
    const cache = new AnalysisCache();
    const resultSF: AnalysisResult = { evaluation: { kind: 'cp', value: 10, depth: 10, pv: [], multipv: 1 }, engineId: 'sf1' };
    const resultK: AnalysisResult = { evaluation: { kind: 'cp', value: -10, depth: 10, pv: [], multipv: 1 }, engineId: 'komodo' };
    
    cache.set('fen1', resultSF, 'sf1');
    cache.set('fen1', resultK, 'komodo');
    
    // Both exist separately
    expect(cache.get('fen1', 10, 'sf1')).toBe(resultSF);
    expect(cache.get('fen1', 10, 'komodo')).toBe(resultK);
  });
});
