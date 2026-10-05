import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Chess } from 'chess.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const stockfishPath = path.resolve(__dirname, '../engines/stockfish/stockfish.exe');

class StockfishAnalyzer {
  constructor(exePath) {
    this.exePath = exePath;
    this.process = spawn(exePath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.buffer = '';
    this.lineCallbacks = [];
    this.engineName = 'Stockfish';

    this.process.stdout.on('data', data => {
      this.buffer += data.toString();
      const lines = this.buffer.split(/\r?\n/);
      this.buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        for (const cb of [...this.lineCallbacks]) {
          cb(line);
        }
      }
    });
  }

  async waitReady() {
    return new Promise(resolve => {
      const cb = line => {
        if (line === 'readyok') {
          this.removeCallback(cb);
          resolve();
        }
      };
      this.lineCallbacks.push(cb);
      this.process.stdin.write('isready\n');
    });
  }

  async sendUci() {
    return new Promise(resolve => {
      const cb = line => {
        if (line.startsWith('id name ')) {
          this.engineName = line.slice('id name '.length).trim();
        }
        if (line === 'uciok') {
          this.removeCallback(cb);
          resolve(this.engineName);
        }
      };
      this.lineCallbacks.push(cb);
      this.process.stdin.write('uci\n');
    });
  }

  removeCallback(cb) {
    this.lineCallbacks = this.lineCallbacks.filter(c => c !== cb);
  }

  async init() {
    await this.sendUci();
    this.process.stdin.write('setoption name MultiPV value 2\n');
    await this.waitReady();
  }

  async analyzeFen(fen, targetDepth = 14) {
    const turn = fen.split(' ')[1];
    const isWhiteTurn = turn === 'w';

    this.process.stdin.write('ucinewgame\n');
    this.process.stdin.write('setoption name MultiPV value 2\n');
    this.process.stdin.write(`position fen ${fen}\n`);
    await this.waitReady();

    return new Promise(resolve => {
      // depth -> Map<multipv, line>
      const linesByDepth = new Map();

      const cb = line => {
        if (line.startsWith('info ') && line.includes('multipv ') && line.includes('score ')) {
          const tokens = line.split(' ');

          // Ignore lines carrying lowerbound or upperbound
          if (tokens.includes('lowerbound') || tokens.includes('upperbound')) {
            return;
          }

          let multipv = 1;
          let depth = 0;
          let nodes = 0;
          let cp = undefined;
          let mate = undefined;
          let pv = [];

          for (let i = 0; i < tokens.length; i++) {
            if (tokens[i] === 'depth') {
              depth = parseInt(tokens[i + 1], 10);
            } else if (tokens[i] === 'multipv') {
              multipv = parseInt(tokens[i + 1], 10);
            } else if (tokens[i] === 'nodes') {
              nodes = parseInt(tokens[i + 1], 10);
            } else if (tokens[i] === 'score') {
              const type = tokens[i + 1];
              if (type === 'cp') {
                cp = parseInt(tokens[i + 2], 10);
              } else if (type === 'mate') {
                mate = parseInt(tokens[i + 2], 10);
              }
            } else if (tokens[i] === 'pv') {
              pv = tokens.slice(i + 1);
              break;
            }
          }

          let score;
          if (cp !== undefined) {
            score = {
              kind: 'cp',
              value: isWhiteTurn ? cp : -cp,
            };
          } else if (mate !== undefined) {
            const whiteMate = isWhiteTurn ? mate : -mate;
            score = {
              kind: 'mate',
              value: whiteMate,
              matedSide: whiteMate < 0 ? 'w' : (whiteMate > 0 ? 'b' : undefined),
            };
          }

          if (score && depth > 0) {
            if (!linesByDepth.has(depth)) {
              linesByDepth.set(depth, new Map());
            }
            // Keep the last exact line per multipv index at each depth
            linesByDepth.get(depth).set(multipv, {
              multipv,
              depth,
              nodes,
              score,
              pv,
            });
          }
        } else if (line.startsWith('bestmove ')) {
          this.removeCallback(cb);
          // Find the final completed depth
          const depths = Array.from(linesByDepth.keys()).sort((a, b) => b - a);
          const finalDepth = depths.find(d => d <= targetDepth && linesByDepth.get(d).has(1)) || depths[0] || targetDepth;
          const finalLinesMap = linesByDepth.get(finalDepth);
          const lines = finalLinesMap
            ? Array.from(finalLinesMap.values()).sort((a, b) => a.multipv - b.multipv)
            : [];
          resolve(lines);
        }
      };

      this.lineCallbacks.push(cb);
      this.process.stdin.write(`go depth ${targetDepth}\n`);
    });
  }

  dispose() {
    try {
      this.process.stdin.write('quit\n');
      this.process.kill();
    } catch {
      /* ignore kill error */
    }
  }
}

async function processGame(analyzer, name, pgn) {
  console.log(`Analyzing game: ${name}...`);
  const chess = new Chess();
  chess.loadPgn(pgn);

  const history = chess.history({ verbose: true });
  const playChess = new Chess();

  const moves = [];
  const positions = [];

  // Starting position (ply 0)
  const startFen = playChess.fen();
  console.log(`  Analyzing ply 0 / ${history.length}...`);
  const startLines = await analyzer.analyzeFen(startFen, 14);
  positions.push({
    ply: 0,
    fen: startFen,
    depth: startLines[0]?.depth ?? 14,
    nodes: startLines[0]?.nodes ?? 0,
    lines: startLines,
  });

  for (let i = 0; i < history.length; i++) {
    const ply = i + 1;
    const move = history[i];
    const fenBefore = playChess.fen();
    const legalMoveCount = playChess.moves().length;
    const color = playChess.turn();

    const playedUci = `${move.from}${move.to}${move.promotion || ''}`;
    playChess.move(move);
    const fenAfter = playChess.fen();

    moves.push({
      ply,
      san: move.san,
      uci: playedUci,
      color,
      fenBefore,
      fenAfter,
      legalMoveCount,
    });

    console.log(`  Analyzing ply ${ply} / ${history.length} (${move.san})...`);
    let lines;
    if (playChess.isCheckmate()) {
      const matedSide = playChess.turn();
      lines = [
        {
          multipv: 1,
          depth: 0,
          nodes: 0,
          score: { kind: 'mate', value: 0, matedSide },
          pv: [],
        },
      ];
    } else if (playChess.isStalemate() || playChess.isInsufficientMaterial()) {
      lines = [
        {
          multipv: 1,
          depth: 0,
          nodes: 0,
          score: { kind: 'cp', value: 0 },
          pv: [],
        },
      ];
    } else {
      lines = await analyzer.analyzeFen(fenAfter, 14);
    }

    positions.push({
      ply,
      fen: fenAfter,
      depth: lines[0]?.depth ?? 14,
      nodes: lines[0]?.nodes ?? 0,
      lines,
    });
  }

  return {
    name,
    engine: analyzer.engineName,
    depth: 14,
    multipv: 2,
    date: new Date().toISOString(),
    pgn,
    moves,
    positions,
  };
}

async function main() {
  if (!fs.existsSync(stockfishPath)) {
    console.error(`Stockfish not found at ${stockfishPath}`);
    process.exit(1);
  }

  const outDir = path.resolve(__dirname, '../tests/reference/analysis');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const analyzer = new StockfishAnalyzer(stockfishPath);
  await analyzer.init();

  try {
    // 1. Opera Game
    const operaPgn = `1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
    const operaData = await processGame(analyzer, 'Opera Game', operaPgn);
    fs.writeFileSync(path.join(outDir, 'opera-game.json'), JSON.stringify(operaData, null, 2));
    console.log('Saved tests/reference/analysis/opera-game.json');

    // 2. Evergreen Game
    const evergreenPgn = `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`;
    const evergreenData = await processGame(analyzer, 'Evergreen Game', evergreenPgn);
    fs.writeFileSync(path.join(outDir, 'evergreen-game.json'), JSON.stringify(evergreenData, null, 2));
    console.log('Saved tests/reference/analysis/evergreen-game.json');

    // 3. Short Blunder Game
    const blunderPgn = `1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0`;
    const blunderData = await processGame(analyzer, 'Short Blunder Game', blunderPgn);
    fs.writeFileSync(path.join(outDir, 'blunder-game.json'), JSON.stringify(blunderData, null, 2));
    console.log('Saved tests/reference/analysis/blunder-game.json');

    console.log('All fixtures generated successfully!');
  } finally {
    analyzer.dispose();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
