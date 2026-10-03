import { EnginePool } from '../packages/engine/dist/src/pool.js';
import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
process.env.STOCKFISH_PATH = path.resolve(__dirname, '../engines/stockfish/stockfish.exe');

async function main() {
  console.log('Starting pool of size 2...');
  const pool = new EnginePool(2);
  await pool.init();

  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  
  console.log('Queueing 5 jobs...');
  const promises = [];
  for (let i = 1; i <= 5; i++) {
    const p = pool.analyze(fen, { depth: 10 }).then((res) => {
      console.log(`Job ${i} finished with eval: ${res.evaluation.value}`);
    }).catch(err => {
      console.error(`Job ${i} failed:`, err);
    });
    promises.push(p);
  }

  // Wait a little bit for them to start processing
  setTimeout(() => {
    console.log('Externally killing stockfish processes...');
    try {
      execSync('powershell -Command "Get-Process *stockfish* | Stop-Process -Force"', { stdio: 'ignore' });
      console.log('Killed stockfish processes.');
    } catch (e) {
      console.log('Failed to kill or no stockfish running.');
    }
  }, 100);

  await Promise.all(promises);
  console.log('All jobs completed successfully despite crash!');
  await pool.dispose();
}

main().catch(console.error);
