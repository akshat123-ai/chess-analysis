import { describe, it, expect } from 'vitest';
import { AnalysisCache } from '../src/cache';
import { AnalysisResult } from '../src/types';

describe('AnalysisCache', () => {
  const dummyResult: AnalysisResult = {
    evaluation: { kind: 'cp', value: 100 }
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
});
