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

export class AnalysisOrchestrator {
  private cache: AnalysisCache;
  private pool: EnginePool;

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
        const result = await this.pool.analyze(pos.fen, limitsWithMpv, optionsWithMpv, signal);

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
