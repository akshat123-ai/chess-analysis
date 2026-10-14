import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import classifyPkg from '../packages/core/dist/classification/classify.js';
const { classifyMove } = classifyPkg;
import rulesPkg from '../packages/core/dist/classification/rules.js';
const { getPieceAt, getMaterialBalance } = rulesPkg;
import posPkg from '../packages/core/dist/position.js';
const { ChessPosition } = posPkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const sfPath = path.resolve(projectRoot, 'engines/stockfish/stockfish.exe');

function isTargetDepth(line, depth) {
  return new RegExp(`\\binfo depth ${depth}\\b`).test(line) && line.includes('multipv');
}

async function runStockfish(fen, depth = 18, multipv = 2) {
  return new Promise((resolve, reject) => {
    const proc = spawn(sfPath);
    let out = '';
    proc.stdout.on('data', d => {
      out += d.toString();
    });

    proc.stdin.write('uci\n');
    proc.stdin.write(`setoption name MultiPV value ${multipv}\n`);
    proc.stdin.write('isready\n');
    proc.stdin.write(`position fen ${fen}\n`);
    proc.stdin.write(`go depth ${depth}\n`);

    const interval = setInterval(() => {
      const depthLines = out.split(/\r?\n/).filter(l => isTargetDepth(l, depth));
      const hasMpv1 = depthLines.some(l => l.includes('multipv 1'));
      const hasMpv2 = depthLines.some(l => l.includes('multipv 2'));
      if (hasMpv1 && (multipv === 1 || hasMpv2)) {
        clearInterval(interval);
        proc.stdin.write('quit\n');
      }
    }, 100);

    proc.on('close', () => {
      resolve(out);
    });

    proc.on('error', reject);
  });
}

function parseUciLines(output, depth, sideToMove = 'w') {
  const lines = output.split(/\r?\n/).filter(l => isTargetDepth(l, depth));
  const results = [];
  for (const line of lines) {
    const mpvMatch = line.match(/\bmultipv (\d+)\b/);
    const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)\b/);
    const pvIdx = line.indexOf(' pv ');
    if (mpvMatch && scoreMatch && pvIdx !== -1) {
      const mpv = parseInt(mpvMatch[1], 10);
      const kind = scoreMatch[1];
      const rawVal = parseInt(scoreMatch[2], 10);
      const val = sideToMove === 'w' ? rawVal : -rawVal;
      const pv = line.slice(pvIdx + 4).trim().split(/\s+/);
      results[mpv - 1] = {
        multipv: mpv,
        depth,
        score: { kind, value: val },
        pv,
        raw: line.trim()
      };
    }
  }
  return results.filter(Boolean);
}

async function getStockfishVersion() {
  return new Promise(resolve => {
    const proc = spawn(sfPath);
    let out = '';
    proc.stdout.on('data', d => out += d.toString());
    proc.stdin.write('uci\n');
    setTimeout(() => {
      proc.stdin.write('quit\n');
      const firstLine = out.split('\n')[0].trim();
      resolve(firstLine);
    }, 500);
  });
}

async function main() {
  const sfVersion = await getStockfishVersion();
  console.log(`========================================================================`);
  console.log(`STOCKFISH VERSION: ${sfVersion}`);
  console.log(`========================================================================\n`);

  // ---------------------------------------------------------------------------
  // 1. GREAT MOVE FIXTURE: 15. d5
  // ---------------------------------------------------------------------------
  console.log(`--- [1/3] GENERATING GREAT MOVE FIXTURE ---`);
  const greatFenBefore = 'r2q1rk1/1p2bppp/p1b2n2/8/2BP4/2N5/PP2QPPP/R1BR2K1 w - - 0 15';
  const greatMoveUci = 'd4d5';
  const greatMoveSan = 'd5';
  const greatPosBefore = ChessPosition.fromFen(greatFenBefore);
  const greatMoveApply = greatPosBefore.applyMove(greatMoveSan);
  const greatFenAfter = greatMoveApply.position.fenStr;
  const greatLegalMoveCount = greatPosBefore.legalMoves().length;

  console.log(`FEN Before: ${greatFenBefore}`);
  console.log(`Move: ${greatMoveSan} (${greatMoveUci})`);
  console.log(`FEN After:  ${greatFenAfter}`);
  console.log(`Evaluating Before (depth 20, multipv 2)...`);
  const greatOutBefore = await runStockfish(greatFenBefore, 20, 2);
  const greatLinesBefore = parseUciLines(greatOutBefore, 20, 'w');

  console.log(`Evaluating After (depth 20, multipv 2)...`);
  const greatOutAfter = await runStockfish(greatFenAfter, 20, 2);
  const greatLinesAfter = parseUciLines(greatOutAfter, 20, 'b');

  const greatBeforeContext = {
    ply: 29,
    fen: greatFenBefore,
    depth: 20,
    lines: greatLinesBefore.map(l => ({ multipv: l.multipv, depth: l.depth, score: l.score, pv: l.pv }))
  };

  const greatAfterContext = {
    ply: 30,
    fen: greatFenAfter,
    depth: 20,
    lines: greatLinesAfter.map(l => ({ multipv: l.multipv, depth: l.depth, score: l.score, pv: l.pv }))
  };

  const greatClassifierInput = {
    fenBefore: greatFenBefore,
    fenAfter: greatFenAfter,
    before: greatBeforeContext,
    after: greatAfterContext,
    playedUci: greatMoveUci,
    color: 'w',
    legalMoveCount: greatLegalMoveCount
  };

  const greatClassifierOutput = classifyMove(greatClassifierInput, 30);

  console.log(`RAW UCI LINES (Before):`);
  greatLinesBefore.forEach(l => console.log(`  ${l.raw}`));
  console.log(`RAW UCI LINES (After):`);
  greatLinesAfter.forEach(l => console.log(`  ${l.raw}`));
  console.log(`CLASSIFIER INPUT:`, JSON.stringify(greatClassifierInput, null, 2));
  console.log(`CLASSIFIER OUTPUT:`, JSON.stringify(greatClassifierOutput, null, 2));
  console.log(`\n`);

  // ---------------------------------------------------------------------------
  // 2. BRILLIANT QUEEN SACRIFICE FIXTURE: 17... Be6!! (Byrne vs Fischer 1956)
  // ---------------------------------------------------------------------------
  console.log(`--- [2/3] GENERATING BRILLIANT QUEEN SACRIFICE FIXTURE ---`);
  const brilliantFenBefore = 'r3r1k1/pp3pbp/1qp3p1/2B5/2BP2b1/Q1n2N2/P4PPP/3R1K1R b - - 3 17';
  const brilliantMoveUci = 'g4e6';
  const brilliantMoveSan = 'Be6';
  const brilliantPosBefore = ChessPosition.fromFen(brilliantFenBefore);
  const brilliantMoveApply = brilliantPosBefore.applyMove(brilliantMoveSan);
  const brilliantFenAfter = brilliantMoveApply.position.fenStr;
  const brilliantLegalMoveCount = brilliantPosBefore.legalMoves().length;

  console.log(`FEN Before: ${brilliantFenBefore}`);
  console.log(`Move: ${brilliantMoveSan} (${brilliantMoveUci})`);
  console.log(`FEN After:  ${brilliantFenAfter}`);
  console.log(`Evaluating Before (depth 18, multipv 2)...`);
  const brilliantOutBefore = await runStockfish(brilliantFenBefore, 18, 2);
  const brilliantLinesBefore = parseUciLines(brilliantOutBefore, 18, 'b');

  console.log(`Evaluating After (depth 18, multipv 2)...`);
  const brilliantOutAfter = await runStockfish(brilliantFenAfter, 18, 2);
  const brilliantLinesAfter = parseUciLines(brilliantOutAfter, 18, 'w');

  const brilliantBeforeContext = {
    ply: 33,
    fen: brilliantFenBefore,
    depth: 18,
    lines: brilliantLinesBefore.map(l => ({ multipv: l.multipv, depth: l.depth, score: l.score, pv: l.pv }))
  };

  const brilliantAfterContext = {
    ply: 34,
    fen: brilliantFenAfter,
    depth: 18,
    lines: brilliantLinesAfter.map(l => ({ multipv: l.multipv, depth: l.depth, score: l.score, pv: l.pv }))
  };

  const brilliantClassifierInput = {
    fenBefore: brilliantFenBefore,
    fenAfter: brilliantFenAfter,
    before: brilliantBeforeContext,
    after: brilliantAfterContext,
    playedUci: brilliantMoveUci,
    color: 'b',
    legalMoveCount: brilliantLegalMoveCount
  };

  const brilliantClassifierOutput = classifyMove(brilliantClassifierInput, 34);

  // Material replay calculation
  console.log(`RAW UCI LINES (Before):`);
  brilliantLinesBefore.forEach(l => console.log(`  ${l.raw}`));
  console.log(`RAW UCI LINES (After):`);
  brilliantLinesAfter.forEach(l => console.log(`  ${l.raw}`));

  console.log(`\n--- MATERIAL REPLAY (BRILLIANT QUEEN SACRIFICE) ---`);
  const initBalBlack = getMaterialBalance(brilliantFenBefore, 'b');
  const initBalWhite = getMaterialBalance(brilliantFenBefore, 'w');
  console.log(`Initial FEN: ${brilliantFenBefore}`);
  console.log(`Initial Material: Black = ${initBalBlack}, White = ${initBalWhite}, Net Mover (Black) = ${initBalBlack - initBalWhite}`);

  const pvAfter = brilliantLinesAfter[0].pv;
  let currPos = ChessPosition.fromFen(brilliantFenAfter);
  console.log(`After Move FEN: ${brilliantFenAfter}`);
  for (let i = 0; i < Math.min(4, pvAfter.length); i++) {
    const uci = pvAfter[i];
    const { position, san } = currPos.applyMove(uci);
    currPos = position;
    const bBal = getMaterialBalance(currPos.fenStr, 'b');
    const wBal = getMaterialBalance(currPos.fenStr, 'w');
    console.log(`  Ply ${i + 1} (${uci} / ${san}): Black = ${bBal}, White = ${wBal}, Net Mover (Black) = ${bBal - wBal}, Change from Initial = ${bBal - initBalBlack}`);
  }

  console.log(`CLASSIFIER INPUT:`, JSON.stringify(brilliantClassifierInput, null, 2));
  console.log(`CLASSIFIER OUTPUT:`, JSON.stringify(brilliantClassifierOutput, null, 2));
  console.log(`\n`);

  // ---------------------------------------------------------------------------
  // 3. NEGATIVE FIXTURE: UNSOUND SACRIFICE THAT LOSES
  // ---------------------------------------------------------------------------
  console.log(`--- [3/3] GENERATING NEGATIVE FIXTURE (SACRIFICE THAT LOSES) ---`);
  const negFenBefore = 'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5';
  const negMoveUci = 'c4f7';
  const negMoveSan = 'Bxf7+';
  const negPosBefore = ChessPosition.fromFen(negFenBefore);
  const negMoveApply = negPosBefore.applyMove(negMoveSan);
  const negFenAfter = negMoveApply.position.fenStr;
  const negLegalMoveCount = negPosBefore.legalMoves().length;

  console.log(`Evaluating Negative Before (depth 18, multipv 2)...`);
  const negOutBefore = await runStockfish(negFenBefore, 18, 2);
  const negLinesBefore = parseUciLines(negOutBefore, 18, 'w');

  console.log(`Evaluating Negative After (depth 18, multipv 2)...`);
  const negOutAfter = await runStockfish(negFenAfter, 18, 2);
  const negLinesAfter = parseUciLines(negOutAfter, 18, 'b');

  const negBeforeContext = {
    ply: 9,
    fen: negFenBefore,
    depth: 18,
    lines: negLinesBefore.map(l => ({ multipv: l.multipv, depth: l.depth, score: l.score, pv: l.pv }))
  };

  const negAfterContext = {
    ply: 10,
    fen: negFenAfter,
    depth: 18,
    lines: negLinesAfter.map(l => ({ multipv: l.multipv, depth: l.depth, score: l.score, pv: l.pv }))
  };

  const negClassifierInput = {
    fenBefore: negFenBefore,
    fenAfter: negFenAfter,
    before: negBeforeContext,
    after: negAfterContext,
    playedUci: negMoveUci,
    color: 'w',
    legalMoveCount: negLegalMoveCount
  };

  const negClassifierOutput = classifyMove(negClassifierInput, 10);
  console.log(`RAW UCI LINES (Negative Before):`);
  negLinesBefore.forEach(l => console.log(`  ${l.raw}`));
  console.log(`RAW UCI LINES (Negative After):`);
  negLinesAfter.forEach(l => console.log(`  ${l.raw}`));
  console.log(`CLASSIFIER INPUT:`, JSON.stringify(negClassifierInput, null, 2));
  console.log(`CLASSIFIER OUTPUT:`, JSON.stringify(negClassifierOutput, null, 2));

  // ---------------------------------------------------------------------------
  // WRITE FIXTURES TO DISK
  // ---------------------------------------------------------------------------
  const greatFixtureJson = {
    name: "Great Move Reference Game",
    engine: sfVersion,
    depth: 20,
    multipv: 2,
    date: new Date().toISOString(),
    pgn: "1. d4 d5 2. c4 dxc4 3. Nf3 Nf6 4. e3 e6 5. Bxc4 c5 6. O-O a6 7. a4 Nc6 8. Qe2 cxd4 9. Rd1 Be7 10. exd4 O-O 11. Nc3 Nb4 12. Bg5 Bd7 13. Ne5 Bc6 14. Nxc6 bxc6 15. d5 1-0",
    moves: [
      {
        ply: 1,
        san: greatMoveSan,
        uci: greatMoveUci,
        color: "w",
        fenBefore: greatFenBefore,
        fenAfter: greatFenAfter,
        legalMoveCount: greatLegalMoveCount
      }
    ],
    positions: [
      greatBeforeContext,
      greatAfterContext
    ]
  };

  const brilliantFixtureJson = {
    name: "Brilliant Queen Sacrifice Reference Game",
    engine: sfVersion,
    depth: 18,
    multipv: 2,
    date: new Date().toISOString(),
    pgn: "1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 0-1",
    moves: [
      {
        ply: 34,
        san: brilliantMoveSan,
        uci: brilliantMoveUci,
        color: "b",
        fenBefore: brilliantFenBefore,
        fenAfter: brilliantFenAfter,
        legalMoveCount: brilliantLegalMoveCount
      }
    ],
    positions: [
      brilliantBeforeContext,
      brilliantAfterContext
    ]
  };

  const negFixtureJson = {
    name: "Unsound Losing Sacrifice Negative Reference Game",
    engine: sfVersion,
    depth: 18,
    multipv: 2,
    date: new Date().toISOString(),
    pgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Nxe4 5. Bxf7+ 0-1",
    moves: [
      {
        ply: 10,
        san: negMoveSan,
        uci: negMoveUci,
        color: "w",
        fenBefore: negFenBefore,
        fenAfter: negFenAfter,
        legalMoveCount: negLegalMoveCount
      }
    ],
    positions: [
      negBeforeContext,
      negAfterContext
    ]
  };

  const analysisDir = path.resolve(projectRoot, 'tests/reference/analysis');
  fs.writeFileSync(path.join(analysisDir, 'great-game.json'), JSON.stringify(greatFixtureJson, null, 2), 'utf8');
  fs.writeFileSync(path.join(analysisDir, 'brilliant-queen-sacrifice.json'), JSON.stringify(brilliantFixtureJson, null, 2), 'utf8');
  fs.writeFileSync(path.join(analysisDir, 'negative-sacrifice.json'), JSON.stringify(negFixtureJson, null, 2), 'utf8');
  console.log(`Saved fixtures to tests/reference/analysis/`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
