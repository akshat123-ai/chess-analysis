import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { chromium } from 'playwright';
import { spawn } from 'child_process';
import { UciClient } from '../packages/engine/dist/src/uci.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Re-implement a tiny Native engine just for this script since TS node is complaining
class TinyNative {
  client;
  process;
  currentAnalysisResolve;
  currentInfo;
  versionStr = '';
  
  async init() {
    return new Promise(resolve => {
      this.process = spawn(process.env.STOCKFISH_PATH, [], { stdio: ['pipe', 'pipe', 'pipe'] });
      this.client = new UciClient(
        cmd => this.process.stdin.write(cmd),
        {
          onReady: () => resolve(),
          onInfo: i => { if (this.currentAnalysisResolve) this.currentInfo = i; },
          onBestMove: () => {
            if (this.currentAnalysisResolve) {
              let value = 0; let kind = 'cp';
              if (this.currentInfo.scoreCp !== undefined) { value = this.currentInfo.scoreCp; kind = 'cp'; }
              if (this.currentInfo.scoreMate !== undefined) { value = this.currentInfo.scoreMate; kind = 'mate'; }
              this.currentAnalysisResolve({ evaluation: { kind, value, pv: this.currentInfo.pv || [] }, depth: this.currentInfo.depth });
              this.currentAnalysisResolve = null;
            }
          }
        }
      );
      this.process.stdout.on('data', d => {
        const text = d.toString();
        if (text.includes('id name ')) {
          this.versionStr = text.split('id name ')[1].split('\n')[0].trim();
        }
        this.client.receive(text);
      });
      this.client.sendCommand('uci');
      this.client.sendCommand('isready');
    });
  }
  
  async analyze(fen, limits) {
    return new Promise(resolve => {
      this.currentAnalysisResolve = resolve;
      this.currentInfo = null;
      this.client.setTurn(fen.includes(' w '));
      this.client.sendCommand(`position fen ${fen}`);
      this.client.sendCommand('go depth ' + limits.depth);
    });
  }
  
  dispose() {
    this.client.sendCommand('quit');
    this.process.kill();
  }
}

const fixtures = [
  { name: 'Mate in 1 (White)', fen: '4k3/R7/8/8/8/8/8/4K2R w K - 0 1' },
  { name: 'Mate in 1 (Black)', fen: '4k2r/8/8/8/8/8/r7/4K3 b k - 0 1' },
  { name: 'Tactic 1 (White hanging Q)', fen: '3q3k/8/8/8/8/8/8/3Q3K b - - 0 1' },
  { name: 'Tactic 1 (Black hanging Q)', fen: '3q3k/8/8/8/8/8/8/3Q3K w - - 0 1' }
];

async function run() {
  process.env.STOCKFISH_PATH = resolve(__dirname, '../engines/stockfish.exe');
  const nativeEngine = new TinyNative();
  await nativeEngine.init();

  const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
  const page = await browser.newPage();
  
  console.log('Navigating to http://localhost:3000/test-engine ...');
  await page.goto('http://localhost:3000/test-engine');
  await page.waitForFunction('window.engineReady === true', { timeout: 10000 });

  const wasmVersionStr = await page.evaluate(async () => {
    return new Promise(resolve => {
      const w = new Worker('/stockfish-19-lite-single.js');
      w.onmessage = e => {
        if (e.data.includes('id name ')) resolve(e.data.split('id name ')[1].trim());
      };
      w.postMessage('uci');
    });
  });

  const results = [];

  for (const fix of fixtures) {
    const limits = { depth: 10 };
    const nativeRes = await nativeEngine.analyze(fix.fen, limits);
    
    const wasmRes = await page.evaluate(async ({ fen, limits }) => {
      let currentInfo = null;
      window.wasmEngine.client.callbacks.onInfo = (i) => { currentInfo = i; };
      const res = await window.wasmEngine.analyze(fen, limits);
      return { res, depth: currentInfo ? currentInfo.depth : 0 };
    }, { fen: fix.fen, limits });

    const nativeEvalStr = nativeRes.evaluation.kind === 'mate' ? `M${nativeRes.evaluation.value}` : `${nativeRes.evaluation.value}`;
    const wasmEvalStr = wasmRes.res.evaluation.kind === 'mate' ? `M${wasmRes.res.evaluation.value}` : `${wasmRes.res.evaluation.value}`;
    
    const nativeMove = nativeRes.evaluation.pv[0];
    const wasmMove = wasmRes.res.evaluation.pv[0];

    const signAgree = Math.sign(nativeRes.evaluation.value) === Math.sign(wasmRes.res.evaluation.value);
    const moveAgree = nativeMove === wasmMove;

    results.push({
      Fixture: fix.name,
      'Native Best': nativeMove,
      'Native Eval': nativeEvalStr,
      'Native Depth': nativeRes.depth,
      'Native Version': nativeEngine.versionStr,
      'WASM Best': wasmMove,
      'WASM Eval': wasmEvalStr,
      'WASM Depth': wasmRes.depth,
      'WASM Version': wasmVersionStr,
      'Agree': signAgree && moveAgree ? 'Yes' : 'No'
    });
  }

  nativeEngine.dispose();
  await browser.close();

  console.table(results);
}

run().catch(console.error);
