import { test, expect } from 'vitest';
import { ChessPosition } from '../src/position.js';
import { parsePgn } from '../src/pgn.js';
import { performance } from 'perf_hooks';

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

// Expected values sourced from the Chess Programming Wiki Perft Results page:
// URL: https://www.chessprogramming.org/Perft_Results
const cases = [
  { name: 'Start', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depths: [1, 2, 3, 4, 5], expected: [20, 400, 8902, 197281, 4865609] },
  { name: 'Kiwipete', fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', depths: [1, 2, 3, 4], expected: [48, 2039, 97862, 4085603] },
  { name: 'Pos 3', fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', depths: [1, 2, 3, 4, 5], expected: [14, 191, 2812, 43238, 674624] },
  { name: 'Pos 4', fen: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', depths: [1, 2, 3, 4], expected: [6, 264, 9467, 422333] },
  { name: 'Pos 5', fen: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', depths: [1, 2, 3, 4], expected: [44, 1486, 62379, 2103487] }
];

test('Perft correctness against Chess Programming Wiki', { timeout: 90000 }, () => {
  for (const c of cases) {
    for (let i = 0; i < c.depths.length; i++) {
      const depth = c.depths[i];
      const exp = c.expected[i];
      const pos = ChessPosition.fromFen(c.fen);
      const act = perft(pos, depth);
      expect(act).toBe(exp);
      console.log(`${c.name} Depth ${depth}: Expected ${exp}, Actual ${act}`);
    }
  }
});
