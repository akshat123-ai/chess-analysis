import { Evaluation } from '../types';

export type MoveClass =
  | 'Brilliant'
  | 'Great'
  | 'Best'
  | 'Excellent'
  | 'Good'
  | 'Inaccuracy'
  | 'Mistake'
  | 'Blunder'
  | 'Missed Win'
  | 'Forced'
  | 'Book';

export const CLASS_SYMBOLS: Record<MoveClass, string> = {
  Brilliant: '!!',
  Great: '!',
  Best: '★',
  Excellent: '✓',
  Good: '+',
  Inaccuracy: '⁈',
  Mistake: '?',
  Blunder: '⁇',
  'Missed Win': '✕',
  Forced: '□',
  Book: '📖',
};

export interface MultiPvLine {
  multipv: number;
  depth: number;
  score: Evaluation;
  pv: string[];
}

export interface PositionEvalContext {
  fen: string;
  depth: number;
  lines: MultiPvLine[];
}

export interface MoveClassificationInput {
  fenBefore: string;
  fenAfter: string;
  before: PositionEvalContext;
  after?: PositionEvalContext;
  playedUci: string;
  color: 'w' | 'b';
  legalMoveCount: number;
  provisional?: boolean;
}

export interface ClassificationFlags {
  forced: boolean;
  onlyMove: boolean;
  mateCreated: boolean;
  mateLost: boolean;
  mateDelayed: boolean;
  needsDeeperAnalysis: boolean;
  decidedPosition: boolean;
  evalDisagreement?: boolean;
}

export interface MoveClassification {
  ply: number;
  color: 'w' | 'b';
  playedUci: string;
  class: MoveClass;
  winPctBefore: number;
  winPctAfter: number;
  winPctLoss: number;
  accuracy: number;
  cpLoss: number;
  flags: ClassificationFlags;
  reliability: 'high' | 'medium' | 'low';
  bestUci?: string;
  provisional?: boolean;
  fenBefore?: string;
}

export interface ClassificationConfig {
  // Loss thresholds in win-percent points (0..100) from mover's perspective
  bestLoss: number; // default 0.5
  excellentLoss: number; // default 2.0
  goodLoss: number; // default 5.0
  inaccuracyLoss: number; // default 10.0 (5.0 to 10.0)
  mistakeLoss: number; // default 15.0 (10.0 to 15.0)
  blunderLoss: number; // default 15.0+

  // Rule switches
  enableForced: boolean;
  enableGreat: boolean;
  enableEquivalent: boolean;
  enableDecided: boolean;
  enableMissedWin: boolean;
  enableBrilliant: boolean;
  enableLowDepth: boolean;

  // Rule parameter thresholds
  lowDepthThreshold: number; // default 10
  greatDropThreshold: number; // default 15.0
  equivalentLossThreshold: number; // default 1.0
  decidedWinPctBefore: number; // default 90.0
  decidedWinPctAfter: number; // default 70.0
  decidedLossWinPct: number; // default 10.0
  missedWinWinPctBefore: number; // default 90.0
  missedWinDrop: number; // default 20.0
  brilliantMaxLoss: number; // default 1.0
  brilliantMaterialLoss: number; // default 2 (net 2 pawns / 2 points down)
  brilliantMaxWinBefore: number; // default 85.0
  brilliantMinWinAfter: number; // default 45.0
}

export interface PlayerStats {
  accuracy: number;
  acpl: number;
  counts: Record<MoveClass, number>;
}

export interface CriticalMoment {
  ply: number;
  color: 'w' | 'b';
  playedUci: string;
  bestUci?: string;
  class: MoveClass;
  winPctLoss: number;
  winPctBefore: number;
  winPctAfter: number;
}

export interface GameClassificationSummary {
  white: PlayerStats;
  black: PlayerStats;
  criticalMoments: CriticalMoment[];
  classifications?: MoveClassification[];
}
