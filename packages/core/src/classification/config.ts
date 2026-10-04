import { ClassificationConfig } from './types';

/**
 * Default classification configuration based on verified Lichess winning-chance thresholds.
 * Lichess winning-chance units (-1..1 scale) convert to win-percent points (0..100 scale)
 * via multiplication by 50:
 * - Inaccuracy: 0.1 winning chance = 5.0 win% points
 * - Mistake: 0.2 winning chance = 10.0 win% points
 * - Blunder: 0.3 winning chance = 15.0 win% points
 */
export const DEFAULT_CLASSIFICATION_CONFIG: ClassificationConfig = {
  // Win-percent loss thresholds (mover's perspective, 0..100 scale)
  bestLoss: 0.5,
  excellentLoss: 2.0,
  goodLoss: 5.0,
  inaccuracyLoss: 10.0, // 5.0 to 10.0
  mistakeLoss: 15.0,    // 10.0 to 15.0
  blunderLoss: 15.0,    // 15.0 and above

  // Context rule switches
  enableForced: true,
  enableGreat: true,
  enableEquivalent: true,
  enableDecided: true,
  enableMissedWin: true,
  enableBrilliant: true,
  enableLowDepth: true,

  // Rule parameter thresholds
  lowDepthThreshold: 10,
  greatDropThreshold: 15.0,
  equivalentLossThreshold: 1.0,
  decidedWinPctBefore: 90.0,
  decidedWinPctAfter: 70.0,
  decidedLossWinPct: 10.0,
  missedWinWinPctBefore: 90.0,
  missedWinDrop: 20.0,
  brilliantMaxLoss: 1.0,
  brilliantMaterialLoss: 2, // net loss of at least 2 pawns
  brilliantMaxWinBefore: 85.0,
  brilliantMinWinAfter: 45.0,
};

export function createClassificationConfig(overrides?: Partial<ClassificationConfig>): ClassificationConfig {
  return {
    ...DEFAULT_CLASSIFICATION_CONFIG,
    ...overrides,
  };
}
