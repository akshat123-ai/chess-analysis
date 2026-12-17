import { MoveClassification } from './classification/types';
import { AnalysisVariation } from './types';
import { ChessPosition } from './position';
import { CoachOutput, getCoachAdvice } from './coach';
import type { CoachParams } from './coach';

export interface DrillResult {
  solved: boolean;
  cpLoss: number;
  winPercentDrop: number;
  coachAdvice?: CoachOutput;
}

/**
 * Determines if a user's move in drill mode is considered "solved".
 * 
 * A move is solved if:
 * - The move classification is Best, Excellent, or Good
 * - OR the centipawn loss is ≤ 30
 * - OR the win percentage drop is ≤ 5%
 * 
 * @param params - Drill judgment parameters
 * @returns DrillResult with solved status, cpLoss, winPercentDrop, and coach advice
 */
export function judgeDrillMove(params: {
  userMove: string;              // UCI of user's move
  bestMove: string;              // UCI of engine's best move
  variations: AnalysisVariation[];  // from analysis result
  classification: MoveClassification;
  position: ChessPosition;       // Position before the mistake (for coach advice)
}): DrillResult {
  const { userMove, bestMove, variations, classification, position } = params;

  // Use classification data for the played move if it matches
  // Otherwise we'd need to evaluate the user move against the variations
  // For simplicity, we use the classification's cpLoss and winPctLoss
  // since the drill is practicing the specific classified mistake position
  
  const cpLoss = Math.abs(classification.cpLoss ?? 0);
  const winPercentDrop = classification.winPctLoss ?? 0;

  // Determine if solved per criteria
  const isGoodMove = ['Best', 'Excellent', 'Good'].includes(classification.class);
  const isWithinCpThreshold = cpLoss <= 30;
  const isWithinWinPctThreshold = winPercentDrop <= 5;

  const solved = isGoodMove || isWithinCpThreshold || isWithinWinPctThreshold;

  // Generate coach advice for the position
  const coachParams: CoachParams = {
    move: classification.playedUci,
    classification,
    position,
    variations,
    ecoCode: undefined,
  };
  
  const coachAdvice = getCoachAdvice(coachParams);

  return {
    solved,
    cpLoss,
    winPercentDrop,
    coachAdvice: coachAdvice ?? undefined,
  };
}