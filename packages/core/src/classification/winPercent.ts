import { Evaluation } from '../types';

export const WIN_PERCENT_MULTIPLIER = -0.00368208;
export const CP_CEILING = 1000;

export interface MoverEvaluation {
  kind: 'cp' | 'mate';
  value: number;
  depth?: number;
  matedSide?: 'w' | 'b';
  isMated?: boolean;
}

/**
 * The single, authoritative helper that converts a White-perspective evaluation
 * into a mover-perspective evaluation.
 * No other file or module should flip evaluation signs.
 */
export function toMoverPerspective(evaluation: Evaluation, color: 'w' | 'b'): MoverEvaluation {
  if (evaluation.kind === 'cp') {
    return {
      kind: 'cp',
      value: color === 'w' ? evaluation.value : -evaluation.value,
      depth: evaluation.depth
    };
  }

  // Kind is 'mate'
  const val = evaluation.value;
  if (val === 0) {
    const isMated = evaluation.matedSide === color;
    return {
      kind: 'mate',
      value: 0,
      matedSide: evaluation.matedSide,
      isMated,
      depth: evaluation.depth
    };
  }

  // For non-zero mate: positive value in White perspective means White delivers mate
  // negative value means Black delivers mate.
  const moverVal = color === 'w' ? val : -val;
  return {
    kind: 'mate',
    value: moverVal,
    isMated: moverVal < 0,
    depth: evaluation.depth
  };
}

/**
 * Calculates win percentage (0 to 100) from a centipawn score, clamped to [-1000, 1000].
 * Formula: 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)
 */
export function winPercentFromCp(cp: number): number {
  const clamped = Math.max(-CP_CEILING, Math.min(CP_CEILING, cp));
  const winningChances = 2 / (1 + Math.exp(WIN_PERCENT_MULTIPLIER * clamped)) - 1;
  const pct = 50 + 50 * winningChances;
  return Math.max(0, Math.min(100, pct));
}

/**
 * Converts a mover-perspective evaluation directly into a win percentage (0..100).
 */
export function evalToWinPercent(moverEval: MoverEvaluation): number {
  if (moverEval.kind === 'cp') {
    return winPercentFromCp(moverEval.value);
  }

  // Mate evaluations
  if (moverEval.value === 0) {
    return moverEval.isMated ? 0 : 100;
  }

  if (moverEval.value > 0) {
    // Mover is delivering mate
    return 100;
  }

  // Mover is being mated
  return 0;
}

/**
 * Helper to compute win percentage directly from a White-perspective eval and mover color.
 */
export function winPercent(evaluation: Evaluation, color: 'w' | 'b'): number {
  const moverEval = toMoverPerspective(evaluation, color);
  return evalToWinPercent(moverEval);
}
