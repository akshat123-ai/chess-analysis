import { DatabaseSync } from 'node:sqlite';
import { PersistentCacheBackend, AnalysisResult } from '@chess/core';
import { normalizeFenKey } from '@chess/core';
import * as fs from 'node:fs';

/**
 * SQLite persistent cache backend with WAL mode and async write queue.
 * Uses node:sqlite (built-in, no npm dependencies).
 * Supports ':memory:' for in-memory database (testing).
 * Supports two cache types: 'analysis' (default) and 'explorer' with separate tables/TTLs.
 */
export class SqlitePersistentCache implements PersistentCacheBackend {
  private db: DatabaseSync | null = null;
  private writeQueue: Array<{ key: string; value: AnalysisResult; timestamp: number }> = [];
  private explorerWriteQueue: Array<{ key: string; value: unknown; timestamp: number }> = [];
  private processing: boolean = false;
  private explorerProcessing: boolean = false;
  private readonly maxQueueSize = 5000;
  private readonly flushIntervalMs = 100;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly dbPath: string;
  private readonly isMemory: boolean;
  private readonly cacheType: 'analysis' | 'explorer';
  private readonly tableName: string;
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(cacheDir: string, cacheType: 'analysis' | 'explorer' = 'analysis') {
    this.cacheType = cacheType;
    this.isMemory = cacheDir === ':memory:';

    if (cacheType === 'explorer') {
      this.tableName = 'explorer_cache';
      this.ttlMs = 7 * 24 * 60 * 60 * 1000; // 7 days = 604800000 ms
      this.maxEntries = parseInt(process.env.EXPLORER_CACHE_MAX_ENTRIES || '5000', 10);
    } else {
      this.tableName = 'cache';
      this.ttlMs = 0; // Analysis cache uses LRU via accessed_at, no fixed TTL
      this.maxEntries = 5000;
    }

    if (this.isMemory) {
      this.dbPath = ':memory:';
    } else {
      // Ensure directory exists
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }
      this.dbPath = `${cacheDir}/chess-cache.sqlite`;
    }
  }

  async init(): Promise<void> {
    this.db = new DatabaseSync(this.dbPath);
    // Enable WAL mode for better concurrency
    this.db.exec('PRAGMA journal_mode=WAL;');

    if (this.cacheType === 'explorer') {
      await this.initExplorerCache();
    } else {
      // Create analysis cache table
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS cache (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          accessed_at INTEGER NOT NULL
        );
      `);
      // Create index for potential LRU eviction (optional, for future)
      this.db.exec('CREATE INDEX IF NOT EXISTS idx_accessed_at ON cache(accessed_at);');
    }

    // Start write queue processor(s)
    this.startQueueProcessor();
    if (this.cacheType === 'explorer') {
      this.startExplorerQueueProcessor();
    }
  }

  private async initExplorerCache(): Promise<void> {
    if (!this.db) return;

    // Create explorer_cache table with expires_at for TTL-based expiry
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS explorer_cache (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );
    `);
    // Create index for TTL sweep
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_expires_at ON explorer_cache(expires_at);');

    // Sweep expired entries on init
    const now = Date.now();
    const stmt = this.db.prepare('DELETE FROM explorer_cache WHERE expires_at < ?');
    stmt.run(now);
  }

  private startQueueProcessor(): void {
    this.flushTimer = setInterval(() => {
      this.processQueue();
    }, this.flushIntervalMs);
    if (this.flushTimer.unref) {
      this.flushTimer.unref();
    }
  }

  private startExplorerQueueProcessor(): void {
    this.flushTimer = setInterval(() => {
      this.processExplorerQueue();
    }, this.flushIntervalMs);
    if (this.flushTimer.unref) {
      this.flushTimer.unref();
    }
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.writeQueue.length === 0 || !this.db) return;

    this.processing = true;
    try {
      // Batch all pending writes
      const batch = this.writeQueue.splice(0, this.writeQueue.length);
      const stmt = this.db.prepare(`
        INSERT OR REPLACE INTO cache (key, value, created_at, accessed_at)
        VALUES (?, ?, ?, ?)
      `);

      const now = Date.now();
      for (const { key, value, timestamp } of batch) {
        const accessedAt = value.evaluation?.depth ? timestamp : now; // Keep original access time
        stmt.run(key, JSON.stringify(value), timestamp, accessedAt);
      }
    } catch (err) {
      // Log but don't throw — cache degradation is acceptable
      console.error('[SqlitePersistentCache] Write queue error:', err);
      // Re-queue failed items (up to maxQueueSize)
      // For simplicity, we just drop them — in-memory cache is authoritative
    } finally {
      this.processing = false;
    }
  }

  private async processExplorerQueue(): Promise<void> {
    if (this.explorerProcessing || this.explorerWriteQueue.length === 0 || !this.db) return;

    this.explorerProcessing = true;
    try {
      // Batch all pending writes
      const batch = this.explorerWriteQueue.splice(0, this.explorerWriteQueue.length);
      const stmt = this.db.prepare(`
        INSERT OR REPLACE INTO explorer_cache (key, value, created_at, expires_at)
        VALUES (?, ?, ?, ?)
      `);

      const now = Date.now();
      for (const { key, value, timestamp } of batch) {
        const expiresAt = now + this.ttlMs;
        stmt.run(key, JSON.stringify(value), timestamp, expiresAt);
      }
    } catch (err) {
      // Log but don't throw — cache degradation is acceptable
      console.error('[SqlitePersistentCache] Explorer write queue error:', err);
    } finally {
      this.explorerProcessing = false;
    }
  }

  async get(key: string): Promise<AnalysisResult | undefined> {
    if (!this.db) return undefined;

    try {
      const stmt = this.db.prepare('SELECT value, accessed_at FROM cache WHERE key = ?');
      const row = stmt.get(key) as { value: string; accessed_at: number } | undefined;
      if (!row) return undefined;

      // Update accessed_at for LRU tracking
      const updateStmt = this.db.prepare('UPDATE cache SET accessed_at = ? WHERE key = ?');
      updateStmt.run(Date.now(), key);

      return JSON.parse(row.value) as AnalysisResult;
    } catch {
      return undefined;
    }
  }

  async set(key: string, value: AnalysisResult): Promise<void> {
    // Enqueue write (fire-and-forget)
    if (this.writeQueue.length >= this.maxQueueSize) {
      // Queue full — drop oldest to make room (fire-and-forget semantics)
      this.writeQueue.shift();
    }
    this.writeQueue.push({ key, value, timestamp: Date.now() });
  }

  /**
   * Get a value from the explorer cache.
   * Returns undefined if not found or expired.
   */
  async getExplorer(key: string): Promise<unknown | undefined> {
    if (!this.db || this.cacheType !== 'explorer') return undefined;

    try {
      const stmt = this.db.prepare('SELECT value, expires_at FROM explorer_cache WHERE key = ?');
      const row = stmt.get(key) as { value: string; expires_at: number } | undefined;
      if (!row) return undefined;

      // Check if expired
      if (row.expires_at < Date.now()) {
        // Delete expired entry
        const delStmt = this.db.prepare('DELETE FROM explorer_cache WHERE key = ?');
        delStmt.run(key);
        return undefined;
      }

      return JSON.parse(row.value);
    } catch {
      return undefined;
    }
  }

  /**
   * Set a value in the explorer cache with 7-day TTL.
   */
  async setExplorer(key: string, value: unknown): Promise<void> {
    if (this.cacheType !== 'explorer') return;

    // Enqueue write (fire-and-forget)
    if (this.explorerWriteQueue.length >= this.maxEntries) {
      // Queue full — drop oldest to make room
      this.explorerWriteQueue.shift();
    }
    this.explorerWriteQueue.push({ key, value, timestamp: Date.now() });
  }

  /**
   * Build a cache key for explorer entries.
   * Format: db|normalizedFen|speeds (speeds sorted, deduplicated, comma-joined, empty for masters)
   */
  static buildExplorerCacheKey(db: string, fen: string, speeds?: string): string {
    const normalizedFen = normalizeFenKey(fen);
    const speedsPart = speeds
      ? speeds
          .split(',')
          .filter((s) => s.length > 0)
          .reduce((acc, s) => {
            if (!acc.includes(s)) acc.push(s);
            return acc;
          }, [] as string[])
          .sort()
          .join(',')
      : '';
    return `${db}|${normalizedFen}|${speedsPart}`;
  }

  async entries(): Promise<Array<{ key: string; value: AnalysisResult }>> {
    if (!this.db) return [];

    try {
      const stmt = this.db.prepare('SELECT key, value FROM cache');
      const rows = stmt.all() as Array<{ key: string; value: string }>;
      return rows.map(row => ({ key: row.key, value: JSON.parse(row.value) as AnalysisResult }));
    } catch {
      return [];
    }
  }

  async close(): Promise<void> {
    // Stop queue processor
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    // Flush remaining writes
    await this.processQueue();
    if (this.cacheType === 'explorer') {
      await this.processExplorerQueue();
    }

    // Close database
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}