import { ChessPosition } from '../position';
import { ClassificationConfig, MoveClass, PositionEvalContext } from './types';
import { evalToWinPercent, MoverEvaluation, toMoverPerspective, winPercent } from './winPercent';

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0
};

/**
 * Calculates net material balance for a player from FEN string.
 * P=1, N=3, B=3, R=5, Q=9.
 */
export function getMaterialBalance(fen: string, color: 'w' | 'b'): number {
  const boardPart = fen.split(' ')[0];
  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    const val = PIECE_VALUES[lower];
    if (val !== undefined) {
      if (ch === ch.toUpperCase()) {
        whiteMaterial += val;
      } else {
        blackMaterial += val;
      }
    }
  }

  return color === 'w' ? whiteMaterial - blackMaterial : blackMaterial - whiteMaterial;
}

function getPieceAt(fen: string, square: string): string | null {
  if (!square || square.length < 2) return null;
  const boardPart = fen.split(' ')[0];
  const targetFile = square.charCodeAt(0) - 97; // 0..7 for a..h
  const targetRank = parseInt(square[1], 10); // 1..8
  if (targetFile < 0 || targetFile > 7 || isNaN(targetRank) || targetRank < 1 || targetRank > 8) return null;

  let currentRank = 8;
  let currentFile = 0;

  for (const ch of boardPart) {
    if (ch === '/') {
      currentRank--;
      currentFile = 0;
    } else if (ch >= '1' && ch <= '8') {
      currentFile += parseInt(ch, 10);
    } else {
      if (currentRank === targetRank && currentFile === targetFile) {
        return ch;
      }
      currentFile++;
    }
  }
  return null;
}

/**
 * Checks whether a candidate move represents a genuine material sacrifice by replaying
 * the first 3 plies of the after-position PV through ChessPosition.
 */
export function isRealMaterialSacrifice(
  fenBefore: string,
  fenAfter: string,
  afterPv: string[],
  moverColor: 'w' | 'b',
  minMaterialDown: number = 2
): boolean {
  if (!afterPv || afterPv.length === 0) return false;

  try {
    // Fast path: if no opponent move in afterPv targets a mover piece, mover material cannot decrease
    const oppMoves = [afterPv[0], afterPv[2]].filter(Boolean);
    let couldLoseMaterial = false;
    for (const move of oppMoves) {
      const toSquare = move.slice(2, 4);
      const piece = getPieceAt(fenAfter, toSquare);
      if (piece) {
        const isMoverPiece =
          moverColor === 'w' ? piece === piece.toUpperCase() : piece === piece.toLowerCase();
        if (isMoverPiece) {
          couldLoseMaterial = true;
          break;
        }
      }
    }
    if (!couldLoseMaterial) {
      return false;
    }

    const initialBalance = getMaterialBalance(fenBefore, moverColor);

    // Replay first 3 plies of after-position PV
    let currentPos = ChessPosition.fromFen(fenAfter);
    const pliesToReplay = Math.min(3, afterPv.length);

    for (let i = 0; i < pliesToReplay; i++) {
      const uci = afterPv[i];
      if (!uci) break;
      try {
        const { position } = currentPos.applyMove(uci);
        currentPos = position;
      } catch {
        break;
      }
    }

    const finalBalance = getMaterialBalance(currentPos.fenStr, moverColor);
    const netMaterialChange = finalBalance - initialBalance;

    return netMaterialChange <= -minMaterialDown;
  } catch {
    return false;
  }
}

export interface RuleEvaluationContext {
  color: 'w' | 'b';
  legalMoveCount: number;
  winBefore: number;
  winAfter: number;
  winLoss: number;
  moverEvalBefore: MoverEvaluation;
  moverEvalAfter: MoverEvaluation;
  beforeContext: PositionEvalContext;
  afterContext?: PositionEvalContext;
  fenBefore: string;
  fenAfter: string;
  playedUci: string;
  isTopMove: boolean;
  afterPv: string[];
  evalDisagreement?: boolean;
}

/**
 * Assigns move classification based on standard loss thresholds and context rules.
 */
export function evaluateClassificationRules(
  ctx: RuleEvaluationContext,
  config: ClassificationConfig
): {
  class: MoveClass;
  flags: {
    forced: boolean;
    onlyMove: boolean;
    mateCreated: boolean;
    mateLost: boolean;
    mateDelayed: boolean;
    needsDeeperAnalysis: boolean;
    decidedPosition: boolean;
    evalDisagreement: boolean;
  };
} {
  const flags = {
    forced: false,
    onlyMove: false,
    mateCreated: false,
    mateLost: false,
    mateDelayed: false,
    needsDeeperAnalysis: false,
    decidedPosition: false,
    evalDisagreement: Boolean(ctx.evalDisagreement),
  };

  // Flag mate status changes
  if (ctx.moverEvalBefore.kind !== 'mate' && ctx.moverEvalAfter.kind === 'mate' && ctx.moverEvalAfter.value > 0) {
    flags.mateCreated = true;
  }
  if (ctx.moverEvalBefore.kind === 'mate' && ctx.moverEvalBefore.value > 0 && ctx.moverEvalAfter.kind !== 'mate') {
    flags.mateLost = true;
  }
  if (
    ctx.moverEvalBefore.kind === 'mate' &&
    ctx.moverEvalAfter.kind === 'mate' &&
    ctx.moverEvalBefore.value > 0 &&
    ctx.moverEvalAfter.value > ctx.moverEvalBefore.value
  ) {
    flags.mateDelayed = true;
  }

  // 1. Forced move rule
  if (config.enableForced && ctx.legalMoveCount === 1) {
    flags.forced = true;
    flags.onlyMove = true;
    return { class: 'Forced', flags };
  }

  // Check low depth guard
  // Terminal positions (depth 0): delivered mate, stalemate, or insufficient material never need deeper analysis
  const beforeDepth = ctx.beforeContext.depth || 0;
  const afterDepth = ctx.afterContext?.depth ?? beforeDepth;
  if (config.enableLowDepth && (beforeDepth < config.lowDepthThreshold || afterDepth < config.lowDepthThreshold)) {
    let isTerminalAfter = false;
    if (ctx.moverEvalAfter.kind === 'mate' && ctx.moverEvalAfter.value === 0) {
      isTerminalAfter = true;
    } else if (ctx.fenAfter) {
      try {
        const posAfter = ChessPosition.fromFen(ctx.fenAfter);
        if (posAfter.getTerminalState().terminal !== 'none') {
          isTerminalAfter = true;
        }
      } catch {
        // ignore
      }
    }

    if (!isTerminalAfter) {
      flags.needsDeeperAnalysis = true;
    }
  }

  // Check decided position detection
  const isDecided =
    config.enableDecided &&
    ((ctx.winBefore >= config.decidedWinPctBefore && ctx.winAfter >= config.decidedWinPctAfter) ||
      ctx.winBefore <= config.decidedLossWinPct);

  if (isDecided) {
    flags.decidedPosition = true;
  }

  // Check if the move allows a forced mate against the mover
  // (i.e. mover was not already in a forced mate against them, but after the move is in a forced mate)
  const allowsForcedMateAgainstMover =
    !ctx.moverEvalBefore.isMated &&
    (ctx.moverEvalAfter.isMated || (ctx.moverEvalAfter.kind === 'mate' && ctx.moverEvalAfter.value < 0));

  if (allowsForcedMateAgainstMover) {
    // A move that allows a forced mate against the mover can never be Best, Great, Excellent, Good, or Brilliant.
    // It is a Blunder, capped per decided-position and low-depth rules at Inaccuracy.
    let mateClass: MoveClass = 'Blunder';
    if (flags.decidedPosition) {
      mateClass = 'Inaccuracy';
    } else if (flags.needsDeeperAnalysis) {
      mateClass = 'Inaccuracy';
    }
    return { class: mateClass, flags };
  }

  // 2. Brilliant move rule (strict and rare; barred if evalDisagreement or low depth)
  if (
    config.enableBrilliant &&
    !flags.evalDisagreement &&
    !flags.needsDeeperAnalysis &&
    (ctx.isTopMove || ctx.winLoss <= config.brilliantMaxLoss) &&
    ctx.winBefore < config.brilliantMaxWinBefore &&
    ctx.winAfter >= config.brilliantMinWinAfter
  ) {
    const isSacrifice = isRealMaterialSacrifice(
      ctx.fenBefore,
      ctx.fenAfter,
      ctx.afterPv,
      ctx.color,
      config.brilliantMaterialLoss
    );
    if (isSacrifice) {
      return { class: 'Brilliant', flags };
    }
  }

  // 3. Great move rule (barred if evalDisagreement)
  if (
    config.enableGreat &&
    !flags.evalDisagreement &&
    ctx.isTopMove &&
    ctx.beforeContext.lines.length >= 2 &&
    ctx.winBefore >= 20.0 &&
    ctx.winBefore <= 90.0
  ) {
    const line1Win = winPercent(ctx.beforeContext.lines[0].score, ctx.color);
    const line2Win = winPercent(ctx.beforeContext.lines[1].score, ctx.color);
    if (line1Win - line2Win >= config.greatDropThreshold) {
      return { class: 'Great', flags };
    }
  }

  // 4. Equivalent moves rule: loss <= equivalentLossThreshold counts as Best
  if (config.enableEquivalent && (ctx.isTopMove || ctx.winLoss <= config.equivalentLossThreshold)) {
    return { class: 'Best', flags };
  }

  // 5. Missed Win rule
  const hadWinningAdvantage =
    ctx.winBefore >= config.missedWinWinPctBefore ||
    (ctx.moverEvalBefore.kind === 'mate' && ctx.moverEvalBefore.value > 0);
  const droppedSignificantly = ctx.winLoss >= config.missedWinDrop;

  if (config.enableMissedWin && hadWinningAdvantage && droppedSignificantly && !flags.decidedPosition) {
    // If the move allows a forced mate against the mover, it is a Blunder
    if (
      ctx.moverEvalAfter.isMated ||
      (ctx.moverEvalAfter.kind === 'mate' && ctx.moverEvalAfter.value < 0)
    ) {
      return { class: 'Blunder', flags };
    }
    return { class: 'Missed Win', flags };
  }

  // Base threshold classification based on winPctLoss
  let baseClass: MoveClass;
  if (ctx.winLoss <= config.bestLoss) {
    baseClass = 'Best';
  } else if (ctx.winLoss <= config.excellentLoss) {
    baseClass = 'Excellent';
  } else if (ctx.winLoss <= config.goodLoss) {
    baseClass = 'Good';
  } else if (ctx.winLoss <= config.inaccuracyLoss) {
    baseClass = 'Inaccuracy';
  } else if (ctx.winLoss <= config.mistakeLoss) {
    baseClass = 'Mistake';
  } else {
    baseClass = 'Blunder';
  }

  // Decided positions rule:
  // If mover win% before >= 90 and after >= 70, or before <= 10:
  // cap at Inaccuracy and set decidedPosition flag
  if (flags.decidedPosition) {
    if (baseClass === 'Mistake' || baseClass === 'Blunder') {
      baseClass = 'Inaccuracy';
    }
  }

  // Low depth cap: cap at Inaccuracy if search depth is under lowDepthThreshold
  if (flags.needsDeeperAnalysis) {
    if (baseClass === 'Mistake' || baseClass === 'Blunder') {
      baseClass = 'Inaccuracy';
    }
  }

  return { class: baseClass, flags };
}
