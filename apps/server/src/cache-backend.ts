import { DatabaseSync } from 'node:sqlite';
import { PersistentCacheBackend, AnalysisResult } from '@chess/core';
import * as fs from 'node:fs';

/**
 * SQLite persistent cache backend with WAL mode and async write queue.
 * Uses node:sqlite (built-in, no npm dependencies).
 * Supports ':memory:' for in-memory database (testing).
 */
export class SqlitePersistentCache implements PersistentCacheBackend {
  private db: DatabaseSync | null = null;
  private writeQueue: Array<{ key: string; value: AnalysisResult; timestamp: number }> = [];
  private processing: boolean = false;
  private readonly maxQueueSize = 5000;
  private readonly flushIntervalMs = 100;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly dbPath: string;
  private readonly isMemory: boolean;

  constructor(cacheDir: string) {
    this.isMemory = cacheDir === ':memory:';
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
    // Create cache table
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
    
    // Start write queue processor
    this.startQueueProcessor();
  }

  private startQueueProcessor(): void {
    this.flushTimer = setInterval(() => {
      this.processQueue();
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
    
    // Close database
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}