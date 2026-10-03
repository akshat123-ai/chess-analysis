const { NativeStockfishEngine } = require('./packages/engine/dist/src/native.js');
const path = require('path');
const fs = require('fs');

async function main() {
  process.env.STOCKFISH_PATH = path.resolve(__dirname, 'engines/stockfish/stockfish.exe');
  const engine = new NativeStockfishEngine();
  await engine.init();
  
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  console.log('Analyzing start position at depth 15...');
  
  const start = performance.now();
  const result = await engine.analyze(fen, { depth: 15 });
  const end = performance.now();
  
  const duration = end - start;
  
  const md = `# Engine Performance

## Native Stockfish Engine
- Version: Stockfish 19
- FEN: Start position
- Depth: 15
- Time taken: ${duration.toFixed(2)} ms
- Result: ${JSON.stringify(result.evaluation)}
`;

  fs.writeFileSync(path.resolve(__dirname, 'docs/ENGINE.md'), md);
  console.log('Saved to docs/ENGINE.md');
  await engine.dispose();
}

main().catch(console.error);
