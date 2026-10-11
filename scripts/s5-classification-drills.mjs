import fs from 'fs';
import path from 'path';
import { spawn, execSync } from 'child_process';
import { fileURLToPath } from 'url';
import {
  ChessPosition,
  classifyMove,
  summarizeGame,
  createClassificationConfig,
} from '../packages/core/dist/index.js';
import { UciClient } from '../packages/engine/dist/src/uci.js';

console.log('================================================================');
console.log('S5: CLASSIFICATION INVARIANTS, SYMMETRY & ENGINE PLAYOUT DRILLS');
console.log('================================================================');

const analysisDir = path.resolve('tests/reference/analysis');
const sfPath = path.resolve('engines/stockfish/stockfish.exe');

function getStockfishProcessCount() {
  try {
    const out = execSync('powershell -Command "(Get-Process -Name stockfish -ErrorAction SilentlyContinue).Count"', {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore'],
    }).trim();
    return parseInt(out || '0', 10);
  } catch {
    return 0;
  }
}

// PRNG: Mulberry32
function createPrng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createPrng(0x55554321);

// Helpers for symmetry mirroring
function mirrorFen(fen) {
  const parts = fen.split(' ');
  const rows = parts[0].split('/');
  const mirroredRows = rows.reverse().map((row) => {
    let mirrored = '';
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        mirrored += ch;
      } else if (ch === ch.toUpperCase()) {
        mirrored += ch.toLowerCase();
      } else {
        mirrored += ch.toUpperCase();
      }
    }
    return mirrored;
  });

  const activeColor = parts[1] === 'w' ? 'b' : 'w';
  let castling = '';
  if (parts[2] === '-') {
    castling = '-';
  } else {
    for (const c of parts[2]) {
      if (c === 'K') castling += 'k';
      else if (c === 'Q') castling += 'q';
      else if (c === 'k') castling += 'K';
      else if (c === 'q') castling += 'Q';
    }
    castling = castling.split('').sort().join('') || '-';
  }

  let ep = parts[3];
  if (ep !== '-') {
    const file = ep[0];
    const rank = parseInt(ep[1], 10);
    ep = `${file}${9 - rank}`;
  }

  return `${mirroredRows.join('/')} ${activeColor} ${castling} ${ep} ${parts[4]} ${parts[5]}`;
}

function mirrorUci(uci) {
  if (!uci || uci.length < 4) return uci;
  const fromFile = uci[0];
  const fromRank = 9 - parseInt(uci[1], 10);
  const toFile = uci[2];
  const toRank = 9 - parseInt(uci[3], 10);
  const promo = uci.slice(4);
  return `${fromFile}${fromRank}${toFile}${toRank}${promo}`;
}

function mirrorScore(score) {
  if (!score) return score;
  if (score.kind === 'cp') {
    return { kind: 'cp', value: -score.value, depth: score.depth };
  }
  return {
    kind: 'mate',
    value: -score.value,
    matedSide: score.matedSide ? (score.matedSide === 'w' ? 'b' : 'w') : undefined,
    depth: score.depth,
  };
}

// Quality rank mapping for monotonicity
const QUALITY_RANK = {
  Best: 6,
  Excellent: 5,
  Good: 4,
  Inaccuracy: 3,
  Mistake: 2,
  Blunder: 1,
};

async function runS5() {
  const initialStockfishCount = getStockfishProcessCount();
  console.log(`Initial Stockfish process count: ${initialStockfishCount}`);

  // ===========================================================================
  // (a) SYMMETRY ON ALL 9 GOLDEN FIXTURES (D14, D18, D20)
  // ===========================================================================
  console.log('\n--- (a) SYMMETRY ON ALL GOLDEN FIXTURES (D14, D18, D20) ---');
  const fixtureFiles = [
    'opera-game.json',
    'opera-game-d18.json',
    'opera-game-d20.json',
    'evergreen-game.json',
    'evergreen-game-d18.json',
    'evergreen-game-d20.json',
    'blunder-game.json',
    'blunder-game-d18.json',
    'blunder-game-d20.json',
  ];

  let totalPliesMirrored = 0;
  for (const file of fixtureFiles) {
    const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, file), 'utf8'));
    const origPlies = [];
    const mirroredPlies = [];

    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];

      // Original ply
      const origRes = classifyMove(
        {
          fenBefore: move.fenBefore,
          fenAfter: move.fenAfter,
          before: beforePos,
          after: afterPos,
          playedUci: move.uci,
          color: move.color,
          legalMoveCount: move.legalMoveCount,
        },
        move.ply
      );
      origPlies.push(origRes);

      // Mirrored ply
      const mirroredBefore = {
        fen: mirrorFen(beforePos.fen),
        depth: beforePos.depth,
        lines: (beforePos.lines || []).map((l) => ({
          ...l,
          score: mirrorScore(l.score),
          pv: (l.pv || []).map(mirrorUci),
        })),
      };

      const mirroredAfter = {
        fen: mirrorFen(afterPos.fen),
        depth: afterPos.depth,
        lines: (afterPos.lines || []).map((l) => ({
          ...l,
          score: mirrorScore(l.score),
          pv: (l.pv || []).map(mirrorUci),
        })),
      };

      const mirroredRes = classifyMove(
        {
          fenBefore: mirrorFen(move.fenBefore),
          fenAfter: mirrorFen(move.fenAfter),
          before: mirroredBefore,
          after: mirroredAfter,
          playedUci: mirrorUci(move.uci),
          color: move.color === 'w' ? 'b' : 'w',
          legalMoveCount: move.legalMoveCount,
        },
        move.ply
      );
      mirroredPlies.push(mirroredRes);

      // Assert identical classes, flags, and accuracy
      if (origRes.class !== mirroredRes.class) {
        throw new Error(
          `Symmetry class mismatch in ${file} ply ${move.ply}: orig=${origRes.class}, mirrored=${mirroredRes.class}`
        );
      }
      if (Math.abs(origRes.accuracy - mirroredRes.accuracy) > 1e-4) {
        throw new Error(
          `Symmetry accuracy mismatch in ${file} ply ${move.ply}: orig=${origRes.accuracy}, mirrored=${mirroredRes.accuracy}`
        );
      }
      for (const [k, v] of Object.entries(origRes.flags)) {
        if (v !== mirroredRes.flags[k]) {
          throw new Error(
            `Symmetry flag mismatch in ${file} ply ${move.ply} flag ${k}: orig=${v}, mirrored=${mirroredRes.flags[k]}`
          );
        }
      }
      totalPliesMirrored++;
    }

    const origSummary = summarizeGame(origPlies);
    const mirroredSummary = summarizeGame(mirroredPlies);

    if (Math.abs(origSummary.white.accuracy - mirroredSummary.black.accuracy) > 1e-4) {
      throw new Error(
        `Game accuracy symmetry mismatch: orig white=${origSummary.white.accuracy}, mirrored black=${mirroredSummary.black.accuracy}`
      );
    }
    if (Math.abs(origSummary.black.accuracy - mirroredSummary.white.accuracy) > 1e-4) {
      throw new Error(
        `Game accuracy symmetry mismatch: orig black=${origSummary.black.accuracy}, mirrored white=${mirroredSummary.white.accuracy}`
      );
    }
    console.log(`  ✓ ${file} (${fixture.moves.length} plies): Perfect class, flag, and accuracy symmetry.`);
  }

  console.log(`✅ Part (a) PASSED: Verified 100% symmetry across ${fixtureFiles.length} golden fixtures (${totalPliesMirrored} plies).`);

  // ===========================================================================
  // (b) INVARIANTS OVER ALL FIXTURES AND 30 REAL-ENGINE GAMES AT DEPTH 10
  // ===========================================================================
  console.log('\n--- (b) INVARIANTS OVER ALL FIXTURES AND 30 REAL-ENGINE GAMES AT DEPTH 10 ---');

  function assertInvariants(res, move, beforePos, afterPos, context) {
    // 1. Accuracy within [0, 100]
    if (res.accuracy < 0 || res.accuracy > 100) {
      throw new Error(`[${context}] Accuracy out of bounds: ${res.accuracy}`);
    }

    // 2. Loss never negative
    if (res.winPctLoss < -1e-6) {
      throw new Error(`[${context}] Negative winPctLoss: ${res.winPctLoss}`);
    }

    // 3. No move allowing forced mate against mover is Best, Great, Excellent, Good, or Brilliant
    const allowsForcedMate =
      afterPos.lines?.[0]?.score?.kind === 'mate' &&
      (move.color === 'w'
        ? afterPos.lines[0].score.value < 0 || afterPos.lines[0].score.matedSide === 'w'
        : afterPos.lines[0].score.value > 0 || afterPos.lines[0].score.matedSide === 'b');

    const beforeWasAlreadyMated =
      beforePos.lines?.[0]?.score?.kind === 'mate' &&
      (move.color === 'w'
        ? beforePos.lines[0].score.value < 0 || beforePos.lines[0].score.matedSide === 'w'
        : beforePos.lines[0].score.value > 0 || beforePos.lines[0].score.matedSide === 'b');

    if (allowsForcedMate && !beforeWasAlreadyMated && res.class !== 'Forced') {
      if (['Best', 'Great', 'Excellent', 'Good', 'Brilliant'].includes(res.class)) {
        throw new Error(`[${context}] Move allows forced mate against mover but classified as ${res.class}`);
      }
    }

    // 4. Great never with evalDisagreement
    if (res.flags.evalDisagreement && res.class === 'Great') {
      throw new Error(`[${context}] Great move has evalDisagreement set`);
    }

    // 5. Terminal plies never flagged needsDeeperAnalysis
    const posAfter = ChessPosition.fromFen(move.fenAfter);
    const isTerminal = posAfter.isCheckmate() || posAfter.isStalemate() || posAfter.isInsufficientMaterial();
    if (isTerminal && res.flags.needsDeeperAnalysis) {
      throw new Error(`[${context}] Terminal ply has needsDeeperAnalysis set`);
    }

    // 6. Forced only when legalMoveCount === 1
    if (res.class === 'Forced' && move.legalMoveCount !== 1) {
      throw new Error(`[${context}] Forced move with legalMoveCount=${move.legalMoveCount}`);
    }
  }

  // Check invariants on all golden fixtures
  for (const file of fixtureFiles) {
    const fixture = JSON.parse(fs.readFileSync(path.join(analysisDir, file), 'utf8'));
    for (let i = 0; i < fixture.moves.length; i++) {
      const move = fixture.moves[i];
      const beforePos = fixture.positions[i];
      const afterPos = fixture.positions[i + 1];
      const res = classifyMove(
        {
          fenBefore: move.fenBefore,
          fenAfter: move.fenAfter,
          before: beforePos,
          after: afterPos,
          playedUci: move.uci,
          color: move.color,
          legalMoveCount: move.legalMoveCount,
        },
        move.ply
      );
      assertInvariants(res, move, beforePos, afterPos, `${file} ply ${move.ply}`);
    }
  }
  console.log(`  ✓ Golden fixtures: All 6 core invariants verified.`);

  // Now run 30 real-engine games at depth 10 with multipv 2
  console.log('  Generating and analyzing 30 seeded games with native Stockfish at depth 10 (multipv 2)...');
  const sf = spawn(sfPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });
  let currentResolve = null;
  let currentLines = [];

  const client = new UciClient((cmd) => sf.stdin.write(cmd), {
    onInfo: (info) => {
      if (currentResolve && info.multipv && info.depth) {
        const idx = (info.multipv || 1) - 1;
        currentLines[idx] = {
          multipv: info.multipv,
          depth: info.depth,
          score:
            info.scoreMate !== undefined
              ? { kind: 'mate', value: info.scoreMate }
              : { kind: 'cp', value: info.scoreCp ?? 0 },
          pv: info.pv || [],
        };
      }
    },
    onBestMove: () => {
      if (currentResolve) {
        const resLines = [...currentLines];
        const cb = currentResolve;
        currentResolve = null;
        cb(resLines);
      }
    },
  });

  sf.stdout.on('data', (d) => client.receive(d.toString()));
  client.sendCommand('uci');
  client.sendCommand('setoption name MultiPV value 2');
  client.sendCommand('isready');

  function analyzePosition(fen, depth = 10) {
    return new Promise((resolve) => {
      currentResolve = resolve;
      currentLines = [];
      client.setTurn(fen.includes(' w '));
      client.sendCommand(`position fen ${fen}`);
      client.sendCommand(`go depth ${depth}`);
    });
  }

  const classCounts = {
    Book: 0,
    Best: 0,
    Great: 0,
    Excellent: 0,
    Good: 0,
    Inaccuracy: 0,
    Mistake: 0,
    Blunder: 0,
    Forced: 0,
    Brilliant: 0,
  };

  let totalRandomPlies = 0;
  const surprisingMoves = [];

  for (let g = 0; g < 30; g++) {
    // Generate a random game of 10 to 24 plies
    let pos = ChessPosition.fromStart();
    const gameMoves = [];
    const pliesCount = 10 + Math.floor(rng() * 14);

    for (let p = 0; p < pliesCount; p++) {
      if (pos.isCheckmate() || pos.isStalemate() || pos.isInsufficientMaterial()) break;
      const moves = pos.legalMoves();
      if (moves.length === 0) break;
      const m = moves[Math.floor(rng() * moves.length)];
      const fenBefore = pos.fen();
      const applyRes = pos.applyMove(m);
      pos = applyRes.position;
      const fenAfter = pos.fen();

      gameMoves.push({
        ply: p + 1,
        color: fenBefore.includes(' w ') ? 'w' : 'b',
        uci: `${m.from}${m.to}${m.promotion || ''}`,
        san: applyRes.san,
        fenBefore,
        fenAfter,
        legalMoveCount: moves.length,
      });
    }

    // Analyze each unique position in this game
    const positionsData = [];
    for (let i = 0; i <= gameMoves.length; i++) {
      const fen = i === 0 ? gameMoves[0].fenBefore : gameMoves[i - 1].fenAfter;
      const lines = await analyzePosition(fen, 10);
      positionsData.push({
        fen,
        depth: 10,
        lines,
      });
    }

    // Classify each ply in the game and assert invariants
    const gamePlies = [];
    for (let i = 0; i < gameMoves.length; i++) {
      const move = gameMoves[i];
      const beforePos = positionsData[i];
      const afterPos = positionsData[i + 1];

      const res = classifyMove(
        {
          fenBefore: move.fenBefore,
          fenAfter: move.fenAfter,
          before: beforePos,
          after: afterPos,
          playedUci: move.uci,
          color: move.color,
          legalMoveCount: move.legalMoveCount,
        },
        move.ply
      );

      assertInvariants(res, move, beforePos, afterPos, `RandomGame ${g + 1} ply ${move.ply}`);

      classCounts[res.class] = (classCounts[res.class] || 0) + 1;
      totalRandomPlies++;
      gamePlies.push(res);

      if (res.class === 'Brilliant') {
        surprisingMoves.push({
          game: g + 1,
          ply: move.ply,
          uci: move.uci,
          fenBefore: move.fenBefore,
          loss: res.winPctLoss,
        });
      }
    }

    // Test monotonicity on normal quality moves in this game
    const qualityMoves = gamePlies.filter(
      (p) => !['Forced', 'Book', 'Brilliant', 'Great'].includes(p.class) && QUALITY_RANK[p.class] !== undefined
    );
    for (let j = 0; j < qualityMoves.length - 1; j++) {
      const p1 = qualityMoves[j];
      const p2 = qualityMoves[j + 1];
      // If loss is significantly larger (> 2.0 winPct), rank should not be better
      if (p1.winPctLoss > p2.winPctLoss + 2.0) {
        if (QUALITY_RANK[p1.class] > QUALITY_RANK[p2.class]) {
          throw new Error(
            `Monotonicity violation: ply ${p1.ply} loss ${p1.winPctLoss}% has rank ${p1.class} but ply ${p2.ply} loss ${p2.winPctLoss}% has rank ${p2.class}`
          );
        }
      }
    }
  }

  client.sendCommand('quit');
  sf.kill();
  console.log(`  ✓ 30 random games (${totalRandomPlies} plies) analyzed at depth 10: 100% invariants passed.`);
  console.log(`✅ Part (b) PASSED: All invariants strictly hold across golden fixtures and real-engine games.`);

  // ===========================================================================
  // (c) CONFIG SENSITIVITY: CHANGING THRESHOLDS CHANGES AT LEAST ONE CLASS
  // ===========================================================================
  console.log('\n--- (c) CONFIG SENSITIVITY: THRESHOLD VARIATION TESTS ---');
  const baseFixtures = ['opera-game.json', 'evergreen-game.json', 'blunder-game.json'].map((f) =>
    JSON.parse(fs.readFileSync(path.join(analysisDir, f), 'utf8'))
  );

  function classifyAllFixtures(config) {
    const plies = [];
    for (const fix of baseFixtures) {
      for (let i = 0; i < fix.moves.length; i++) {
        const move = fix.moves[i];
        const beforePos = fix.positions[i];
        const afterPos = fix.positions[i + 1];

        plies.push(
          classifyMove(
            {
              fenBefore: move.fenBefore,
              fenAfter: move.fenAfter,
              before: beforePos,
              after: afterPos,
              playedUci: move.uci,
              color: move.color,
              legalMoveCount: move.legalMoveCount,
            },
            move.ply,
            config
          ).class
        );
      }
    }
    return plies;
  }

  const baseClasses = classifyAllFixtures(createClassificationConfig());

  const thresholdVariations = [
    { name: 'enableEquivalent: false', config: { enableEquivalent: false } },
    { name: 'bestLoss: 0.001 (enableEquivalent: false)', config: { enableEquivalent: false, bestLoss: 0.001 } },
    { name: 'excellentLoss: 0.6', config: { excellentLoss: 0.6 } },
    { name: 'goodLoss: 1.5', config: { goodLoss: 1.5 } },
    { name: 'inaccuracyLoss: 3.0', config: { inaccuracyLoss: 3.0 } },
    { name: 'mistakeLoss: 8.0 (more Blunders)', config: { mistakeLoss: 8.0 } },
    { name: 'mistakeLoss: 20.0 (fewer Blunders)', config: { mistakeLoss: 20.0 } },
    { name: 'enableForced: false', config: { enableForced: false } },
    { name: 'enableGreat: false', config: { enableGreat: false } },
    { name: 'enableDecided: false', config: { enableDecided: false } },
    { name: 'greatDropThreshold: 25.0', config: { greatDropThreshold: 25.0 } },
  ];

  for (const v of thresholdVariations) {
    const varClasses = classifyAllFixtures(createClassificationConfig(v.config));
    let diffCount = 0;
    for (let i = 0; i < baseClasses.length; i++) {
      if (baseClasses[i] !== varClasses[i]) {
        diffCount++;
      }
    }
    console.log(`  ✓ Override ${v.name}: altered ${diffCount} plies across fixtures (asserted > 0).`);
    if (diffCount === 0) {
      throw new Error(`Config sensitivity check failed for ${v.name}: zero plies changed!`);
    }
  }

  console.log(`✅ Part (c) PASSED: All configuration parameters demonstrated live sensitivity.`);

  // ===========================================================================
  // (d) CLASS DISTRIBUTION REPORT OVER 30 RANDOM PLAYOUTS
  // ===========================================================================
  console.log('\n--- (d) CLASS DISTRIBUTION REPORT OVER 30 RANDOM GAMES ---');
  console.log(`Total analyzed plies: ${totalRandomPlies}`);
  console.log('Class Distribution:');
  for (const [cls, count] of Object.entries(classCounts)) {
    const pct = ((count / totalRandomPlies) * 100).toFixed(1);
    console.log(`  - ${cls.padEnd(12)}: ${String(count).padStart(4)} (${pct.padStart(5)}%)`);
  }

  console.log('\nSurprising moves check:');
  if (surprisingMoves.length > 0) {
    console.log(`  Found ${surprisingMoves.length} Brilliant moves in random playouts:`);
    for (const sm of surprisingMoves) {
      console.log(`    * Game ${sm.game} ply ${sm.ply}: move ${sm.uci}, loss ${sm.loss.toFixed(1)}%`);
    }
  } else {
    console.log('  Zero Brilliant moves found in 30 random games (expected in non-human random playouts).');
  }

  const finalStockfishCount = getStockfishProcessCount();
  console.log(`\nFinal Stockfish process count: ${finalStockfishCount} (expected 0)`);
  if (finalStockfishCount !== 0) {
    throw new Error(`Orphan Stockfish processes detected: count=${finalStockfishCount}`);
  }

  console.log('\n================================================================');
  console.log('S5 SUMMARY: ALL CLASSIFICATION INVARIANTS & DRILLS PASSED');
  console.log('================================================================');
  process.exit(0);
}

runS5().catch((err) => {
  console.error('Fatal S5 drill error:', err);
  process.exit(1);
});
