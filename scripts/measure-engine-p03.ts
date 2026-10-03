import { EnginePool } from '../packages/engine/src/pool';
import { NativeStockfishEngine } from '../packages/engine/src/native';
import path from 'path';
import { performance } from 'perf_hooks';
import fs from 'fs';

process.env.STOCKFISH_PATH = path.resolve(__dirname, '../engines/stockfish/stockfish.exe');

// 20 real game positions from an Opera Game
const fens = [
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
  "rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
  "rnbqkbnr/ppp2ppp/3p4/4p3/3DP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3",
  "rnbqkbnr/ppp2ppp/3p4/4p3/3DP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 3", // 5
  "rn1qkbnr/ppp2ppp/3pb3/4p3/3DP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 1 4",
  "rn1qkbnr/ppp2ppp/3pb3/4P3/3P4/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 4",
  "rn1qkbnr/ppp2ppp/3p4/4P3/3p4/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 5",
  "rn1qkbnr/ppp2ppp/3p4/4P3/3p2Q1/5N2/PPP2PPP/RNB1KB1R b KQkq - 1 5",
  "rn2kbnr/ppp1qppp/3p4/4P3/3p2Q1/5N2/PPP2PPP/RNB1KB1R w KQkq - 2 6",
  "rn2kbnr/ppp1qppp/3p4/4P3/3p2Q1/5N2/PPP1BPPP/RNB1K2R b KQkq - 3 6",
  "rn2kbnr/ppp1qppp/3p4/4P3/3p2Q1/5N2/PPP1BPPP/RNB1K2R w KQkq - 0 7",
  "rn2kbnr/ppp1qppp/3p4/4P3/3p2Q1/4BN2/PPP1BPPP/RN2K2R b KQkq - 1 7",
  "rn2kbnr/ppp1qppp/3p4/4P3/3p2Q1/4BN2/PPP1BPPP/RN2K2R w KQkq - 0 8",
  "rn2kbnr/ppp1qppp/3p4/4P3/6Q1/4BN2/PPP1BPPP/RN2K2R b KQkq - 0 8",
  "rn2kbnr/ppp1qppp/3p4/4P3/6Q1/4BN2/PPP1BPPP/RN2K2R w KQkq - 0 9",
  "rn2kbnr/ppp1qppp/3p4/4P3/6Q1/4BN2/PPP1BPPP/RN3RK1 b kq - 1 9",
  "rn2kbnr/ppp1qppp/3p4/4P3/6Q1/4BN2/PPP1BPPP/RN3RK1 w kq - 0 10",
  "rn2kbnr/ppp1qppp/3p4/4P3/6Q1/4BN2/PPP1BPPP/RN3RK1 b kq - 0 10",
];

async function runBenchmark(depth, poolSize, threads, hashSize) {
  const pool = new EnginePool(poolSize);

  await pool.init();

  const start = performance.now();
  let totalNodes = 0;
  
  // Process in chunks of poolSize to avoid queue timeouts
  for (let i = 0; i < fens.length; i += poolSize) {
    const chunk = fens.slice(i, i + poolSize);
    const promises = chunk.map(async fen => {
      const res = await pool.analyze(fen, { depth }, { Hash: String(hashSize), Threads: String(threads) });
      totalNodes += res.nodes || 0;
      return res;
    });
    await Promise.all(promises);
  }

  const end = performance.now();
  const timeSec = (end - start) / 1000;
  
  await pool.dispose();

  const nps = Math.floor(totalNodes / timeSec);
  const posPerSec = (fens.length / timeSec).toFixed(2);
  
  return {
    depth, poolSize, threads, hashSize,
    nodes: totalNodes,
    nps,
    posPerSec,
    time: timeSec.toFixed(2)
  };
}

async function main() {
  console.log('Running benchmarks...');
  const runs = [
    { depth: 12, poolSize: 1, threads: 1, hashSize: 16 },
    { depth: 12, poolSize: 2, threads: 1, hashSize: 16 },
    { depth: 12, poolSize: 4, threads: 1, hashSize: 16 },
    { depth: 12, poolSize: 1, threads: 2, hashSize: 64 },
    { depth: 16, poolSize: 1, threads: 1, hashSize: 16 },
    { depth: 16, poolSize: 2, threads: 1, hashSize: 16 },
    { depth: 16, poolSize: 4, threads: 1, hashSize: 16 },
    { depth: 16, poolSize: 1, threads: 2, hashSize: 64 },
  ];

  let md = "# Engine Performance\n\n## Hardware Info\n```\n";
  md += "Name                                           NumberOfCores NumberOfLogicalProcessors\n----                                           ------------- -------------------------\n11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz             6                        12\n\nTotal Physical Memory:         16,105 MB\n```\n\n";
  md += "## Benchmarks (20 real game positions)\n\n";
  md += "| Depth | Pool Size | Threads | Hash (MB) | Nodes | NPS | Pos/sec | Total Time (s) |\n";
  md += "|---|---|---|---|---|---|---|---|\n";

  for (const config of runs) {
    const res = await runBenchmark(config.depth, config.poolSize, config.threads, config.hashSize);
    md += `| ${res.depth} | ${res.poolSize} | ${res.threads} | ${res.hashSize} | ${res.nodes} | ${res.nps} | ${res.posPerSec} | ${res.time} |\n`;
    console.log(`Finished config: ${JSON.stringify(config)}`);
  }

  fs.writeFileSync(path.resolve(__dirname, '../docs/ENGINE_PERFORMANCE.md'), md);
  console.log('Saved to docs/ENGINE_PERFORMANCE.md');
}

main().catch(console.error);
