import { describe, it, expect } from 'vitest';
import { premoveTargets } from '../src/premove';

describe('A2.1 premoveTargets pseudo-legal geometry in @chess/core', () => {
  it.skip('start position: white e2 pawn (black to move) returns forward moves', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e2');
    expect(targets).toHaveLength(2);
    expect(targets).toEqual(
      expect.arrayContaining([
        { to: 'e3', isCapture: false, isEnPassant: false, promotion: false },
        { to: 'e4', isCapture: false, isEnPassant: false, promotion: false },
      ])
    );
  });

  it.skip('start position: white b1 knight (black to move) returns L-shapes', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'b1');
    expect(targets).toHaveLength(3);
    expect(targets).toEqual(
      expect.arrayContaining([
        { to: 'a3', isCapture: false, isEnPassant: false },
        { to: 'c3', isCapture: false, isEnPassant: false },
        { to: 'd2', isCapture: false, isEnPassant: false },
      ])
    );
  });

  it.skip('rook rays: a1 rook (white, black to move) with clear file returns a2-a8', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'a1');
    const dests = targets.map(t => t.to).sort();
    expect(dests).toEqual(['a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8']);
  });

  it.skip('pawn anticipated captures: white pawn on e4 (black to move) returns diagonal targets on empty squares', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e4');
    const dests = targets.map(t => t.to).sort();
    expect(dests).toContain('d5');
    expect(dests).toContain('f5');
    // both diagonals allowed on empty squares (anticipated capture)
    const d5Target = targets.find(t => t.to === 'd5');
    const f5Target = targets.find(t => t.to === 'f5');
    expect(d5Target?.isCapture).toBe(false);
    expect(f5Target?.isCapture).toBe(false);
  });

  it.skip('castling geometry: white king on e1 with rights and clear path returns g1/c1', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e1');
    const g1 = targets.find(t => t.to === 'g1');
    const c1 = targets.find(t => t.to === 'c1');
    expect(g1).toBeDefined();
    expect(g1?.castling).toBe('K');
    expect(c1).toBeDefined();
    expect(c1?.castling).toBe('Q');
  });

  it.skip('empty fromSquare or kingless board returns empty array', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    expect(premoveTargets(fen, 'a3')).toEqual([]);
    // Kingless board
    const noKingFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b kq - 0 1';
    expect(premoveTargets(noKingFen, 'e1')).toEqual([]);
  });

  it.skip('anticipated en-passant diagonals return isEnPassant=false', () => {
    // White pawn on e5, black just played d7d5 - but we don't have the ep square in FEN for premove
    const fen = 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
    const targets = premoveTargets(fen, 'e5');
    const epTarget = targets.find(t => t.to === 'd6');
    expect(epTarget).toBeDefined();
    expect(epTarget?.isEnPassant).toBe(false);
  });

  it.skip('promotion flag true when pawn on rank 7 (white) / rank 2 (black)', () => {
    // White pawn on e7 (black to move)
    const fen = '3r4/4P3/8/8/8/8/8/4K2k b - - 0 1';
    const targets = premoveTargets(fen, 'e7');
    const e8 = targets.find(t => t.to === 'e8');
    const d8 = targets.find(t => t.to === 'd8');
    expect(e8?.promotion).toBe(true);
    expect(e8?.isCapture).toBe(false);
    expect(d8?.promotion).toBe(true);
    expect(d8?.isCapture).toBe(true);
  });
});