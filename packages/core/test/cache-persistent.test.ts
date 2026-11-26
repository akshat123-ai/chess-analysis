import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AnalysisCache } from '../src/cache';
import { AnalysisResult } from '../src/types';

// Mock persistent backend
class MockPersistentBackend {
  private store = new Map<string, AnalysisResult>();
  private initialized = false;
  public shouldFail = false;

  async init(): Promise<void> {
    this.initialized = true;
  }

  async get(key: string): Promise<AnalysisResult | undefined> {
    if (this.shouldFail) throw new Error('Backend error');
    return this.store.get(key);
  }

  async set(key: string, value: AnalysisResult): Promise<void> {
    if (this.shouldFail) throw new Error('Backend error');
    this.store.set(key, value);
  }

  async entries(): Promise<Array<{ key: string; value: AnalysisResult }>> {
    if (this.shouldFail) throw new Error('Backend error');
    return Array.from(this.store.entries()).map(([key, value]) => ({ key, value }));
  }

  async close(): Promise<void> {
    this.initialized = false;
  }

  clear(): void {
    this.store.clear();
  }
}

describe('AnalysisCache with Persistent Backend', () => {
  const dummyResult: AnalysisResult = {
    evaluation: { kind: 'cp', value: 100, depth: 1, pv: [], multipv: 1 },
    variations: [],
    depth: 1,
  };

  it('uses in-memory cache when backend not provided', () => {
    const cache = new AnalysisCache(3);
    cache.set('fen1', dummyResult);
    expect(cache.get('fen1')).toBe(dummyResult);
    expect(cache.size).toBe(1);
  });

  it('hydrates from backend when hydrate() is called', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();
    await backend.set('fen1|default|1', dummyResult);

    const cache = new AnalysisCache(3, backend as any);
    expect(cache.isHydrated).toBe(false);

    // Must call hydrate() explicitly
    await cache.hydrate();
    const result = cache.get('fen1');
    expect(result).toBe(dummyResult);
    expect(cache.isHydrated).toBe(true);
  });

  it('write-through to backend on set', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();

    const cache = new AnalysisCache(3, backend as any);
    cache.set('fen1', dummyResult);

    // Backend should have the entry
    const backendResult = await backend.get('fen1|default|1');
    expect(backendResult).toBe(dummyResult);
  });

  it('handles backend errors gracefully on get', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();
    backend.shouldFail = true;

    const cache = new AnalysisCache(3, backend as any);
    // Should not throw, just return undefined
    const result = cache.get('fen1');
    expect(result).toBeUndefined();
  });

  it('handles backend errors gracefully on set', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();
    backend.shouldFail = true;

    const cache = new AnalysisCache(3, backend as any);
    // Should not throw
    expect(() => cache.set('fen1', dummyResult)).not.toThrow();
  });

  it('handles backend errors gracefully on hydration', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();
    backend.shouldFail = true;

    const cache = new AnalysisCache(3, backend as any);
    // Should not throw
    await expect(cache.hydrate()).resolves.not.toThrow();
    expect(cache.isHydrated).toBe(true);
  });

  it('does not overwrite in-memory entries during hydration', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();
    const oldResult: AnalysisResult = {
      ...dummyResult,
      evaluation: { kind: 'cp', value: 50, depth: 1, pv: [], multipv: 1 },
    };
    await backend.set('fen1|default|1', oldResult);

    const cache = new AnalysisCache(3, backend as any);
    // Set a newer value in-memory first
    cache.set('fen1', dummyResult);

    // Hydrate - should not overwrite
    await cache.hydrate();
    const result = cache.get('fen1');
    expect(result?.evaluation?.value).toBe(100); // Still the newer value
  });

  it('respects maxItems capacity during hydration', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();

    // Add 5 entries to backend, but cache capacity is 3
    for (let i = 1; i <= 5; i++) {
      const result: AnalysisResult = {
        ...dummyResult,
        evaluation: { kind: 'cp', value: i * 100, depth: 1, pv: [], multipv: 1 },
      };
      await backend.set(`fen${i}|default|1`, result);
    }

    const cache = new AnalysisCache(3, backend as any);
    await cache.hydrate();

    // Should only have 3 entries (LRU eviction during hydration)
    expect(cache.size).toBe(3);
  });

  it('close does not throw', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();

    const cache = new AnalysisCache(3, backend as any);
    await expect(cache.hydrate()).resolves.not.toThrow();
    // No close method on cache, but backend should be closeable
    await expect(backend.close()).resolves.not.toThrow();
  });

  it('entries() returns all entries from backend', async () => {
    const backend = new MockPersistentBackend();
    await backend.init();
    await backend.set('fen1|default|1', dummyResult);
    await backend.set('fen2|default|1', dummyResult);

    const entries = await backend.entries();
    expect(entries.length).toBe(2);
    expect(entries[0].key).toBe('fen1|default|1');
    expect(entries[1].key).toBe('fen2|default|1');
  });
});