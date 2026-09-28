import { test, expect } from 'vitest';
import { ChessPosition } from '../src/position.js';

function perft(position: ChessPosition, depth: number): number {
  if (depth === 0) return 1;
  const moves = position.legalMoves();
  if (depth === 1) return moves.length;
  
  let nodes = 0;
  for (const move of moves) {
    const nextPos = position.applyMove(move).position;
    nodes += perft(nextPos, depth - 1);
  }
  return nodes;
}

// https://www.chessprogramming.org/Perft_Results
test('perft - Start position', () => {
  const pos = ChessPosition.fromStart();
  expect(perft(pos, 1)).toBe(20);
  expect(perft(pos, 2)).toBe(400);
  expect(perft(pos, 3)).toBe(8902);
  // depth 4 is 197281, might be slow so we only test up to 3 in normal CI, but let's test 4 if it's fast enough.
  // We'll test depth 4 for start position
  expect(perft(pos, 4)).toBe(197281);
});

test('perft - Kiwipete', () => {
  const pos = ChessPosition.fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  expect(perft(pos, 1)).toBe(48);
  expect(perft(pos, 2)).toBe(2039);
  expect(perft(pos, 3)).toBe(97862);
});

test('perft - Position 3', () => {
  const pos = ChessPosition.fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  expect(perft(pos, 1)).toBe(14);
  expect(perft(pos, 2)).toBe(191);
  expect(perft(pos, 3)).toBe(2812);
  expect(perft(pos, 4)).toBe(43238);
});

test('perft - Position 4', () => {
  const pos = ChessPosition.fromFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
  expect(perft(pos, 1)).toBe(6);
  expect(perft(pos, 2)).toBe(264);
  expect(perft(pos, 3)).toBe(9467);
});

test('perft - Position 5', () => {
  const pos = ChessPosition.fromFen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8');
  expect(perft(pos, 1)).toBe(44);
  expect(perft(pos, 2)).toBe(1486);
  expect(perft(pos, 3)).toBe(62379);
});
