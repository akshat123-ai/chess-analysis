import { describe, it, expect } from 'vitest';
import { getPositionsToAnalyze } from '../src/analysis';

describe('getPositionsToAnalyze', () => {
  const pgn = `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7`; // 10 plies

  it('returns all positions for a 10-ply game', () => {
    const positions = getPositionsToAnalyze(pgn);
    expect(positions.length).toBe(11); // start + 10 plies
    expect(positions[0].ply).toBe(0);
    expect(positions[0].colorToMove).toBe('w');
    expect(positions[10].ply).toBe(10);
    expect(positions[10].colorToMove).toBe('w'); // After black's 5th move, it's white's turn
  });

  it('filters by color (onlyWhite)', () => {
    const positions = getPositionsToAnalyze(pgn, { onlyWhite: true });
    expect(positions.length).toBe(6); // plies 0, 2, 4, 6, 8, 10
    expect(positions.every(p => p.colorToMove === 'w')).toBe(true);
  });

  it('filters by skipFirstNPlies', () => {
    const positions = getPositionsToAnalyze(pgn, { skipFirstNPlies: 4 });
    expect(positions.length).toBe(7); // plies 4, 5, 6, 7, 8, 9, 10
    expect(positions[0].ply).toBe(4);
  });
  
  it('combines filters', () => {
    const positions = getPositionsToAnalyze(pgn, { skipFirstNPlies: 4, onlyBlack: true });
    expect(positions.length).toBe(3); // plies 5, 7, 9
    expect(positions[0].ply).toBe(5);
    expect(positions.every(p => p.colorToMove === 'b')).toBe(true);
  });

  it('dedupes by normalized FEN (transpositions)', () => {
    // 1. e4 e6 2. d4 d5
    // vs
    // 1. d4 d5 2. e4 e6
    // Both reach the same French Defense position
    const transpositionPgn = `1. e4 (1. d4 d5 2. e4 e6) 1... e6 2. d4 d5`;
    const positions = getPositionsToAnalyze(transpositionPgn);
    
    // We expect fewer positions than if it just enumerated all nodes
    // The main line is 5 positions. The variation is 5 positions.
    // However, the variation starts from startpos (1) which is shared.
    // 1. d4 (2) d5 (3) 2. e4 (4) e6 (5) -> same as main line end.
    // Main line: start (1), e4 (2), e6 (3), d4 (4), d5 (5).
    // Total unique FENs should be < 10. Let's see:
    // startpos, e4, e4 e6, e4 e6 d4, e4 e6 d4 d5
    // d4, d4 d5, d4 d5 e4, d4 d5 e4 e6 (same as e4 e6 d4 d5).
    // The last position in the variation is the exact same FEN as the last position in main line (transposition).
    const fens = new Set(positions.map(p => p.fen.split(' ').slice(0, 4).join(' ')));
    expect(positions.length).toBe(fens.size);
    // Should be exactly 8 unique positions.
    expect(positions.length).toBe(8);
  });

  it('skips terminal positions (checkmate/stalemate)', () => {
    // Scholar's mate
    const matePgn = `1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#`;
    const positions = getPositionsToAnalyze(matePgn);
    
    // The game has 7 plies, so normally 8 positions.
    // The final position is checkmate, so it should be skipped.
    expect(positions.length).toBe(7);
    // The final FEN in positions should NOT be mate
    expect(positions[positions.length - 1].fen).not.toContain('#');
  });

  it('does NOT skip claimable draws (threefold repetition, 50-move rule)', () => {
    // Game with moves repeating
    const repetitionPgn = `1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 5. Nf3 Nf6 6. Ng1 Ng8`;
    const positions = getPositionsToAnalyze(repetitionPgn);
    // Claimable draws are not skipped; all unique positions are analyzed
    expect(positions.length).toBe(4); // startpos, Nf3, Nf3 Nf6, Nf3 Nf6 Ng1 (Ng8 transposes back to startpos)
    expect(positions.some(p => p.ply === 0)).toBe(true);
  });
});
