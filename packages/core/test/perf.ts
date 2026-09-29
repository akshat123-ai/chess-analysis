import { parsePgn } from '../src/pgn.js';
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

const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const kiwipete = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
const pos3 = '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1';
const pos4 = 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1';
const pos5 = 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8';

const cases = [
  { name: 'Start Position', fen: startFen, depths: [1, 2, 3, 4], expected: [20, 400, 8902, 197281] },
  { name: 'Kiwipete', fen: kiwipete, depths: [1, 2, 3], expected: [48, 2039, 97862] },
  { name: 'Position 3', fen: pos3, depths: [1, 2, 3, 4, 5], expected: [14, 191, 2812, 43238, 674624] },
  { name: 'Position 4', fen: pos4, depths: [1, 2, 3], expected: [6, 264, 9467] },
  { name: 'Position 5', fen: pos5, depths: [1, 2, 3], expected: [44, 1486, 62379] }
];

console.log('--- PERFT TABLE ---');
for (const c of cases) {
  for (let i = 0; i < c.depths.length; i++) {
    const depth = c.depths[i];
    const exp = c.expected[i];
    const start = performance.now();
    const pos = ChessPosition.fromFen(c.fen);
    const act = perft(pos, depth);
    const ms = performance.now() - start;
    console.log(`${c.name} Depth ${depth}: Expected ${exp}, Actual ${act} (${ms.toFixed(2)}ms)`);
  }
}
console.log('-------------------\n');

// 300-ply game
let pgn300 = '[Event "Long Game"]\n\n';
const moves = ['Nf3', 'Nf6', 'Ng1', 'Ng8'];
for (let i = 0; i < 75; i++) {
  pgn300 += `${i*2 + 1}. ${moves[0]} ${moves[1]} ${i*2 + 2}. ${moves[2]} ${moves[3]} `;
}
const start2 = performance.now();
parsePgn(pgn300);
const end2 = performance.now();
console.log(`300-ply Game Tree Build: ${(end2 - start2).toFixed(2)}ms`);

// 500-game PGN file
let pgn500 = '';
for (let i = 0; i < 500; i++) {
  pgn500 += `[Event "Game ${i}"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1/2-1/2\n\n`;
}
const start3 = performance.now();
parsePgn(pgn500);
const end3 = performance.now();
console.log(`500-game PGN Parse: ${(end3 - start3).toFixed(2)}ms`);
