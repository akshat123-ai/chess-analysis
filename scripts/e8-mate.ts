import { NativeStockfishEngine } from '../packages/engine/src/native.ts';
import path from 'path';

process.env.STOCKFISH_PATH = path.resolve(process.cwd(), 'engines/stockfish/stockfish.exe');

async function main() {
  const engine = new NativeStockfishEngine();
  await engine.init();
  const res = await engine.analyze('r1bq2r1/b4pk1/p1pp1p2/1p2pP2/1P2P1PB/3P4/1PPQ2P1/R3K2R w - - 0 1', { depth: 15 });
  console.log(JSON.stringify(res, null, 2));
  await engine.dispose();
}

main().catch(console.error);
