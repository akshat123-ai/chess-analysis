import { describe, it, expect } from 'vitest';
import { ChessPosition, legalTargets } from '../src/position';

describe('A2.1 legalTargets pure helper in @chess/core', () => {
  it('start position: e2 pawn and b1 knight', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const e2Targets = legalTargets(startFen, 'e2');
    expect(e2Targets).toHaveLength(2);
    expect(e2Targets).toEqual(
      expect.arrayContaining([
        { to: 'e3', isCapture: false, isEnPassant: false },
        { to: 'e4', isCapture: false, isEnPassant: false }
      ])
    );

    const b1Targets = legalTargets(startFen, 'b1');
    expect(b1Targets).toHaveLength(2);
    expect(b1Targets).toEqual(
      expect.arrayContaining([
        { to: 'a3', isCapture: false, isEnPassant: false },
        { to: 'c3', isCapture: false, isEnPassant: false }
      ])
    );
  });

  it('pinned piece: only moves along the pin', () => {
    // White king on e1, White rook on e4, Black rook on e8 (pinning White rook along the e-file), Black king on h8
    const fen = '4r2k/8/8/8/4R3/8/8/4K3 w - - 0 1';
    const targets = legalTargets(fen, 'e4');
    const dests = targets.map(t => t.to).sort();
    // Rook cannot move horizontally to a4..h4. Can only move on e-file: e2, e3, e5, e6, e7, e8(capture)
    expect(dests).toEqual(['e2', 'e3', 'e5', 'e6', 'e7', 'e8']);
    const e8Target = targets.find(t => t.to === 'e8');
    expect(e8Target?.isCapture).toBe(true);
  });

  it('king in check: only evasions', () => {
    // White king on e1 checked by Black queen on e8; Black king on h8
    const fen = '4q2k/8/8/8/8/8/8/4K3 w - - 0 1';
    const kingTargets = legalTargets(fen, 'e1');
    // King can only evade: d1, d2, f1, f2 (cannot stay on e-file)
    const dests = kingTargets.map(t => t.to).sort();
    expect(dests).toEqual(['d1', 'd2', 'f1', 'f2']);
  });

  it('castling both sides: destination shown is king landing square (g1/c1 for White, g8/c8 for Black)', () => {
    // White can castle kingside (g1) or queenside (c1)
    const whiteFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const whiteKingTargets = legalTargets(whiteFen, 'e1');
    const g1 = whiteKingTargets.find(t => t.to === 'g1');
    const c1 = whiteKingTargets.find(t => t.to === 'c1');
    expect(g1).toBeDefined();
    expect(g1?.castling).toBe('K');
    expect(c1).toBeDefined();
    expect(c1?.castling).toBe('Q');

    // Black can castle kingside (g8) or queenside (c8)
    const blackFen = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1';
    const blackKingTargets = legalTargets(blackFen, 'e8');
    const g8 = blackKingTargets.find(t => t.to === 'g8');
    const c8 = blackKingTargets.find(t => t.to === 'c8');
    expect(g8).toBeDefined();
    expect(g8?.castling).toBe('k');
    expect(c8).toBeDefined();
    expect(c8?.castling).toBe('q');
  });

  it('en passant: destination has isCapture=true and isEnPassant=true', () => {
    // White pawn on e5, Black just played d7d5 -> en passant square is d6
    const fen = 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
    const targets = legalTargets(fen, 'e5');
    const epTarget = targets.find(t => t.to === 'd6');
    expect(epTarget).toBeDefined();
    expect(epTarget?.isCapture).toBe(true);
    expect(epTarget?.isEnPassant).toBe(true);

    const pushTarget = targets.find(t => t.to === 'e6');
    expect(pushTarget).toBeDefined();
    expect(pushTarget?.isCapture).toBe(false);
    expect(pushTarget?.isEnPassant).toBe(false);
  });

  it('promotion squares: promotion=true and capture flags', () => {
    // White pawn on e7 with Black rook on d8 and empty square on e8
    const fen = '3r4/4P3/8/8/8/8/8/4K2k w - - 0 1';
    const targets = legalTargets(fen, 'e7');
    const e8 = targets.find(t => t.to === 'e8');
    const d8 = targets.find(t => t.to === 'd8');
    expect(e8).toBeDefined();
    expect(e8?.promotion).toBe(true);
    expect(e8?.isCapture).toBe(false);

    expect(d8).toBeDefined();
    expect(d8?.promotion).toBe(true);
    expect(d8?.isCapture).toBe(true);
  });

  it('position with zero moves returns empty array', () => {
    // Stalemate: White king on h1, Black king on f2, Black queen on g3
    const stalemateFen = '8/8/8/8/8/6q1/5k2/7K w - - 0 1';
    const targets = legalTargets(stalemateFen, 'h1');
    expect(targets).toEqual([]);

    // Checkmate: Fool's mate
    const checkmateFen = 'rnb1kbnr/pppp1ppp/4p3/8/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    const mateTargets = legalTargets(checkmateFen, 'e1');
    expect(mateTargets).toEqual([]);
  });

  it('equality with union of legalMoves() over 5 perft reference FENs', () => {
    const perftFens = [
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
      '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
      'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
      'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8'
    ];

    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const ranks = ['1', '2', '3', '4', '5', '6', '7', '8'];

    for (const fen of perftFens) {
      const pos = ChessPosition.fromFen(fen);
      const allVerboseMoves = pos.legalMovesVerbose();

      for (const f of files) {
        for (const r of ranks) {
          const sq = `${f}${r}`;
          const expectedDests = new Set(allVerboseMoves.filter(m => m.from === sq).map(m => m.to));
          const targets = legalTargets(fen, sq);
          const actualDests = new Set(targets.map(t => t.to));

          expect(actualDests).toEqual(expectedDests);
        }
      }
    }
  });
});
