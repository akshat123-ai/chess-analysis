import {
  AnalysisCache,
  AnalysisPosition,
  AnalysisResult,
  AnalysisLimits,
  ChessPosition,
  terminalEvalWhitePerspective,
} from '@chess/core';
import { EnginePool } from './pool';

export interface OrchestratorResult {
  position: AnalysisPosition;
  result?: AnalysisResult;
  error?: string;
  cached?: boolean;
  pass?: 'quick' | 'deep';
  swing?: number;
}

export function evalToCentipawns(evaluation?: AnalysisResult['evaluation']): number {
  if (!evaluation) return 0;
  if (evaluation.kind === 'mate') {
    const sign = evaluation.value > 0 ? 1 : -1;
    return sign * (10000 - Math.abs(evaluation.value) * 10);
  }
  return evaluation.value;
}

/**
 * Normalize FEN for cache/key purposes (same as AnalysisCache.normalizeFenKey).
 * Does not validate - just splits by whitespace and takes first 4 parts.
 */
function normalizeFenKey(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  if (parts.length >= 4) {
    return parts.slice(0, 4).join(' ');
  }
  return fen;
}

/**
 * In-flight request entry for deduplication.
 * Tracks a single engine job with multiple subscribers via ref-counted AbortSignal.
 */
interface InFlightEntry {
  /** AbortController for the underlying engine job */
  abortController: AbortController;
  /** Subscriber signals — one per caller. When all abort, underlying job is aborted. */
  subscribers: Set<AbortSignal>;
  /** Depth of the in-flight analysis (for depth-based reuse) */
  depth: number;
  /** Promise resolving to the analysis result */
  promise: Promise<AnalysisResult>;
  /** Options passed to pool.analyze (for retry/engineId tracking) */
  options: Record<string, string>;
}

export class AnalysisOrchestrator {
  private cache: AnalysisCache;
  private pool: EnginePool;
  /** Map of in-flight requests keyed by `${normFen}|${engineId}|${multipv}` */
  private inFlight = new Map<string, InFlightEntry>();

  constructor(pool: EnginePool, cache?: AnalysisCache) {
    this.pool = pool;
    this.cache = cache || new AnalysisCache();
  }

  public getCache(): AnalysisCache {
    return this.cache;
  }

  private getTerminalResult(pos: AnalysisPosition, limits: AnalysisLimits): AnalysisResult | null {
    try {
      const chessPos = ChessPosition.fromFen(pos.fen);
      const termEval = terminalEvalWhitePerspective(chessPos);
      if (termEval) {
        return {
          fen: pos.fen,
          depth: limits.depth || 0,
          multipv: 1,
          evaluation: termEval,
          variations: [
            {
              multipv: 1,
              depth: limits.depth || 0,
              score: termEval,
              pv: [],
            },
          ],
        };
      }
    } catch {
      // ignore invalid fen
    }
    return null;
  }

  /**
   * Generate deduplication key matching cache key format: ${normFen}|${engineId}|${multipv}
   * Depth is NOT in the key so that deeper in-flight jobs can satisfy shallower requests.
   * Depth comparison happens in getOrCreateInFlightJob.
   */
  private makeInFlightKey(fen: string, engineId: string, multipv: number): string {
    const normFen = normalizeFenKey(fen);
    return `${normFen}|${engineId}|${multipv}`;
  }

  /**
   * Subscribe to an existing in-flight job.
   * Returns a promise that resolves when the job completes.
   * If the caller's signal aborts, only this subscription is removed.
   * The underlying job is aborted only when all subscribers are gone.
   */
  private subscribeToInFlight(
    entry: InFlightEntry,
    key: string,
    callerSignal?: AbortSignal
  ): Promise<AnalysisResult> {
    const controller = new AbortController();
    const subscriberSignal = callerSignal
      ? AbortSignal.any([callerSignal, controller.signal])
      : controller.signal;

    entry.subscribers.add(subscriberSignal);

    const cleanup = () => {
      entry.subscribers.delete(subscriberSignal);
      if (entry.subscribers.size === 0) {
        entry.abortController.abort();
        this.inFlight.delete(key);
      }
    };

    // Subscriber abort → cleanup only this subscription
    subscriberSignal.addEventListener('abort', cleanup, { once: true });

    // Job completion → resolve all subscribers, cleanup entry
    // Use .then with both handlers to avoid unhandled rejection from finally
    entry.promise.then(
      () => { this.inFlight.delete(key); },
      () => { this.inFlight.delete(key); }
    );

    return entry.promise;
  }

  /**
   * Start a new in-flight job and track it.
   */
  private startInFlightJob(
    key: string,
    fen: string,
    limits: AnalysisLimits,
    options: Record<string, string>,
    callerSignal?: AbortSignal
  ): Promise<AnalysisResult> {
    const abortController = new AbortController();
    const jobSignal = callerSignal
      ? AbortSignal.any([callerSignal, abortController.signal])
      : abortController.signal;

    const depth = limits.depth || 1;

    // Wrap pool.analyze in Promise.resolve().then() to ensure the call executes
    // in a subsequent microtask. This guarantees our .catch(() => {}) handler
    // is attached BEFORE any synchronous rejection from test mocks that throw
    // inside an async function (which schedules rejection on the microtask queue).
    const poolPromise = Promise.resolve().then(() =>
      this.pool.analyze(fen, limits, options, jobSignal)
    );
    // Attach handler to the wrapper promise to mark as handled
    poolPromise.catch(() => {});

    const promise = poolPromise
      .then((result) => {
        // Success - keep the entry for subscribers
        return result;
      })
      .catch((err: unknown) => {
        // Error - clean up entry and rethrow
        this.inFlight.delete(key);
        throw err;
      });

    const entry: InFlightEntry = {
      abortController,
      subscribers: new Set(),
      depth,
      promise,
      options,
    };

    this.inFlight.set(key, entry);

    // If caller aborts and no other subscribers, abort the job
    if (callerSignal) {
      callerSignal.addEventListener('abort', () => {
        const currentEntry = this.inFlight.get(key);
        if (currentEntry === entry && currentEntry.subscribers.size === 0) {
          abortController.abort();
          this.inFlight.delete(key);
        }
      }, { once: true });
    }

    // On completion (success or error), clean up
    // Use .then with both handlers to avoid unhandled rejection from finally
    promise.then(
      () => {
        // If entry was already replaced or deleted, skip
        if (!this.inFlight.has(key) || this.inFlight.get(key) !== entry) {
          return;
        }
        // No subscribers = abort and delete
        if (entry.subscribers.size === 0) {
          abortController.abort();
          this.inFlight.delete(key);
        }
        // If there are subscribers, they will be resolved via the shared promise
        // and the entry will be cleaned up by subscribeToInFlight's finally
      },
      () => {
        // If entry was already replaced or deleted, skip
        if (!this.inFlight.has(key) || this.inFlight.get(key) !== entry) {
          return;
        }
        // No subscribers = abort and delete
        if (entry.subscribers.size === 0) {
          abortController.abort();
          this.inFlight.delete(key);
        }
        // If there are subscribers, they will be resolved via the shared promise
        // and the entry will be cleaned up by subscribeToInFlight's finally
      }
    );

    return promise;
  }

  /**
   * Get or create an in-flight job for the given position.
   * Reuses existing job if depth >= requestedDepth, otherwise starts new job.
   */
  private async getOrCreateInFlightJob(
    fen: string,
    limits: AnalysisLimits,
    options: Record<string, string>,
    callerSignal?: AbortSignal
  ): Promise<AnalysisResult> {
    const engineId = options.engineId || 'default';
    const multipv = limits.multipv || 1;
    const requestedDepth = limits.depth || 1;
    const key = this.makeInFlightKey(fen, engineId, multipv);

    const existing = this.inFlight.get(key);
    if (existing) {
      // Reuse if in-flight job depth >= requested depth
      if (existing.depth >= requestedDepth) {
        return this.subscribeToInFlight(existing, key, callerSignal);
      }
      // In-flight job is shallower — start a new deeper job
      // The old job continues for its subscribers
    }

    // Start new job
    return this.startInFlightJob(key, fen, limits, options, callerSignal);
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

    // Read multipv from limits (now part of AnalysisLimits) with fallback to options for backward compat
    const multipv = Math.min(5, Math.max(1, limits.multipv || parseInt(options?.MultiPV || options?.multipv || '1', 10) || 1));

    // Pass clamped multipv in limits for downstream consumers (pool, engine)
    const limitsWithMpv = { ...limits, multipv };

    // Ensure multipv is passed in options for the engine (UCI option)
    const optionsWithMpv = { ...options, MultiPV: multipv.toString() };

    // Ensure cache is hydrated before checking
    if (!this.cache.isHydrated) {
      await this.cache.hydrate();
    }

    const processPosition = async (pos: AnalysisPosition, retries = 1) => {
      const cached = this.cache.get(pos.fen, limitsWithMpv.depth || 1, options?.engineId, multipv);
      if (cached) {
        pushResult({ position: pos, result: cached, cached: true });
        return;
      }

      // Check true terminal states (claimable draws return null and proceed to engine)
      const termResult = this.getTerminalResult(pos, limitsWithMpv);
      if (termResult) {
        pushResult({ position: pos, result: termResult, cached: false });
        return;
      }

      try {
        if (signal?.aborted) {
          pushResult({ position: pos, error: 'Job cancelled', cached: false });
          return;
        }

        // Use deduplication for engine analysis
        const result = await this.getOrCreateInFlightJob(
          pos.fen,
          limitsWithMpv,
          optionsWithMpv,
          signal
        );

        // ensure engineId is set if passed
        if (options?.engineId && !result.engineId) {
          result.engineId = options.engineId;
        }

        this.cache.set(pos.fen, result, options?.engineId, multipv);
        pushResult({ position: pos, result, cached: false });
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        if (retries > 0 && errMsg !== 'Job cancelled' && errMsg !== 'Queue full') {
          // Retry once
          await processPosition(pos, retries - 1);
        } else {
          pushResult({ position: pos, error: errMsg, cached: false });
        }
      }
    };

    for (const pos of positions) {
      processPosition(pos).catch(() => {});
    }

    while (pendingCount > 0 || queue.length > 0) {
      if (queue.length > 0) {
        yield queue.shift()!;
      } else {
        await new Promise<void>((resolve) => {
          resolveNext = resolve;
        });
      }
    }
  }

  public async *analyzePositionsTwoPass(
    positions: AnalysisPosition[],
    quickLimits: AnalysisLimits,
    deepLimits: AnalysisLimits,
    options?: Record<string, string>,
    signal?: AbortSignal
  ): AsyncGenerator<OrchestratorResult, void, unknown> {
    // 1. Quick Pass on all positions
    const quickResults = new Map<number, OrchestratorResult>();
    for await (const res of this.analyzePositions(positions, quickLimits, { ...options, pass: 'quick' }, signal)) {
      quickResults.set(res.position.ply, res);
      yield { ...res, pass: 'quick' };
      if (signal?.aborted) return;
    }

    // 2. Compute eval swings between adjacent plies
    const sortedByPly = [...positions].sort((a, b) => a.ply - b.ply);
    const swings = new Map<number, number>();

    for (let i = 0; i < sortedByPly.length; i++) {
      const curPos = sortedByPly[i];
      const curRes = quickResults.get(curPos.ply);
      const curCp = evalToCentipawns(curRes?.result?.evaluation);

      let swing = 0;
      if (i > 0) {
        const prevPos = sortedByPly[i - 1];
        const prevRes = quickResults.get(prevPos.ply);
        const prevCp = evalToCentipawns(prevRes?.result?.evaluation);
        swing = Math.abs(curCp - prevCp);
      }
      swings.set(curPos.ply, swing);
    }

    // 3. Sort positions for deep pass: biggest eval swing first
    const deepOrder = [...positions].sort((a, b) => {
      const swingA = swings.get(a.ply) ?? 0;
      const swingB = swings.get(b.ply) ?? 0;
      if (swingB !== swingA) {
        return swingB - swingA; // descending swing
      }
      return a.ply - b.ply;
    });

    // 4. Deep Pass in swing order
    for (const pos of deepOrder) {
      if (signal?.aborted) return;
      const swing = swings.get(pos.ply) ?? 0;
      for await (const deepRes of this.analyzePositions([pos], deepLimits, { ...options, pass: 'deep' }, signal)) {
        yield { ...deepRes, pass: 'deep', swing };
      }
    }
  }
}