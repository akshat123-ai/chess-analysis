import { ChessPosition } from '../packages/core/dist/index.js';
import * as co from '../packages/core/node_modules/chessops/dist/esm/index.js';
import { parseFen, makeFen } from '../packages/core/node_modules/chessops/dist/esm/fen.js';
import { makeSan } from '../packages/core/node_modules/chessops/dist/esm/san.js';

console.log('================================================================');
console.log('S2: DIFFERENTIAL TEST AGAINST CHESSOPS ORACLE (GPL-3.0-or-later)');
console.log('================================================================');
console.log('Notice: chessops is licensed under GPL-3.0-or-later (Niklas Fiekas).');
console.log('It is strictly a development-only dependency of @chess/core and is NOT shipped in runtime releases.');
console.log('Flagged for project owner review regarding repository license decision.\n');

// PRNG: Mulberry32 for deterministic seeded playouts
function createPrng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createPrng(0xcafe1234);

// Map chessops Fischer-Random dests and roles to standard chess UCI
function getChessopsUcis(p) {
  const ucis = [];
  for (const [from, dests] of p.allDests()) {
    for (const to of dests) {
      if (p.board.king.has(from)) {
        if (from === 4 && to === 0) { ucis.push('e1c1'); continue; }
        if (from === 4 && to === 7) { ucis.push('e1g1'); continue; }
        if (from === 60 && to === 56) { ucis.push('e8c8'); continue; }
        if (from === 60 && to === 63) { ucis.push('e8g8'); continue; }
      }
      if (p.board.pawn.has(from) && (to < 8 || to >= 56)) {
        for (const role of ['queen', 'rook', 'bishop', 'knight']) {
          ucis.push(co.makeUci({ from, to, promotion: role }));
        }
      } else {
        ucis.push(co.makeUci({ from, to }));
      }
    }
  }
  return ucis.sort();
}

// -------------------------------------------------------------
// PART 1: TARGETED EN-PASSANT TESTS
// -------------------------------------------------------------
console.log('--- PART 1: TARGETED EN-PASSANT EDGE CASES ---');
console.log('Demonstrating that chessops already clears en-passant square when no capture is possible:');
{
  // Example 1: En passant available (Black pawn on d4, White e2e4 -> dxe3 is legal)
  const fen1 = 'rnbqkbnr/ppp1pppp/8/8/3p4/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  let p1Core = ChessPosition.fromFen(fen1).applyMove('e2e4').position;
  let p1Co = co.Chess.fromSetup(parseFen(fen1).unwrap()).unwrap();
  p1Co.play(co.parseUci('e2e4'));
  console.log('  1. En passant available:');
  console.log('     Core normalized FEN:    ', p1Core.normalizedFen());
  console.log('     Chessops oracle makeFen:', makeFen(p1Co.toSetup()));
  if (p1Core.normalizedFen() !== makeFen(p1Co.toSetup()) || !p1Core.normalizedFen().includes('e3')) {
    throw new Error('Targeted test 1 failed');
  }

  // Example 2: Capturing pawn pinned along a file (King on d8, Rook on d1, pawn on d4, White plays e4)
  const fen2 = '3k4/8/8/8/3p4/8/4P3/3RK3 w - - 0 1';
  let p2Core = ChessPosition.fromFen(fen2).applyMove('e2e4').position;
  let p2Co = co.Chess.fromSetup(parseFen(fen2).unwrap()).unwrap();
  p2Co.play(co.parseUci('e2e4'));
  console.log('  2. Capturing pawn pinned along file:');
  console.log('     Core normalized FEN:    ', p2Core.normalizedFen());
  console.log('     Chessops oracle makeFen:', makeFen(p2Co.toSetup()));
  if (p2Core.normalizedFen() !== makeFen(p2Co.toSetup()) || !p2Core.normalizedFen().includes(' - ')) {
    throw new Error('Targeted test 2 failed');
  }

  // Example 3: En passant exposing king along rank (White King a5, pawn e5, Black pawn f7, Rook h5. f7f5)
  const fen3 = '4k3/5p2/8/K3P2r/8/8/8/8 b - - 0 1';
  let p3Core = ChessPosition.fromFen(fen3).applyMove('f7f5').position;
  let p3Co = co.Chess.fromSetup(parseFen(fen3).unwrap()).unwrap();
  p3Co.play(co.parseUci('f7f5'));
  console.log('  3. En passant exposing king along rank:');
  console.log('     Core normalized FEN:    ', p3Core.normalizedFen());
  console.log('     Chessops oracle makeFen:', makeFen(p3Co.toSetup()));
  if (p3Core.normalizedFen() !== makeFen(p3Co.toSetup()) || !p3Core.normalizedFen().includes(' - ')) {
    throw new Error('Targeted test 3 failed');
  }

  // Example 4: Double-step with no adjacent enemy pawn (White e2e4 from starting position)
  let p4Core = ChessPosition.fromStart().applyMove('e2e4').position;
  let p4Co = co.Chess.fromSetup(parseFen(ChessPosition.fromStart().fen()).unwrap()).unwrap();
  p4Co.play(co.parseUci('e2e4'));
  console.log('  4. Double-step with no adjacent pawn:');
  console.log('     Core normalized FEN:    ', p4Core.normalizedFen());
  console.log('     Chessops oracle makeFen:', makeFen(p4Co.toSetup()));
  if (p4Core.normalizedFen() !== makeFen(p4Co.toSetup()) || !p4Core.normalizedFen().includes(' - ')) {
    throw new Error('Targeted test 4 failed');
  }
}
console.log('  ✓ All 4 targeted en-passant cases verified.\n');

// -------------------------------------------------------------
// PART 2: 2,000 SEEDED RANDOM PLAYOUTS
// -------------------------------------------------------------
console.log('--- PART 2: 2,000 SEEDED RANDOM PLAYOUTS ---');
const TOTAL_GAMES = 2000;
const MAX_PLIES = 120;

let totalPositionsCompared = 0;
let totalMovesSanCompared = 0;
let totalPliesPlayed = 0;

let checkmatesCount = 0;
let stalematesCount = 0;
let insufficientCount = 0;
let maxPlyReachedCount = 0;

const mismatches = {
  legalMoves: 0,
  postMoveFen: 0,
  checkmate: 0,
  stalemate: 0,
  insufficient: 0,
  san: 0,
};

const startTime = performance.now();

for (let g = 1; g <= TOTAL_GAMES; g++) {
  let corePos = ChessPosition.fromStart();
  let coSetup = parseFen(corePos.fen()).unwrap();
  let coPos = co.Chess.fromSetup(coSetup).unwrap();

  let gamePly = 0;

  for (; gamePly < MAX_PLIES; gamePly++) {
    totalPositionsCompared++;

    // 1. Terminal states comparison
    const coreMate = corePos.isCheckmate();
    const coMate = coPos.isCheckmate();
    if (coreMate !== coMate) {
      mismatches.checkmate++;
      console.error(`[MISMATCH] Checkmate game ${g} ply ${gamePly}: core=${coreMate} co=${coMate} fen=${corePos.fen()}`);
    }

    const coreStale = corePos.isStalemate();
    const coStale = coPos.isStalemate();
    if (coreStale !== coStale) {
      mismatches.stalemate++;
      console.error(`[MISMATCH] Stalemate game ${g} ply ${gamePly}: core=${coreStale} co=${coStale} fen=${corePos.fen()}`);
    }

    const coreInsuff = corePos.isInsufficientMaterial();
    const coInsuff = coPos.isInsufficientMaterial();
    if (coreInsuff !== coInsuff) {
      mismatches.insufficient++;
      console.error(`[MISMATCH] Insufficient material game ${g} ply ${gamePly}: core=${coreInsuff} co=${coInsuff} fen=${corePos.fen()}`);
    }

    if (coreMate) {
      checkmatesCount++;
      break;
    }
    if (coreStale) {
      stalematesCount++;
      break;
    }
    if (coreInsuff) {
      insufficientCount++;
      break;
    }

    // 2. Legal moves comparison (as UCI)
    const coreUcis = corePos.legalMovesUci();
    const coUcis = getChessopsUcis(coPos);

    if (coreUcis.length !== coUcis.length || !coreUcis.every((u, i) => u === coUcis[i])) {
      mismatches.legalMoves++;
      if (mismatches.legalMoves <= 3) {
        console.error(`[MISMATCH] Legal moves game ${g} ply ${gamePly}:\nCore: ${coreUcis.join(' ')}\nCo:   ${coUcis.join(' ')}`);
      }
    }

    // 3. SAN comparison for all legal moves in this position
    for (const uci of coreUcis) {
      totalMovesSanCompared++;
      const coreSan = corePos.applyMove(uci).san;
      const coMove = co.parseUci(uci);
      const coSan = makeSan(coPos, coMove);
      if (coreSan !== coSan) {
        mismatches.san++;
        if (mismatches.san <= 5) {
          console.error(`[MISMATCH] SAN game ${g} ply ${gamePly} move ${uci}: core=${coreSan} co=${coSan}`);
        }
      }
    }

    if (coreUcis.length === 0) {
      break;
    }

    // 4. Apply a random legal move to both engines
    const chosenUci = coreUcis[Math.floor(rng() * coreUcis.length)];
    const applyRes = corePos.applyMove(chosenUci);
    corePos = applyRes.position;

    const coMoveObj = co.parseUci(chosenUci);
    coPos.play(coMoveObj);

    totalPliesPlayed++;

    // 5. Post-move FEN comparison (normalized by core, cleared automatically by chessops)
    const normCoreFen = corePos.normalizedFen();
    const normCoFen = makeFen(coPos.toSetup());
    if (normCoreFen !== normCoFen) {
      mismatches.postMoveFen++;
      if (mismatches.postMoveFen <= 5) {
        console.error(`[MISMATCH] Post-move FEN game ${g} ply ${gamePly + 1}:\nCore: ${normCoreFen}\nCo:   ${normCoFen}`);
      }
    }
  }

  if (gamePly === MAX_PLIES) {
    maxPlyReachedCount++;
  }

  if (g % 500 === 0 || g === TOTAL_GAMES) {
    const elapsed = ((performance.now() - startTime) / 1000).toFixed(1);
    console.log(`Progress: ${g}/${TOTAL_GAMES} games (${totalPositionsCompared} positions, ${totalMovesSanCompared} SANs compared, ${elapsed}s elapsed)`);
  }
}

// -------------------------------------------------------------
// PART 3: 200 SEEDED ENDGAME POSITIONS PLAYOUTS
// -------------------------------------------------------------
console.log('\n--- PART 3: 200 SEEDED ENDGAME POSITIONS PLAYOUTS ---');
const endgameRng = createPrng(0x12345678);
const pieceConfigs = [
  { name: 'K vs K', white: [], black: [] },
  { name: 'K+B vs K', white: ['B'], black: [] },
  { name: 'K+N vs K', white: ['N'], black: [] },
  { name: 'K+B vs K+B same-colour', white: ['B'], black: ['B'], bishopSameColor: true },
  { name: 'K+B vs K+B opp-colour', white: ['B'], black: ['B'], bishopSameColor: false },
  { name: 'K+N vs K+N', white: ['N'], black: ['N'] },
  { name: 'K+B vs K+N', white: ['B'], black: ['N'] },
  { name: 'K+P vs K', white: ['P'], black: [] },
  { name: 'K+R vs K+P', white: ['R'], black: ['p'] },
  { name: 'K+Q vs K+R', white: ['Q'], black: ['r'] },
];

function squareToCoord(sq) {
  return { fileIdx: sq % 8, rankIdx: Math.floor(sq / 8) };
}

function generateValidPosition(config) {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const occupied = new Map();
    const wk = Math.floor(endgameRng() * 64);
    occupied.set(wk, 'K');

    const bk = Math.floor(endgameRng() * 64);
    const wkC = squareToCoord(wk);
    const bkC = squareToCoord(bk);
    if (Math.abs(wkC.fileIdx - bkC.fileIdx) <= 1 && Math.abs(wkC.rankIdx - bkC.rankIdx) <= 1) {
      continue;
    }
    occupied.set(bk, 'k');

    let validPieces = true;
    for (const p of config.white) {
      let placed = false;
      for (let tries = 0; tries < 50; tries++) {
        const sq = Math.floor(endgameRng() * 64);
        if (occupied.has(sq)) continue;
        const sqC = squareToCoord(sq);
        if (p === 'P' && (sqC.rankIdx === 0 || sqC.rankIdx === 7)) continue;
        occupied.set(sq, p.toUpperCase());
        placed = true;
        break;
      }
      if (!placed) { validPieces = false; break; }
    }
    if (!validPieces) continue;

    for (const p of config.black) {
      let placed = false;
      for (let tries = 0; tries < 50; tries++) {
        const sq = Math.floor(endgameRng() * 64);
        if (occupied.has(sq)) continue;
        const sqC = squareToCoord(sq);
        if ((p === 'P' || p === 'p') && (sqC.rankIdx === 0 || sqC.rankIdx === 7)) continue;
        if ((p === 'B' || p === 'b') && config.bishopSameColor !== undefined) {
          let wbSq = -1;
          for (const [s, piece] of occupied) {
            if (piece === 'B') wbSq = s;
          }
          if (wbSq !== -1) {
            const wbColor = (Math.floor(wbSq / 8) + (wbSq % 8)) % 2;
            const sqColor = (sqC.rankIdx + sqC.fileIdx) % 2;
            if (config.bishopSameColor && wbColor !== sqColor) continue;
            if (!config.bishopSameColor && wbColor === sqColor) continue;
          }
        }
        occupied.set(sq, p.toLowerCase());
        placed = true;
        break;
      }
      if (!validPieces) continue;
    }
    if (!validPieces) continue;

    const ranks = [];
    for (let r = 7; r >= 0; r--) {
      let empty = 0;
      let row = '';
      for (let f = 0; f < 8; f++) {
        const sq = r * 8 + f;
        if (occupied.has(sq)) {
          if (empty > 0) { row += empty; empty = 0; }
          row += occupied.get(sq);
        } else {
          empty++;
        }
      }
      if (empty > 0) row += empty;
      ranks.push(row);
    }
    const boardStr = ranks.join('/');
    const turn = endgameRng() < 0.5 ? 'w' : 'b';
    const fen = `${boardStr} ${turn} - - 0 1`;

    try {
      const coSetup = parseFen(fen).unwrap();
      co.Chess.fromSetup(coSetup).unwrap();
      ChessPosition.fromFen(fen);
      return fen;
    } catch {
      continue;
    }
  }
  throw new Error('Failed to generate position');
}

const endgameTerminalCounts = {
  checkmate: 0,
  stalemate: 0,
  insufficient: 0,
  maxPliesReached: 0,
};

for (let i = 0; i < 200; i++) {
  const cfg = pieceConfigs[i % pieceConfigs.length];
  const startFen = generateValidPosition(cfg);
  let corePos = ChessPosition.fromFen(startFen);
  const coSetup = parseFen(startFen).unwrap();
  const coPos = co.Chess.fromSetup(coSetup).unwrap();

  let ended = false;
  for (let ply = 0; ply < 60; ply++) {
    totalPositionsCompared++;

    if (corePos.isCheckmate() !== coPos.isCheckmate()) mismatches.checkmate++;
    if (corePos.isStalemate() !== coPos.isStalemate()) mismatches.stalemate++;
    if (corePos.isInsufficientMaterial() !== coPos.isInsufficientMaterial()) mismatches.insufficient++;

    if (corePos.isCheckmate()) {
      endgameTerminalCounts.checkmate++;
      checkmatesCount++;
      ended = true;
      break;
    }
    if (corePos.isStalemate()) {
      endgameTerminalCounts.stalemate++;
      stalematesCount++;
      ended = true;
      break;
    }
    if (corePos.isInsufficientMaterial()) {
      endgameTerminalCounts.insufficient++;
      insufficientCount++;
      ended = true;
      break;
    }

    const coreUcis = corePos.legalMovesUci();
    const coUcis = getChessopsUcis(coPos);
    if (coreUcis.length !== coUcis.length || !coreUcis.every((u, idx) => u === coUcis[idx])) {
      mismatches.legalMoves++;
    }

    if (coreUcis.length === 0) break;

    for (const u of coreUcis) {
      totalMovesSanCompared++;
      const coreSan = corePos.applyMove(u).san;
      const coSan = makeSan(coPos, co.parseUci(u));
      if (coreSan !== coSan) mismatches.san++;
    }

    const chosenUci = coreUcis[Math.floor(endgameRng() * coreUcis.length)];
    corePos = corePos.applyMove(chosenUci).position;
    coPos.play(co.parseUci(chosenUci));

    const coreFen = corePos.normalizedFen();
    const coFen = makeFen(coPos.toSetup());
    if (coreFen !== coFen) mismatches.postMoveFen++;
  }

  if (!ended) {
    endgameTerminalCounts.maxPliesReached++;
  }
}

console.log('Endgame Terminal Verdicts (200 games):', endgameTerminalCounts);

const totalElapsedMs = performance.now() - startTime;

console.log('\n--- DIFFERENTIAL TEST SUMMARY ---');
console.log(`Total Random Games:           ${TOTAL_GAMES}`);
console.log(`Total Endgame Games:          200`);
console.log(`Total Positions Compared:     ${totalPositionsCompared}`);
console.log(`Total Move SANs Compared:     ${totalMovesSanCompared}`);
console.log(`Games Ended by Checkmate:     ${checkmatesCount}`);
console.log(`Games Ended by Stalemate:     ${stalematesCount}`);
console.log(`Games Ended by Insufficient:  ${insufficientCount}`);
console.log(`Random Games Reaching Max:    ${maxPlyReachedCount}`);
console.log(`Endgame Games Reaching Max:   ${endgameTerminalCounts.maxPliesReached}`);
console.log(`Elapsed Time:                 ${(totalElapsedMs / 1000).toFixed(2)}s`);
console.log('\nMismatch Counts:');
console.log(`  Legal Move Sets (UCI):      ${mismatches.legalMoves}`);
console.log(`  Post-Move FENs (normalized): ${mismatches.postMoveFen}`);
console.log(`  Checkmate Detection:        ${mismatches.checkmate}`);
console.log(`  Stalemate Detection:        ${mismatches.stalemate}`);
console.log(`  Insufficient Material:      ${mismatches.insufficient}`);
console.log(`  SAN Format:                 ${mismatches.san}`);

const totalMismatches = Object.values(mismatches).reduce((a, b) => a + b, 0);
if (totalMismatches === 0) {
  console.log('\n✅ S2 (b) PASSED: 100% agreement with chessops oracle across all 2,200 games.');
} else {
  console.error(`\n❌ FAILED: Encountered ${totalMismatches} mismatches.`);
  process.exit(1);
}
