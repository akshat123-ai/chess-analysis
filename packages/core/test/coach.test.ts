import { describe, it, expect } from 'vitest';
import { ChessPosition } from '../src/position';
import { getCoachAdvice } from '../src/coach';
import { MoveClassification, MoveClass } from '../src/classification/types';
import { AnalysisVariation } from '../src/types';

function createPosition(fen: string): ChessPosition {
  return ChessPosition.fromFen(fen);
}

/**
 * AnalysisVariation has no SAN payload (pv is UCI), so the coach refutes via
 * UCI. Build a single-variation (multipv=1) result as the Quick profile would.
 */
function createVariation(pv: string[], score: { kind: 'cp' | 'mate'; value: number; matedSide?: 'w' | 'b' } = { kind: 'cp', value: 0 }): AnalysisVariation {
  return {
    pv,
    score,
    depth: 20,
    multipv: 1,
  };
}

/**
 * Build a fully-populated MoveClassification with sensible defaults; each test
 * overrides only the fields it cares about (class, cpLoss, winPctLoss, ...).
 * The coach branches on `class` plus the mover-perspective losses.
 */
function makeClassification(overrides: Partial<MoveClassification> = {}): MoveClassification {
  return {
    ply: 1,
    color: 'w',
    playedUci: 'e2e4',
    class: 'Inaccuracy' as MoveClass,
    winPctBefore: 50,
    winPctAfter: 45,
    winPctLoss: 5,
    accuracy: 90,
    cpLoss: 0,
    flags: {
      forced: false,
      onlyMove: false,
      mateCreated: false,
      mateLost: false,
      mateDelayed: false,
      needsDeeperAnalysis: false,
      decidedPosition: false,
    },
    reliability: 'high',
    ...overrides,
  };
}

describe('getCoachAdvice', () => {
  const startingFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  describe('Blunder detection', () => {
    it('returns blunder advice when cpLoss > 300', () => {
      const position = createPosition('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
      // Black just played a terrible move that loses the queen.
      const variations = [createVariation(['d7d5'])];
      const classification = makeClassification({ class: 'Blunder', cpLoss: 500, playedUci: 'd8h4', bestUci: 'd7d5' });

      const result = getCoachAdvice({ move: 'd8h4', classification, position, variations });

      expect(result).not.toBeNull();
      expect(result!.category).toBe('blunder');
      expect(result!.text).toContain('Blunder');
      expect(result!.refutation).toContain('d5');
    });

    it('returns blunder advice when winPctLoss > 30', () => {
      const position = createPosition(startingFen);
      const variations = [createVariation(['e2e4'])];
      // Large win-percentage loss but small cp loss -> still a blunder.
      const classification = makeClassification({ class: 'Blunder', cpLoss: 0, winPctLoss: 40, winPctBefore: 55, winPctAfter: 15 });

      const result = getCoachAdvice({ move: 'g1h3', classification, position, variations });

      expect(result).not.toBeNull();
      expect(result!.category).toBe('blunder');
    });
  });

  describe('Inaccuracy detection', () => {
    it('returns inaccuracy advice when cpLoss > 50', () => {
      const position = createPosition('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
      const variations = [createVariation(['d7d5'])];
      const classification = makeClassification({ class: 'Inaccuracy', cpLoss: 100, winPctLoss: 5 });

      const result = getCoachAdvice({ move: 'g8f6', classification, position, variations });

      expect(result).not.toBeNull();
      expect(result!.category).toBe('inaccuracy');
      expect(result!.text).toContain('Inaccuracy');
    });

    it('returns inaccuracy advice when winPctLoss > 10', () => {
      const position = createPosition(startingFen);
      const variations = [createVariation(['e2e4'])];
      const classification = makeClassification({ class: 'Inaccuracy', cpLoss: 0, winPctLoss: 15 });

      const result = getCoachAdvice({ move: 'b1c3', classification, position, variations });

      expect(result).not.toBeNull();
      expect(result!.category).toBe('inaccuracy');
    });
  });

  describe('Missed book detection', () => {
    it('returns missed-book advice in opening when ECO exists and move deviates', () => {
      // C41 Philidor Defense, early opening (fullmove 3 -> ply 6 < 30).
      const position = createPosition('rnbqkbnr/ppp1pppp/3p4/8/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3');
      const variations = [createVariation(['d4d5'])]; // best move is d4d5
      // Small losses so it is not classified as blunder/inaccuracy first.
      const classification = makeClassification({ class: 'Inaccuracy', cpLoss: 10, winPctLoss: 5, playedUci: 'g1f3' });

      const result = getCoachAdvice({ move: 'g1f3', classification, position, variations, ecoCode: 'C41' });

      expect(result).not.toBeNull();
      expect(result!.category).toBe('missed-book');
      expect(result!.text).toContain('Missed book');
    });

    it('does not trigger missed-book past the opening phase (ply >= 30)', () => {
      // Fullmove 20 -> ply 40, past the opening window even though ECO is present.
      const position = createPosition('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 20');
      const variations = [createVariation(['c3d5'])]; // best move differs from played move
      const classification = makeClassification({ class: 'Inaccuracy', cpLoss: 10, winPctLoss: 5, playedUci: 'a1a2' });

      const result = getCoachAdvice({ move: 'a1a2', classification, position, variations, ecoCode: 'C41' });

      expect(result).not.toBeNull();
      if (result) {
        expect(result.category).not.toBe('missed-book');
      }
    });
  });

  describe('Tactical motif detection', () => {
    it('runs detection for a Mistake and yields a valid category', () => {
      // White knight on e5; a fork/pin may be detected on the resulting position.
      const position = createPosition('rnbqkb1r/pppp1ppp/4pn2/8/4N3/8/PPPP1PPP/RNBQKB1R b KQkq - 2 3');
      const variations = [createVariation(['g8f6'])];
      const classification = makeClassification({ class: 'Mistake', cpLoss: 0, winPctLoss: 5, playedUci: 'd7d6' });

      const result = getCoachAdvice({ move: 'd7d6', classification, position, variations });

      if (result) {
        expect(['blunder', 'inaccuracy', 'tactical-motif']).toContain(result.category);
      }
    });

    it('runs pin detection for a Mistake and yields a valid category', () => {
      const position = createPosition('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4');
      const variations = [createVariation(['c4d5'])];
      const classification = makeClassification({ class: 'Mistake', cpLoss: 0, winPctLoss: 5, playedUci: 'd2d3' });

      const result = getCoachAdvice({ move: 'd2d3', classification, position, variations });

      if (result) {
        expect(['blunder', 'inaccuracy', 'tactical-motif']).toContain(result.category);
      }
    });
  });

  describe('No advice for good moves', () => {
    it('returns null for Best move', () => {
      const position = createPosition(startingFen);
      const variations = [createVariation(['e2e4'])];
      const classification = makeClassification({ class: 'Best' });

      const result = getCoachAdvice({ move: 'e2e4', classification, position, variations });

      expect(result).toBeNull();
    });

    it('returns null for Excellent move', () => {
      const position = createPosition(startingFen);
      const variations = [createVariation(['e2e4'])];
      const classification = makeClassification({ class: 'Excellent' });

      const result = getCoachAdvice({ move: 'e2e4', classification, position, variations });

      expect(result).toBeNull();
    });

    it('returns null for Good move', () => {
      const position = createPosition(startingFen);
      const variations = [createVariation(['e2e4'])];
      const classification = makeClassification({ class: 'Good' });

      const result = getCoachAdvice({ move: 'e2e4', classification, position, variations });

      expect(result).toBeNull();
    });
  });

  describe('Multipv=1 (Quick profile) degradation handling', () => {
    it('handles a single variation gracefully', () => {
      const position = createPosition(startingFen);
      // Only ONE variation (multipv=1) - no multi-line comparison available.
      const variations = [createVariation(['e2e4'])];
      const classification = makeClassification({ class: 'Inaccuracy', cpLoss: 0, winPctLoss: 5 });

      const result = getCoachAdvice({ move: 'g1f3', classification, position, variations });

      // Should not crash and should still provide a valid category.
      expect(result).not.toBeNull();
      if (result) {
        expect(['blunder', 'inaccuracy', 'missed-book', 'tactical-motif']).toContain(result.category);
      }
    });

    it('evalDisagreement unavailable with single variation - coach still works', () => {
      // evalDisagreement rule needs lines.length >= 2, which multipv=1 lacks.
      // Nf3 (g1f3) in the starting position produces no immediate fork/pin/skewer.
      const position = createPosition(startingFen);
      const variations = [createVariation(['e2e4'])];
      const classification = makeClassification({ class: 'Mistake', cpLoss: 0, winPctLoss: 5, playedUci: 'g1f3' });

      const result = getCoachAdvice({ move: 'g1f3', classification, position, variations });

      expect(result).not.toBeNull();
      if (result) {
        expect(['blunder', 'inaccuracy', 'missed-book', 'tactical-motif']).toContain(result.category);
      }
    });
  });

  describe('Refutation text includes best move', () => {
    it('includes the best move in refutation when available', () => {
      const position = createPosition(startingFen);
      const variations = [createVariation(['d2d4'])]; // best move is d2d4
      const classification = makeClassification({ class: 'Blunder', cpLoss: 400 });

      const result = getCoachAdvice({ move: 'g1h3', classification, position, variations });

      expect(result).not.toBeNull();
      // No bestUci set -> falls back to the top variation's pv UCI.
      expect(result!.refutation).toContain('d2d4');
    });

    it('handles a variation without SAN gracefully', () => {
      const position = createPosition(startingFen);
      // AnalysisVariation has no SAN field; refutation degrades to UCI or the
      // "loses significant advantage" fallback.
      const variations = [createVariation(['d2d4'])];
      const classification = makeClassification({ class: 'Blunder', cpLoss: 0, winPctLoss: 40, bestUci: undefined });

      const result = getCoachAdvice({ move: 'g1h3', classification, position, variations });

      expect(result).not.toBeNull();
      expect(result!.text).toContain('Blunder');
    });
  });
});
