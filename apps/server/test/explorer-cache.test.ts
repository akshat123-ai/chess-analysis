import { describe, it, expect, beforeEach, afterEach, vi, beforeAll, afterAll } from 'vitest';
import { SqlitePersistentCache } from '../src/cache-backend';
import { normalizeFenKey } from '@chess/core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const getTempDbPath = () => path.join(os.tmpdir(), `chess-test-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`);

describe('SqlitePersistentCache (cacheType: explorer) — :memory: database', () => {
  let cache: SqlitePersistentCache;

  beforeEach(async () => {
    cache = new SqlitePersistentCache(':memory:', 'explorer');
    await cache.init();
  });

  afterEach(async () => {
    await cache.close();
  });

  // 1. Table schema exists with correct columns
  it('creates explorer_cache table with key, value, created_at, expires_at columns', async () => {
    const db = (cache as any).db;
    const rows = db.prepare("PRAGMA table_info(explorer_cache)").all() as Array<{ name: string }>;
    const cols = rows.map((r) => r.name).sort();
    expect(cols).toEqual(['created_at', 'expires_at', 'key', 'value']);
  });

  // 2. idx_expires_at index exists for TTL sweep
  it('creates idx_expires_at index on expires_at column', async () => {
    const db = (cache as any).db;
    const indexes = db.prepare("PRAGMA index_list(explorer_cache)").all() as Array<{ name: string }>;
    const names = indexes.map((i) => i.name);
    expect(names).toContain('idx_expires_at');
  });

  // 3. setExplorer / getExplorer round-trip (use real timers, wait for queue)
  it('setExplorer then getExplorer returns the stored value', async () => {
    const key = 'test|fen|speeds';
    const value = { white: 10, draws: 5, black: 8, moves: [], opening: { eco: 'B20', name: 'Test' } };

    await cache.setExplorer(key, value);
    // Wait for queue processor (100ms interval) to flush
    await new Promise((r) => setTimeout(r, 200));

    const retrieved = await cache.getExplorer(key);
    expect(retrieved).toEqual(value);
  });

  // 4. getExplorer miss returns undefined
  it('getExplorer for unknown key returns undefined', async () => {
    const retrieved = await cache.getExplorer('nonexistent|key|here');
    expect(retrieved).toBeUndefined();
  });

  // 5. 7-day TTL — entry expires after TTL (test by manipulating expires_at directly)
  it('entry expires after 7-day TTL (604800000 ms)', async () => {
    const ttlCache = new SqlitePersistentCache(':memory:', 'explorer');
    await ttlCache.init();

    const key = 'ttl|test|key';
    const value = { data: 'value' };

    await ttlCache.setExplorer(key, value);
    // Flush queue
    await (ttlCache as any).processExplorerQueue();

    // Immediately available
    expect(await ttlCache.getExplorer(key)).toEqual(value);

    // Manually update expires_at to be in the past (simulate time passage)
    const db = (ttlCache as any).db;
    const pastTime = Date.now() - 1000;
    db.prepare('UPDATE explorer_cache SET expires_at = ? WHERE key = ?').run(pastTime, key);

    // Should be expired and deleted on next get
    expect(await ttlCache.getExplorer(key)).toBeUndefined();

    await ttlCache.close();
  });

  // 6. Key format: db|normalizedFen|sortedSpeeds (speeds sorted, comma-joined, empty for masters)
  it('buildExplorerCacheKey produces correct format with normalized FEN and sorted speeds', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const key = SqlitePersistentCache.buildExplorerCacheKey('lichess', fen, 'rapid,blitz,bullet');

    const normalizedFen = normalizeFenKey(fen); // 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'
    expect(key).toBe(`lichess|${normalizedFen}|blitz,bullet,rapid`);
  });

  it('buildExplorerCacheKey produces empty speeds part for masters', () => {
    const fen = 'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1';
    const key = SqlitePersistentCache.buildExplorerCacheKey('masters', fen, '');

    const normalizedFen = normalizeFenKey(fen);
    expect(key).toBe(`masters|${normalizedFen}|`);
  });

  it('buildExplorerCacheKey handles undefined speeds as empty', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const key = SqlitePersistentCache.buildExplorerCacheKey('lichess', fen, undefined);

    const normalizedFen = normalizeFenKey(fen);
    expect(key).toBe(`lichess|${normalizedFen}|`);
  });

  // 7. FEN normalization strips halfmove clock and fullmove number (keeps first 4 fields)
  it('normalizeFenKey strips halfmove clock and fullmove number', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
    const normalized = normalizeFenKey(fen);
    expect(normalized).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3');
    expect(normalized.split(' ')).toHaveLength(4);
  });

  // 8. DB isolation: analysis cache (default) and explorer cache are separate
  it('analysis cache and explorer cache use separate tables and do not interfere', async () => {
    const analysisCache = new SqlitePersistentCache(':memory:', 'analysis');
    const explorerCache = new SqlitePersistentCache(':memory:', 'explorer');
    await analysisCache.init();
    await explorerCache.init();

    try {
      // Write to analysis cache
      await analysisCache.set('analysis-key', { evaluation: { depth: 20, score: 50 } });
      await new Promise((r) => setTimeout(r, 200));

      // Write to explorer cache
      await explorerCache.setExplorer('explorer-key', { moves: [] });
      await new Promise((r) => setTimeout(r, 200));

      // Each can read its own
      expect(await analysisCache.get('analysis-key')).toEqual({ evaluation: { depth: 20, score: 50 } });
      expect(await explorerCache.getExplorer('explorer-key')).toEqual({ moves: [] });

      // Cross-read returns undefined (different tables / cacheType guards)
      expect(await analysisCache.getExplorer('explorer-key')).toBeUndefined();
      expect(await explorerCache.get('analysis-key')).toBeUndefined();
    } finally {
      await analysisCache.close();
      await explorerCache.close();
    }
  });

  // 9. Speeds sort dedup: duplicate speeds in input are deduped and sorted
  it('buildExplorerCacheKey deduplicates and sorts speeds', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const key = SqlitePersistentCache.buildExplorerCacheKey('lichess', fen, 'blitz,rapid,blitz,bullet,rapid');

    const normalizedFen = normalizeFenKey(fen);
    expect(key).toBe(`lichess|${normalizedFen}|blitz,bullet,rapid`);
  });

  // 10. Corruption fallback: malformed JSON in value column returns undefined instead of throwing
  it('getExplorer returns undefined for corrupted JSON (graceful fallback)', async () => {
    const db = (cache as any).db;
    const key = 'corrupt|key|here';
    const now = Date.now();
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;

    // Manually insert corrupted JSON
    db.prepare('INSERT INTO explorer_cache (key, value, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .run(key, 'not valid json{', now, expiresAt);

    const result = await cache.getExplorer(key);
    expect(result).toBeUndefined();
  });

  it('get returns undefined for corrupted JSON in analysis cache', async () => {
    const analysisCache = new SqlitePersistentCache(':memory:', 'analysis');
    await analysisCache.init();
    try {
      const db = (analysisCache as any).db;
      const key = 'corrupt|analysis|key';
      const now = Date.now();

      db.prepare('INSERT INTO cache (key, value, created_at, accessed_at) VALUES (?, ?, ?, ?)')
        .run(key, 'not valid json{', now, now);

      const result = await analysisCache.get(key);
      expect(result).toBeUndefined();
    } finally {
      await analysisCache.close();
    }
  });

  // 11. Concurrent writes: multiple setExplorer calls enqueue and all eventually persist
  it('concurrent setExplorer calls all persist (fire-and-forget queue)', async () => {
    const promises: Promise<void>[] = [];
    for (let i = 0; i < 50; i++) {
      promises.push(cache.setExplorer(`concurrent|key|${i}`, { index: i }));
    }
    await Promise.all(promises);
    await new Promise((r) => setTimeout(r, 500));

    // Verify all 50 persisted
    for (let i = 0; i < 50; i++) {
      const val = await cache.getExplorer(`concurrent|key|${i}`);
      expect(val).toEqual({ index: i });
    }
  });

  // 12. Max-entries queue cap: when explorerWriteQueue exceeds maxEntries, oldest is dropped
  it('explorerWriteQueue drops oldest when maxEntries is exceeded', async () => {
    const smallCache = new SqlitePersistentCache(':memory:', 'explorer');
    // Override maxEntries to a small number for testing
    (smallCache as any).maxEntries = 3;
    await smallCache.init();

    try {
      // Push 5 items — queue cap is 3, so first 2 should be dropped
      await smallCache.setExplorer('cap|key|0', { i: 0 });
      await smallCache.setExplorer('cap|key|1', { i: 1 });
      await smallCache.setExplorer('cap|key|2', { i: 2 });
      await smallCache.setExplorer('cap|key|3', { i: 3 });
      await smallCache.setExplorer('cap|key|4', { i: 4 });

      await new Promise((r) => setTimeout(r, 500));

      // 0 and 1 were dropped from queue, so they won't persist
      expect(await smallCache.getExplorer('cap|key|0')).toBeUndefined();
      expect(await smallCache.getExplorer('cap|key|1')).toBeUndefined();
      // 2, 3, 4 should persist
      expect(await smallCache.getExplorer('cap|key|2')).toEqual({ i: 2 });
      expect(await smallCache.getExplorer('cap|key|3')).toEqual({ i: 3 });
      expect(await smallCache.getExplorer('cap|key|4')).toEqual({ i: 4 });
    } finally {
      await smallCache.close();
    }
  });

  // 13. Sweep-on-init: expired entries are deleted on cache initialization
  it('sweeps expired entries on init (DELETE WHERE expires_at < now)', async () => {
    const dbPath = getTempDbPath();
    try {
      // Create a cache with some pre-existing expired entries
      const cache1 = new SqlitePersistentCache(dbPath, 'explorer');
      await cache1.init();

      const db = (cache1 as any).db;
      const now = Date.now();
      const expiredTime = now - 1000; // already expired
      const futureTime = now + 7 * 24 * 60 * 60 * 1000;

      // Insert one expired, one valid
      db.prepare('INSERT INTO explorer_cache (key, value, created_at, expires_at) VALUES (?, ?, ?, ?)')
        .run('sweep|expired|key', '{"data":"expired"}', expiredTime, expiredTime);
      db.prepare('INSERT INTO explorer_cache (key, value, created_at, expires_at) VALUES (?, ?, ?, ?)')
        .run('sweep|valid|key', '{"data":"valid"}', now, futureTime);

      await cache1.close();

      // Create a NEW cache instance pointing to the same file DB — init() should sweep
      const cache2 = new SqlitePersistentCache(dbPath, 'explorer');
      await cache2.init();

      try {
        expect(await cache2.getExplorer('sweep|expired|key')).toBeUndefined();
        expect(await cache2.getExplorer('sweep|valid|key')).toEqual({ data: 'valid' });
      } finally {
        await cache2.close();
      }
    } finally {
      // Cleanup — ignore errors (files may not exist on Windows)
      try { fs.unlinkSync(dbPath); } catch { /* ignore */ }
      try { fs.unlinkSync(`${dbPath}-wal`); } catch { /* ignore */ }
      try { fs.unlinkSync(`${dbPath}-shm`); } catch { /* ignore */ }
    }
  });

  // 14. Close flushes remaining queue items before closing DB
  it('close() flushes pending writes before closing the database', async () => {
    const dbPath = getTempDbPath();
    try {
      const flushCache = new SqlitePersistentCache(dbPath, 'explorer');
      await flushCache.init();

      // Add items to queue but don't wait for timer
      await flushCache.setExplorer('flush|key|1', { a: 1 });
      await flushCache.setExplorer('flush|key|2', { a: 2 });

      // Close immediately — should flush queue
      await flushCache.close();

      // Create a new instance to verify persistence (same file DB)
      const verifyCache = new SqlitePersistentCache(dbPath, 'explorer');
      await verifyCache.init();
      try {
        expect(await verifyCache.getExplorer('flush|key|1')).toEqual({ a: 1 });
        expect(await verifyCache.getExplorer('flush|key|2')).toEqual({ a: 2 });
      } finally {
        await verifyCache.close();
      }
    } finally {
      // Cleanup — ignore errors (files may not exist on Windows)
      try { fs.unlinkSync(dbPath); } catch { /* ignore */ }
      try { fs.unlinkSync(`${dbPath}-wal`); } catch { /* ignore */ }
      try { fs.unlinkSync(`${dbPath}-shm`); } catch { /* ignore */ }
    }
  });

  // 15. getExplorer returns undefined when cacheType is not 'explorer' (guard)
  it('getExplorer returns undefined for analysis-type cache (cacheType guard)', async () => {
    const analysisCache = new SqlitePersistentCache(':memory:', 'analysis');
    await analysisCache.init();
    try {
      // Even if we somehow had data, getExplorer is guarded
      expect(await analysisCache.getExplorer('any|key')).toBeUndefined();
    } finally {
      await analysisCache.close();
    }
  });

  // 16. setExplorer no-ops when cacheType is not 'explorer' (guard)
  it('setExplorer no-ops for analysis-type cache (cacheType guard)', async () => {
    const analysisCache = new SqlitePersistentCache(':memory:', 'analysis');
    await analysisCache.init();
    try {
      // Should not throw
      await analysisCache.setExplorer('any|key', { data: 'value' });
      // No way to verify directly since it no-ops, but should not throw
      expect(true).toBe(true);
    } finally {
      await analysisCache.close();
    }
  });
});

describe('SqlitePersistentCache — EXPLORER_CACHE_MAX_ENTRIES env var', () => {
  it('respects EXPLORER_CACHE_MAX_ENTRIES for maxEntries', async () => {
    process.env.EXPLORER_CACHE_MAX_ENTRIES = '100';
    try {
      const cache = new SqlitePersistentCache(':memory:', 'explorer');
      await cache.init();
      expect((cache as any).maxEntries).toBe(100);
      await cache.close();
    } finally {
      delete process.env.EXPLORER_CACHE_MAX_ENTRIES;
    }
  });

  it('defaults to 5000 when EXPLORER_CACHE_MAX_ENTRIES is not set', async () => {
    delete process.env.EXPLORER_CACHE_MAX_ENTRIES;
    const cache = new SqlitePersistentCache(':memory:', 'explorer');
    await cache.init();
    expect((cache as any).maxEntries).toBe(5000);
    await cache.close();
  });
});