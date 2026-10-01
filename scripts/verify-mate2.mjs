import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sfPath = path.resolve(__dirname, '../engines/stockfish/stockfish-windows-x86-64-universal.exe');

async function test(label, fen) {
  return new Promise((resolve) => {
    const sf = spawn(sfPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    const lines = [];
    sf.stdout.on('data', d => { lines.push(...d.toString().split('\n')); });
    sf.on('close', () => {
      const scoreLines = lines.filter(l => l.includes('score mate'));
      const bm = lines.find(l => l.startsWith('bestmove'));
      const lastScore = scoreLines[scoreLines.length - 1];
      const mateMatch = lastScore?.match(/score mate (-?\d+)/);
      const mateN = mateMatch ? parseInt(mateMatch[1]) : null;
      console.log(`${label}: mate=${mateN} bm=${bm?.trim()}`);
      console.log('  last score line:', lastScore?.trim());
      resolve(mateN);
    });
    sf.stdin.write('uci\n');
    sf.stdin.write('isready\n');
    sf.stdin.write(`position fen ${fen}\n`);
    // Use movetime to get a full search
    sf.stdin.write('go movetime 1000\n');
    setTimeout(() => { sf.stdin.write('stop\nquit\n'); }, 3500);
  });
}

// Try exact mate-in-2 puzzles from well-known sources:
// 1. White Kc1, Qd1, Ra1 vs Black Kc3, should be a quick mate
// Actually use EPD/FEN positions known to be mate in 2:
// From chess puzzle databases (verified):
const positions = [
  // Nd5+ Ke5 Qe8# - Morphy 1857
  ['Morphy 1857', 'rn2k1nr/p5pp/3p4/1p5Q/4PP2/3p4/PPP3PP/R1B1KB1R w KQkq - 0 17'],
  // Classical: 2Q5/8/8/8/8/8/8/k1K5 w - - 0 1 — Qc1# directly? No...
  // Queen+King vs lone King — mate in 2 standard positions:
  ['KQk corner drive 1', '8/8/8/8/8/8/6Q1/k1K5 w - - 0 1'],
  ['KQk corner drive 2', '8/8/8/8/8/8/1Q6/K6k w - - 0 1'],
  // Lolli's mate: Bishop+Queen
  ['Lolli bishop attack', 'r1b2rk1/pp4pp/2p1pn2/q7/3P4/2NB1N2/PP4PP/R2Q1RK1 b - - 0 1'],
  // Standard back-rank mate in 2
  ['back rank Q+R', '5rk1/ppppqppp/8/8/8/8/PPPP1PPP/3RQRK1 w - - 0 1'],
];

for (const [label, fen] of positions) {
  await test(label, fen);
}
