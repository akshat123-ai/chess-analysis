import { PersistentCacheBackend } from './cache';
import { AnalysisResult } from './types';

/**
 * IndexedDB persistent cache backend for web.
 * Implements PersistentCacheBackend interface.
 * Handles private browsing (IDB unavailable) gracefully with a noop fallback.
 */
export class IndexedDBPersistentCache implements PersistentCacheBackend {
  private db: IDBDatabase | null = null;
  private readonly dbName = 'ChessAnalysisCache';
  private readonly storeName = 'entries';
  private readonly version = 1;
  private isAvailable: boolean = true;

  async init(): Promise<void> {
    if (typeof indexedDB === 'undefined') {
      this.isAvailable = false;
      return;
    }

    try {
      this.db = await this.openDB();
    } catch {
      // Private browsing or IDB blocked — fallback to noop
      this.isAvailable = false;
      this.db = null;
    }
  }

  private openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'key' });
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

  async get(key: string): Promise<AnalysisResult | undefined> {
    if (!this.isAvailable) return undefined;
    
    try {
      const db = this.ensureDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(this.storeName, 'readonly');
        const store = transaction.objectStore(this.storeName);
        const request = store.get(key);
        
        request.onsuccess = () => {
          const result = request.result as { key: string; value: AnalysisResult } | undefined;
          resolve(result?.value);
        };
        
        request.onerror = () => {
          resolve(undefined);
        };
      });
    } catch {
      return undefined;
    }
  }

  async set(key: string, value: AnalysisResult): Promise<void> {
    if (!this.isAvailable) return;
    
    try {
      const db = this.ensureDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(this.storeName, 'readwrite');
        const store = transaction.objectStore(this.storeName);
        const entry = {
          key,
          value,
          created_at: Date.now(),
          accessed_at: Date.now(),
        };
        const request = store.put(entry);
        
        request.onsuccess = () => resolve();
        request.onerror = () => resolve(); // Silent failure
      });
    } catch {
      // Silent failure — in-memory cache is authoritative
    }
  }

  async entries(): Promise<Array<{ key: string; value: AnalysisResult }>> {
    if (!this.isAvailable) return [];
    
    try {
      const db = this.ensureDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(this.storeName, 'readonly');
        const store = transaction.objectStore(this.storeName);
        const request = store.getAll();
        
        request.onsuccess = () => {
          const results = request.result as Array<{ key: string; value: AnalysisResult }>;
          resolve(results.map(r => ({ key: r.key, value: r.value })));
        };
        
        request.onerror = () => {
          resolve([]);
        };
      });
    } catch {
      return [];
    }
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.isAvailable = false;
  }
}

/**
 * Noop backend for when IndexedDB is unavailable (private browsing, etc.)
 * All operations succeed but do nothing — in-memory cache remains authoritative.
 */
export class NoopPersistentCache implements PersistentCacheBackend {
  async init(): Promise<void> {}
  async get(_key: string): Promise<AnalysisResult | undefined> { return undefined; }
  async set(_key: string, _value: AnalysisResult): Promise<void> {}
  async entries(): Promise<Array<{ key: string; value: AnalysisResult }>> { return []; }
  async close(): Promise<void> {}
}

/**
 * Factory function to create the appropriate backend for the current environment.
 * Returns IndexedDBPersistentCache if available, otherwise NoopPersistentCache.
 */
export async function createPersistentCacheBackend(): Promise<PersistentCacheBackend> {
  const backend = new IndexedDBPersistentCache();
  await backend.init();
  // Check if IDB is actually available (after init)
  // We can't easily detect from the class, so we try a test operation
  try {
    // If we can access indexedDB, it's available
    if (typeof indexedDB !== 'undefined') {
      return backend;
    }
  } catch {
    // Ignore
  }
  return new NoopPersistentCache();
}