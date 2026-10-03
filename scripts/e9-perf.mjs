import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { chromium } from 'playwright';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function runNative() {
  return new Promise((resolveResult) => {
    const stockfishPath = resolve(__dirname, '../engines/stockfish/stockfish.exe');
    const proc = spawn(stockfishPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    let maxNps = 0;
    
    proc.stdout.on('data', (d) => {
      const lines = d.toString().split('\n');
      for (const line of lines) {
        const match = line.match(/nps (\d+)/);
        if (match) {
          const nps = parseInt(match[1], 10);
          if (nps > maxNps) maxNps = nps;
        }
        if (line.includes('bestmove')) {
          proc.kill();
          resolveResult(maxNps);
        }
      }
    });

    proc.stdin.write('uci\nisready\nposition startpos\ngo movetime 3000\n');
  });
}

async function runWasm() {
  const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
  const page = await browser.newPage();
  
  await page.goto('http://localhost:3000/test-engine');
  await page.waitForFunction('window.engineReady === true', { timeout: 10000 });

  const maxNps = await page.evaluate(async () => {
    return new Promise((resolve) => {
      let maxNps = 0;
      const originalOnMessage = window.wasmEngine.worker.onmessage;
      window.wasmEngine.worker.onmessage = (e) => {
        const line = e.data;
        const match = line.match(/nps (\d+)/);
        if (match) {
          const nps = parseInt(match[1], 10);
          if (nps > maxNps) maxNps = nps;
        }
        if (line.includes('bestmove')) {
          resolve(maxNps);
        }
        if (originalOnMessage) originalOnMessage(e);
      };
      
      // Send the go command
      window.wasmEngine.worker.postMessage('position startpos');
      window.wasmEngine.worker.postMessage('go movetime 3000');
    });
  });

  await browser.close();
  return maxNps;
}

async function run() {
  console.log('Measuring Native Engine NPS...');
  const nativeNps = await runNative();
  
  console.log('Measuring WASM Engine NPS...');
  const wasmNps = await runWasm();
  
  console.log('--- RESULTS ---');
  console.table([
    { Engine: 'Native (AVX2)', 'Nodes Per Second': nativeNps.toLocaleString() },
    { Engine: 'WASM (Single Thread)', 'Nodes Per Second': wasmNps.toLocaleString() }
  ]);
}

run().catch(console.error);
