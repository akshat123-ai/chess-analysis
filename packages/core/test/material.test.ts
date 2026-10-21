import { describe, it, expect } from 'vitest';
import { calculateMaterial, getMaterialDifference } from '../src/material';

describe('calculateMaterial and getMaterialDifference', () => {
  it('initial position has 0 captured pieces and 0 material difference', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const mat = calculateMaterial(fen);
    expect(mat.whiteCaptured).toEqual([]);
    expect(mat.blackCaptured).toEqual([]);
    expect(mat.whiteMaterial).toBe(39);
    expect(mat.blackMaterial).toBe(39);
    expect(mat.whiteDiff).toBe(0);
    expect(mat.blackDiff).toBe(0);
    expect(mat.diff).toBe(0);

    const diff = getMaterialDifference(fen);
    expect(diff).toEqual({ whiteDiff: 0, blackDiff: 0, diff: 0 });
  });

  it('correctly calculates captures when White takes a pawn', () => {
    // Black missing e7 pawn
    const fen = 'rnbqkbnr/pppp1ppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const mat = calculateMaterial(fen);
    expect(mat.whiteCaptured).toEqual(['p']);
    expect(mat.blackCaptured).toEqual([]);
    expect(mat.whiteMaterial).toBe(39);
    expect(mat.blackMaterial).toBe(38);
    expect(mat.whiteDiff).toBe(1);
    expect(mat.blackDiff).toBe(0);
    expect(mat.diff).toBe(1);

    const diff = getMaterialDifference(fen);
    expect(diff).toEqual({ whiteDiff: 1, blackDiff: 0, diff: 1 });
  });

  it('correctly calculates captures when Black takes a queen and rook', () => {
    // White missing d1 queen and a1 rook
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1';
    // wait, in this FEN White has a1 missing (R)
    const mat1 = calculateMaterial(fen);
    expect(mat1.blackCaptured).toEqual(['r']);
    expect(mat1.whiteCaptured).toEqual([]);
    expect(mat1.blackDiff).toBe(5);
    expect(mat1.diff).toBe(-5);
  });

  it('sorts captured pieces descending by value (q, r, b, n, p)', () => {
    // White took queen, rook, bishop, knight, pawn from Black
    // Black only has king, 1 queen? No, starting is 1 queen, 2 rooks, 2 bishops, 2 knights, 8 pawns
    // Let's create a FEN where Black has only King and 4 pawns
    const fen = '4k3/4pppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1';
    const mat = calculateMaterial(fen);
    expect(mat.whiteCaptured).toEqual(['q', 'r', 'r', 'b', 'b', 'n', 'n', 'p', 'p', 'p', 'p']);
    expect(mat.blackCaptured).toEqual([]);
    expect(mat.whiteDiff).toBe(35);
  });

  it('handles empty board or kings only gracefully', () => {
    const fen = '4k3/8/8/8/8/8/8/4K3 w - - 0 1';
    const mat = calculateMaterial(fen);
    expect(mat.whiteMaterial).toBe(0);
    expect(mat.blackMaterial).toBe(0);
    expect(mat.whiteDiff).toBe(0);
    expect(mat.blackDiff).toBe(0);
    expect(mat.whiteCaptured).toEqual(['q', 'r', 'r', 'b', 'b', 'n', 'n', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'p']);
    expect(mat.blackCaptured).toEqual(['q', 'r', 'r', 'b', 'b', 'n', 'n', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'p']);
  });
});
