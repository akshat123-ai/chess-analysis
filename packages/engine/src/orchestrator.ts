import { AnalysisCache, AnalysisPosition, AnalysisResult, AnalysisLimits } from '@chess/core';
import { EnginePool } from './pool';

export interface OrchestratorResult {
  position: AnalysisPosition;
  result?: AnalysisResult;
  error?: string;
  cached?: boolean;
}

export class AnalysisOrchestrator {
  private cache: AnalysisCache;
  private pool: EnginePool;

  constructor(pool: EnginePool, cache?: AnalysisCache) {
    this.pool = pool;
    this.cache = cache || new AnalysisCache();
  }

  public async *analyzePositions(
    positions: AnalysisPosition[],
    limits: AnalysisLimits,
    options?: Record<string, string>,
    signal?: AbortSignal
  ): AsyncGenerator<OrchestratorResult, void, unknown> {
    const queue: OrchestratorResult[] = [];
    let resolveNext: (() => void) | null = null;
    let pendingCount = positions.length;

    const pushResult = (res: OrchestratorResult) => {
      queue.push(res);
      pendingCount--;
      if (resolveNext) {
        resolveNext();
        resolveNext = null;
      }
    };

    const processPosition = async (pos: AnalysisPosition, retries = 1) => {
      const cached = this.cache.get(pos.fen, limits.depth || 1, options?.engineId);
      if (cached) {
        pushResult({ position: pos, result: cached, cached: true });
        return;
      }
      try {
        if (signal?.aborted) return;
        const result = await this.pool.analyze(pos.fen, limits, options, signal);
        
        // ensure engineId is set if passed
        if (options?.engineId && !result.engineId) {
          result.engineId = options.engineId;
        }
        
        this.cache.set(pos.fen, result, options?.engineId);
        pushResult({ position: pos, result, cached: false });
      } catch (err: any) {
        if (retries > 0 && err.message !== 'Job cancelled' && err.message !== 'Queue full') {
          // Retry
          await processPosition(pos, retries - 1);
        } else {
          pushResult({ position: pos, error: err.message || 'Unknown error', cached: false });
        }
      }
    };

    // Kick off all positions (EnginePool will queue them internally up to its maxQueueSize)
    for (const pos of positions) {
      // Don't await here, we want to run them in parallel
      processPosition(pos).catch(() => {});
    }

    while (pendingCount > 0 || queue.length > 0) {
      if (queue.length > 0) {
        yield queue.shift()!;
      } else {
        await new Promise<void>(resolve => {
          resolveNext = resolve;
        });
      }
    }
  }
}
