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
  try {
    const initialBalance = getMaterialBalance(fenBefore, moverColor);
    const afterPlayedBalance = getMaterialBalance(fenAfter, moverColor);

    // If the played move itself did not give up material, it's not a sacrifice
    if (afterPlayedBalance - initialBalance > -1) {
      return false;
    }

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
  const beforeDepth = ctx.beforeContext.depth || 0;
  const afterDepth = ctx.afterContext?.depth ?? beforeDepth;
  if (config.enableLowDepth && (beforeDepth < config.lowDepthThreshold || afterDepth < config.lowDepthThreshold)) {
    flags.needsDeeperAnalysis = true;
  }

  // 2. Brilliant move rule (strict and rare)
  if (
    config.enableBrilliant &&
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

  // 3. Great move rule
  if (
    config.enableGreat &&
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

  // 5. Decided position detection
  const isDecided =
    config.enableDecided &&
    ((ctx.winBefore >= config.decidedWinPctBefore && ctx.winAfter >= config.decidedWinPctAfter) ||
      ctx.winBefore <= config.decidedLossWinPct);

  if (isDecided) {
    flags.decidedPosition = true;
  }

  // 6. Missed Win rule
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

  // 7. Decided positions rule:
  // If mover win% before >= 90 and after >= 70, or before <= 10:
  // cap at Inaccuracy and set decidedPosition flag
  if (flags.decidedPosition) {
    if (baseClass === 'Mistake' || baseClass === 'Blunder') {
      baseClass = 'Inaccuracy';
    }
  }

  // 7. Low depth cap: cap at Inaccuracy if search depth is under lowDepthThreshold
  if (flags.needsDeeperAnalysis) {
    if (baseClass === 'Mistake' || baseClass === 'Blunder') {
      baseClass = 'Inaccuracy';
    }
  }

  return { class: baseClass, flags };
}
