import { ChessPosition } from './position';
import { Evaluation } from './types';
import { evalToWinPercent, MoverEvaluation } from './classification/winPercent';
import { getMaterialBalance } from './classification/rules';

export interface PositionDetails {
  sideToMove: 'White' | 'Black';
  turn: 'w' | 'b';
  moveNumber: number;
  halfmoveClock: number;
  castlingRights: string;
  enPassantSquare: string;
  claimableDraw: string | null;
  gameResult: string | null;
  materialBalance: {
    white: number;
    black: number;
    diff: number;
  };
}

/**
 * Converts a sequence of UCI moves into SAN starting from a given FEN.
 * Handles castling (O-O, O-O-O), promotion (=Q), checks (+), and checkmate (#).
 */
export function pvToSan(fen: string, uciMoves: string[]): string[] {
  if (!fen || !uciMoves || uciMoves.length === 0) return [];
  let pos: ChessPosition;
  try {
    pos = ChessPosition.fromFen(fen);
  } catch {
    return [];
  }

  const result: string[] = [];
  for (const uci of uciMoves) {
    if (!uci || uci.length < 4) break;
    try {
      const step = pos.applyMove(uci);
      result.push(step.san);
      pos = step.position;
    } catch {
      break;
    }
  }
  return result;
}

/**
 * Converts a single UCI move string to SAN in the given FEN position.
 */
export function uciToSan(fen: string, uci: string): string {
  try {
    const pos = ChessPosition.fromFen(fen);
    return pos.applyMove(uci).san;
  } catch {
    return uci;
  }
}

/**
 * Extracts from and to squares from a UCI move string.
 */
export function uciToSquares(uci?: string | null): { from: string; to: string } | null {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2).toLowerCase();
  const to = uci.slice(2, 4).toLowerCase();
  if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) return null;
  return { from, to };
}

/**
 * Formats an evaluation into display text from White's perspective.
 * Examples: +0.35, -1.2, M3, -M2, 1-0, 0-0, analyzing...
 */
export function formatEvalLabel(
  evalWhite?: Evaluation | null,
  terminalState?: string | null,
  isAnalyzing: boolean = false
): string {
  if (terminalState === 'checkmate') {
    return evalWhite && evalWhite.kind === 'mate' && evalWhite.matedSide === 'w' ? '0-1' : '1-0';
  }
  if (
    terminalState === 'stalemate' ||
    terminalState === 'insufficient' ||
    terminalState === 'seventyfive-move' ||
    terminalState === 'fivefold-repetition'
  ) {
    return '0-0';
  }

  if (!evalWhite) {
    return isAnalyzing ? 'analyzing…' : '-';
  }

  if (evalWhite.kind === 'mate') {
    if (evalWhite.value === 0) {
      return evalWhite.matedSide === 'w' ? '0-1' : '1-0';
    }
    return evalWhite.value > 0 ? `M${evalWhite.value}` : `-M${Math.abs(evalWhite.value)}`;
  }

  const cp = evalWhite.value;
  const num = cp / 100;
  // Format with + or - and up to 2 decimal places, removing unnecessary trailing 0
  const formatted = Math.abs(num).toFixed(2).replace(/\.?0+$/, '') || '0';
  const displayNum = formatted.includes('.') ? (formatted.length === 3 ? `${formatted}0` : formatted) : formatted;
  
  if (cp > 0) {
    return `+${(cp / 100).toFixed(Math.abs(cp) % 10 === 0 ? 1 : 2)}`;
  } else if (cp < 0) {
    return `-${(Math.abs(cp) / 100).toFixed(Math.abs(cp) % 10 === 0 ? 1 : 2)}`;
  }
  return '0.0';
}

/**
 * Calculates White win percentage (0 to 100) for filling the eval bar.
 */
export function getEvalWinPercent(evalWhite?: Evaluation | null, terminalState?: string | null): number {
  if (terminalState === 'checkmate') {
    return evalWhite && evalWhite.kind === 'mate' && evalWhite.matedSide === 'w' ? 0 : 100;
  }
  if (
    terminalState === 'stalemate' ||
    terminalState === 'insufficient' ||
    terminalState === 'seventyfive-move' ||
    terminalState === 'fivefold-repetition'
  ) {
    return 50;
  }

  if (!evalWhite) return 50;

  if (evalWhite.kind === 'mate') {
    if (evalWhite.value === 0) {
      return evalWhite.matedSide === 'w' ? 0 : 100;
    }
    return evalWhite.value > 0 ? 100 : 0;
  }

  const moverEval: MoverEvaluation = {
    kind: 'cp',
    value: evalWhite.value,
  };
  const pct = evalToWinPercent(moverEval);
  return Math.max(0, Math.min(100, Math.round(pct * 10) / 10));
}

/**
 * Extracts position metadata for display in the Position details panel.
 */
export function getPositionDetails(fen: string): PositionDetails {
  let pos: ChessPosition;
  try {
    pos = ChessPosition.fromFen(fen);
  } catch {
    return {
      sideToMove: 'White',
      turn: 'w',
      moveNumber: 1,
      halfmoveClock: 0,
      castlingRights: '-',
      enPassantSquare: '-',
      claimableDraw: null,
      gameResult: null,
      materialBalance: { white: 0, black: 0, diff: 0 },
    };
  }

  const parts = fen.split(' ');
  const turnPart = (parts[1] || 'w') as 'w' | 'b';
  const castling = parts[2] || '-';
  const ep = parts[3] || '-';
  const halfmove = parseInt(parts[4] || '0', 10);
  const fullmove = parseInt(parts[5] || '1', 10);

  const { terminal, claimableDraw } = pos.getTerminalState();
  let gameResult: string | null = null;
  if (terminal === 'checkmate') {
    gameResult = turnPart === 'w' ? '0-1 (Black won by checkmate)' : '1-0 (White won by checkmate)';
  } else if (terminal === 'stalemate') {
    gameResult = '1/2-1/2 (Draw by stalemate)';
  } else if (terminal === 'insufficient') {
    gameResult = '1/2-1/2 (Draw by insufficient material)';
  } else if (terminal === 'seventy-five-move') {
    gameResult = '1/2-1/2 (Draw by 75-move rule)';
  } else if (terminal === 'fivefold-repetition') {
    gameResult = '1/2-1/2 (Draw by 5-fold repetition)';
  }

  let whiteMat = 0;
  let blackMat = 0;
  const boardPart = fen.split(' ')[0];
  const pieceVals: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  for (const ch of boardPart) {
    const val = pieceVals[ch.toLowerCase()];
    if (val !== undefined) {
      if (ch === ch.toUpperCase()) whiteMat += val;
      else blackMat += val;
    }
  }

  return {
    sideToMove: turnPart === 'w' ? 'White' : 'Black',
    turn: turnPart,
    moveNumber: fullmove,
    halfmoveClock: halfmove,
    castlingRights: castling === '-' ? 'None' : castling,
    enPassantSquare: ep === '-' ? 'None' : ep,
    claimableDraw: claimableDraw ? (claimableDraw === 'threefold' ? 'Threefold repetition claimable' : '50-move rule claimable') : null,
    gameResult,
    materialBalance: {
      white: whiteMat,
      black: blackMat,
      diff: whiteMat - blackMat,
    },
  };
}
