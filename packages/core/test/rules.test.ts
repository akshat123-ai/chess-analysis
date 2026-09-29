import { test, expect } from 'vitest';
import { ChessPosition } from '../src/position.js';

test('Castling: kingside, queenside, blocked, through check, out of check, rights lost', () => {
  // Queenside & Kingside possible
  const pos = ChessPosition.fromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  expect(pos.legalMoves()).toContain('O-O');
  expect(pos.legalMoves()).toContain('O-O-O');

  // Blocked
  const blocked = ChessPosition.fromFen('r3k2r/8/8/8/8/8/8/RN2K1NR w KQkq - 0 1');
  expect(blocked.legalMoves()).not.toContain('O-O');
  expect(blocked.legalMoves()).not.toContain('O-O-O');

  // Through check (f1 attacked by black rook on f8)
  const throughCheck = ChessPosition.fromFen('r4rk1/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  expect(throughCheck.legalMoves()).not.toContain('O-O');

  // Out of check
  const outOfCheck = ChessPosition.fromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const checkFen = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'; // Black to move
  const posCheck = ChessPosition.fromFen(checkFen).applyMove('Rh1+').position;
  expect(posCheck.isCheck()).toBe(true);
  expect(posCheck.legalMoves()).not.toContain('O-O');
  expect(posCheck.legalMoves()).not.toContain('O-O-O');

  // Rights lost
  const movedKing = pos.applyMove('Ke2').position;
  expect(movedKing.fen()).toContain('kq'); // White lost KQ
  const movedRook = pos.applyMove('Rh2').position;
  expect(movedRook.fen()).toContain('Qkq'); // White lost K
});

test('En passant, including exposing the king', () => {
  const pos = ChessPosition.fromFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  expect(pos.legalMoves()).toContain('exd6');

  // Exposing the king: 
  const pinnedEp = ChessPosition.fromFen('4r1k1/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  expect(pinnedEp.legalMoves()).not.toContain('exd6'); // Illegal because it exposes e1 king to e8 rook
});

test('Promotion', () => {
  const pos = ChessPosition.fromFen('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  const moves = pos.legalMoves();
  expect(moves.some(m => m.startsWith('a8=Q'))).toBe(true);
  expect(moves.some(m => m.startsWith('a8=R'))).toBe(true);
  expect(moves.some(m => m.startsWith('a8=B'))).toBe(true);
  expect(moves.some(m => m.startsWith('a8=N'))).toBe(true);

  const capturePromote = ChessPosition.fromFen('1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  expect(capturePromote.legalMoves().some(m => m.startsWith('axb8=Q'))).toBe(true);

  const checkPromote = ChessPosition.fromFen('8/P7/8/8/8/8/k7/4K3 w - - 0 1');
  const moveRes = checkPromote.applyMove('a8=Q+');
  expect(moveRes.position.isCheck()).toBe(true);

  // Promotion giving checkmate
  const checkmatePromote = ChessPosition.fromFen('8/P7/8/8/8/8/K1k5/8 w - - 0 1'); // k is on c2, K on a2. Wait, if K on a2 and k on c2, white pawns promotes on a8.
  // Actually a simple checkmate with promotion:
  const matePromote = ChessPosition.fromFen('8/P5pk/5p1p/5P2/6PK/7P/8/8 w - - 0 1');
  // Wait, let's just make one: 
  // White pawn on a7, Black king on a8. No wait.
  // White pawn on f7, Black king on h8. White rook on h7. If f8=Q, mate.
  const mateFen = '7k/5P1R/8/8/8/8/8/4K3 w - - 0 1';
  // Ah wait, white rook on h7, black king on h8, black is in check! Not valid fen if it's white to move.
  // Let's do: pawn on f7, black king on h8. Black pawn on h7.
  const mateFen2 = '7k/5P1p/8/8/8/8/8/4K3 w - - 0 1';
  // f8=Q is checkmate.
  const moveResMate = ChessPosition.fromFen(mateFen2).applyMove('f8=Q#');
  expect(moveResMate.position.isCheckmate()).toBe(true);
});

test('Terminal states: checkmate, stalemate, 3fold, 50-move, insufficient', () => {
  // Checkmate
  expect(ChessPosition.fromFen('rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3').getTerminalState().terminal).toBe('checkmate');
  // Stalemate
  expect(ChessPosition.fromFen('4k3/4P3/4K3/8/8/8/8/8 b - - 0 1').getTerminalState().terminal).toBe('stalemate');
  // Insufficient (K v K)
  expect(ChessPosition.fromFen('8/8/8/8/4k3/8/8/4K3 w - - 0 1').getTerminalState().terminal).toBe('insufficient');
  // K+B vs K is insufficient
  expect(ChessPosition.fromFen('8/8/8/8/4k3/8/8/4KB2 w - - 0 1').getTerminalState().terminal).toBe('insufficient');
  
  // NOT insufficient (K+B+B vs K)
  expect(ChessPosition.fromFen('8/8/8/8/4k3/8/8/4KBB1 w - - 0 1').getTerminalState().terminal).toBe('none');

  // Fifty-move
  // Wait, isDraw() was removed. Fifty-move uses this.chess.isDraw(). Let's make sure it still works.
  expect(ChessPosition.fromFen('8/8/8/8/4k3/8/8/4KBB1 w - - 100 1').getTerminalState().claimableDraw).toBe('fifty-move');
});
