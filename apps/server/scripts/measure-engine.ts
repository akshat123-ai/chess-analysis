import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { chromium } from 'playwright';
import { spawn } from 'child_process';
import { UciClient } from '../../../packages/engine/src/uci';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class NativePerfEngine {
  client: UciClient;
  process: any;
  currentAnalysisResolve: any;
  currentInfo: any;
  
  async init() {
    return new Promise<void>(resolve => {
      this.process = spawn(process.env.STOCKFISH_PATH as string, [], { stdio: ['pipe', 'pipe', 'pipe'] });
      this.client = new UciClient(
        cmd => this.process.stdin.write(cmd),
        {
          onReady: () => resolve(),
          onInfo: i => { if (this.currentAnalysisResolve) this.currentInfo = i; },
          onBestMove: () => {
            if (this.currentAnalysisResolve) {
              let value = 0; let kind = 'cp';
              if (this.currentInfo?.scoreCp !== undefined) { value = this.currentInfo.scoreCp; kind = 'cp'; }
              if (this.currentInfo?.scoreMate !== undefined) { value = this.currentInfo.scoreMate; kind = 'mate'; }
              this.currentAnalysisResolve({
                evaluation: { kind, value, pv: this.currentInfo?.pv || [] },
                nodes: this.currentInfo?.nodes || 0,
                time: this.currentInfo?.time || 0
              });
              this.currentAnalysisResolve = null;
            }
          }
        }
      );
      this.process.stdout.on('data', (d: any) => this.client.receive(d.toString()));
      this.client.sendCommand('uci');
      this.client.sendCommand('isready');
    });
  }
  
  async analyze(fen: string, limits: any): Promise<any> {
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
  { name: 'Tactic 1 (White hanging Q)', fen: '3q3k/8/8/8/8/8/8/3Q3K b - - 0 1' },
  { name: 'Tactic 1 (Black hanging Q)', fen: '3q3k/8/8/8/8/8/8/3Q3K w - - 0 1' }
];

async function run() {
  process.env.STOCKFISH_PATH = resolve(__dirname, '../../../engines/stockfish/stockfish.exe');
  const nativeEngine = new NativePerfEngine();
  await nativeEngine.init();

  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  console.log('Navigating to http://localhost:3000/test-engine ...');
  await page.goto('http://localhost:3000/test-engine');
  await page.waitForFunction('window.engineReady === true', { timeout: 10000 });

  const results = [];

  for (const fix of fixtures) {
    const limits = { depth: 12 };
    
    // Warmup Native
    await nativeEngine.analyze(fix.fen, { depth: 5 });
    
    const startNative = performance.now();
    const nativeRes = await nativeEngine.analyze(fix.fen, limits);
    const nativeTimeMs = performance.now() - startNative;
    
    // Warmup WASM
    await page.evaluate(async ({ fen }) => {
      // @ts-expect-error global wasmEngine
      await window.wasmEngine.analyze(fen, { depth: 5 });
    }, { fen: fix.fen });

    const startWasm = performance.now();
    const wasmRes = await page.evaluate(async ({ fen, limits }) => {
      // @ts-expect-error global wasmEngine
      const res = await window.wasmEngine.analyze(fen, limits);
      return res;
    }, { fen: fix.fen, limits });
    const wasmTimeMs = performance.now() - startWasm;

    const nativeNps = nativeRes.nodes ? Math.round((nativeRes.nodes / nativeTimeMs) * 1000) : 'N/A';
    
    results.push({
      Fixture: fix.name,
      'Native Latency': `${Math.round(nativeTimeMs)}ms`,
      'Native NPS': nativeNps,
      'WASM Latency': `${Math.round(wasmTimeMs)}ms`,
      'WASM NPS': 'N/A'
    });
  }

  nativeEngine.dispose();
  await browser.close();

  console.table(results);
}

run().catch(console.error);
