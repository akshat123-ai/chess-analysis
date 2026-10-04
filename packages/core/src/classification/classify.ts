import { ChessPosition } from '../position';
import { terminalEvalWhitePerspective } from '../evaluation';
import { Evaluation } from '../types';
import { calculateMoveAccuracy } from './accuracy';
import { createClassificationConfig } from './config';
import { evaluateClassificationRules } from './rules';
import { ClassificationConfig, MoveClassification, MoveClassificationInput } from './types';
import { CP_CEILING, evalToWinPercent, MoverEvaluation, toMoverPerspective } from './winPercent';

function clampCp(cp: number): number {
  return Math.max(-CP_CEILING, Math.min(CP_CEILING, cp));
}

function getCpValue(moverEval: MoverEvaluation): number {
  if (moverEval.kind === 'cp') {
    return clampCp(moverEval.value);
  }
  if (moverEval.value === 0) {
    return moverEval.isMated ? -CP_CEILING : CP_CEILING;
  }
  return moverEval.value > 0 ? CP_CEILING : -CP_CEILING;
}

function computeCpLoss(before: MoverEvaluation, after: MoverEvaluation): number {
  const cpBefore = getCpValue(before);
  const cpAfter = getCpValue(after);
  return Math.max(0, cpBefore - cpAfter);
}

/**
 * Classifies an individual move ply according to the Lichess-derived methodology.
 */
export function classifyMove(
  input: MoveClassificationInput,
  ply: number,
  config: ClassificationConfig = createClassificationConfig()
): MoveClassification {
  // 1. Check for terminal position after the move (checkmate, stalemate, insufficient material)
  // Non-terminal positions with active engine depth and lines cannot be terminal
  let terminalEval: Evaluation | null = null;
  if (!input.after || input.after.depth === 0 || input.after.lines.length === 0) {
    try {
      const posAfter = ChessPosition.fromFen(input.fenAfter);
      terminalEval = terminalEvalWhitePerspective(posAfter);
    } catch {
      // If FEN parsing fails, proceed without terminal eval
    }
  }

  // 2. Before position evaluation
  const topBeforeLine = input.before.lines[0];
  const evalBeforeWhite: Evaluation = topBeforeLine?.score ?? { kind: 'cp', value: 0 };
  const moverEvalBefore = toMoverPerspective(evalBeforeWhite, input.color);
  const winPctBefore = evalToWinPercent(moverEvalBefore);
  const bestUci = topBeforeLine?.pv?.[0];

  // 3. Determine after evaluation (same-search priority if played move is in before.lines)
  let moverEvalAfter: MoverEvaluation;
  let isTopMove = false;
  let afterPv: string[] = [];

  const matchingLine = input.before.lines.find(
    line => line.pv && line.pv.length > 0 && line.pv[0].toLowerCase() === input.playedUci.toLowerCase()
  );

  if (matchingLine) {
    if (matchingLine.multipv === 1) {
      isTopMove = true;
      moverEvalAfter = moverEvalBefore;
      afterPv = matchingLine.pv.slice(1);
    } else {
      moverEvalAfter = toMoverPerspective(matchingLine.score, input.color);
      afterPv = matchingLine.pv.slice(1);
    }
  } else if (terminalEval) {
    // Terminal states are scored from the core terminal helper, never from the engine
    moverEvalAfter = toMoverPerspective(terminalEval, input.color);
  } else if (input.after && input.after.lines.length > 0) {
    const topAfterLine = input.after.lines[0];
    moverEvalAfter = toMoverPerspective(topAfterLine.score, input.color);
    afterPv = topAfterLine.pv || [];
  } else {
    // Fallback: assume no loss if no subsequent eval is provided
    moverEvalAfter = moverEvalBefore;
  }

  const winPctAfter = evalToWinPercent(moverEvalAfter);
  // Loss can never be negative
  const winPctLoss = isTopMove ? 0 : Math.max(0, winPctBefore - winPctAfter);
  const cpLoss = isTopMove ? 0 : computeCpLoss(moverEvalBefore, moverEvalAfter);
  const accuracy = calculateMoveAccuracy(winPctBefore, winPctAfter);

  // 4. Evaluate classification rules
  const { class: moveClass, flags } = evaluateClassificationRules(
    {
      color: input.color,
      legalMoveCount: input.legalMoveCount,
      winBefore: winPctBefore,
      winAfter: winPctAfter,
      winLoss: winPctLoss,
      moverEvalBefore,
      moverEvalAfter,
      beforeContext: input.before,
      afterContext: input.after,
      fenBefore: input.fenBefore,
      fenAfter: input.fenAfter,
      playedUci: input.playedUci,
      isTopMove,
      afterPv,
    },
    config
  );

  // 5. Determine analysis reliability
  const depth = Math.min(input.before.depth || 0, input.after?.depth ?? input.before.depth ?? 0);
  let reliability: 'high' | 'medium' | 'low';
  if (depth >= 14) {
    reliability = 'high';
  } else if (depth >= 10) {
    reliability = 'medium';
  } else {
    reliability = 'low';
  }

  return {
    ply,
    color: input.color,
    playedUci: input.playedUci,
    class: moveClass,
    winPctBefore: Math.round(winPctBefore * 10) / 10,
    winPctAfter: Math.round(winPctAfter * 10) / 10,
    winPctLoss: Math.round(winPctLoss * 10) / 10,
    accuracy,
    cpLoss,
    flags,
    reliability,
    bestUci,
  };
}
