import { AnalysisResult } from './types';

export class AnalysisCache {
  private cache: Map<string, AnalysisResult>;
  private maxItems: number;

  constructor(maxItems: number = 1000) {
    this.cache = new Map();
    this.maxItems = maxItems;
  }

  get(fen: string, minDepth: number = 0, engineId: string = 'default'): AnalysisResult | undefined {
    const key = `${fen}|${engineId}`;
    if (!this.cache.has(key)) {
      return undefined;
    }
    const val = this.cache.get(key)!;
    if (val.evaluation.depth < minDepth) {
      return undefined;
    }
    // Refresh to most recently used
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }

  set(fen: string, result: AnalysisResult, engineId: string = 'default'): void {
    const key = `${fen}|${engineId}`;
    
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
      }
    }
    this.cache.set(key, result);
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }
}
