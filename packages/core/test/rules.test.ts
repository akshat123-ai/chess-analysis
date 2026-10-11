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

test('Fifty-move rule (claimable) and seventy-five-move rule (mandatory)', () => {
  // 100 half-moves without pawn move or capture = 50-move claimable draw
  const pos100 = ChessPosition.fromFen('8/8/8/8/4k3/8/8/4KBB1 w - - 100 51');
  const term100 = pos100.getTerminalState();
  expect(term100.claimableDraw).toBe('fifty-move');
  expect(term100.terminal).toBe('none');

  // 150 half-moves without pawn move or capture = 75-move mandatory draw
  const pos150 = ChessPosition.fromFen('8/8/8/8/4k3/8/8/4KBB1 w - - 150 76');
  const term150 = pos150.getTerminalState();
  expect(term150.terminal).toBe('seventy-five-move');
});

test('Insufficient material: K+B vs K+B on same vs opposite colored bishops', () => {
  // White bishop on f3 (light square), Black bishop on d1 (light square) -> dead position, draw
  const sameColorBishops = ChessPosition.fromFen('8/8/8/4k3/8/5B2/8/3bK3 w - - 0 1');
  expect(sameColorBishops.isInsufficientMaterial()).toBe(true);
  expect(sameColorBishops.getTerminalState().terminal).toBe('insufficient');

  // White bishop on f3 (light square), Black bishop on c1 (dark square) -> mate theoretically possible, not insufficient
  const oppColorBishops = ChessPosition.fromFen('8/8/8/4k3/8/5B2/8/2b1K3 w - - 0 1');
  expect(oppColorBishops.isInsufficientMaterial()).toBe(false);
  expect(oppColorBishops.getTerminalState().terminal).toBe('none');
});

test('Repetition: threefold claimable draw and fivefold mandatory draw', () => {
  const pos = ChessPosition.fromStart();
  const normalized = ChessPosition.normalizeFenForRepetition(pos.fen());

  // 3 occurrences: claimable threefold
  const counts3 = new Map([[normalized, 3]]);
  const term3 = pos.getTerminalState(counts3);
  expect(term3.claimableDraw).toBe('threefold');
  expect(term3.terminal).toBe('none');

  // 5 occurrences: mandatory fivefold
  const counts5 = new Map([[normalized, 5]]);
  const term5 = pos.getTerminalState(counts5);
  expect(term5.terminal).toBe('fivefold-repetition');
});
