import { chromium } from '@playwright/test';
import path from 'path';
import { NativeStockfishEngine } from '../packages/engine/src/native';

const fixtures = [
  // Mate fixtures
  { name: 'Mate in 1 (White)', fen: '4k3/R7/8/8/8/8/8/4K2R w K - 0 1' },
  { name: 'Mate in 1 (Black)', fen: '4k2r/8/8/8/8/8/r7/4K3 b k - 0 1' },
  // Tactic fixtures
  { name: 'Tactic 1 (White)', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 1' },
  { name: 'Tactic 1 (Black)', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 0 1' }
];

async function run() {
  process.env.STOCKFISH_PATH = path.resolve(__dirname, '../engines/stockfish/stockfish.exe');
  const nativeEngine = new NativeStockfishEngine();
  await nativeEngine.init();

  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  console.log('Navigating to http://localhost:3000/test-engine ... Make sure web app is running!');
  await page.goto('http://localhost:3000/test-engine');
  await page.waitForFunction('window.engineReady === true', { timeout: 10000 });

  const results: any[] = [];

  for (const fix of fixtures) {
    const limits = { depth: 10 };
    console.log(`Analyzing ${fix.name} with Native...`);
    const nativeRes = await nativeEngine.analyze(fix.fen, limits);
    
    console.log(`Analyzing ${fix.name} with WASM...`);
    const wasmRes = await page.evaluate(async ({ fen, limits }: { fen: string, limits: any }) => {
      // @ts-expect-error window.wasmEngine is injected by the test page
      const res = await window.wasmEngine.analyze(fen, limits);
      return res;
    }, { fen: fix.fen, limits });

    const nativeEvalStr = nativeRes.evaluation.kind === 'mate' ? `M${nativeRes.evaluation.value}` : `${nativeRes.evaluation.value}`;
    const wasmEvalStr = wasmRes.evaluation.kind === 'mate' ? `M${wasmRes.evaluation.value}` : `${wasmRes.evaluation.value}`;
    
    const nativeMove = nativeRes.evaluation.pv[0];
    const wasmMove = wasmRes.evaluation.pv[0];

    const signAgree = Math.sign(nativeRes.evaluation.value) === Math.sign(wasmRes.evaluation.value);
    const moveAgree = nativeMove === wasmMove;

    results.push({
      Fixture: fix.name,
      'Native Best': nativeMove,
      'Native Eval': nativeEvalStr,
      'WASM Best': wasmMove,
      'WASM Eval': wasmEvalStr,
      'Agree': signAgree && moveAgree ? 'Yes' : 'No'
    });
  }

  await nativeEngine.dispose();
  await browser.close();

  console.table(results);
}

run().catch(console.error);
