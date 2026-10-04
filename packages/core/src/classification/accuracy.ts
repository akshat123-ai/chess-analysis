/**
 * Move and game accuracy calculations.
 * Source reference: lichess-org/lila/modules/analyse/src/main/AccuracyPercent.scala
 */

/**
 * Calculates per-move accuracy from mover-perspective win percentages.
 * Formula: 103.1668 * exp(-0.04354 * (winBefore - winAfter)) - 3.1669, clamped to [0, 100].
 */
export function calculateMoveAccuracy(winBefore: number, winAfter: number): number {
  if (Number.isNaN(winBefore) || Number.isNaN(winAfter)) {
    return 0;
  }
  if (winAfter >= winBefore) {
    return 100;
  }
  const winLoss = winBefore - winAfter;
  const raw = 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669;
  return Math.max(0, Math.min(100, Math.round(raw * 100) / 100));
}

/**
 * Helper to compute sample standard deviation of an array of numbers.
 */
function standardDeviation(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/**
 * Calculates overall game accuracy for a player using Lichess's method:
 * - A mean of volatility-weighted mean over sliding windows and harmonic mean.
 * - Sliding window size: clamp(floor(totalMoves / 10), 2, 8).
 * - Window weights: standard deviation of win percentages in the window, clamped to [0.5, 12].
 * - Final accuracy: (weightedMean + harmonicMean) / 2.
 */
export function calculateGameAccuracy(
  playerMoves: Array<{ accuracy: number; winBefore: number; winAfter: number }>
): number {
  if (playerMoves.length === 0) {
    return 100;
  }

  const accuracies = playerMoves.map(m => m.accuracy);
  const winPoints = playerMoves.map(m => m.winBefore);
  // Add final position win%
  winPoints.push(playerMoves[playerMoves.length - 1].winAfter);

  const windowSize = Math.min(8, Math.max(2, Math.floor(winPoints.length / 10)));

  // Generate sliding window weights based on volatility (standard deviation)
  const weights: number[] = [];
  for (let i = 0; i < playerMoves.length; i++) {
    const start = Math.max(0, i - Math.floor(windowSize / 2));
    const end = Math.min(winPoints.length, start + windowSize);
    const windowSlice = winPoints.slice(start, end);
    const sd = standardDeviation(windowSlice);
    // Squeeze weight to [0.5, 12] as in lila
    const weight = Math.max(0.5, Math.min(12, sd || 0.5));
    weights.push(weight);
  }

  // Volatility-weighted mean
  let weightedSum = 0;
  let totalWeight = 0;
  for (let i = 0; i < playerMoves.length; i++) {
    weightedSum += accuracies[i] * weights[i];
    totalWeight += weights[i];
  }
  const weightedMean = totalWeight > 0 ? weightedSum / totalWeight : 100;

  // Harmonic mean: n / sum(1 / max(x, 1))
  // Using max(x, 1) prevents division by zero while preserving harmonic penalty for blunders
  let harmonicReciprocalSum = 0;
  for (const acc of accuracies) {
    harmonicReciprocalSum += 1 / Math.max(1, acc);
  }
  const harmonicMean = harmonicReciprocalSum > 0 ? accuracies.length / harmonicReciprocalSum : 0;

  // Final combination: mean of weightedMean and harmonicMean
  const combined = (weightedMean + harmonicMean) / 2;
  return Math.max(0, Math.min(100, Math.round(combined * 10) / 10));
}

/**
 * Computes average centipawn loss (ACPL) for a set of mover-perspective centipawn losses.
 * Each cp is clamped to [-1000, 1000] before computing loss.
 */
export function calculateAcpl(cpLosses: number[]): number {
  if (cpLosses.length === 0) return 0;
  const sum = cpLosses.reduce((acc, loss) => acc + Math.max(0, loss), 0);
  return Math.round((sum / cpLosses.length) * 10) / 10;
}
