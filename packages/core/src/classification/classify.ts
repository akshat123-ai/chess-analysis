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

  // 3. Determine after evaluation
  // Follow Lichess's method:
  // winBefore is the top line of the before-position (mover view).
  // winAfter is the evaluation of the after-position (mover view, from its own top line).
  // The shortcut "played move is a multipv line of the before-position, so use that line's eval"
  // may only be used when it agrees with the after-position eval within 5 win-percent points;
  // otherwise use the after-position eval and set evalDisagreement = true.
  let topAfterEval: MoverEvaluation;
  let topAfterPv: string[] = [];
  const hasAfter = Boolean(terminalEval || (input.after && input.after.lines && input.after.lines.length > 0));

  if (terminalEval) {
    topAfterEval = toMoverPerspective(terminalEval, input.color);
  } else if (input.after && input.after.lines && input.after.lines.length > 0) {
    topAfterEval = toMoverPerspective(input.after.lines[0].score, input.color);
    topAfterPv = input.after.lines[0].pv || [];
  } else {
    topAfterEval = moverEvalBefore;
  }
  const winPctAfterTop = evalToWinPercent(topAfterEval);

  let moverEvalAfter: MoverEvaluation;
  let winPctAfter: number;
  let isTopMove: boolean;
  let afterPv: string[];
  let evalDisagreement: boolean;

  const matchingLine = input.before.lines.find(
    line => line.pv && line.pv.length > 0 && line.pv[0].toLowerCase() === input.playedUci.toLowerCase()
  );

  if (matchingLine) {
    const shortcutEval =
      matchingLine.multipv === 1
        ? moverEvalBefore
        : toMoverPerspective(matchingLine.score, input.color);
    const winPctShortcut = evalToWinPercent(shortcutEval);

    if (hasAfter) {
      const delta = Math.abs(winPctShortcut - winPctAfterTop);
      if (delta <= 5.0) {
        // Agrees within 5 win-percent points: use shortcut
        moverEvalAfter = shortcutEval;
        winPctAfter = winPctShortcut;
        isTopMove = matchingLine.multipv === 1;
        afterPv = topAfterPv.length > 0 ? topAfterPv : matchingLine.pv.slice(1);
        evalDisagreement = false;
      } else {
        // Disagreement > 5 points: use after-position eval
        moverEvalAfter = topAfterEval;
        winPctAfter = winPctAfterTop;
        isTopMove = false;
        afterPv = topAfterPv;
        evalDisagreement = true;
      }
    } else {
      // No after-position eval provided: use shortcut
      moverEvalAfter = shortcutEval;
      winPctAfter = winPctShortcut;
      isTopMove = matchingLine.multipv === 1;
      afterPv = matchingLine.pv.slice(1);
      evalDisagreement = false;
    }
  } else {
    // Played move not in before lines: use after-position eval
    moverEvalAfter = topAfterEval;
    winPctAfter = winPctAfterTop;
    isTopMove = false;
    afterPv = topAfterPv;
    evalDisagreement = false;
  }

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
      evalDisagreement,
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
    fenBefore: input.fenBefore,
    ...(input.provisional !== undefined ? { provisional: input.provisional } : {}),
  };
}
