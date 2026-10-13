import { test, expect } from 'vitest';
import * as co from 'chessops';
import { parseFen, makeFen } from 'chessops/fen';
import { makeSan } from 'chessops/san';
import { ChessPosition } from '../src/position.js';

// License record:
// chessops is licensed under GPL-3.0-or-later (Niklas Fiekas).
// It is strictly a devDependency of @chess/core used as an offline differential testing oracle.
// It is NOT shipped in runtime production builds. Flagged for repository owner project license review.

function createPrng(seed: number) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Map chessops Fischer-Random dests and roles to standard chess UCI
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

test('Targeted en-passant tests against chessops oracle', () => {
  // Example demonstrating that chessops already clears the en-passant square when no capture is possible:
  // White e2e4 from start: chessops makeFen produces '... b KQkq - 0 1' (no ep square).
  // When an enemy pawn is on d4, chessops makeFen produces '... b KQkq e3 0 1' (ep square e3 retained).

  // 1. En passant available: Black pawn on d4, White plays e2e4 -> Black can capture dxe3
  {
    const startFen = 'rnbqkbnr/ppp1pppp/8/8/3p4/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    let corePos = ChessPosition.fromFen(startFen);
    const coPos = co.Chess.fromSetup(parseFen(startFen).unwrap()).unwrap();

    corePos = corePos.applyMove('e2e4').position;
    coPos.play(co.parseUci('e2e4')!);

    const coreUcis = corePos.legalMovesUci();
    const coUcis = getChessopsUcis(coPos);

    expect(coreUcis).toContain('d4e3');
    expect(coUcis).toContain('d4e3');
    expect(coreUcis).toEqual(coUcis);
    expect(corePos.normalizedFen()).toContain('e3');
    expect(corePos.normalizedFen()).toBe(makeFen(coPos.toSetup()));
  }

  // 2. En passant unavailable because the capturing pawn is pinned along a file
  // Black King on d8, White Rook on d1, Black pawn on d4 pinned to King. White plays e2e4.
  {
    const pinFen = '3k4/8/8/8/3p4/8/4P3/3RK3 w - - 0 1';
    let corePos = ChessPosition.fromFen(pinFen);
    const coPos = co.Chess.fromSetup(parseFen(pinFen).unwrap()).unwrap();

    corePos = corePos.applyMove('e2e4').position;
    coPos.play(co.parseUci('e2e4')!);

    const coreUcis = corePos.legalMovesUci();
    const coUcis = getChessopsUcis(coPos);

    expect(coreUcis).not.toContain('d4e3');
    expect(coUcis).not.toContain('d4e3');
    expect(coreUcis).toEqual(coUcis);
    expect(corePos.normalizedFen()).toContain(' - ');
    expect(corePos.normalizedFen()).toBe(makeFen(coPos.toSetup()));
  }

  // 3. En passant that would expose the king along a rank
  // White King on a5, Black King on e8, White pawn on e5, Black Rook on h5. Black plays f7f5.
  // Capturing exf6 would remove both e5 and f5 from rank 5, exposing a5 King to check from h5 Rook.
  {
    const rankPinFen = '4k3/5p2/8/K3P2r/8/8/8/8 b - - 0 1';
    let corePos = ChessPosition.fromFen(rankPinFen);
    const coPos = co.Chess.fromSetup(parseFen(rankPinFen).unwrap()).unwrap();

    corePos = corePos.applyMove('f7f5').position;
    coPos.play(co.parseUci('f7f5')!);

    const coreUcis = corePos.legalMovesUci();
    const coUcis = getChessopsUcis(coPos);

    expect(coreUcis).not.toContain('e5f6');
    expect(coUcis).not.toContain('e5f6');
    expect(coreUcis).toEqual(coUcis);
    expect(corePos.normalizedFen()).toContain(' - ');
    expect(corePos.normalizedFen()).toBe(makeFen(coPos.toSetup()));
  }

  // 4. Double-step with no adjacent enemy pawn: starting position e2e4
  {
    let corePos = ChessPosition.fromStart();
    const coPos = co.Chess.fromSetup(parseFen(corePos.fen()).unwrap()).unwrap();

    corePos = corePos.applyMove('e2e4').position;
    coPos.play(co.parseUci('e2e4')!);

    const coreUcis = corePos.legalMovesUci();
    const coUcis = getChessopsUcis(coPos);

    expect(coreUcis).toEqual(coUcis);
    expect(corePos.normalizedFen()).toContain(' - ');
    expect(corePos.normalizedFen()).toBe(makeFen(coPos.toSetup()));
  }
});

test('Differential rules test against chessops oracle (100 seeded playouts)', { timeout: 60000 }, () => {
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

      // 2. Legal UCI moves from core method vs chessops allDests oracle
      const coreMoves = corePos.legalMovesVerbose();
      const coreUcis = coreMoves.map(m => m.from + m.to + (m.promotion || '')).sort();
      const coUcis = getChessopsUcis(coPos);

      if (coreUcis.length !== coUcis.length || !coreUcis.every((u, i) => u === coUcis[i])) {
        mismatches++;
        mismatchDetails.push(`Game ${g} ply ${ply} UCI moves mismatch`);
      }

      // 3. SAN for all legal moves
      for (const m of coreMoves) {
        sanCompared++;
        const uci = m.from + m.to + (m.promotion || '');
        const coMove = co.parseUci(uci);
        if (!coMove) {
          throw new Error(`Failed to parse UCI: ${uci}`);
        }
        const coSan = makeSan(coPos, coMove);
        if (m.san !== coSan) {
          mismatches++;
          mismatchDetails.push(`Game ${g} ply ${ply} move ${uci} SAN: core=${m.san}, co=${coSan}`);
        }
      }

      if (coreUcis.length === 0) break;

      // 4. Apply random move
      const chosenUci = coreUcis[Math.floor(rng() * coreUcis.length)];
      corePos = corePos.applyMove(chosenUci).position;
      const coMoveObj = co.parseUci(chosenUci)!;
      coPos.play(coMoveObj);

      // 5. Post-move FEN normalized (chessops clears ep automatically)
      const normCoreFen = corePos.normalizedFen();
      const normCoFen = makeFen(coPos.toSetup());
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

test('Differential endgame rules test against chessops oracle (200 seeded positions)', { timeout: 60000 }, () => {
  const rng = createPrng(0x12345678);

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

  function squareToCoord(sq: number) {
    return { fileIdx: sq % 8, rankIdx: Math.floor(sq / 8) };
  }

  function generateValidPosition(config: (typeof pieceConfigs)[number]) {
    for (let attempt = 0; attempt < 1000; attempt++) {
      const occupied = new Map<number, string>();
      const wk = Math.floor(rng() * 64);
      occupied.set(wk, 'K');

      const bk = Math.floor(rng() * 64);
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
          const sq = Math.floor(rng() * 64);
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
          const sq = Math.floor(rng() * 64);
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
        if (!placed) { validPieces = false; break; }
      }
      if (!validPieces) continue;

      const ranks: string[] = [];
      for (let r = 7; r >= 0; r--) {
        let empty = 0;
        let row = '';
        for (let f = 0; f < 8; f++) {
          const sq = r * 8 + f;
          if (occupied.has(sq)) {
            if (empty > 0) { row += empty; empty = 0; }
            row += occupied.get(sq)!;
          } else {
            empty++;
          }
        }
        if (empty > 0) row += empty;
        ranks.push(row);
      }
      const boardStr = ranks.join('/');
      const turn = rng() < 0.5 ? 'w' : 'b';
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

  const terminalCounts = {
    checkmate: 0,
    stalemate: 0,
    insufficient: 0,
    maxPliesReached: 0,
  };

  let positionsCompared = 0;
  let sanCompared = 0;

  for (let i = 0; i < 200; i++) {
    const cfg = pieceConfigs[i % pieceConfigs.length];
    const startFen = generateValidPosition(cfg);
    let corePos = ChessPosition.fromFen(startFen);
    const coSetup = parseFen(startFen).unwrap();
    const coPos = co.Chess.fromSetup(coSetup).unwrap();

    let ended = false;
    for (let ply = 0; ply < 60; ply++) {
      positionsCompared++;

      expect(corePos.isCheckmate()).toBe(coPos.isCheckmate());
      expect(corePos.isStalemate()).toBe(coPos.isStalemate());
      expect(corePos.isInsufficientMaterial()).toBe(coPos.isInsufficientMaterial());

      if (corePos.isCheckmate()) {
        terminalCounts.checkmate++;
        ended = true;
        break;
      }
      if (corePos.isStalemate()) {
        terminalCounts.stalemate++;
        ended = true;
        break;
      }
      if (corePos.isInsufficientMaterial()) {
        terminalCounts.insufficient++;
        ended = true;
        break;
      }

      const coreMoves = corePos.legalMovesVerbose();
      const coreUcis = coreMoves.map(m => m.from + m.to + (m.promotion || '')).sort();
      const coUcis = getChessopsUcis(coPos);
      expect(coreUcis).toEqual(coUcis);

      if (coreUcis.length === 0) break;

      for (const m of coreMoves) {
        sanCompared++;
        const uci = m.from + m.to + (m.promotion || '');
        const coSan = makeSan(coPos, co.parseUci(uci)!);
        expect(m.san).toBe(coSan);
      }

      const chosenUci = coreUcis[Math.floor(rng() * coreUcis.length)];
      corePos = corePos.applyMove(chosenUci).position;
      coPos.play(co.parseUci(chosenUci)!);

      expect(corePos.normalizedFen()).toBe(makeFen(coPos.toSetup()));
    }

    if (!ended) {
      terminalCounts.maxPliesReached++;
    }
  }

  console.log(`[ENDGAME_TERMINAL_VERDICTS] 200 endgame positions: ${JSON.stringify(terminalCounts)}`);
  expect(terminalCounts.insufficient).toBeGreaterThan(50);
  expect(positionsCompared).toBeGreaterThan(4000);
  expect(sanCompared).toBeGreaterThan(40000);
});
