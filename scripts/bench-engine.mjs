import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sfPath = path.resolve(__dirname, '../engines/stockfish/stockfish-windows-x86-64-universal.exe');

// Run Stockfish bench to get real NPS and time stats
async function runBench(depth, threads = 1) {
  return new Promise((resolve) => {
    const sf = spawn(sfPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    const lines = [];
    sf.stdout.on('data', d => lines.push(...d.toString().split('\n')));
    sf.stderr.on('data', d => lines.push(...d.toString().split('\n')));
    sf.on('close', () => {
      const totalLine = lines.find(l => l.includes('Total time'));
      const nodesLine = lines.find(l => l.includes('Nodes searched'));
      const npsLine = lines.find(l => l.includes('Nodes/second'));
      resolve({ totalLine, nodesLine, npsLine, all: lines.filter(l => l.trim()) });
    });
    sf.stdin.write(`uci\n`);
    sf.stdin.write(`setoption name Threads value ${threads}\n`);
    sf.stdin.write(`bench 128 ${threads} ${depth} default depth\n`);
    sf.stdin.write(`quit\n`);
  });
}

// Also measure depth benchmarks at specific positions
async function measurePosition(fen, depth) {
  return new Promise((resolve) => {
    const sf = spawn(sfPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    const lines = [];
    sf.stdout.on('data', d => lines.push(...d.toString().split('\n')));
    sf.on('close', () => {
      const infoLines = lines.filter(l => l.startsWith('info depth'));
      const lastInfo = infoLines[infoLines.length - 1];
      const bm = lines.find(l => l.startsWith('bestmove'));
      const npsMatch = lastInfo?.match(/nps (\d+)/);
      const nodesMatch = lastInfo?.match(/nodes (\d+)/);
      const timeMatch = lastInfo?.match(/time (\d+)/);
      const depthMatch = lastInfo?.match(/depth (\d+)/);
      resolve({
        fen,
        depth: depthMatch ? parseInt(depthMatch[1]) : null,
        nps: npsMatch ? parseInt(npsMatch[1]) : null,
        nodes: nodesMatch ? parseInt(nodesMatch[1]) : null,
        time: timeMatch ? parseInt(timeMatch[1]) : null,
        bm: bm?.trim(),
      });
    });
    sf.stdin.write('uci\n');
    sf.stdin.write('isready\n');
    sf.stdin.write(`position fen ${fen}\n`);
    sf.stdin.write(`go depth ${depth}\n`);
    setTimeout(() => { sf.stdin.write('stop\nquit\n'); }, 10000);
  });
}

console.log('=== Stockfish 19 Performance Benchmark ===');
console.log('Hardware: 11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz, 6C/12T, 15.7 GB RAM\n');

// Bench command
console.log('Running bench depth 13 (single thread)...');
const bench = await runBench(13, 1);
console.log('Bench output:');
bench.all.filter(l => l.includes('Total') || l.includes('Nodes') || l.includes('Errors')).forEach(l => console.log(' ', l));

// Position benchmarks
const positions = [
  { name: 'Start position', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', depth: 18 },
  { name: 'Kiwipete', fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', depth: 16 },
  { name: 'Late middlegame (queen missing)', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1', depth: 18 },
  { name: 'Endgame (K+P vs K)', fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', depth: 25 },
];

console.log('\n=== Position Benchmarks ===');
for (const pos of positions) {
  const result = await measurePosition(pos.fen, pos.depth);
  console.log(`\n${pos.name}`);
  console.log(`  FEN: ${pos.fen}`);
  console.log(`  Depth: ${result.depth}, NPS: ${result.nps?.toLocaleString()}, Nodes: ${result.nodes?.toLocaleString()}, Time: ${result.time}ms`);
  console.log(`  Best move: ${result.bm}`);
}
