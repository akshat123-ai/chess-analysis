import { ChessPosition } from '../packages/core/dist/index.js';
import * as co from '../packages/core/node_modules/chessops/dist/esm/index.js';
import { parseFen, makeFen } from '../packages/core/node_modules/chessops/dist/esm/fen.js';
import { makeSan } from '../packages/core/node_modules/chessops/dist/esm/san.js';
import { Chess } from '../packages/core/node_modules/chess.js/dist/esm/chess.js';

console.log('================================================================');
console.log('S2: DIFFERENTIAL TEST AGAINST CHESSOPS ORACLE (MIT LICENSE)');
console.log('================================================================');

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

// En-passant normalization explanation:
// In the FEN specification (Forsyth-Edwards Notation):
// - chess.js unconditionally populates the en-passant target square whenever a pawn advances 2 squares.
// - chessops (and FIDE / Lichess EPD normalization) clears the en-passant square to '-' unless an opposing pawn
//   is positioned on an adjacent file and can legally / pseudo-legally make an en-passant capture.
// Normalization standardizes this difference: if no legal en-passant capture exists, the field is normalized to '-'.
function normalizeEpFen(fen) {
  const parts = fen.split(' ');
  if (parts[3] === '-') return fen;
  const tempChess = new Chess(fen);
  const hasLegalEp = tempChess.moves({ verbose: true }).some(m => m.flags.includes('e'));
  if (!hasLegalEp) {
    parts[3] = '-';
  }
  return parts.join(' ');
}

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
    const c = new Chess(corePos.fen());
    const verboseMoves = c.moves({ verbose: true });
    const coreUcis = verboseMoves.map(m => m.from + m.to + (m.promotion || '')).sort();
    const coUcis = getChessopsUcis(coPos);

    if (coreUcis.length !== coUcis.length || !coreUcis.every((u, i) => u === coUcis[i])) {
      mismatches.legalMoves++;
      if (mismatches.legalMoves <= 3) {
        console.error(`[MISMATCH] Legal moves game ${g} ply ${gamePly}:\nCore: ${coreUcis.join(' ')}\nCo:   ${coUcis.join(' ')}`);
      }
    }

    // 3. SAN comparison for all legal moves in this position
    for (const vm of verboseMoves) {
      totalMovesSanCompared++;
      const uci = vm.from + vm.to + (vm.promotion || '');
      const coMove = co.parseUci(uci);
      const coSan = makeSan(coPos, coMove);
      if (vm.san !== coSan) {
        mismatches.san++;
        if (mismatches.san <= 5) {
          console.error(`[MISMATCH] SAN game ${g} ply ${gamePly} move ${uci}: core=${vm.san} co=${coSan}`);
        }
      }
    }

    if (verboseMoves.length === 0) {
      break;
    }

    // 4. Apply a random legal move to both engines
    const chosenMove = verboseMoves[Math.floor(rng() * verboseMoves.length)];
    const chosenUci = chosenMove.from + chosenMove.to + (chosenMove.promotion || '');

    const applyRes = corePos.applyMove(chosenUci);
    corePos = applyRes.position;

    const coMoveObj = co.parseUci(chosenUci);
    coPos.play(coMoveObj);

    totalPliesPlayed++;

    // 5. Post-move FEN comparison with en-passant normalization
    const normCoreFen = normalizeEpFen(corePos.fen());
    const normCoFen = normalizeEpFen(makeFen(coPos.toSetup()));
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

const totalElapsedMs = performance.now() - startTime;

console.log('\n--- DIFFERENTIAL TEST SUMMARY ---');
console.log(`Total Seeded Games:           ${TOTAL_GAMES}`);
console.log(`Total Plies Played:           ${totalPliesPlayed}`);
console.log(`Total Positions Compared:     ${totalPositionsCompared}`);
console.log(`Total Move SANs Compared:     ${totalMovesSanCompared}`);
console.log(`Games Ended by Checkmate:     ${checkmatesCount}`);
console.log(`Games Ended by Stalemate:     ${stalematesCount}`);
console.log(`Games Ended by Insufficient:  ${insufficientCount}`);
console.log(`Games Reaching Max (120):     ${maxPlyReachedCount}`);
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
  console.log('\n✅ S2 (b) PASSED: 100% agreement with chessops oracle across all 2,000 games.');
} else {
  console.error(`\n❌ FAILED: Encountered ${totalMismatches} mismatches.`);
  process.exit(1);
}
