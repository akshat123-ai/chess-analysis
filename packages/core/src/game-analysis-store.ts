import { AnalysisResult } from './types';
import { MoveClassification } from './classification';

/**
 * IndexedDB game-analysis store for persisting:
 * - Engine analysis results (from server or WASM)
 * - Move classifications
 * - User annotations (arrows + highlights)
 * 
 * Separate from the Phase 1 chess-analysis-cache (engine-result) DB.
 * Caps: 200 games / 50 MB / 30-day TTL (same eviction envelope as Phase 1 cache store).
 */

export interface Arrow {
  id: string;
  from: string;    // UCI square e.g., 'e2'
  to: string;      // UCI square e.g., 'e4'
  color: string;   // CSS custom property name e.g., '--accent'
}

export interface SquareHighlight {
  id: string;
  square: string;  // UCI square e.g., 'e4'
  color: string;   // CSS custom property name e.g., '--board-dot'
  shape?: 'ring' | 'square'; // Highlight shape (default: 'ring')
}

export interface GameAnalysisRecord {
  id: string;                     // SHA-1/xxHash of normalized PGN
  pgn: string;
  analysis?: {
    results: AnalysisResult[];
    classifications: MoveClassification[];
  };
  annotations: {
    arrows: Arrow[];
    highlights: SquareHighlight[];
  };
  /** Optional per-FEN annotation map (Phase 05 - D-15). Keyed by 4-field normalized FEN. */
  annotationsByFen?: Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }>;
  savedAt: number;
}

const DB_NAME = 'chess-game-analysis';
const STORE_NAME = 'analyses';
const DB_VERSION = 1;

// Cap constants per CONTEXT.md Item 4
const MAX_GAMES = 200;
const MAX_BYTES = 50 * 1024 * 1024; // 50 MB
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

interface StoredRecord extends GameAnalysisRecord {
  size: number; // approximate byte size for quota management
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

function estimateSize(record: GameAnalysisRecord): number {
  // Rough estimate: JSON string length * 2 (UTF-16) + overhead
  return JSON.stringify(record).length * 2 + 200;
}

function isExpired(savedAt: number): boolean {
  return Date.now() - savedAt > TTL_MS;
}

export class GameAnalysisStore {
  private db: IDBDatabase | null = null;
  private isAvailable: boolean = true;

  // Debounce timer for autosave
  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingRecord: GameAnalysisRecord | null = null;
  private readonly AUTOSAVE_DEBOUNCE_MS = 1000; // ~1 second debounce

  async init(): Promise<void> {
    if (typeof indexedDB === 'undefined') {
      this.isAvailable = false;
      return;
    }

    try {
      this.db = await this.openDB();
    } catch {
      this.isAvailable = false;
      this.db = null;
    }
  }

  private openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('savedAt', 'savedAt', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        resolve((event.target as IDBOpenDBRequest).result);
      };

      request.onerror = () => {
        reject(new Error('IndexedDB open failed'));
      };
    });
  }

  private ensureDB(): IDBDatabase {
    if (!this.isAvailable || !this.db) {
      throw new Error('IndexedDB not available');
    }
    return this.db;
  }

  /**
   * Get a game analysis record by PGN hash key
   */
  async get(id: string): Promise<GameAnalysisRecord | undefined> {
    if (!this.isAvailable) return undefined;

    try {
      const db = this.ensureDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get(id);

        request.onsuccess = () => {
          const result = request.result as StoredRecord | undefined;
          if (!result) {
            resolve(undefined);
            return;
          }
          if (isExpired(result.savedAt)) {
            // Expired - delete and return undefined
            this.delete(id).catch(() => {});
            resolve(undefined);
            return;
          }
          const { size, ...record } = result;
          resolve(record);
        };

        request.onerror = () => {
          resolve(undefined);
        };
      });
    } catch {
      return undefined;
    }
  }

  /**
   * Save or update a game analysis record
   * Handles quota exceeded by evicting oldest entries
   */
  async set(record: GameAnalysisRecord): Promise<void> {
    if (!this.isAvailable) return;

    try {
      const db = this.ensureDB();
      const size = estimateSize(record);
      const storedRecord: StoredRecord = { ...record, size, savedAt: Date.now() };

      await this.putWithEviction(db, storedRecord);
    } catch (error) {
      // Check if quota exceeded
      if (error instanceof DOMException && error.name === 'QuotaExceededError') {
        await this.evictAndRetry(record);
      }
      // Silent failure — in-memory state is authoritative
    }
  }

  /**
   * Autosave with debounce (~1s). Call this when analysis/annotations change.
   * Only the latest record within the debounce window will be saved.
   */
  async autosave(record: GameAnalysisRecord): Promise<void> {
    if (!this.isAvailable) return;

    this.pendingRecord = record;

    if (this.autosaveTimer) {
      clearTimeout(this.autosaveTimer);
    }

    this.autosaveTimer = setTimeout(() => {
      if (this.pendingRecord) {
        this.set(this.pendingRecord).catch(() => {});
        this.pendingRecord = null;
      }
      this.autosaveTimer = null;
    }, this.AUTOSAVE_DEBOUNCE_MS);
  }

  /**
   * Flush any pending autosave immediately.
   */
  async flushAutosave(): Promise<void> {
    if (this.autosaveTimer && this.pendingRecord) {
      clearTimeout(this.autosaveTimer);
      await this.set(this.pendingRecord);
      this.pendingRecord = null;
      this.autosaveTimer = null;
    }
  }

  private async putWithEviction(db: IDBDatabase, record: StoredRecord): Promise<void> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(record);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private async evictAndRetry(record: GameAnalysisRecord): Promise<void> {
    if (!this.isAvailable) return;

    try {
      const db = this.ensureDB();
      
      // Get all entries sorted by savedAt (oldest first)
      const entries = await this.getAllEntries(db);
      
      // Remove expired entries first
      const validEntries = entries.filter(e => !isExpired(e.savedAt));
      
      // Calculate current total size
      let totalSize = validEntries.reduce((sum, e) => sum + e.size, 0);
      const newRecordSize = estimateSize(record);
      
      // Evict oldest until we have space or hit minimum
      const sortedEntries = [...validEntries].sort((a, b) => a.savedAt - b.savedAt);
      
      for (const entry of sortedEntries) {
        if (totalSize + newRecordSize <= MAX_BYTES && sortedEntries.length < MAX_GAMES) {
          break;
        }
        await this.deleteEntry(db, entry.id);
        totalSize -= entry.size;
      }
      
      // If still over limits, evict more
      if (totalSize + newRecordSize > MAX_BYTES || sortedEntries.length >= MAX_GAMES) {
        const remaining = await this.getAllEntries(db);
        const toEvict = remaining
          .sort((a, b) => a.savedAt - b.savedAt)
          .slice(0, Math.max(1, Math.floor(remaining.length * 0.2))); // Evict 20% oldest
        
        for (const entry of toEvict) {
          await this.deleteEntry(db, entry.id);
        }
      }
      
      // Retry put
      await this.putWithEviction(db, { ...record, size: newRecordSize, savedAt: Date.now() });
    } catch {
      // Give up silently
    }
  }

  private async getAllEntries(db: IDBDatabase): Promise<StoredRecord[]> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result as StoredRecord[]);
      };
      request.onerror = () => {
        resolve([]);
      };
    });
  }

  private async deleteEntry(db: IDBDatabase, id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete a specific game record
   */
  async delete(id: string): Promise<void> {
    if (!this.isAvailable) return;

    try {
      const db = this.ensureDB();
      await this.deleteEntry(db, id);
    } catch {
      // Silent failure
    }
  }

  /**
   * Get all game records (for debugging/admin)
   */
  async getAll(): Promise<GameAnalysisRecord[]> {
    if (!this.isAvailable) return [];

    try {
      const db = this.ensureDB();
      const entries = await this.getAllEntries(db);
      const now = Date.now();
      return entries
        .filter(e => !isExpired(e.savedAt))
        .map(({ size, ...record }) => record);
    } catch {
      return [];
    }
  }

  /**
   * Get the most recently saved game record
   */
  async getMostRecent(): Promise<GameAnalysisRecord | undefined> {
    if (!this.isAvailable) return undefined;

    try {
      const db = this.ensureDB();
      const entries = await this.getAllEntries(db);
      const validEntries = entries.filter(e => !isExpired(e.savedAt));
      if (validEntries.length === 0) return undefined;

      // Sort by savedAt descending (most recent first)
      const sorted = [...validEntries].sort((a, b) => b.savedAt - a.savedAt);
      const { size, ...record } = sorted[0];
      return record;
    } catch {
      return undefined;
    }
  }

  /**
   * Clear all game analysis data
   */
  async clear(): Promise<void> {
    if (!this.isAvailable) return;

    try {
      const db = this.ensureDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    } catch {
      // Silent failure
    }
  }

  async close(): Promise<void> {
    // Flush any pending autosave before closing
    await this.flushAutosave();
    
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.isAvailable = false;
  }
}

/**
 * Noop store for when IndexedDB is unavailable (private browsing, etc.)
 * All operations succeed but do nothing — in-memory state remains authoritative.
 */
export class NoopGameAnalysisStore {
  async init(): Promise<void> {}
  async get(_id: string): Promise<GameAnalysisRecord | undefined> { return undefined; }
  async set(_record: GameAnalysisRecord): Promise<void> {}
  async autosave(_record: GameAnalysisRecord): Promise<void> {}
  async flushAutosave(): Promise<void> {}
  async delete(_id: string): Promise<void> {}
  async getAll(): Promise<GameAnalysisRecord[]> { return []; }
  async getMostRecent(): Promise<GameAnalysisRecord | undefined> { return undefined; }
  async clear(): Promise<void> {}
  async close(): Promise<void> {}
}

/**
 * Factory function to create the appropriate store for the current environment.
 * Returns GameAnalysisStore if available, otherwise NoopGameAnalysisStore.
 */
export async function createGameAnalysisStore(): Promise<GameAnalysisStore | NoopGameAnalysisStore> {
  const store = new GameAnalysisStore();
  await store.init();
  
  // Check if IDB is actually available
  try {
    if (typeof indexedDB !== 'undefined') {
      return store;
    }
  } catch {
    // Ignore
  }
  return new NoopGameAnalysisStore();
}

/**
 * Helper to compute a PGN hash key for the game-analysis store.
 * Uses a simple xxHash-like algorithm for deterministic hashing.
 * Normalizes PGN by removing variable headers (Date, Event, etc.) and keeping only moves.
 */
export function computePgnHash(pgn: string): string {
  // Normalize: keep only the moves section (after blank line) or entire PGN if no headers
  const lines = pgn.split('\n');
  let inMoves = false;
  const moveLines: string[] = [];
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === '') {
      inMoves = true;
      continue;
    }
    if (inMoves && !trimmed.startsWith('[')) {
      moveLines.push(trimmed);
    }
  }
  
  // If no blank line found (no headers), treat entire PGN as moves
  if (moveLines.length === 0) {
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('[')) {
        moveLines.push(trimmed);
      }
    }
  }
  
  const normalizedMoves = moveLines.join(' ').replace(/\s+/g, ' ').trim();
  
  // Simple hash (xxHash-like)
  let hash = 0;
  for (let i = 0; i < normalizedMoves.length; i++) {
    hash = ((hash << 5) - hash) + normalizedMoves.charCodeAt(i);
    hash |= 0; // Convert to 32-bit integer
  }
  
  // Return as hex string
  return Math.abs(hash).toString(16).padStart(8, '0');
}

/**
 * Hydrate in-memory state from the game-analysis store.
 * Call this on app startup with the current PGN to restore analysis/annotations.
 * Returns the stored record if found and not expired, otherwise undefined.
 */
export async function hydrateGameAnalysis(
  store: GameAnalysisStore | NoopGameAnalysisStore,
  pgn: string
): Promise<GameAnalysisRecord | undefined> {
  const id = computePgnHash(pgn);
  return store.get(id);
}