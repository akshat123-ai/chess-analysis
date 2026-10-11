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

  it('cache key includes multipv', () => {
    const cache = new AnalysisCache();
    const resMP1: AnalysisResult = {
      evaluation: { kind: 'cp', value: 30, depth: 12, pv: ['e2e4'], multipv: 1 },
      multipv: 1
    };
    const resMP3: AnalysisResult = {
      evaluation: { kind: 'cp', value: 30, depth: 12, pv: ['e2e4'], multipv: 3 },
      multipv: 3
    };

    cache.set('fen_start', resMP1, 'default', 1);
    cache.set('fen_start', resMP3, 'default', 3);

    // Stored separately
    expect(cache.get('fen_start', 10, 'default', 1)).toBe(resMP1);
    expect(cache.get('fen_start', 10, 'default', 3)).toBe(resMP3);
    // Requesting multipv 2 should miss
    expect(cache.get('fen_start', 10, 'default', 2)).toBeUndefined();
  });

  it('a shallower cached entry does not satisfy a deeper request', () => {
    const cache = new AnalysisCache();
    const resultDepth10: AnalysisResult = {
      evaluation: { kind: 'cp', value: 50, depth: 10, pv: [], multipv: 1 }
    };
    cache.set('pos1', resultDepth10);

    // Requesting depth 15 misses
    expect(cache.get('pos1', 15)).toBeUndefined();
    // Requesting depth 10 or less hits
    expect(cache.get('pos1', 10)).toBe(resultDepth10);
    expect(cache.get('pos1', 8)).toBe(resultDepth10);
  });

  it('hit, miss, and eviction counters are correct', () => {
    const cache = new AnalysisCache(2);
    expect(cache.hits).toBe(0);
    expect(cache.misses).toBe(0);
    expect(cache.evictions).toBe(0);

    const r1: AnalysisResult = { evaluation: { kind: 'cp', value: 10, depth: 10, pv: [], multipv: 1 } };
    const r2: AnalysisResult = { evaluation: { kind: 'cp', value: 20, depth: 10, pv: [], multipv: 1 } };
    const r3: AnalysisResult = { evaluation: { kind: 'cp', value: 30, depth: 10, pv: [], multipv: 1 } };

    // Miss on pos1
    expect(cache.get('pos1')).toBeUndefined();
    expect(cache.misses).toBe(1);
    expect(cache.hits).toBe(0);

    // Insert pos1, pos2
    cache.set('pos1', r1);
    cache.set('pos2', r2);
    expect(cache.evictions).toBe(0);

    // Hit on pos1
    expect(cache.get('pos1')).toBe(r1);
    expect(cache.hits).toBe(1);
    expect(cache.misses).toBe(1);

    // Miss due to depth request too high
    expect(cache.get('pos1', 15)).toBeUndefined();
    expect(cache.misses).toBe(2);

    // Adding 3rd item triggers explicit LRU eviction (pos2 was LRU since pos1 was accessed)
    cache.set('pos3', r3);
    expect(cache.evictions).toBe(1);
    expect(cache.get('pos2')).toBeUndefined();
    expect(cache.misses).toBe(3);

    // Stats getter matches
    expect(cache.stats).toEqual({ hits: 1, misses: 3, evictions: 1 });
  });

  it('proves all 5 cache key, normalization, depth and engine/multipv properties', () => {
    const cache = new AnalysisCache();

    // 1. Same normalized FEN with different halfmove counters hits
    const fenHalf1 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';
    const fenHalf4 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 4 5';
    const resDeep: AnalysisResult = { evaluation: { kind: 'cp', value: 15, depth: 18, pv: [], multipv: 1 } };
    cache.set(fenHalf1, resDeep);
    expect(cache.get(fenHalf4, 18)).toBe(resDeep);

    // 2. Deeper satisfies shallower
    expect(cache.get(fenHalf1, 10)).toBe(resDeep);
    expect(cache.get(fenHalf4, 12)).toBe(resDeep);

    // 3. Shallower does not satisfy deeper
    expect(cache.get(fenHalf4, 20)).toBeUndefined();

    // 4. A shallower result never replaces a deeper entry
    const resShallow: AnalysisResult = { evaluation: { kind: 'cp', value: 99, depth: 10, pv: [], multipv: 1 } };
    cache.set(fenHalf4, resShallow);
    // Depth 18 request still returns resDeep (depth 18), not resShallow (depth 10)
    expect(cache.get(fenHalf1, 18)).toBe(resDeep);
    expect(cache.get(fenHalf1, 18)?.evaluation.depth).toBe(18);

    // 5. Different engine IDs and multipv never mix
    expect(cache.get(fenHalf1, 18, 'stockfish-16', 1)).toBeUndefined();
    expect(cache.get(fenHalf1, 18, 'default', 2)).toBeUndefined();

    const resMultiPv: AnalysisResult = { evaluation: { kind: 'cp', value: 20, depth: 18, pv: [], multipv: 2 } };
    cache.set(fenHalf1, resMultiPv, 'default', 2);
    expect(cache.get(fenHalf1, 18, 'default', 2)).toBe(resMultiPv);
    expect(cache.get(fenHalf1, 18, 'default', 1)).toBe(resDeep);
  });
});
