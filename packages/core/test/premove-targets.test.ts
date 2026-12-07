import { describe, it, expect } from 'vitest';
import { premoveTargets } from '../src/premove';

describe('A2.1 premoveTargets pseudo-legal geometry in @chess/core', () => {
  it('start position: white e2 pawn (black to move) returns forward moves and anticipated captures', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e2');
    // e3 (forward 1), e4 (forward 2 from start), d3 (diagonal empty), f3 (diagonal empty)
    expect(targets).toHaveLength(4);
    const dests = targets.map(t => t.to).sort();
    expect(dests).toEqual(['d3', 'e3', 'e4', 'f3']);
    // Forward moves are not captures
    const e3 = targets.find(t => t.to === 'e3');
    const e4 = targets.find(t => t.to === 'e4');
    expect(e3?.isCapture).toBe(false);
    expect(e4?.isCapture).toBe(false);
    // Diagonals on empty squares are anticipated captures (isCapture=false)
    const d3 = targets.find(t => t.to === 'd3');
    const f3 = targets.find(t => t.to === 'f3');
    expect(d3?.isCapture).toBe(false);
    expect(f3?.isCapture).toBe(false);
  });

  it('start position: white b1 knight (black to move) returns L-shapes not blocked by pawns', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'b1');
    // a3, c3 are free; d2 is blocked by white pawn on d2
    expect(targets).toHaveLength(2);
    const dests = targets.map(t => t.to).sort();
    expect(dests).toEqual(['a3', 'c3']);
  });

  it('rook rays: a1 rook with clear file and rank returns a2-a8 and b1-f1', () => {
    // Black king h8, white king g1, white rook a1, empty a2-h2 and b1-f1
    // R5K1 = a1=R, b1-f1 empty, g1=K, h1 empty
    const fen = '7k/8/8/8/8/8/8/R5K1 b - - 0 1';
    const targets = premoveTargets(fen, 'a1');
    const dests = targets.map(t => t.to).sort();
    // Vertical: a2-a8, Horizontal: b1-f1 (king on g1 blocks at g1)
    expect(dests).toEqual(['a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'b1', 'c1', 'd1', 'e1', 'f1']);
    // All non-captures
    for (const t of targets) {
      expect(t.isCapture).toBe(false);
    }
  });

  it('rook rays stop at blocker and include enemy capture', () => {
    // White rook on a1, black piece on a4, empty 8th rank, no pawn on a2
    // Black king h8, white king g1, white rook a1, black pawn a4
    const fen = '7k/8/8/8/p7/8/8/R5K1 b - - 0 1';
    const targets = premoveTargets(fen, 'a1');
    const dests = targets.map(t => t.to).sort();
    // Should reach a2, a3, a4 (capture), stop vertical
    // Horizontal: b1, c1, d1, e1, f1 (king on g1 blocks)
    expect(dests).toEqual(['a2', 'a3', 'a4', 'b1', 'c1', 'd1', 'e1', 'f1']);
    const a4 = targets.find(t => t.to === 'a4');
    expect(a4?.isCapture).toBe(true);
    expect(targets.find(t => t.to === 'a5')).toBeUndefined();
  });

  it('pawn anticipated captures: white pawn on e4 (black to move) returns diagonal targets on empty squares', () => {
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
    // Forward move
    expect(dests).toContain('e5');
    const e5Target = targets.find(t => t.to === 'e5');
    expect(e5Target?.isCapture).toBe(false);
  });

  it('pawn diagonal capture on enemy piece sets isCapture=true', () => {
    // White pawn on e4, black piece on d5
    const fen = 'rnbqkbnr/pppppppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e4');
    const d5Target = targets.find(t => t.to === 'd5');
    expect(d5Target).toBeDefined();
    expect(d5Target?.isCapture).toBe(true);
  });

  it('castling geometry: white king on e1 with rights and clear path returns g1/c1', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e1');
    const g1 = targets.find(t => t.to === 'g1');
    const c1 = targets.find(t => t.to === 'c1');
    expect(g1).toBeDefined();
    expect(g1?.castling).toBe('K');
    expect(c1).toBeDefined();
    expect(c1?.castling).toBe('Q');
  });

  it('empty fromSquare or kingless board returns empty array', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';
    expect(premoveTargets(fen, 'a3')).toEqual([]);
    // Kingless board
    const noKingFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b kq - 0 1';
    expect(premoveTargets(noKingFen, 'e1')).toEqual([]);
  });

  it('anticipated en-passant diagonals return isEnPassant=false', () => {
    // White pawn on e5, black just played d7d5 - but we don't have the ep square in FEN for premove
    const fen = 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
    const targets = premoveTargets(fen, 'e5');
    const epTarget = targets.find(t => t.to === 'd6');
    expect(epTarget).toBeDefined();
    expect(epTarget?.isEnPassant).toBe(false);
  });

  it('promotion flag true when pawn on rank 7 (white) / rank 2 (black)', () => {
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

  it('bishop rays stop at blocker and include enemy capture', () => {
    // White bishop on c1, black piece on f4, clear c1-h6 diagonal, no pawn on d2
    // Black king h8, white king g1, white bishop c1, black bishop f4
    const fen = '7k/8/8/8/5b2/8/8/2B2K2 b - - 0 1';
    const targets = premoveTargets(fen, 'c1');
    const dests = targets.map(t => t.to).sort();
    // Should reach b2, a3 (diagonal), d2, e3, f4 (capture), blocked at g5
    expect(dests).toContain('b2');
    expect(dests).toContain('a3');
    expect(dests).toContain('d2');
    expect(dests).toContain('e3');
    expect(dests).toContain('f4'); // captures on f4
    expect(dests).not.toContain('g5'); // blocked by f4
    const f4Target = targets.find(t => t.to === 'f4');
    expect(f4Target?.isCapture).toBe(true);
  });

  it('queen combines rook and bishop rays', () => {
    // White queen on d1, clear diagonals and file, empty 8th rank
    // Black king h8, white king g1, white queen d1
    const fen = '7k/8/8/8/8/8/8/3Q2K1 b - - 0 1';
    const targets = premoveTargets(fen, 'd1');
    const dests = targets.map(t => t.to).sort();
    // Should have both orthogonal and diagonal
    expect(dests).toContain('d2'); // forward
    expect(dests).toContain('d3');
    expect(dests).toContain('d4');
    expect(dests).toContain('d5');
    expect(dests).toContain('d6');
    expect(dests).toContain('d7');
    expect(dests).toContain('d8');
    expect(dests).toContain('c2'); // diagonal
    expect(dests).toContain('b3');
    expect(dests).toContain('a4');
    expect(dests).toContain('e2');
    expect(dests).toContain('f3');
    expect(dests).toContain('g4');
    expect(dests).toContain('h5');
    // Also horizontal (c1, b1, a1 blocked by bishop/knight/rook? No, empty in this FEN)
    // e1, f1 (king on g1 blocks), so e1, f1
    expect(dests).toContain('e1');
    expect(dests).toContain('f1');
    // c1, b1, a1 also available
    expect(dests).toContain('c1');
    expect(dests).toContain('b1');
    expect(dests).toContain('a1');
  });

  it('king one-step moves in all directions', () => {
    // White king on e4, no surrounding pieces
    // Black king h8, white king e4
    const fen = '7k/8/8/8/4K3/8/8/8 b - - 0 1';
    const targets = premoveTargets(fen, 'e4');
    const dests = targets.map(t => t.to).sort();
    expect(dests).toEqual(['d3', 'd4', 'd5', 'e3', 'e5', 'f3', 'f4', 'f5']);
  });

  it('castling blocked when path not clear (piece on f1)', () => {
    // White king on e1, piece on f1 blocks kingside
    // Black king h8, white king e1, white bishop f1, white rook h1
    const fen = '7k/8/8/8/8/8/8/4KB1R b - - 0 1';
    const targets = premoveTargets(fen, 'e1');
    const g1 = targets.find(t => t.to === 'g1');
    const c1 = targets.find(t => t.to === 'c1');
    expect(g1).toBeUndefined(); // Blocked by bishop on f1
    // Queenside not available (no rook on a1)
    expect(c1).toBeUndefined(); 
  });

  it('castling blocked when rook not on home square', () => {
    // White king on e1, rook moved from h1 (h1 empty)
    const fen = 'r3k2r/8/8/8/8/8/8/R3K3 b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e1');
    const g1 = targets.find(t => t.to === 'g1');
    const c1 = targets.find(t => t.to === 'c1');
    expect(g1).toBeUndefined(); // No rook on h1
    expect(c1).toBeDefined(); // Queenside still works
  });

  it('pawn forward 2 only from start rank and both squares empty', () => {
    // White pawn on e3 (not start rank), black to move
    const fen = 'rnbqkbnr/pppppppp/8/8/8/4P3/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e3');
    const dests = targets.map(t => t.to).sort();
    expect(dests).toContain('e4'); // Forward 1
    expect(dests).not.toContain('e5'); // No forward 2 from non-start rank
  });

  it('pawn diagonal blocked by friendly piece', () => {
    // White pawn on e4, white piece on d5, black to move
    const fen = 'rnbqkbnr/pppppppp/8/3P4/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const targets = premoveTargets(fen, 'e4');
    const d5Target = targets.find(t => t.to === 'd5');
    expect(d5Target).toBeUndefined(); // Friendly piece blocks
  });

  it('black pawn moves toward promotion at rank 1 (white back rank)', () => {
    // Black pawn on e2 (white to move), moves toward e1 (promotion)
    // Clear e1 for promotion: black king on h8, white king on h1, black pawn e2
    const fen = '7k/8/8/8/8/8/4p3/7K w - - 0 1';
    const targets = premoveTargets(fen, 'e2');
    const dests = targets.map(t => t.to).sort();
    // Black pawn moves "down" (increasing rank index): e1 (promotion)
    expect(dests).toContain('e1');
    const e1 = targets.find(t => t.to === 'e1');
    expect(e1?.promotion).toBe(true);
    // Diagonals
    expect(dests).toContain('d1');
    expect(dests).toContain('f1');
    const d1 = targets.find(t => t.to === 'd1');
    const f1 = targets.find(t => t.to === 'f1');
    expect(d1?.promotion).toBe(true);
    expect(f1?.promotion).toBe(true);
  });

  it('black pieces work symmetrically: black knight on b8 (white to move)', () => {
    // Black knight on b8, white to move, clear b7 and d7 for knight moves
    // rnbqkbnr/p1p1pppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1
    // a7=p, b7=empty, c7=p, d7=empty, e7=p, f7=p, g7=p, h7=p
    const fen = 'rnbqkbnr/p1p1pppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const targets = premoveTargets(fen, 'b8');
    // Black knight moves: a6, c6, d7 (not blocked by black pawn on b7 or d7)
    const dests = targets.map(t => t.to).sort();
    expect(dests).toEqual(['a6', 'c6', 'd7']);
  });
});