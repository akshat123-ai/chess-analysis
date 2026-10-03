import { AnalysisResult } from './types';

export class AnalysisCache {
  private cache: Map<string, AnalysisResult>;
  private maxItems: number;

  constructor(maxItems: number = 1000) {
    this.cache = new Map();
    this.maxItems = maxItems;
  }

  get(fen: string): AnalysisResult | undefined {
    if (!this.cache.has(fen)) {
      return undefined;
    }
    // Refresh to most recently used
    const val = this.cache.get(fen)!;
    this.cache.delete(fen);
    this.cache.set(fen, val);
    return val;
  }

  set(fen: string, result: AnalysisResult): void {
    if (this.cache.has(fen)) {
      this.cache.delete(fen);
    } else if (this.cache.size >= this.maxItems) {
      // Evict least recently used (first item in Map)
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }
    this.cache.set(fen, result);
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }
}
