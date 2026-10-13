import { test, expect } from 'vitest';
import { Chess } from 'chess.js';
import * as co from 'chessops';
import { parseFen, makeFen } from 'chessops/fen';
import { makeSan } from 'chessops/san';
import { ChessPosition } from '../src/position.js';

// License record:
// chessops is licensed under GPL-3.0-or-later (Niklas Fiekas).
// It is strictly a devDependency of @chess/core used as an offline differential testing oracle.

function createPrng(seed: number) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeEpFen(fen: string): string {
  const parts = fen.split(' ');
  if (parts[3] === '-') return fen;
  const tempChess = new Chess(fen);
  const hasLegalEp = tempChess.moves({ verbose: true }).some(m => m.flags.includes('e'));
  if (!hasLegalEp) {
    parts[3] = '-';
  }
  return parts.join(' ');
}

function getChessopsUcis(p: co.Chess): string[] {
  const ucis: string[] = [];
  for (const [from, dests] of p.allDests()) {
    for (const to of dests) {
      if (p.board.king.has(from)) {
        if (from === 4 && to === 0) { ucis.push('e1c1'); continue; }
        if (from === 4 && to === 7) { ucis.push('e1g1'); continue; }
        if (from === 60 && to === 56) { ucis.push('e8c8'); continue; }
        if (from === 60 && to === 63) { ucis.push('e8g8'); continue; }
      }
      if (p.board.pawn.has(from) && (to < 8 || to >= 56)) {
        for (const role of ['queen', 'rook', 'bishop', 'knight'] as const) {
          ucis.push(co.makeUci({ from, to, promotion: role }));
        }
      } else {
        ucis.push(co.makeUci({ from, to }));
      }
    }
  }
  return ucis.sort();
}

test('Differential rules test against chessops oracle (100 seeded playouts)', { timeout: 25000 }, () => {
  const TOTAL_GAMES = 100;
  const MAX_PLIES = 120;
  const rng = createPrng(0xcafe1234);

  let positionsCompared = 0;
  let sanCompared = 0;
  let mismatches = 0;
  const mismatchDetails: string[] = [];

  for (let g = 1; g <= TOTAL_GAMES; g++) {
    let corePos = ChessPosition.fromStart();
    const coSetup = parseFen(corePos.fen()).unwrap();
    const coPos = co.Chess.fromSetup(coSetup).unwrap();

    for (let ply = 0; ply < MAX_PLIES; ply++) {
      positionsCompared++;

      // 1. Terminal states
      if (corePos.isCheckmate() !== coPos.isCheckmate()) {
        mismatches++;
        mismatchDetails.push(`Game ${g} ply ${ply} checkmate: core=${corePos.isCheckmate()}, co=${coPos.isCheckmate()}`);
      }
      if (corePos.isStalemate() !== coPos.isStalemate()) {
        mismatches++;
        mismatchDetails.push(`Game ${g} ply ${ply} stalemate: core=${corePos.isStalemate()}, co=${coPos.isStalemate()}`);
      }
      if (corePos.isInsufficientMaterial() !== coPos.isInsufficientMaterial()) {
        mismatches++;
        mismatchDetails.push(`Game ${g} ply ${ply} insuff: core=${corePos.isInsufficientMaterial()}, co=${coPos.isInsufficientMaterial()}`);
      }

      if (corePos.isCheckmate() || corePos.isStalemate() || corePos.isInsufficientMaterial()) {
        break;
      }

      // 2. Legal UCI moves
      const c = new Chess(corePos.fen());
      const verboseMoves = c.moves({ verbose: true });
      const coreUcis = verboseMoves.map(m => m.from + m.to + (m.promotion || '')).sort();
      const coUcis = getChessopsUcis(coPos);

      if (coreUcis.length !== coUcis.length || !coreUcis.every((u, i) => u === coUcis[i])) {
        mismatches++;
        mismatchDetails.push(`Game ${g} ply ${ply} UCI moves mismatch`);
      }

      // 3. SAN for all legal moves
      for (const vm of verboseMoves) {
        sanCompared++;
        const uci = vm.from + vm.to + (vm.promotion || '');
        const coMove = co.parseUci(uci);
        if (!coMove) {
          throw new Error(`Failed to parse UCI: ${uci}`);
        }
        const coSan = makeSan(coPos, coMove);
        if (vm.san !== coSan) {
          mismatches++;
          mismatchDetails.push(`Game ${g} ply ${ply} move ${uci} SAN: core=${vm.san}, co=${coSan}`);
        }
      }

      if (verboseMoves.length === 0) break;

      // 4. Apply random move
      const chosen = verboseMoves[Math.floor(rng() * verboseMoves.length)];
      const chosenUci = chosen.from + chosen.to + (chosen.promotion || '');

      corePos = corePos.applyMove(chosenUci).position;
      const coMoveObj = co.parseUci(chosenUci)!;
      coPos.play(coMoveObj);

      // 5. Post-move FEN normalized
      const normCoreFen = normalizeEpFen(corePos.fen());
      const normCoFen = normalizeEpFen(makeFen(coPos.toSetup()));
      if (normCoreFen !== normCoFen) {
        mismatches++;
        mismatchDetails.push(`Game ${g} ply ${ply + 1} FEN mismatch: core=${normCoreFen}, co=${normCoFen}`);
      }
    }
  }

  expect(mismatchDetails).toEqual([]);
  expect(mismatches).toBe(0);
  expect(positionsCompared).toBeGreaterThan(3000);
  expect(sanCompared).toBeGreaterThan(50000);
});
