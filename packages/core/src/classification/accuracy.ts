/**
 * Move and game accuracy calculations.
 * Source reference:
 * - lichess-org/lila/modules/analyse/src/main/AccuracyPercent.scala
 * - lichess-org/scalalib/lila/src/main/scala/Maths.scala
 */

/**
 * Calculates per-move accuracy from mover-perspective win percentages.
 * Formula: 103.1668100711649 * exp(-0.04354415386753951 * (winBefore - winAfter)) - 3.166924740191411 + 1,
 * clamped to [0, 100].
 */
export function calculateMoveAccuracy(winBefore: number, winAfter: number): number {
  if (Number.isNaN(winBefore) || Number.isNaN(winAfter)) {
    return 0;
  }
  if (winAfter >= winBefore) {
    return 100;
  }
  const winLoss = winBefore - winAfter;
  const raw =
    103.1668100711649 * Math.exp(-0.04354415386753951 * winLoss) - 3.166924740191411 + 1;
  return Math.max(0, Math.min(100, raw));
}

/**
 * Population standard deviation: sqrt(sum((x - mean)^2) / N).
 * Matches Maths.standardDeviation in lichess-org/scalalib.
 */
export function populationStandardDeviation(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Weighted arithmetic mean: sum(val * weight) / sum(weight).
 * Matches Maths.weightedMean in lichess-org/scalalib.
 */
export function weightedMean(values: number[], weights: number[]): number {
  let sum = 0;
  let weightSum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i] * weights[i];
    weightSum += weights[i];
  }
  return weightSum === 0 ? 100 : sum / weightSum;
}

/**
 * Harmonic mean: N / sum(1 / max(1, val)).
 * Matches Maths.harmonicMean with .max(1d) in AccuracyPercent.scala.
 */
export function harmonicMean(values: number[]): number {
  if (values.length === 0) return 100;
  let recipSum = 0;
  for (const v of values) {
    recipSum += 1 / Math.max(1, v);
  }
  return recipSum === 0 ? 0 : values.length / recipSum;
}

export interface GameAccuracyResult {
  white: number;
  black: number;
}

/**
 * Calculates overall game accuracy for both players using Lichess's method:
 * - window size: clamp(plies / 10, 2, 8).
 * - sliding windows over the sequence of position win-percents (White perspective).
 * - weight = standard deviation of each window clamped to [0.5, 12.0].
 * - per-color weighted arithmetic mean.
 * - per-color plain harmonic mean.
 * - result = their average: (weightedMean + harmonicMean) / 2.
 *
 * @param allWinPercents Ordered win-percent sequence for all positions (ply 0 through N), White POV.
 * @param startColor The side that made the first move ('w' or 'b', defaults to 'w').
 */
export function calculateGameAccuracy(
  allWinPercents: number[],
  startColor: 'w' | 'b' = 'w'
): GameAccuracyResult {
  const plies = allWinPercents.length - 1;
  if (plies < 2) {
    return { white: 100, black: 100 };
  }

  const windowSize = Math.max(2, Math.min(8, Math.floor(plies / 10)));
  const windows: number[][] = [];
  const prefix = allWinPercents.slice(0, windowSize);
  for (let i = 0; i < windowSize - 2; i++) {
    windows.push(prefix);
  }
  for (let i = 0; i <= allWinPercents.length - windowSize; i++) {
    windows.push(allWinPercents.slice(i, i + windowSize));
  }

  const weights = windows.map(w =>
    Math.max(0.5, Math.min(12.0, populationStandardDeviation(w)))
  );

  const moveAccuracies: Array<{ color: 'w' | 'b'; accuracy: number; weight: number }> = [];
  for (let i = 0; i < plies; i++) {
    const p = allWinPercents[i];
    const n = allWinPercents[i + 1];
    const isEven = i % 2 === 0;
    const color: 'w' | 'b' = isEven ? startColor : startColor === 'w' ? 'b' : 'w';
    const acc =
      color === 'w'
        ? calculateMoveAccuracy(p, n)
        : calculateMoveAccuracy(100 - p, 100 - n);
    moveAccuracies.push({ color, accuracy: acc, weight: weights[i] });
  }

  function accuracyOf(color: 'w' | 'b'): number {
    const moves = moveAccuracies.filter(m => m.color === color);
    if (moves.length === 0) {
      return 100;
    }
    const accs = moves.map(m => m.accuracy);
    const wts = moves.map(m => m.weight);

    const wMean = weightedMean(accs, wts);
    const hMean = harmonicMean(accs);

    return (wMean + hMean) / 2;
  }

  return {
    white: accuracyOf('w'),
    black: accuracyOf('b'),
  };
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
