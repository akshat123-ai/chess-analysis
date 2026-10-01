import { EnginePool } from '../packages/engine/dist/src/pool.js';
import * as os from 'os';
import * as fs from 'fs';

const positions = [
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
  "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
  "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
  "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
  "r1bqk1nr/pppp1ppp/2n5/1Bb1p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
  "r1bqk1nr/pppp1ppp/2n5/1Bb1p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4",
  "r1bqk1nr/pppp1ppp/2n5/1Bb1p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4",
  "r1bq1rk1/pppp1ppp/2n2n2/1Bb1p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 w - - 6 5",
  "r1bq1rk1/pppp1ppp/2n2n2/1Bb1p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 w - - 6 5",
  "r1bq1rk1/ppp2ppp/2np1n2/1Bb1p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 w - - 0 6",
  "r1bq1rk1/ppp2ppp/2np1n2/1Bb1p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 w - - 0 6",
  "r1bq1rk1/ppp2ppp/2np1n2/1Bb1p3/4P3/3P1N2/PPP2PPP/RNBQ1RK1 b - - 0 6",
  "r1bq1rk1/ppp2ppp/2np1n2/1Bb1p3/4P3/3P1N2/PPP2PPP/RNBQ1RK1 b - - 0 6",
  "r1bq1rk1/pp1p1ppp/2np1n2/1Bb1p3/4P3/3P1N2/PPP2PPP/RNBQ1RK1 w - - 0 7",
  "r1bq1rk1/pp1p1ppp/2np1n2/1Bb1p3/4P3/3P1N2/PPP2PPP/RNBQ1RK1 w - - 0 7",
  "r1bq1rk1/pp1p1ppp/2n2n2/1Bbp4/4P3/3P1N2/PPP2PPP/RNBQ1RK1 w - - 0 8",
  "r1bq1rk1/pp1p1ppp/2n2n2/1Bbp4/4P3/3P1N2/PPP2PPP/RNBQ1RK1 w - - 0 8"
];

async function measurePool(poolSize, threads, hash, depth) {
  const pool = new EnginePool(poolSize);
  await pool.init();

  // Need to configure options manually across instances
  for (const engine of (pool as any).engines) {
    engine.client.sendCommand(`setoption name Threads value ${threads}`);
    engine.client.sendCommand(`setoption name Hash value ${hash}`);
  }

  const start = performance.now();
  const promises = positions.map((fen, i) => pool.analyze(fen, { depth }, { jobId: `job-${i}` }));
  await Promise.all(promises);
  const end = performance.now();

  await pool.dispose();
  return (end - start).toFixed(0);
}

async function run() {
  let md = `# Engine Performance Benchmark\n\n`;
  md += `## System Specs\n`;
  md += `- **CPU**: ${os.cpus()[0].model} (${os.cpus().length} cores)\n`;
  md += `- **RAM**: ${(os.totalmem() / 1024 / 1024 / 1024).toFixed(1)} GB\n`;
  md += `- **Engine**: Stockfish 19 Native\n\n`;

  md += `## Methodology\n`;
  md += `Evaluated 20 positions from an opening line across various configurations.\n\n`;

  md += `| Pool Size | Threads | Hash (MB) | Depth | Time (ms) |\n`;
  md += `|-----------|---------|-----------|-------|-----------|\n`;

  for (const depth of [12, 16]) {
    for (const poolSize of [1, 2, 4]) {
      for (const threads of [1, 2]) {
        for (const hash of [16, 64]) {
          console.log(`Measuring Pool=${poolSize} Threads=${threads} Hash=${hash} Depth=${depth}`);
          const time = await measurePool(poolSize, threads, hash, depth);
          md += `| ${poolSize} | ${threads} | ${hash} | ${depth} | ${time} |\n`;
        }
      }
    }
  }

  fs.writeFileSync('docs/ENGINE_PERFORMANCE.md', md);
  console.log('Saved docs/ENGINE_PERFORMANCE.md');
}

run().catch(console.error);
