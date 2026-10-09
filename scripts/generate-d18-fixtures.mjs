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
    this.process.stdin.write('setoption name Threads value 4\n');
    this.process.stdin.write('setoption name Hash value 64\n');
    await this.waitReady();
  }

  async analyzeFen(fen, targetDepth = 18) {
    const turn = fen.split(' ')[1];
    const isWhiteTurn = turn === 'w';

    this.process.stdin.write('ucinewgame\n');
    this.process.stdin.write('setoption name MultiPV value 2\n');
    this.process.stdin.write(`position fen ${fen}\n`);
    await this.waitReady();

    return new Promise(resolve => {
      const linesByDepth = new Map();

      const cb = line => {
        if (line.startsWith('info ') && line.includes('multipv ') && line.includes('score ')) {
          const tokens = line.split(' ');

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
            if (tokens[i] === 'depth' && i + 1 < tokens.length) {
              depth = parseInt(tokens[i + 1], 10);
            } else if (tokens[i] === 'multipv' && i + 1 < tokens.length) {
              multipv = parseInt(tokens[i + 1], 10);
            } else if (tokens[i] === 'nodes' && i + 1 < tokens.length) {
              nodes = parseInt(tokens[i + 1], 10);
            } else if (tokens[i] === 'score') {
              if (tokens[i + 1] === 'cp' && i + 2 < tokens.length) {
                const rawCp = parseInt(tokens[i + 2], 10);
                cp = isWhiteTurn ? rawCp : -rawCp;
              } else if (tokens[i + 1] === 'mate' && i + 2 < tokens.length) {
                const rawMate = parseInt(tokens[i + 2], 10);
                mate = isWhiteTurn ? rawMate : -rawMate;
              }
            } else if (tokens[i] === 'pv') {
              pv = tokens.slice(i + 1).filter(m => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m));
              break;
            }
          }

          if (depth > 0 && (cp !== undefined || mate !== undefined)) {
            let score;
            if (mate !== undefined) {
              score = {
                kind: 'mate',
                value: mate,
                matedSide: mate > 0 ? 'b' : 'w',
              };
            } else {
              score = {
                kind: 'cp',
                value: cp,
              };
            }

            if (!linesByDepth.has(depth)) {
              linesByDepth.set(depth, new Map());
            }
            linesByDepth.get(depth).set(multipv, {
              multipv,
              depth,
              nodes,
              score,
              pv,
            });
          }
        }

        if (line.startsWith('bestmove ')) {
          this.removeCallback(cb);

          for (let d = targetDepth; d >= 1; d--) {
            if (linesByDepth.has(d)) {
              const depthMap = linesByDepth.get(d);
              if (depthMap.has(1)) {
                const resultLines = [];
                resultLines.push(depthMap.get(1));
                if (depthMap.has(2)) {
                  resultLines.push(depthMap.get(2));
                }
                return resolve(resultLines);
              }
            }
          }

          const highestDepth = Math.max(...Array.from(linesByDepth.keys()), 1);
          const depthMap = linesByDepth.get(highestDepth);
          if (depthMap) {
            resolve(Array.from(depthMap.values()));
          } else {
            resolve([
              {
                multipv: 1,
                depth: 1,
                nodes: 0,
                score: { kind: 'cp', value: 0 },
                pv: [],
              },
            ]);
          }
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
      // ignore
    }
  }
}

function parsePgnSanMoves(pgn) {
  const cleanPgn = pgn.replace(/\{[^}]*\}/g, '').replace(/\$\d+/g, '').replace(/\r?\n/g, ' ');
  const tokens = cleanPgn.split(/\s+/).filter(Boolean);
  const moves = [];

  for (const token of tokens) {
    if (/^\d+\./.test(token)) continue;
    if (['1-0', '0-1', '1/2-1/2', '*'].includes(token)) continue;
    moves.push(token);
  }
  return moves;
}

async function processGame(analyzer, name, pgn, targetDepth = 18) {
  console.log(`Processing ${name} at depth ${targetDepth}...`);
  const chess = new Chess();
  const sans = parsePgnSanMoves(pgn);

  const moves = [];
  const positions = [];

  // Start position (ply 0)
  const startFen = chess.fen();
  console.log(`Analyzing initial position...`);
  const startLines = await analyzer.analyzeFen(startFen, targetDepth);
  positions.push({
    ply: 0,
    fen: startFen,
    depth: startLines[0]?.depth ?? targetDepth,
    nodes: startLines[0]?.nodes ?? 0,
    lines: startLines,
  });

  const playChess = new Chess();

  for (let ply = 1; ply <= sans.length; ply++) {
    const san = sans[ply - 1];
    const fenBefore = playChess.fen();
    const legalMoveCount = playChess.moves().length;

    const moveRes = playChess.move(san);
    if (!moveRes) {
      throw new Error(`Illegal move ${san} at ply ${ply}`);
    }

    const fenAfter = playChess.fen();
    const uci = `${moveRes.from}${moveRes.to}${moveRes.promotion || ''}`;
    const color = moveRes.color;

    moves.push({
      ply,
      san,
      uci,
      color,
      fenBefore,
      fenAfter,
      legalMoveCount,
    });

    console.log(`Analyzing ply ${ply}: ${san} (${uci})...`);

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
      lines = await analyzer.analyzeFen(fenAfter, targetDepth);
    }

    positions.push({
      ply,
      fen: fenAfter,
      depth: lines[0]?.depth ?? targetDepth,
      nodes: lines[0]?.nodes ?? 0,
      lines,
    });
  }

  return {
    name,
    engine: analyzer.engineName,
    depth: targetDepth,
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
    const operaFile = path.join(outDir, 'opera-game-d18.json');
    if (!fs.existsSync(operaFile)) {
      const operaPgn = `1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
      const operaData = await processGame(analyzer, 'Opera Game', operaPgn, 18);
      fs.writeFileSync(operaFile, JSON.stringify(operaData, null, 2));
      console.log('Saved tests/reference/analysis/opera-game-d18.json');
    } else {
      console.log('opera-game-d18.json already exists, skipping.');
    }

    // 2. Evergreen Game
    const evergreenFile = path.join(outDir, 'evergreen-game-d18.json');
    if (!fs.existsSync(evergreenFile)) {
      const evergreenPgn = `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`;
      const evergreenData = await processGame(analyzer, 'Evergreen Game', evergreenPgn, 18);
      fs.writeFileSync(evergreenFile, JSON.stringify(evergreenData, null, 2));
      console.log('Saved tests/reference/analysis/evergreen-game-d18.json');
    } else {
      console.log('evergreen-game-d18.json already exists, skipping.');
    }

    // 3. Short Blunder Game
    const blunderFile = path.join(outDir, 'blunder-game-d18.json');
    if (!fs.existsSync(blunderFile)) {
      const blunderPgn = `1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0`;
      const blunderData = await processGame(analyzer, 'Short Blunder Game', blunderPgn, 18);
      fs.writeFileSync(blunderFile, JSON.stringify(blunderData, null, 2));
      console.log('Saved tests/reference/analysis/blunder-game-d18.json');
    } else {
      console.log('blunder-game-d18.json already exists, skipping.');
    }

    console.log('All depth-18 fixtures generated successfully!');
  } finally {
    analyzer.dispose();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
