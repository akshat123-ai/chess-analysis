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

// Deep perft cases (Depth 5 and deeper / high-branching depth 4)
// Sourced from the Chess Programming Wiki Perft Results page:
// URL: https://www.chessprogramming.org/Perft_Results
const deepCases = [
  { name: 'Start Depth 5', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 5, expected: 4865609 },
  { name: 'Kiwipete Depth 4', fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', depth: 4, expected: 4085603 },
  { name: 'Pos 3 Depth 5', fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', depth: 5, expected: 674624 },
  { name: 'Pos 4 Depth 4', fen: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', depth: 4, expected: 422333 },
  { name: 'Pos 5 Depth 4', fen: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', depth: 4, expected: 2103487 }
];

test('Deep Perft correctness against Chess Programming Wiki', { timeout: 180000 }, () => {
  for (const c of deepCases) {
    const pos = ChessPosition.fromFen(c.fen);
    const act = perft(pos, c.depth);
    expect(act).toBe(c.expected);
    console.log(`${c.name}: Expected ${c.expected}, Actual ${act}`);
  }
});
