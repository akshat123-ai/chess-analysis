export interface AnalysisLimits {
  depth?: number;
  movetime?: number;
  nodes?: number;
}

export interface AnalysisRequest {
  fen: string;
  limits: AnalysisLimits;
  options?: Record<string, string>;
}

export interface EngineEval {
  /**
   * Evaluated score. Always from White's perspective.
   */
  kind: 'cp' | 'mate';
  value: number;
  depth: number;
  pv: string[];
  multipv: number;
}

export interface AnalysisResult {
  evaluation: EngineEval;
}

export interface ChessEngine {
  init(): Promise<void>;
  analyze(fen: string, limits: AnalysisLimits, options?: Record<string, string>): Promise<AnalysisResult>;
  stop(): Promise<void>;
  dispose(): Promise<void>;
}

export type MoveClassification = 'Best' | 'Excellent' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder' | 'Missed Win' | 'Great' | 'Brilliant';

export interface ClassificationConfig {
  thresholds: {
    inaccuracy: number;
    mistake: number;
    blunder: number;
  };
}

export interface PlyNode {
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  moveNumber: number;
  color: 'w' | 'b';
  comment?: string;
  clock?: string;
  isTerminal: boolean;
  children: PlyNode[];
}

export interface GameTree {
  root: PlyNode;
}
