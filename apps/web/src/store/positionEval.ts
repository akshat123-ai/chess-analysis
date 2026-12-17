import type { AnalysisResult } from '@chess/core';

/**
 * Normalize a FEN to its position-defining fields (placement, side to move,
 * castling rights, en passant) so lookups ignore halfmove/fullmove counters.
 */
export function normalizeFenKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

/** A path is on the mainline only when every step follows the first child. */
export function isMainlinePath(path: readonly number[]): boolean {
  return path.every((idx) => idx === 0);
}

/** Compare two FENs by position-defining fields. */
export function sameFen(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return normalizeFenKey(a) === normalizeFenKey(b);
}

/**
 * Look up an analysis result by FEN. Tries the exact string first, then a
 * normalized-4-field match so halfmove counters never split a cache entry.
 */
export function findEvaluationByFen(
  evaluationsByFen: Record<string, AnalysisResult> | undefined,
  fen: string | null | undefined
): AnalysisResult | null {
  if (!fen || !evaluationsByFen) return null;
  const exact = evaluationsByFen[fen];
  if (exact) return exact;

  const key = normalizeFenKey(fen);
  for (const candidateFen of Object.keys(evaluationsByFen)) {
    if (normalizeFenKey(candidateFen) === key) {
      return evaluationsByFen[candidateFen];
    }
  }
  return null;
}

/**
 * Resolve the analysis for a specific position.
 *
 * `evaluationsByFen` is authoritative. `evaluationsByPly` is only consulted
 * when the caller is on the mainline (or otherwise knows the ply index is
 * meaningful) AND the cached entry either has no FEN or its FEN matches the
 * position being displayed. This prevents a variation at the same ply depth
 * from inheriting an unrelated mainline evaluation/PV.
 */
export function findPositionEvaluation(
  evaluationsByFen: Record<string, AnalysisResult> | undefined,
  evaluationsByPly: Record<number, AnalysisResult> | undefined,
  fen: string,
  ply: number,
  allowByPlyFallback: boolean
): AnalysisResult | null {
  const byFen = findEvaluationByFen(evaluationsByFen, fen);
  if (byFen) return byFen;

  if (!allowByPlyFallback || !evaluationsByPly) return null;

  const cached = evaluationsByPly[ply];
  if (!cached) return null;
  if (cached.fen && !sameFen(cached.fen, fen)) return null;
  return cached;
}
