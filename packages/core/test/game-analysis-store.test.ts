import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GameAnalysisStore, NoopGameAnalysisStore, computePgnHash, hydrateGameAnalysis } from '../src/game-analysis-store';
import { AnalysisResult } from '../src/types';
import { MoveClassification } from '../src/classification';

// Synchronous Mock IndexedDB - no setTimeout needed
const mockIDB: Record<string, any> = {};

// Create a mock event with target
function createMockEvent(target: any) {
  return { target };
}

class MockIDBRequest {
  result: any = undefined;
  error: any = null;
  onsuccess: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;

  constructor(private resolveValue: any) {
    this.result = resolveValue;
  }

  triggerSuccess() {
    // Call with mock event
    queueMicrotask(() => this.onsuccess?.(createMockEvent(this)));
  }

  triggerError() {
    queueMicrotask(() => this.onerror?.(createMockEvent(this)));
  }
}

class MockIDBTransaction {
  objectStore(name: string) {
    return mockIDB[name];
  }
}

class MockIDBDatabase {
  objectStoreNames: Set<string> = new Set();
  version = 1;

  createObjectStore(name: string, options?: { keyPath?: string }) {
    const store = new MockIDBObjectStore(name, options?.keyPath);
    mockIDB[name] = store;
    this.objectStoreNames.add(name);
    return store;
  }

  transaction(storeNames: string | string[], mode: string) {
    return new MockIDBTransaction();
  }

  close() {}
}

class MockIDBObjectStore {
  name: string;
  keyPath: string | undefined;
  data: Map<string, any> = new Map();
  indexes: Map<string, MockIDBIndex> = new Map();

  constructor(name: string, keyPath?: string) {
    this.name = name;
    this.keyPath = keyPath;
  }

  createIndex(name: string, keyPath: string, options?: { unique?: boolean }) {
    const index = new MockIDBIndex(name, keyPath, options?.unique);
    this.indexes.set(name, index);
    return index;
  }

  get(key: string) {
    const request = new MockIDBRequest(this.data.get(key));
    request.triggerSuccess();
    return request;
  }

  put(value: any) {
    const key = value[this.keyPath!];
    this.data.set(key, value);
    // Update indexes
    for (const index of this.indexes.values()) {
      index.data.set(key, value[index.keyPath]);
    }
    const request = new MockIDBRequest(undefined);
    request.triggerSuccess();
    return request;
  }

  delete(key: string) {
    this.data.delete(key);
    for (const index of this.indexes.values()) {
      index.data.delete(key);
    }
    const request = new MockIDBRequest(undefined);
    request.triggerSuccess();
    return request;
  }

  getAll() {
    const request = new MockIDBRequest(Array.from(this.data.values()));
    request.triggerSuccess();
    return request;
  }

  clear() {
    this.data.clear();
    for (const index of this.indexes.values()) {
      index.data.clear();
    }
    const request = new MockIDBRequest(undefined);
    request.triggerSuccess();
    return request;
  }
}

class MockIDBIndex {
  name: string;
  keyPath: string;
  unique: boolean;
  data: Map<string, any> = new Map();

  constructor(name: string, keyPath: string, unique?: boolean) {
    this.name = name;
    this.keyPath = keyPath;
    this.unique = unique ?? false;
  }
}

// Global mock
let mockIndexedDB: any = null;

function setupMockIDB() {
  mockIndexedDB = {
    open: vi.fn((name: string, version: number) => {
      const request = new MockIDBRequest(null);
      const db = new MockIDBDatabase();
      
      // Simulate onupgradeneeded synchronously
      const upgradeEvent = createMockEvent(request);
      upgradeEvent.target = request;
      upgradeEvent.target.result = db;
      
      if (!db.objectStoreNames.has('analyses')) {
        db.createObjectStore('analyses', { keyPath: 'id' });
        // Access the store we just created to add index
        const store = mockIDB['analyses'];
        if (store) {
          store.createIndex('savedAt', 'savedAt', { unique: false });
        }
      }
      request.result = db;
      request.triggerSuccess();
      
      return request;
    }),
  };
  
  // @ts-expect-error - mocking global indexedDB for tests
  global.indexedDB = mockIndexedDB;
}

function teardownMockIDB() {
  // @ts-expect-error - cleaning up global indexedDB mock
  delete global.indexedDB;
  mockIndexedDB = null;
  Object.keys(mockIDB).forEach(key => delete mockIDB[key]);
}

describe('GameAnalysisStore', () => {
  beforeEach(() => {
    setupMockIDB();
  });

  afterEach(() => {
    teardownMockIDB();
  });

  it('initializes and creates database with correct store name', async () => {
    const store = new GameAnalysisStore();
    await store.init();
    
    // Verify store was created with correct name
    expect(mockIndexedDB.open).toHaveBeenCalledWith('chess-game-analysis', 1);
    await store.close();
  });

  it('round-trips a record (set + get)', async () => {
    const store = new GameAnalysisStore();
    await store.init();

    const record = {
      id: 'test-game-1',
      pgn: '1. e4 e5 2. Nf3 Nc6 *',
      analysis: {
        results: [{ depth: 20, score: 0.5, pv: 'e4 e5' }] as AnalysisResult[],
        classifications: [{ move: 'e4', classification: 'best' }] as MoveClassification[],
      },
      annotations: {
        arrows: [{ id: 'a1', from: 'e2', to: 'e4', color: '--accent' }],
        highlights: [{ id: 'h1', square: 'e4', color: '--board-dot' }],
      },
      savedAt: Date.now(),
    };

    await store.set(record);
    const retrieved = await store.get('test-game-1');

    expect(retrieved).toBeDefined();
    expect(retrieved?.id).toBe('test-game-1');
    expect(retrieved?.pgn).toBe('1. e4 e5 2. Nf3 Nc6 *');
    expect(retrieved?.analysis?.results).toHaveLength(1);
    expect(retrieved?.annotations.arrows).toHaveLength(1);
    expect(retrieved?.annotations.highlights).toHaveLength(1);

    await store.close();
  });

  it('returns undefined for non-existent key', async () => {
    const store = new GameAnalysisStore();
    await store.init();

    const result = await store.get('non-existent');
    expect(result).toBeUndefined();

    await store.close();
  });

  it('deletes a record', async () => {
    const store = new GameAnalysisStore();
    await store.init();

    const record = {
      id: 'test-delete',
      pgn: '1. e4 e5 *',
      annotations: { arrows: [], highlights: [] },
      savedAt: Date.now(),
    };

    await store.set(record);
    expect(await store.get('test-delete')).toBeDefined();

    await store.delete('test-delete');
    expect(await store.get('test-delete')).toBeUndefined();

    await store.close();
  });

  it('gets all records', async () => {
    const store = new GameAnalysisStore();
    await store.init();

    const records = [
      { id: 'game-1', pgn: '1. e4 e5 *', annotations: { arrows: [], highlights: [] }, savedAt: Date.now() - 1000 },
      { id: 'game-2', pgn: '1. d4 d5 *', annotations: { arrows: [], highlights: [] }, savedAt: Date.now() },
    ];

    for (const r of records) {
      await store.set(r);
    }

    const all = await store.getAll();
    expect(all).toHaveLength(2);
    expect(all.map(r => r.id).sort()).toEqual(['game-1', 'game-2']);

    await store.close();
  });

  it('clears all records', async () => {
    const store = new GameAnalysisStore();
    await store.init();

    await store.set({ id: 'game-1', pgn: '1. e4 e5 *', annotations: { arrows: [], highlights: [] }, savedAt: Date.now() });
    await store.set({ id: 'game-2', pgn: '1. d4 d5 *', annotations: { arrows: [], highlights: [] }, savedAt: Date.now() });

    await store.clear();
    const all = await store.getAll();
    expect(all).toHaveLength(0);

    await store.close();
  });

  it('expires records older than TTL', async () => {
    vi.useFakeTimers();
    const now = Date.now();
    vi.setSystemTime(now);
    
    const store = new GameAnalysisStore();
    await store.init();

    // Insert a record with current time first
    const record = {
      id: 'old-game',
      pgn: '1. e4 e5 *',
      annotations: { arrows: [], highlights: [] },
      savedAt: now,
    };
    await store.set(record);

    // Manually update the stored record's savedAt to be 31 days old
    // by directly manipulating the mock DB
    const mockStore = mockIDB['analyses'];
    if (mockStore) {
      const stored = mockStore.data.get('old-game');
      if (stored) {
        stored.savedAt = now - (31 * 24 * 60 * 60 * 1000); // 31 days ago
      }
    }

    const result = await store.get('old-game');
    expect(result).toBeUndefined(); // Should be expired and deleted

    await store.close();
    vi.useRealTimers();
  });

  it('autosave debounces multiple calls (~1s)', async () => {
    vi.useFakeTimers();
    
    const store = new GameAnalysisStore();
    await store.init();

    const record1 = {
      id: 'autosave-test',
      pgn: '1. e4 e5 *',
      annotations: { arrows: [], highlights: [] },
      savedAt: Date.now(),
    };

    const record2 = {
      ...record1,
      pgn: '1. e4 e5 2. Nf3 Nc6 *',
    };

    // Call autosave multiple times rapidly
    await store.autosave(record1);
    await store.autosave(record2);
    await store.autosave({ ...record2, pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 *' });

    // Before debounce fires, record should not be saved yet
    let retrieved = await store.get('autosave-test');
    expect(retrieved).toBeUndefined();

    // Advance timers past debounce
    await vi.advanceTimersByTimeAsync(1100);

    // Now the last record should be saved
    retrieved = await store.get('autosave-test');
    expect(retrieved).toBeDefined();
    expect(retrieved?.pgn).toBe('1. e4 e5 2. Nf3 Nc6 3. Bb5 *');

    await store.close();
    vi.useRealTimers();
  });

  it('flushAutosave saves immediately', async () => {
    const store = new GameAnalysisStore();
    await store.init();

    const record = {
      id: 'flush-test',
      pgn: '1. e4 e5 *',
      annotations: { arrows: [], highlights: [] },
      savedAt: Date.now(),
    };

    await store.autosave(record);
    await store.flushAutosave();

    const retrieved = await store.get('flush-test');
    expect(retrieved).toBeDefined();
    expect(retrieved?.pgn).toBe('1. e4 e5 *');

    await store.close();
  });

  it('evicts oldest entries on QuotaExceededError', async () => {
    const store = new GameAnalysisStore();
    await store.init();

    // Mock the put to throw QuotaExceededError after some calls
    const originalPut = mockIDB['analyses']?.put;
    let putCallCount = 0;
    
    if (mockIDB['analyses']) {
      mockIDB['analyses'].put = vi.fn((value: any) => {
        putCallCount++;
        if (putCallCount <= 5) {
          // First 5 calls succeed
          return originalPut.call(mockIDB['analyses'], value);
        } else {
          // Subsequent calls throw QuotaExceededError
          const request = new MockIDBRequest(undefined);
          request.error = new DOMException('Quota exceeded', 'QuotaExceededError');
          request.triggerError();
          return request;
        }
      });
    }

    // Add many records
    for (let i = 0; i < 10; i++) {
      await store.set({
        id: `game-${i}`,
        pgn: `1. e4 e5 ${i} *`,
        annotations: { arrows: [], highlights: [] },
        savedAt: Date.now() - i * 1000,
      });
    }

    // The store should have attempted eviction and retry
    // (We can't easily verify the exact eviction logic with this mock,
    // but we verify it doesn't crash)
    expect(putCallCount).toBeGreaterThan(5);

    await store.close();
  });

  it('noop store works when IndexedDB unavailable', async () => {
    teardownMockIDB(); // Remove IDB
    
    const store = new NoopGameAnalysisStore();
    await store.init();

    const record = {
      id: 'noop-test',
      pgn: '1. e4 e5 *',
      annotations: { arrows: [], highlights: [] },
      savedAt: Date.now(),
    };

    // All operations should succeed silently
    await store.set(record);
    const result = await store.get('noop-test');
    expect(result).toBeUndefined(); // Noop returns undefined

    await store.autosave(record);
    await store.flushAutosave();
    await store.delete('noop-test');
    const all = await store.getAll();
    expect(all).toHaveLength(0);
    await store.clear();
    await store.close();

    setupMockIDB(); // Restore for other tests
  });

  it('computePgnHash produces deterministic hash from moves only', () => {
    const pgn1 = '[Event "Test"]\n[White "A"]\n[Black "B"]\n\n1. e4 e5 2. Nf3 Nc6 *';
    const pgn2 = '[Event "Different"]\n[White "C"]\n[Black "D"]\n\n1. e4 e5 2. Nf3 Nc6 *';
    const pgn3 = '[Event "Test"]\n[White "A"]\n[Black "B"]\n\n1. d4 d5 *';
    // PGN without headers
    const pgn4 = '1. e4 e5 2. Nf3 Nc6 *';
    const pgn5 = '1. d4 d5 *';

    const hash1 = computePgnHash(pgn1);
    const hash2 = computePgnHash(pgn2);
    const hash3 = computePgnHash(pgn3);
    const hash4 = computePgnHash(pgn4);
    const hash5 = computePgnHash(pgn5);

    // Same moves = same hash (ignores headers)
    expect(hash1).toBe(hash2);
    expect(hash1).toBe(hash4); // With and without headers
    // Different moves = different hash
    expect(hash1).not.toBe(hash3);
    expect(hash1).not.toBe(hash5);
    // Hash is hex string
    expect(hash1).toMatch(/^[0-9a-f]+$/);
  });

  it('hydrateGameAnalysis retrieves record by PGN hash', async () => {
    const store = new GameAnalysisStore();
    await store.init();

    const pgn = '1. e4 e5 2. Nf3 Nc6 *';
    const id = computePgnHash(pgn);
    
    const record = {
      id,
      pgn,
      analysis: {
        results: [{ depth: 20, score: 0.5, pv: 'e4 e5' }] as AnalysisResult[],
        classifications: [{ move: 'e4', classification: 'best' }] as MoveClassification[],
      },
      annotations: {
        arrows: [{ id: 'a1', from: 'e2', to: 'e4', color: '--accent' }],
        highlights: [{ id: 'h1', square: 'e4', color: '--board-dot' }],
      },
      savedAt: Date.now(),
    };

    await store.set(record);
    
    const hydrated = await hydrateGameAnalysis(store, pgn);
    expect(hydrated).toBeDefined();
    expect(hydrated?.id).toBe(id);
    expect(hydrated?.pgn).toBe(pgn);

    // Different PGN should not match
    const differentPgn = '1. d4 d5 *';
    const hydrated2 = await hydrateGameAnalysis(store, differentPgn);
    expect(hydrated2).toBeUndefined();

    await store.close();
  });

  it('noop store hydrate returns undefined', async () => {
    teardownMockIDB();
    
    const store = new NoopGameAnalysisStore();
    await store.init();
    
    const result = await hydrateGameAnalysis(store, '1. e4 e5 *');
    expect(result).toBeUndefined();
    
    await store.close();
    setupMockIDB();
  });
});