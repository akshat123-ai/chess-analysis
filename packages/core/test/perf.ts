import * as fs from 'fs';
import { parsePgn } from '../src/pgn.js';
import { ChessPosition } from '../src/position.js';

// Perft Depth 4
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

const start1 = performance.now();
const pos = ChessPosition.fromStart();
const nodes = perft(pos, 4);
const end1 = performance.now();
console.log(`Perft Depth 4: ${nodes} nodes in ${(end1 - start1).toFixed(2)}ms`);

// 300-ply game
let pgn300 = '[Event "Long Game"]\n\n';
const moves = [
  'Nf3', 'Nf6', 'Ng1', 'Ng8' // 4 plies
];
// Repeat 75 times to get 300 plies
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
