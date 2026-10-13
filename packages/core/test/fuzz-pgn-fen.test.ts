import { describe, it, expect } from 'vitest';
import {
  parsePgn,
  validateFen,
  ChessPosition,
  InvalidFenError,
  InvalidPgnError,
  UnsupportedVariantError,
} from '../src/index.js';

// Seeded PRNG for deterministic reproducible mutations
function createPrng(seed: number) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE_PGNS = [
  // 1. Opera Game
  `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Morphy, Paul"]
[Black "Duke of Brunswick and Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,

  // 2. Short Blunder Game
  `[Event "Casual"]
[Site "London"]
[Date "2024.01.01"]
[White "Player1"]
[Black "Player2"]
[Result "1-0"]

1. e4 e5 2. Qh5 g6 3. Qxe5+ Qe7 4. Qxh8 1-0`,

  // 3. Promotion Game
  `[Event "Promotion Game"]
[Site "Test"]
[Date "2024.01.01"]
[White "White"]
[Black "Black"]
[Result "0-1"]

1. e4 d5 2. exd5 c6 3. dxc6 bxc6 4. d4 e5 5. dxe5 Qxd1+ 6. Kxd1 Bc5 7. f4 f6 8. exf6 Nxf6 9. Bd3 O-O 10. Nf3 Bg4 11. Nc3 Nbd7 12. Bd2 Rad8 13. Kc1 Nb6 14. Ne5 Bd7 15. a3 Nbd5 16. Nxd5 Nxd5 17. Nxd7 Rxd7 18. g3 Be3 19. Bxe3 Nxe3 20. Re1 Ng4 21. Re2 h5 22. Kd2 c5 23. b3 a5 24. a4 h4 25. Kc3 hxg3 26. hxg3 Rd6 27. Rh1 Nf6 28. Bc4+ Nd5+ 29. Bxd5+ Rxd5 30. Kc4 Rdf5 31. Re5 g6 32. Kxc5 Rc8+ 33. Kd4 Rxc2 34. Rxf5 gxf5 35. Rh5 Rg2 36. Rxf5 Rxg3 37. Kc4 Re3 38. Rxa5 Re4+ 39. Kc5 Rxf4 40. b4 Kf7 41. Ra6 Ke7 42. Rd6 Rf5+ 43. Rd5 Rf8 44. a5 Rc8+ 45. Kb6 Rb8+ 46. Kc5 Rc8+ 47. Kd4 Rb8 48. b5 Ke6 49. a6 Ra8 50. Kc4 Rc8+ 51. Rc5 Ra8 52. Rc6+ Kd7 53. Kc5 Rh8 54. a7 Rh5+ 55. Kb6 Rh8 56. Kb7 Rh5 57. b6 Ra5 58. Rc7+ Kd6 59. a8=Q Rxa8 60. Kxa8 1-0`
];

const BASE_FENS = [
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
  '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
  'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
  'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
  '8/8/8/8/4k3/8/8/4K3 w - - 0 1',
  '8/8/8/8/4k3/8/8/4KBB1 w - - 100 1',
  '4k3/4P3/4K3/8/8/8/8/8 b - - 0 1'
];

function mutatePgn(basePgn: string, mutationType: number, rng: () => number): string {
  const pgn = basePgn;
  switch (mutationType) {
    case 0:
      return pgn.replace('1. e4', '1. e4 { valid comment } $1');
    case 1:
      return pgn.replace(/1-0|0-1|\*/g, '*');
    case 2:
      return `[Annotator "Vitest Fuzzer"]\n${pgn}`;
    case 3:
      return pgn.replace('e4', 'e9');
    case 4:
      return pgn.replace('Nf3', 'Kf3');
    case 5:
      return pgn.replace('Qh5', 'Q');
    case 6:
      return pgn.replace(/=Q/g, '=K');
    case 7:
      return pgn.replace('[Event "Paris"]', '[Event "Paris"');
    case 8:
      return pgn.replace('[White "Morphy, Paul"]', '[White "Morphy, Paul]');
    case 9:
      return `[LongHeader "${'A'.repeat(8000)}"]\n${pgn}`;
    case 10:
      return pgn + '\n{ unclosed comment';
    case 11:
      return pgn.replace('1. e4', '1. e4 {{{ nested }}}');
    case 12:
      return pgn.replace('2. Nf3', '2. Nf3 (2. Bc4 d6');
    case 13: {
      const cutIdx = Math.floor(rng() * pgn.length);
      return pgn.substring(0, cutIdx);
    }
    case 14:
      return pgn.slice(0, 30) + '\0\x01\x02' + pgn.slice(30);
    case 15:
      return pgn.replace('1. e4', '1. @@illegal@@');
    case 16:
      return pgn.slice(0, 50) + ' #$%^&*! ' + pgn.slice(50);
    case 17:
      return pgn.replace('2. Nf3', '99. Nf3');
    case 18:
      return '';
    default:
      return pgn + ' 99. z9#';
  }
}

function mutateFen(baseFen: string, mutationType: number, rng: () => number): string {
  const parts = baseFen.split(' ');
  switch (mutationType) {
    case 0:
      return baseFen;
    case 1:
      parts[1] = parts[1] === 'w' ? 'b' : 'w';
      return parts.join(' ');
    case 2:
      parts[2] = '-';
      return parts.join(' ');
    case 3:
      parts[4] = String(Math.floor(rng() * 50));
      parts[5] = String(Math.floor(rng() * 100) + 1);
      return parts.join(' ');
    case 4:
      parts[0] = parts[0].split('/').slice(0, 7).join('/');
      return parts.join(' ');
    case 5:
      parts[0] = parts[0] + '/8';
      return parts.join(' ');
    case 6:
      parts[0] = parts[0].replace('8', '7');
      return parts.join(' ');
    case 7:
      parts[0] = parts[0].replace('8', '9');
      return parts.join(' ');
    case 8:
      parts[0] = parts[0].replace('p', 'X');
      return parts.join(' ');
    case 9:
      parts[0] = parts[0].replace(/K/g, 'Q');
      return parts.join(' ');
    case 10:
      parts[0] = parts[0].replace(/Q/g, 'K');
      return parts.join(' ');
    case 11:
      parts[0] = 'P7/' + parts[0].split('/').slice(1).join('/');
      return parts.join(' ');
    case 12:
      parts[0] = parts[0].split('/').slice(0, 7).join('/') + '/p7';
      return parts.join(' ');
    case 13:
      parts[1] = 'x';
      return parts.join(' ');
    case 14:
      parts[2] = 'KQxyz';
      return parts.join(' ');
    case 15:
      parts[3] = 'e9';
      return parts.join(' ');
    case 16:
      parts[3] = 'e4';
      return parts.join(' ');
    case 17:
      parts[4] = '-5';
      return parts.join(' ');
    case 18:
      parts[5] = 'NaN';
      return parts.join(' ');
    case 19:
      parts[5] = '0';
      return parts.join(' ');
    case 20:
      return parts.slice(0, 3).join(' ');
    case 21:
      return parts.join(' ') + ' extraField';
    case 22:
      return '';
    default:
      return 'completely invalid fen string';
  }
}

describe('Seeded Fuzzing Tests (300 PGN + 300 FEN)', () => {
  it('fuzzes 300 mutated PGNs through parsePgn without crashes, hangs, or untyped errors', () => {
    const rng = createPrng(0x5333f002);
    let validCount = 0;
    let invalidCount = 0;
    let roundtripCount = 0;

    for (let i = 1; i <= 300; i++) {
      const base = BASE_PGNS[i % BASE_PGNS.length];
      const mType = Math.floor(rng() * 20);
      const mutated = mutatePgn(base, mType, rng);

      const t0 = performance.now();
      let tree = null;
      let isParseable = false;

      try {
        tree = parsePgn(mutated);
        isParseable = true;
        validCount++;
      } catch (err: unknown) {
        invalidCount++;
        expect(err instanceof InvalidPgnError || err instanceof UnsupportedVariantError || (err as any)?.code === 'INVALID_PGN').toBe(true);
      }

      const elapsed = performance.now() - t0;
      expect(elapsed).toBeLessThan(2000);

      if (isParseable && Array.isArray(tree)) {
        if (tree.length === 0) {
          roundtripCount++;
        } else {
          let treeValid = true;
          for (const gameTree of tree) {
            let pos = gameTree.headers.FEN ? ChessPosition.fromFen(gameTree.headers.FEN) : ChessPosition.fromStart();
            let node = gameTree.root;
            while (node.children && node.children.length > 0) {
              node = node.children[0];
              const moveRes = pos.applyMove(node.san);
              if (moveRes.san !== node.san || moveRes.position.fen() !== node.fenAfter) {
                treeValid = false;
                break;
              }
              pos = moveRes.position;
            }
          }
          if (treeValid) roundtripCount++;
        }
      }
    }

    expect(validCount + invalidCount).toBe(300);
    expect(roundtripCount).toBe(validCount);
  });

  it('fuzzes 300 mutated FENs through validateFen and round-trips valid ones', () => {
    const rng = createPrng(0x5333f002);
    let validCount = 0;
    let invalidCount = 0;
    let roundtripCount = 0;

    for (let i = 1; i <= 300; i++) {
      const base = BASE_FENS[i % BASE_FENS.length];
      const mType = Math.floor(rng() * 24);
      const mutated = mutateFen(base, mType, rng);

      const t0 = performance.now();
      let isValid = false;

      try {
        validateFen(mutated);
        isValid = true;
        validCount++;
      } catch (err: unknown) {
        invalidCount++;
        expect(err instanceof InvalidFenError || (err as any)?.code === 'INVALID_FEN').toBe(true);
      }

      const elapsed = performance.now() - t0;
      expect(elapsed).toBeLessThan(2000);

      if (isValid) {
        const pos = ChessPosition.fromFen(mutated);
        const partsOrig = mutated.split(' ');
        const partsRecon = pos.fen().split(' ');
        if (partsOrig[0] === partsRecon[0] && partsOrig[1] === partsRecon[1]) {
          roundtripCount++;
        }
      }
    }

    expect(validCount + invalidCount).toBe(300);
    expect(roundtripCount).toBe(validCount);
  });
});
