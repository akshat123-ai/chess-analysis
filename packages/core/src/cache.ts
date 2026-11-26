import { AnalysisResult } from './types';

function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  if (parts.length >= 4) {
    return parts.slice(0, 4).join(' ');
  }
  return fen;
}

/**
 * Interface for persistent cache backends (SQLite, IndexedDB, etc.)
 * Implementations must be async and handle their own serialization.
 */
export interface PersistentCacheBackend {
  /** Initialize the backend (open DB, create tables/stores) */
  init(): Promise<void>;
  /** Get a cached result by key */
  get(key: string): Promise<AnalysisResult | undefined>;
  /** Set a cached result by key (fire-and-forget write-through) */
  set(key: string, value: AnalysisResult): Promise<void>;
  /** Get all entries for hydration (key, value pairs) */
  entries(): Promise<Array<{ key: string; value: AnalysisResult }>>;
  /** Close the backend, flushing any pending writes */
  close(): Promise<void>;
}

export class AnalysisCache {
  private cache: Map<string, AnalysisResult>;
  private maxItems: number;
  private backend?: PersistentCacheBackend;
  private hydrated: boolean = false;
  public hits: number = 0;
  public misses: number = 0;
  public evictions: number = 0;

  constructor(maxItems: number = 1000, backend?: PersistentCacheBackend) {
    this.cache = new Map();
    this.maxItems = maxItems;
    this.backend = backend;
  }

  get(
    fen: string,
    minDepth: number = 0,
    engineId: string = 'default',
    multipv: number = 1
  ): AnalysisResult | undefined {
    const normFen = normalizeFenKey(fen);
    const key = `${normFen}|${engineId}|${multipv}`;
    if (!this.cache.has(key)) {
      this.misses++;
      return undefined;
    }
    const val = this.cache.get(key)!;
    const depth = val.evaluation?.depth ?? val.depth ?? 0;
    if (depth < minDepth) {
      this.misses++;
      return undefined;
    }
    this.hits++;
    // Refresh to most recently used
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }

  set(
    fen: string,
    result: AnalysisResult,
    engineId: string = 'default',
    multipv?: number
  ): void {
    const normFen = normalizeFenKey(fen);
    const mp = multipv || result.multipv || result.evaluation.multipv || 1;
    const key = `${normFen}|${engineId}|${mp}`;
    
    if (this.cache.has(key)) {
      const existing = this.cache.get(key)!;
      // Don't overwrite deeper results with shallower ones from the same engine
      if (existing.evaluation.depth > result.evaluation.depth) {
        // Just refresh LRU
        this.cache.delete(key);
        this.cache.set(key, existing);
        return;
      }
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxItems) {
      // Evict least recently used (first item in Map)
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
        this.evictions++;
      }
    }
    this.cache.set(key, result);
    
    // Write-through to persistent backend (fire-and-forget)
    if (this.backend) {
      this.backend.set(key, result).catch(() => {
        // Silently ignore backend write errors — in-memory cache remains authoritative
      });
    }
  }

  /** Hydrate in-memory LRU from persistent backend (called once on startup) */
  async hydrate(): Promise<void> {
    if (this.hydrated || !this.backend) return;
    
    try {
      const allEntries = await this.backend.entries();
      // Load entries respecting LRU capacity (most recent first)
      for (const { key, value } of allEntries) {
        this.setFromHydration(key, value);
      }
    } catch {
      // Ignore hydration errors — in-memory cache starts empty
    } finally {
      this.hydrated = true;
    }
  }

  /** Internal: set entry directly from hydration (no write-through, no depth check) */
  setFromHydration(key: string, result: AnalysisResult): void {
    if (this.cache.has(key)) return; // Don't overwrite newer in-memory entries
    if (this.cache.size >= this.maxItems) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
        this.evictions++;
      }
    }
    this.cache.set(key, result);
  }

  clear(): void {
    this.cache.clear();
  }

  resetStats(): void {
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  get stats() {
    return {
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
    };
  }

  get size(): number {
    return this.cache.size;
  }

  get isHydrated(): boolean {
    return this.hydrated;
  }
}
