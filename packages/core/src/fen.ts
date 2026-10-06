import { Chess } from 'chess.js';
import { InvalidFenError } from './errors.js';

export const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function validateFen(fen: string): void {
  const chess = new Chess();
  try {
    chess.load(fen);
  } catch (e: any) {
    throw new InvalidFenError(`Malformed FEN: ${fen}`);
  }

  // Strict extra checks for chess.js laxity
  const parts = fen.split(' ');
  if (parts.length !== 6) {
    throw new InvalidFenError(`Malformed FEN: ${fen}`);
  }

  const [position, color, castling, enPassant, halfMove, fullMove] = parts;
  
  if (!position.includes('K') || !position.includes('k')) {
    throw new InvalidFenError('Missing kings');
  }

  const rows = position.split('/');
  if (rows.length !== 8) {
    throw new InvalidFenError('Malformed FEN: wrong row count');
  }

  if (rows[0].includes('p') || rows[0].includes('P') || rows[7].includes('p') || rows[7].includes('P')) {
    throw new InvalidFenError('Pawns on 1st or 8th rank');
  }

  if (color !== 'w' && color !== 'b') {
    throw new InvalidFenError('Invalid color');
  }
}

export function parseFen(fen: string): { position: string; activeColor: 'w' | 'b'; castling: string; enPassant: string; halfMove: number; fullMove: number } {
  validateFen(fen);
  const parts = fen.split(' ');
  return {
    position: parts[0],
    activeColor: parts[1] as 'w' | 'b',
    castling: parts[2],
    enPassant: parts[3],
    halfMove: parseInt(parts[4] || '0', 10),
    fullMove: parseInt(parts[5] || '1', 10)
  };
}

export function toFen(data: { position: string; activeColor: 'w' | 'b'; castling: string; enPassant: string; halfMove: number; fullMove: number }): string {
  return `${data.position} ${data.activeColor} ${data.castling} ${data.enPassant} ${data.halfMove} ${data.fullMove}`;
}

export function normalizeFen(fen: string): string {
  validateFen(fen);
  const parts = fen.split(' ');
  return parts.slice(0, 4).join(' ');
}
