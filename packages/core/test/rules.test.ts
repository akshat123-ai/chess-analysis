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
});

test('Terminal states: checkmate, stalemate, 3fold, 50-move, insufficient', () => {
  // Checkmate
  expect(ChessPosition.fromFen('rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3').terminalState).toBe('checkmate');
  // Stalemate
  expect(ChessPosition.fromFen('4k3/4P3/4K3/8/8/8/8/8 b - - 0 1').terminalState).toBe('stalemate');
  // Insufficient (K v K)
  expect(ChessPosition.fromFen('8/8/8/8/4k3/8/8/4K3 w - - 0 1').terminalState).toBe('draw-insufficient');
  // K+B vs K is insufficient
  expect(ChessPosition.fromFen('8/8/8/8/4k3/8/8/4KB2 w - - 0 1').terminalState).toBe('draw-insufficient');
  
  // NOT insufficient (K+B+B vs K)
  expect(ChessPosition.fromFen('8/8/8/8/4k3/8/8/4KBB1 w - - 0 1').terminalState).toBe('none');

  // Fifty-move
  expect(ChessPosition.fromFen('8/8/8/8/4k3/8/8/4KBB1 w - - 100 1').terminalState).toBe('draw-fifty');

  // Threefold (1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8)
  let pos = ChessPosition.fromStart();
  pos = pos.applyMove('Nf3').position.applyMove('Nf6').position;
  pos = pos.applyMove('Ng1').position.applyMove('Ng8').position;
  pos = pos.applyMove('Nf3').position.applyMove('Nf6').position;
  pos = pos.applyMove('Ng1').position.applyMove('Ng8').position; // 3rd time at start position
  expect(pos.terminalState).toBe('draw-repetition');
});
