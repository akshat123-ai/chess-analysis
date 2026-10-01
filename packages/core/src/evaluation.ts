import { TerminalState, ClaimableDraw } from './position.js';
import { AnalysisResult } from './types/index.js';

export function terminalEvalWhitePerspective(terminal: TerminalState, claimableDraw: ClaimableDraw, isWhiteTurn: boolean): AnalysisResult['evaluation'] | null {
  if (terminal === 'checkmate') {
    // If it's checkmate and it's White's turn, White is checkmated, so the score is -0 mate for White.
    // If it's Black's turn, Black is checkmated, so the score is +0 mate for White.
    return {
      kind: 'mate',
      value: isWhiteTurn ? -0 : 0, // In standard engine terms, mate 0 means the side to move is mated. From White's perspective, if Black is mated, it's +M0.
      depth: 0,
      pv: [],
      multipv: 1
    };
  } else if (terminal !== 'none' || claimableDraw) {
    // Stalemate, insufficient material, 50-move rule, 3-fold repetition
    return {
      kind: 'cp',
      value: 0,
      depth: 0,
      pv: [],
      multipv: 1
    };
  }
  
  return null;
}
