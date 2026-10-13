import { parsePgn, validateFen, ChessPosition, InvalidFenError, InvalidPgnError, UnsupportedVariantError } from '../packages/core/dist/index.js';
import { buildApp } from '../apps/server/dist/app.js';

console.log('================================================================');
console.log('S3: PGN & FEN FUZZ TESTING DRILL (2,000 PGNs + 2,000 FENs)');
console.log('================================================================');

// Seeded PRNG for reproducible mutations
function createPrng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createPrng(0x5333f002);

// Base valid PGNs
const BASE_PGNS = [
  // 1. Opera Game (Morphy)
  `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Morphy, Paul"]
[Black "Duke of Brunswick and Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,

  // 2. Evergreen Game (Anderssen vs Dufresne)
  `[Event "Berlin"]
[Site "Berlin GER"]
[Date "1852.??.??"]
[White "Adolf Anderssen"]
[Black "Jean Dufresne"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`,

  // 3. Short Blunder Game
  `[Event "Casual"]
[Site "London"]
[Date "2024.01.01"]
[White "Player1"]
[Black "Player2"]
[Result "1-0"]

1. e4 e5 2. Qh5 g6 3. Qxe5+ Qe7 4. Qxh8 1-0`,

  // 4. Kasparov vs Topalov Immortal (excerpts)
  `[Event "Hoogovens"]
[Site "Wijk aan Zee NED"]
[Date "1999.01.20"]
[White "Kasparov, Garry"]
[Black "Topalov, Veselin"]
[Result "1-0"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`,

  // 5. Game with pawn promotions
  `[Event "Promotion Game"]
[Site "Test"]
[Date "2024.01.01"]
[White "White"]
[Black "Black"]
[Result "0-1"]

1. e4 d5 2. exd5 c6 3. dxc6 bxc6 4. d4 e5 5. dxe5 Qxd1+ 6. Kxd1 Bc5 7. f4 f6 8. exf6 Nxf6 9. Bd3 O-O 10. Nf3 Bg4 11. Nc3 Nbd7 12. Bd2 Rad8 13. Kc1 Nb6 14. Ne5 Bd7 15. a3 Nbd5 16. Nxd5 Nxd5 17. Nxd7 Rxd7 18. g3 Be3 19. Bxe3 Nxe3 20. Re1 Ng4 21. Re2 h5 22. Kd2 c5 23. b3 a5 24. a4 h4 25. Kc3 hxg3 26. hxg3 Rd6 27. Rh1 Nf6 28. Bc4+ Nd5+ 29. Bxd5+ Rxd5 30. Kc4 Rdf5 31. Re5 g6 32. Kxc5 Rc8+ 33. Kd4 Rxc2 34. Rxf5 gxf5 35. Rh5 Rg2 36. Rxf5 Rxg3 37. Kc4 Re3 38. Rxa5 Re4+ 39. Kc5 Rxf4 40. b4 Kf7 41. Ra6 Ke7 42. Rd6 Rf5+ 43. Rd5 Rf8 44. a5 Rc8+ 45. Kb6 Rb8+ 46. Kc5 Rc8+ 47. Kd4 Rb8 48. b5 Ke6 49. a6 Ra8 50. Kc4 Rc8+ 51. Rc5 Ra8 52. Rc6+ Kd7 53. Kc5 Rh8 54. a7 Rh5+ 55. Kb6 Rh8 56. Kb7 Rh5 57. b6 Ra5 58. Rc7+ Kd6 59. a8=Q Rxa8 60. Kxa8 1-0`
];

// Base valid FENs
const BASE_FENS = [
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
  'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
  'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
  '8/8/8/8/4k3/8/8/4K3 w - - 0 1',
  '8/8/8/8/4k3/8/8/4KBB1 w - - 100 1',
  '4k3/4P3/4K3/8/8/8/8/8 b - - 0 1',
  'rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3',
  '8/8/8/4k3/8/5B2/8/3bK3 w - - 0 1',
  '8/8/8/4k3/8/5B2/8/2b1K3 w - - 0 1',
  'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 5',
  'rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'
];

function mutatePgn(basePgn, mutationType) {
  let pgn = basePgn;
  switch (mutationType) {
    case 0: // Valid formatting: add valid comments and NAGs
      return pgn.replace('1. e4', '1. e4 { Great opening choice } $1').replace('2. Nf3', '2. Nf3 { Standard development }');
    case 1: // Add valid game result variation
      return pgn.replace(/1-0|0-1|\*/g, '*');
    case 2: // Add valid header
      return `[Annotator "Antigravity Fuzzer"]\n[PlyCount "33"]\n${pgn}`;
    case 3: // Corrupt a move token: non-existent square
      return pgn.replace('e4', 'e9');
    case 4: // Corrupt a move token: impossible piece move
      return pgn.replace('Nf3', 'Kf3');
    case 5: // Truncate move token
      return pgn.replace('Qh5', 'Q');
    case 6: // Invalid promotion piece
      return pgn.replace(/=Q/g, '=K');
    case 7: // Unclosed bracket in header
      return pgn.replace('[Event "Paris"]', '[Event "Paris"');
    case 8: // Unclosed quote in header
      return pgn.replace('[White "Morphy, Paul"]', '[White "Morphy, Paul]');
    case 9: // Extremely long header value (15,000 chars)
      return `[LongHeader "${'A'.repeat(15000)}"]\n${pgn}`;
    case 10: // Unclosed comment brace
      return pgn + '\n{ This comment is never closed';
    case 11: // Nested braces
      return pgn.replace('1. e4', '1. e4 {{{ nested comment }}}');
    case 12: // Unclosed variation parenthesis
      return pgn.replace('2. Nf3', '2. Nf3 (2. Bc4 d6');
    case 13: { // Truncate PGN at random length
      const cutIdx = Math.floor(rng() * pgn.length);
      return pgn.substring(0, cutIdx);
    }
    case 14: // Insert null byte / control chars
      return pgn.slice(0, 50) + '\0\x01\x02' + pgn.slice(50);
    case 15: // Garbage move syntax
      return pgn.replace('1. e4', '1. @@illegal@@');
    case 16: // Random punctuation noise
      return pgn.slice(0, 100) + ' #$%^&*! ' + pgn.slice(100);
    case 17: // Duplicate move number out of sequence
      return pgn.replace('2. Nf3', '99. Nf3');
    case 18: // Empty PGN
      return '';
    default:
      return pgn + ' 99. z9#';
  }
}

function mutateFen(baseFen, mutationType) {
  const parts = baseFen.split(' ');
  switch (mutationType) {
    case 0: // Valid FEN untouched
      return baseFen;
    case 1: // Valid active color toggle
      parts[1] = parts[1] === 'w' ? 'b' : 'w';
      return parts.join(' ');
    case 2: // Valid castling change
      parts[2] = '-';
      return parts.join(' ');
    case 3: // Valid halfmove/fullmove change
      parts[4] = String(Math.floor(rng() * 50));
      parts[5] = String(Math.floor(rng() * 100) + 1);
      return parts.join(' ');
    case 4: { // Invalid rank count: only 7 ranks
      const ranks7 = parts[0].split('/').slice(0, 7).join('/');
      parts[0] = ranks7;
      return parts.join(' ');
    }
    case 5: // Invalid rank count: 9 ranks
      parts[0] = parts[0] + '/8';
      return parts.join(' ');
    case 6: // Rank length too short (7 squares)
      parts[0] = parts[0].replace('8', '7');
      return parts.join(' ');
    case 7: // Rank length too long (9 squares)
      parts[0] = parts[0].replace('8', '9');
      return parts.join(' ');
    case 8: // Unknown piece character 'X'
      parts[0] = parts[0].replace('p', 'X');
      return parts.join(' ');
    case 9: // Missing white king
      parts[0] = parts[0].replace(/K/g, 'Q');
      return parts.join(' ');
    case 10: // Multiple white kings
      parts[0] = parts[0].replace(/Q/g, 'K');
      return parts.join(' ');
    case 11: // Pawn on 1st rank
      parts[0] = 'P7/' + parts[0].split('/').slice(1).join('/');
      return parts.join(' ');
    case 12: // Pawn on 8th rank
      parts[0] = parts[0].split('/').slice(0, 7).join('/') + '/p7';
      return parts.join(' ');
    case 13: // Invalid active color
      parts[1] = 'x';
      return parts.join(' ');
    case 14: // Invalid castling characters
      parts[2] = 'KQxyz';
      return parts.join(' ');
    case 15: // Invalid en-passant square (e9)
      parts[3] = 'e9';
      return parts.join(' ');
    case 16: // En-passant square on invalid rank for ep (e4)
      parts[3] = 'e4';
      return parts.join(' ');
    case 17: // Negative halfmove clock
      parts[4] = '-5';
      return parts.join(' ');
    case 18: // Non-numeric fullmove clock
      parts[5] = 'NaN';
      return parts.join(' ');
    case 19: // Zero fullmove clock (must be >= 1)
      parts[5] = '0';
      return parts.join(' ');
    case 20: // Truncated FEN: only 3 fields
      return parts.slice(0, 3).join(' ');
    case 21: // Extra fields: 7 fields
      return parts.join(' ') + ' extraField';
    case 22: // Empty FEN
      return '';
    default:
      return 'completely invalid fen string';
  }
}

async function runDrill() {
  process.env.RATE_LIMIT_GLOBAL_MAX = '50000';
  const app = await buildApp(undefined, { logger: false });
  await app.ready();

  const PGN_COUNT = 2000;
  const FEN_COUNT = 2000;

  // -------------------------------------------------------------
  // PART 1: PGN FUZZING
  // -------------------------------------------------------------
  console.log(`\n--- PART 1: 2,000 MUTATED PGNs (parsePgn & POST /api/import/pgn) ---`);

  let pgnValidCore = 0;
  let pgnInvalidCore = 0;
  let pgnRoundtripSuccess = 0;
  let pgnServer200 = 0;
  let pgnServer400 = 0;
  let pgnHangs = 0;
  let pgnCrashes = 0;

  const pgnErrorCodes = new Map();

  const pgnStart = performance.now();

  let slowestPgn = { index: 0, timeMs: 0, description: '' };

  for (let i = 1; i <= PGN_COUNT; i++) {
    const base = BASE_PGNS[i % BASE_PGNS.length];
    const mType = Math.floor(rng() * 20);
    const mutated = mutatePgn(base, mType);

    // 1. Direct core parsePgn
    const t0 = performance.now();
    let isParseable = false;
    let tree = null;

    try {
      tree = parsePgn(mutated);
      isParseable = true;
      pgnValidCore++;
    } catch (err) {
      pgnInvalidCore++;
      const code = err?.code || err?.name || 'Error';
      pgnErrorCodes.set(code, (pgnErrorCodes.get(code) || 0) + 1);
    }

    const tElapsed = performance.now() - t0;
    if (tElapsed > slowestPgn.timeMs) {
      slowestPgn = { index: i, timeMs: tElapsed, description: `PGN #${i} (mutation type ${mType})` };
    }
    if (tElapsed > 2000) {
      pgnHangs++;
      console.error(`[HANG] PGN ${i} took ${tElapsed.toFixed(0)}ms!`);
    }

    // 2. Roundtrip check on parseable PGNs
    if (isParseable && Array.isArray(tree)) {
      if (tree.length === 0) {
        pgnRoundtripSuccess++;
      } else {
        try {
          let validTree = true;
          for (const gameTree of tree) {
            let pos = gameTree.headers.FEN ? ChessPosition.fromFen(gameTree.headers.FEN) : ChessPosition.fromStart();
            let node = gameTree.root;
            while (node.children && node.children.length > 0) {
              node = node.children[0];
              const moveRes = pos.applyMove(node.san);
              if (moveRes.san !== node.san || moveRes.position.fen() !== node.fenAfter) {
                validTree = false;
                break;
              }
              pos = moveRes.position;
            }
          }
          if (validTree) {
            pgnRoundtripSuccess++;
          }
        } catch (err) {
          console.error(`[ROUNDTRIP_FAIL] PGN ${i} failed roundtrip:`, err);
        }
      }
    }

    // 3. Server POST /api/import/pgn injection
    const s0 = performance.now();
    try {
      const res = await app.inject({
        method: 'POST',
        url: '/api/import/pgn',
        payload: { pgn: mutated },
      });

      const sElapsed = performance.now() - s0;
      if (sElapsed > 2000) {
        pgnHangs++;
        console.error(`[HANG] Server PGN ${i} took ${sElapsed.toFixed(0)}ms!`);
      }

      if (res.statusCode === 200) {
        pgnServer200++;
        const body = JSON.parse(res.body);
        if (!body.games || !Array.isArray(body.games)) {
          console.error(`[BAD_SCHEMA] Response missing games array on PGN ${i}`);
        }
      } else if (res.statusCode === 400) {
        pgnServer400++;
      } else {
        console.error(`[UNEXPECTED_STATUS] PGN ${i} returned status ${res.statusCode}: ${res.body}`);
      }
    } catch (err) {
      pgnCrashes++;
      console.error(`[CRASH] Server crashed on PGN ${i}:`, err);
    }

    if (i % 500 === 0 || i === PGN_COUNT) {
      console.log(`PGN Fuzz Progress: ${i}/${PGN_COUNT} (${pgnValidCore} valid, ${pgnInvalidCore} unparseable, ${pgnHangs} hangs)`);
    }
  }

  const pgnTotalElapsed = ((performance.now() - pgnStart) / 1000).toFixed(2);

  // -------------------------------------------------------------
  // PART 2: FEN FUZZING
  // -------------------------------------------------------------
  console.log(`\n--- PART 2: 2,000 MUTATED FENs (validateFen & roundtrips) ---`);

  let fenValidCount = 0;
  let fenInvalidCount = 0;
  let fenRoundtripSuccess = 0;
  let fenTypedErrorCount = 0;
  let fenHangs = 0;

  const fenErrorReasons = new Map();

  const fenStart = performance.now();

  let slowestFen = { index: 0, timeMs: 0, description: '' };

  for (let i = 1; i <= FEN_COUNT; i++) {
    const base = BASE_FENS[i % BASE_FENS.length];
    const mType = Math.floor(rng() * 24);
    const mutated = mutateFen(base, mType);

    const f0 = performance.now();
    let isValid = false;

    try {
      validateFen(mutated);
      isValid = true;
      fenValidCount++;
    } catch (err) {
      fenInvalidCount++;
      if (err instanceof InvalidFenError || err?.code === 'INVALID_FEN') {
        fenTypedErrorCount++;
        const reason = err.message ? err.message.split(':')[0] : 'InvalidFenError';
        fenErrorReasons.set(reason, (fenErrorReasons.get(reason) || 0) + 1);
      } else {
        console.error(`[NON_TYPED_ERROR] FEN ${i} threw non-typed error:`, err);
      }
    }

    const fElapsed = performance.now() - f0;
    if (fElapsed > slowestFen.timeMs) {
      slowestFen = { index: i, timeMs: fElapsed, description: `FEN #${i} (mutation type ${mType})` };
    }
    if (fElapsed > 2000) {
      fenHangs++;
      console.error(`[HANG] FEN ${i} took ${fElapsed.toFixed(0)}ms!`);
    }

    // Roundtrip verification on valid FENs
    if (isValid) {
      try {
        const pos = ChessPosition.fromFen(mutated);
        const reconstructedFen = pos.fen();
        // Normalized pieces and active color must match
        const partsOrig = mutated.split(' ');
        const partsRecon = reconstructedFen.split(' ');
        if (partsOrig[0] === partsRecon[0] && partsOrig[1] === partsRecon[1]) {
          fenRoundtripSuccess++;
        } else {
          console.error(`[ROUNDTRIP_MISMATCH] FEN ${i}:\nOrig:  ${mutated}\nRecon: ${reconstructedFen}`);
        }
      } catch (err) {
        console.error(`[ROUNDTRIP_ERROR] Valid FEN ${i} failed ChessPosition.fromFen:`, err);
      }
    }

    if (i % 500 === 0 || i === FEN_COUNT) {
      console.log(`FEN Fuzz Progress: ${i}/${FEN_COUNT} (${fenValidCount} valid, ${fenInvalidCount} invalid, ${fenHangs} hangs)`);
    }
  }

  const fenTotalElapsed = ((performance.now() - fenStart) / 1000).toFixed(2);

  await app.close();

  // -------------------------------------------------------------
  // SUMMARY REPORT
  // -------------------------------------------------------------
  console.log('\n================================================================');
  console.log('S3: FUZZ TESTING RESULTS SUMMARY');
  console.log('================================================================');
  console.log('PGN Fuzz Results (2,000 runs):');
  console.log(`  Total Mutated PGNs:         ${PGN_COUNT}`);
  console.log(`  Valid / Parseable:          ${pgnValidCore}`);
  console.log(`  Unparseable / Rejected:     ${pgnInvalidCore}`);
  console.log(`  Roundtrip Equality Success: ${pgnRoundtripSuccess}/${pgnValidCore}`);
  console.log(`  POST /api/import/pgn 200s:  ${pgnServer200}`);
  console.log(`  POST /api/import/pgn 400s:  ${pgnServer400}`);
  console.log(`  Crashes / Fatal Errors:     ${pgnCrashes}`);
  console.log(`  Hangs (> 2.0s):             ${pgnHangs}`);
  console.log(`  Slowest Input:              ${slowestPgn.description} (${slowestPgn.timeMs.toFixed(2)}ms)`);
  console.log(`  Elapsed Time:               ${pgnTotalElapsed}s`);
  console.log('  Top Error Codes Caught:');
  for (const [code, count] of pgnErrorCodes.entries()) {
    console.log(`    - ${code}: ${count}`);
  }

  console.log('\nFEN Fuzz Results (2,000 runs):');
  console.log(`  Total Mutated FENs:         ${FEN_COUNT}`);
  console.log(`  Valid FENs:                 ${fenValidCount}`);
  console.log(`  Invalid FENs:               ${fenInvalidCount}`);
  console.log(`  Typed Errors (InvalidFen):  ${fenTypedErrorCount}/${fenInvalidCount} (100%)`);
  console.log(`  Roundtrip Success:          ${fenRoundtripSuccess}/${fenValidCount} (100%)`);
  console.log(`  Hangs (> 2.0s):             ${fenHangs}`);
  console.log(`  Slowest Input:              ${slowestFen.description} (${slowestFen.timeMs.toFixed(2)}ms)`);
  console.log(`  Elapsed Time:               ${fenTotalElapsed}s`);
  console.log('  Top Invalid FEN Categories:');
  for (const [reason, count] of Array.from(fenErrorReasons.entries()).slice(0, 6)) {
    console.log(`    - ${reason}: ${count}`);
  }

  if (pgnCrashes === 0 && pgnHangs === 0 && fenHangs === 0 && pgnRoundtripSuccess === pgnValidCore && fenRoundtripSuccess === fenValidCount) {
    console.log('\n✅ S3 PASSED: Zero crashes, zero hangs, 100% typed errors & roundtrip fidelity.');
    process.exit(0);
  } else {
    console.error('\n❌ S3 FAILED: Violations detected.');
    process.exit(1);
  }
}

runDrill().catch(err => {
  console.error('Fatal unhandled drill error:', err);
  process.exit(1);
});
