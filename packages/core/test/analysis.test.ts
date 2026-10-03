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
});
