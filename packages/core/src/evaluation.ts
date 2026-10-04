import { ChessPosition } from './position.js';
import { AnalysisResult } from './types/index.js';

export function terminalEvalWhitePerspective(pos: ChessPosition): AnalysisResult['evaluation'] | null {
  const { terminal } = pos.getTerminalState();
  const isWhiteTurn = pos.turn() === 'w';

  if (terminal === 'checkmate') {
    return {
      kind: 'mate',
      value: 0,
      matedSide: isWhiteTurn ? 'w' : 'b',
      depth: 0,
      pv: [],
      multipv: 1
    };
  } else if (terminal !== 'none') {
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
