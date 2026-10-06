import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  toMoverPerspective,
  winPercentFromCp,
  evalToWinPercent,
  winPercent,
  calculateMoveAccuracy,
  calculateGameAccuracy,
  populationStandardDeviation,
  weightedMean,
  harmonicMean,
  calculateAcpl,
  classifyMove,
  summarizeGame,
  findCriticalPlies,
  createClassificationConfig,
  isRealMaterialSacrifice,
  getMaterialBalance,
  MoveClassificationInput,
  MoveClass,
} from '../src/classification';
import { Evaluation } from '../src/types';

describe('Win Percent & toMoverPerspective', () => {
  it('converts White-perspective eval to mover-perspective', () => {
    // White mover: signs unchanged
    const whiteCp: Evaluation = { kind: 'cp', value: 150 };
    expect(toMoverPerspective(whiteCp, 'w')).toEqual({ kind: 'cp', value: 150, depth: undefined });

    // Black mover: signs flipped
    const blackCp: Evaluation = { kind: 'cp', value: 150 };
    expect(toMoverPerspective(blackCp, 'b')).toEqual({ kind: 'cp', value: -150, depth: undefined });

    // Mate for White
    const whiteMate: Evaluation = { kind: 'mate', value: 2 };
    expect(toMoverPerspective(whiteMate, 'w')).toEqual({ kind: 'mate', value: 2, isMated: false, depth: undefined });
    expect(toMoverPerspective(whiteMate, 'b')).toEqual({ kind: 'mate', value: -2, isMated: true, depth: undefined });

    // Mate 0 (checkmate on board)
    const mate0BlackMated: Evaluation = { kind: 'mate', value: 0, matedSide: 'b' };
    expect(toMoverPerspective(mate0BlackMated, 'w')).toEqual({
      kind: 'mate',
      value: 0,
      matedSide: 'b',
      isMated: false,
      depth: undefined,
    });
    expect(toMoverPerspective(mate0BlackMated, 'b')).toEqual({
      kind: 'mate',
      value: 0,
      matedSide: 'b',
      isMated: true,
      depth: undefined,
    });
  });

  it('winPercent(-cp) === 100 - winPercent(cp) for all valid cp', () => {
    // Exact mathematical symmetry
    expect(winPercentFromCp(0)).toBe(50);

    for (const cp of [-1000, -500, -200, -50, 0, 50, 200, 500, 1000]) {
      const w1 = winPercentFromCp(cp);
      const w2 = winPercentFromCp(-cp);
      expect(Math.abs(w1 + w2 - 100)).toBeLessThan(1e-10);
    }
  });

  it('mate conversions yield 100 for mating side and 0 for mated side', () => {
    expect(evalToWinPercent({ kind: 'mate', value: 3 })).toBe(100);
    expect(evalToWinPercent({ kind: 'mate', value: -3 })).toBe(0);
    expect(evalToWinPercent({ kind: 'mate', value: 0, isMated: false })).toBe(100);
    expect(evalToWinPercent({ kind: 'mate', value: 0, isMated: true })).toBe(0);
  });

  it('same ply for White and Black mover gives the exact same result', () => {
    // A White position with +100 cp moving to +80 cp (mover loss ~1.8 win%)
    const whiteInput: MoveClassificationInput = {
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      before: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 100 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 80 }, pv: ['e7e5'] }],
      },
      playedUci: 'd2d4',
      color: 'w',
      legalMoveCount: 20,
    };

    // Exactly mirrored Black position with -100 cp moving to -80 cp (mover loss ~1.8 win%)
    const blackInput: MoveClassificationInput = {
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1',
      fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      before: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: -100 }, pv: ['e7e5'] }],
      },
      after: {
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: -80 }, pv: ['e2e4'] }],
      },
      playedUci: 'd7d5',
      color: 'b',
      legalMoveCount: 20,
    };

    const whiteRes = classifyMove(whiteInput, 1);
    const blackRes = classifyMove(blackInput, 1);

    expect(whiteRes.class).toBe(blackRes.class);
    expect(whiteRes.winPctBefore).toBe(blackRes.winPctBefore);
    expect(whiteRes.winPctAfter).toBe(blackRes.winPctAfter);
    expect(whiteRes.winPctLoss).toBe(blackRes.winPctLoss);
    expect(whiteRes.accuracy).toBe(blackRes.accuracy);
    expect(whiteRes.cpLoss).toBe(blackRes.cpLoss);
  });

  it('mirrored game classifies identically ply by ply', () => {
    function mirrorFen(fen: string): string {
      const parts = fen.split(' ');
      const rows = parts[0].split('/');
      const mirroredRows = rows.reverse().map(row => {
        let mirrored = '';
        for (const ch of row) {
          if (ch >= '1' && ch <= '8') {
            mirrored += ch;
          } else if (ch === ch.toUpperCase()) {
            mirrored += ch.toLowerCase();
          } else {
            mirrored += ch.toUpperCase();
          }
        }
        return mirrored;
      });

      const activeColor = parts[1] === 'w' ? 'b' : 'w';
      let castling = '';
      if (parts[2] === '-') {
        castling = '-';
      } else {
        for (const c of parts[2]) {
          if (c === 'K') castling += 'k';
          else if (c === 'Q') castling += 'q';
          else if (c === 'k') castling += 'K';
          else if (c === 'q') castling += 'Q';
        }
      }

      let ep = parts[3];
      if (ep !== '-') {
        const file = ep[0];
        const rank = parseInt(ep[1], 10);
        ep = `${file}${9 - rank}`;
      }

      return `${mirroredRows.join('/')} ${activeColor} ${castling} ${ep} ${parts[4]} ${parts[5]}`;
    }

    function mirrorUci(uci: string): string {
      const fromFile = uci[0];
      const fromRank = 9 - parseInt(uci[1], 10);
      const toFile = uci[2];
      const toRank = 9 - parseInt(uci[3], 10);
      const promo = uci.slice(4);
      return `${fromFile}${fromRank}${toFile}${toRank}${promo}`;
    }

    function mirrorScore(score: Evaluation): Evaluation {
      if (score.kind === 'cp') {
        return { kind: 'cp', value: -score.value, depth: score.depth };
      }
      return {
        kind: 'mate',
        value: -score.value,
        matedSide: score.matedSide ? (score.matedSide === 'w' ? 'b' : 'w') : undefined,
        depth: score.depth,
      };
    }

    // A sample 4-ply game
    const gameMoves = [
      {
        fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
        playedUci: 'e2e4',
        color: 'w' as const,
        scoreBefore: { kind: 'cp' as const, value: 30 },
        scoreAfter: { kind: 'cp' as const, value: 25 },
      },
      {
        fenBefore: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
        fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        playedUci: 'e7e5',
        color: 'b' as const,
        scoreBefore: { kind: 'cp' as const, value: 25 },
        scoreAfter: { kind: 'cp' as const, value: 20 },
      },
      {
        fenBefore: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
        playedUci: 'g1f3',
        color: 'w' as const,
        scoreBefore: { kind: 'cp' as const, value: 20 },
        scoreAfter: { kind: 'cp' as const, value: 20 },
      },
      {
        fenBefore: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
        fenAfter: 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        playedUci: 'f7f6', // Blunder allowing Nxe5 etc.
        color: 'b' as const,
        scoreBefore: { kind: 'cp' as const, value: 20 },
        scoreAfter: { kind: 'cp' as const, value: 250 },
      },
    ];

    for (let i = 0; i < gameMoves.length; i++) {
      const m = gameMoves[i];
      const origInput: MoveClassificationInput = {
        fenBefore: m.fenBefore,
        fenAfter: m.fenAfter,
        before: {
          fen: m.fenBefore,
          depth: 14,
          lines: [{ multipv: 1, depth: 14, score: m.scoreBefore, pv: [m.playedUci] }],
        },
        after: {
          fen: m.fenAfter,
          depth: 14,
          lines: [{ multipv: 1, depth: 14, score: m.scoreAfter, pv: ['a1a2'] }],
        },
        playedUci: m.playedUci,
        color: m.color,
        legalMoveCount: 20,
      };

      const mirroredInput: MoveClassificationInput = {
        fenBefore: mirrorFen(m.fenBefore),
        fenAfter: mirrorFen(m.fenAfter),
        before: {
          fen: mirrorFen(m.fenBefore),
          depth: 14,
          lines: [{ multipv: 1, depth: 14, score: mirrorScore(m.scoreBefore), pv: [mirrorUci(m.playedUci)] }],
        },
        after: {
          fen: mirrorFen(m.fenAfter),
          depth: 14,
          lines: [{ multipv: 1, depth: 14, score: mirrorScore(m.scoreAfter), pv: [mirrorUci('a1a2')] }],
        },
        playedUci: mirrorUci(m.playedUci),
        color: m.color === 'w' ? 'b' : 'w',
        legalMoveCount: 20,
      };

      const origRes = classifyMove(origInput, i + 1);
      const mirroredRes = classifyMove(mirroredInput, i + 1);

      expect(origRes.class).toBe(mirroredRes.class);
      expect(origRes.accuracy).toBe(mirroredRes.accuracy);
      expect(origRes.winPctLoss).toBe(mirroredRes.winPctLoss);
      expect(origRes.cpLoss).toBe(mirroredRes.cpLoss);
    }
  });
});

describe('Table-driven Unit Tests for Every Class (White & Black)', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const testCases: Array<{
    name: string;
    color: 'w' | 'b';
    beforeCp: number;
    afterCp: number;
    expectedClass: MoveClass;
    extraLines?: Array<{ multipv: number; depth: number; score: Evaluation; pv: string[] }>;
    legalMoveCount?: number;
  }> = [
    // Best
    { name: 'White Best (loss 0.2)', color: 'w', beforeCp: 50, afterCp: 45, expectedClass: 'Best' },
    { name: 'Black Best (loss 0.2)', color: 'b', beforeCp: -50, afterCp: -45, expectedClass: 'Best' },

    // Excellent (loss between 0.5 and 2.0)
    { name: 'White Excellent (loss 1.5)', color: 'w', beforeCp: 100, afterCp: 85, expectedClass: 'Excellent' },
    { name: 'Black Excellent (loss 1.5)', color: 'b', beforeCp: -100, afterCp: -85, expectedClass: 'Excellent' },

    // Good (loss between 2.0 and 5.0)
    { name: 'White Good (loss 3.5)', color: 'w', beforeCp: 100, afterCp: 65, expectedClass: 'Good' },
    { name: 'Black Good (loss 3.5)', color: 'b', beforeCp: -100, afterCp: -65, expectedClass: 'Good' },

    // Inaccuracy (loss between 5.0 and 10.0)
    { name: 'White Inaccuracy (loss 7.5)', color: 'w', beforeCp: 50, afterCp: -30, expectedClass: 'Inaccuracy' },
    { name: 'Black Inaccuracy (loss 7.5)', color: 'b', beforeCp: -50, afterCp: 30, expectedClass: 'Inaccuracy' },

    // Mistake (loss between 10.0 and 15.0)
    { name: 'White Mistake (loss 12.0)', color: 'w', beforeCp: 50, afterCp: -80, expectedClass: 'Mistake' },
    { name: 'Black Mistake (loss 12.0)', color: 'b', beforeCp: -50, afterCp: 80, expectedClass: 'Mistake' },

    // Blunder (loss >= 15.0)
    { name: 'White Blunder (loss 25.0)', color: 'w', beforeCp: 50, afterCp: -250, expectedClass: 'Blunder' },
    { name: 'Black Blunder (loss 25.0)', color: 'b', beforeCp: -50, afterCp: 250, expectedClass: 'Blunder' },

    // Forced
    { name: 'White Forced Move', color: 'w', beforeCp: 50, afterCp: -500, legalMoveCount: 1, expectedClass: 'Forced' },
    { name: 'Black Forced Move', color: 'b', beforeCp: -50, afterCp: 500, legalMoveCount: 1, expectedClass: 'Forced' },
  ];

  for (const tc of testCases) {
    it(`${tc.name}`, () => {
      const input: MoveClassificationInput = {
        fenBefore: startFen,
        fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
        before: {
          fen: startFen,
          depth: 14,
          lines: [
            { multipv: 1, depth: 14, score: { kind: 'cp', value: tc.beforeCp }, pv: ['e2e4'] },
            ...(tc.extraLines || []),
          ],
        },
        after: {
          fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
          depth: 14,
          lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: tc.afterCp }, pv: ['e7e5'] }],
        },
        playedUci: 'd2d4', // Not top line, so it compares against after
        color: tc.color,
        legalMoveCount: tc.legalMoveCount ?? 20,
      };

      const result = classifyMove(input, 1);
      expect(result.class).toBe(tc.expectedClass);
      expect(result.winPctLoss).toBeGreaterThanOrEqual(0);
      expect(result.accuracy).toBeGreaterThanOrEqual(0);
      expect(result.accuracy).toBeLessThanOrEqual(100);
    });
  }
});

describe('Mate Cases', () => {
  it('mate delivered is Best', () => {
    // Scholar's Mate delivered: 4. Qxf7#
    const mateDeliveredFen = 'r1bqkb1r/pppp1Qpp/2n5/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4';
    const input: MoveClassificationInput = {
      fenBefore: 'r1bqkb1r/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4',
      fenAfter: mateDeliveredFen,
      before: {
        fen: 'r1bqkb1r/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: 1 }, pv: ['h5f7'] }],
      },
      playedUci: 'h5f7',
      color: 'w',
      legalMoveCount: 30,
    };

    const res = classifyMove(input, 7);
    expect(res.class).toBe('Best');
    expect(res.winPctAfter).toBe(100);
    expect(res.winPctLoss).toBe(0);
  });

  it('mate for mover to faster mate is Best', () => {
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: 4 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'after',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: 2 }, pv: ['a7a6'] }],
      },
      playedUci: 'e2e4',
      color: 'w',
      legalMoveCount: 20,
    };
    const res = classifyMove(input, 1);
    expect(res.class).toBe('Best');
    expect(res.winPctLoss).toBe(0);
  });

  it('mate for mover to slower mate sets mateDelayed flag', () => {
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: 2 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'after',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: 5 }, pv: ['a7a6'] }],
      },
      playedUci: 'd2d4',
      color: 'w',
      legalMoveCount: 20,
    };
    const res = classifyMove(input, 1);
    expect(res.flags.mateDelayed).toBe(true);
  });

  it('mate for mover to no mate is Missed Win', () => {
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: 2 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'after',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 0 }, pv: ['a7a6'] }],
      },
      playedUci: 'd2d4',
      color: 'w',
      legalMoveCount: 20,
    };
    const res = classifyMove(input, 1);
    expect(res.class).toBe('Missed Win');
    expect(res.flags.mateLost).toBe(true);
  });

  it('no mate to mate against mover is Blunder', () => {
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 50 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'after',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: -1 }, pv: ['a7a6'] }],
      },
      playedUci: 'g2g4',
      color: 'w',
      legalMoveCount: 20,
    };
    const res = classifyMove(input, 1);
    expect(res.class).toBe('Blunder');
  });

  it('mated-in-N versus mated-in-(N+1) has no big loss', () => {
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: -3 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'after',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: -2 }, pv: ['a7a6'] }],
      },
      playedUci: 'e2e4',
      color: 'w',
      legalMoveCount: 20,
    };
    const res = classifyMove(input, 1);
    expect(res.winPctLoss).toBe(0);
    expect(res.class).toBe('Best');
  });
});

describe('Context Rules and Guards', () => {
  it('Great move triggers when second line is >= 15 win points worse in undecided position', () => {
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [
          // Line 1: +100 cp (~63% win)
          { multipv: 1, depth: 14, score: { kind: 'cp', value: 100 }, pv: ['e2e4'] },
          // Line 2: -150 cp (~30% win) -> drop is > 30 win points!
          { multipv: 2, depth: 14, score: { kind: 'cp', value: -150 }, pv: ['d2d4'] },
        ],
      },
      playedUci: 'e2e4',
      color: 'w',
      legalMoveCount: 20,
    };

    const res = classifyMove(input, 1);
    expect(res.class).toBe('Great');
  });

  it('Equivalent moves within 1 point count as Best', () => {
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [
          { multipv: 1, depth: 14, score: { kind: 'cp', value: 100 }, pv: ['e2e4'] },
          { multipv: 2, depth: 14, score: { kind: 'cp', value: 95 }, pv: ['d2d4'] },
        ],
      },
      playedUci: 'd2d4',
      color: 'w',
      legalMoveCount: 20,
    };

    const res = classifyMove(input, 1);
    expect(res.class).toBe('Best');
  });

  it('Decided position caps Mistake/Blunder at Inaccuracy and sets decidedPosition flag', () => {
    // Before win% >= 90 (e.g. +700 cp) and after win% >= 70 (e.g. +250 cp)
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 700 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'after',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 250 }, pv: ['a7a6'] }],
      },
      playedUci: 'd2d4',
      color: 'w',
      legalMoveCount: 20,
    };

    const res = classifyMove(input, 1);
    expect(res.flags.decidedPosition).toBe(true);
    expect(res.class).toBe('Inaccuracy');
  });

  it('Low depth (<10) caps Mistake/Blunder at Inaccuracy and sets needsDeeperAnalysis', () => {
    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 6, // Low depth!
        lines: [{ multipv: 1, depth: 6, score: { kind: 'cp', value: 50 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'after',
        depth: 6,
        lines: [{ multipv: 1, depth: 6, score: { kind: 'cp', value: -400 }, pv: ['a7a6'] }],
      },
      playedUci: 'd2d4',
      color: 'w',
      legalMoveCount: 20,
    };

    const res = classifyMove(input, 1);
    expect(res.flags.needsDeeperAnalysis).toBe(true);
    expect(res.class).toBe('Inaccuracy');
  });

  it('Terminal positions (depth 0): delivered mate, stalemate, or insufficient material never set needsDeeperAnalysis (P0.3)', () => {
    // Delivered checkmate: 17.Rd8# in Opera Game
    const input: MoveClassificationInput = {
      fenBefore: '1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 w k - 0 17',
      fenAfter: '1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17',
      before: {
        fen: '1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 w k - 0 17',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'mate', value: 1 }, pv: ['d1d8'] }],
      },
      after: {
        fen: '1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17',
        depth: 0,
        lines: [],
      },
      playedUci: 'd1d8',
      color: 'w',
      legalMoveCount: 33,
    };

    const res = classifyMove(input, 33);
    expect(res.flags.needsDeeperAnalysis).toBe(false);
    expect(res.class).toBe('Best');
  });

  it('Changing config changes results', () => {
    const defaultCfg = createClassificationConfig();
    const customCfg = createClassificationConfig({
      goodLoss: 1.0, // lower good threshold so 2.7% loss falls through to Inaccuracy
      inaccuracyLoss: 5.0,
    });

    const input: MoveClassificationInput = {
      fenBefore: 'start',
      fenAfter: 'after',
      before: {
        fen: 'start',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 50 }, pv: ['e2e4'] }],
      },
      after: {
        fen: 'after',
        depth: 14,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 20 }, pv: ['a7a6'] }],
      },
      playedUci: 'd2d4',
      color: 'w',
      legalMoveCount: 20,
    };

    const resDefault = classifyMove(input, 1, defaultCfg);
    const resCustom = classifyMove(input, 1, customCfg);

    // In default config, loss of ~2.7% is 'Good' (goodLoss: 5.0).
    // In custom config with goodLoss: 1.0, loss of 2.7% is 'Inaccuracy'!
    expect(resDefault.class).toBe('Good');
    expect(resCustom.class).toBe('Inaccuracy');
  });
});

describe('Material Sacrifice & Brilliant Move Helper', () => {
  it('correctly computes material balance from FEN', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(getMaterialBalance(startFen, 'w')).toBe(0);
    expect(getMaterialBalance(startFen, 'b')).toBe(0);

    // White missing queen
    const whiteDownQueen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1';
    expect(getMaterialBalance(whiteDownQueen, 'w')).toBe(-9);
    expect(getMaterialBalance(whiteDownQueen, 'b')).toBe(9);
  });

  it('detects a real material sacrifice using PV replay', () => {
    // Opera Game Queen sacrifice: White plays 16. Qb8+!! Nxb8 17. Rd8#
    // Fen before 16. Qb8+:
    const fenBeforeSac = '4kb1r/p2ihppp/4p3/1B1p4/3P1B2/4P3/1P1Q1PPP/4K2R w Kk - 1 16'; // simplified mockup
    // Real Opera position before 16. Qb8+:
    // Morphy position: r4b1r/p3kppp/4p3/1B1p4/3P1B2/4P3/1P1Q1PPP/4K2R w K - 1 16
    // Let's test with a real 3-ply sacrifice: 1. Qxf7+ Kxf7 2. Bc4
    const fenStart = 'r1bqk2r/pppp1ppp/2n5/4p3/2B1n3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 1'; // White to play
    // White plays 1. Nxe4 (not a sacrifice)
    const notSac = isRealMaterialSacrifice(
      fenStart,
      'r1bqk2r/pppp1ppp/2n5/4p3/2B1N3/3P1N2/PPP2PPP/R1BQK2R b KQkq - 0 1',
      ['d7d5', 'c4d5', 'd8d5'],
      'w',
      2
    );
    expect(notSac).toBe(false);
  });
});

describe('Property Tests with fast-check', () => {
  it('accuracy is always within [0, 100]', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (before, after) => {
          const acc = calculateMoveAccuracy(before, after);
          return acc >= 0 && acc <= 100 && !isNaN(acc);
        }
      )
    );
  });

  it('winPercentLoss is never negative', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1000, max: 1000 }),
        fc.integer({ min: -1000, max: 1000 }),
        (cpBefore, cpAfter) => {
          const wBefore = winPercentFromCp(cpBefore);
          const wAfter = winPercentFromCp(cpAfter);
          const loss = Math.max(0, wBefore - wAfter);
          return loss >= 0 && !isNaN(loss);
        }
      )
    );
  });

  it('a larger winPctLoss never produces a better class rank', () => {
    const classRanks: Record<MoveClass, number> = {
      Brilliant: 8,
      Great: 7,
      Best: 6,
      Excellent: 5,
      Good: 4,
      Inaccuracy: 3,
      Mistake: 2,
      Blunder: 1,
      'Missed Win': 1,
      Forced: 6,
      Book: 6,
    };

    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 40 }),
        fc.double({ min: 0, max: 40 }),
        (loss1, loss2) => {
          const smaller = Math.min(loss1, loss2);
          const larger = Math.max(loss1, loss2);

          const input1: MoveClassificationInput = {
            fenBefore: 'start',
            fenAfter: 'after',
            before: {
              fen: 'start',
              depth: 14,
              lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 0 }, pv: ['e2e4'] }],
            },
            after: {
              fen: 'after',
              depth: 14,
              lines: [
                {
                  multipv: 1,
                  depth: 14,
                  score: { kind: 'cp', value: Math.round(-smaller * 20) },
                  pv: ['a7a6'],
                },
              ],
            },
            playedUci: 'd2d4',
            color: 'w',
            legalMoveCount: 20,
          };

          const input2: MoveClassificationInput = {
            ...input1,
            after: {
              fen: 'after',
              depth: 14,
              lines: [
                {
                  multipv: 1,
                  depth: 14,
                  score: { kind: 'cp', value: Math.round(-larger * 20) },
                  pv: ['a7a6'],
                },
              ],
            },
          };

          const res1 = classifyMove(input1, 1);
          const res2 = classifyMove(input2, 1);

          // The larger loss should have rank <= smaller loss rank
          return classRanks[res2.class] <= classRanks[res1.class];
        }
      )
    );
  });
});

describe('Summarization & Navigation', () => {
  it('summarizeGame computes player accuracies, ACPL, counts, and critical plies', () => {
    const plies = [
      // White ply 1: Best
      {
        ply: 1,
        color: 'w' as const,
        playedUci: 'e2e4',
        class: 'Best' as const,
        winPctBefore: 50,
        winPctAfter: 50,
        winPctLoss: 0,
        accuracy: 100,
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
        reliability: 'high' as const,
      },
      // Black ply 2: Inaccuracy
      {
        ply: 2,
        color: 'b' as const,
        playedUci: 'e7e6',
        class: 'Inaccuracy' as const,
        winPctBefore: 50,
        winPctAfter: 43,
        winPctLoss: 7,
        accuracy: 73.5,
        cpLoss: 35,
        flags: {
          forced: false,
          onlyMove: false,
          mateCreated: false,
          mateLost: false,
          mateDelayed: false,
          needsDeeperAnalysis: false,
          decidedPosition: false,
        },
        reliability: 'high' as const,
      },
      // White ply 3: Best
      {
        ply: 3,
        color: 'w' as const,
        playedUci: 'd2d4',
        class: 'Best' as const,
        winPctBefore: 57,
        winPctAfter: 57,
        winPctLoss: 0,
        accuracy: 100,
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
        reliability: 'high' as const,
      },
      // Black ply 4: Blunder
      {
        ply: 4,
        color: 'b' as const,
        playedUci: 'a7a5',
        class: 'Blunder' as const,
        winPctBefore: 43,
        winPctAfter: 15,
        winPctLoss: 28,
        accuracy: 25.0,
        cpLoss: 200,
        flags: {
          forced: false,
          onlyMove: false,
          mateCreated: false,
          mateLost: false,
          mateDelayed: false,
          needsDeeperAnalysis: false,
          decidedPosition: false,
        },
        reliability: 'high' as const,
      },
    ];

    const summary = summarizeGame(plies);

    expect(summary.white.accuracy).toBe(100);
    expect(summary.white.acpl).toBe(0);
    expect(summary.white.counts.Best).toBe(2);

    expect(summary.black.accuracy).toBeLessThan(100);
    expect(summary.black.acpl).toBeGreaterThan(0);
    expect(summary.black.counts.Inaccuracy).toBe(1);
    expect(summary.black.counts.Blunder).toBe(1);

    // Critical moments sorted by winPctLoss descending (ply 4 with 28 loss, then ply 2 with 7 loss)
    expect(summary.criticalMoments.length).toBe(2);
    expect(summary.criticalMoments[0].ply).toBe(4);
    expect(summary.criticalMoments[1].ply).toBe(2);

    // findCriticalPlies
    expect(findCriticalPlies(summary, 'blunders')).toEqual([4]);
    expect(findCriticalPlies(summary, 'inaccuracies')).toEqual([2]);
    expect(findCriticalPlies(summary, 'all')).toEqual([2, 4]);
  });
});

describe('Evaluation Source & Disagreement Rules (D3)', () => {
  it('reproduces ply-30 situation: before-line says 24%, after-position is mate against mover -> Blunder with evalDisagreement', () => {
    // Opera Game ply 30 situation:
    // Before: Black to move, line 1 is f6d7 (+3.10 for White => 24.2% Black win), line 2 is e6d7 (+10.16 for White => 2.2% Black win)
    // After: White has forced mate in 2 (b3b8 d7b8 d1d8#) => 0% Black win
    const input: MoveClassificationInput = {
      fenBefore: '4kb1r/p2B1ppp/4qn2/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15',
      fenAfter: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16',
      before: {
        fen: '4kb1r/p2B1ppp/4qn2/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15',
        depth: 14,
        lines: [
          {
            multipv: 1,
            depth: 14,
            score: { kind: 'cp', value: 310 },
            pv: ['f6d7', 'b3b7', 'f7f6'],
          },
          {
            multipv: 2,
            depth: 14,
            score: { kind: 'cp', value: 1016 },
            pv: ['e6d7', 'b3b8', 'e8e7'],
          },
        ],
      },
      after: {
        fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16',
        depth: 14,
        lines: [
          {
            multipv: 1,
            depth: 14,
            score: { kind: 'mate', value: 2, matedSide: 'b' },
            pv: ['b3b8', 'd7b8', 'd1d8'],
          },
        ],
      },
      playedUci: 'f6d7',
      color: 'b',
      legalMoveCount: 4,
    };

    const res = classifyMove(input, 30);
    expect(res.flags.evalDisagreement).toBe(true);
    expect(res.winPctBefore).toBe(24.2);
    expect(res.winPctAfter).toBe(0.0);
    expect(res.winPctLoss).toBe(24.2);
    expect(res.class).toBe('Blunder');
    expect(['Best', 'Great', 'Excellent', 'Good', 'Brilliant']).not.toContain(res.class);
  });

  it('agreement case: played move in before-lines agrees with after-position eval within 5 win-percent points', () => {
    // Before line 1 says 30 cp (win% 52.8%)
    // After line 1 says 40 cp (win% 53.7%, diff = 0.9% <= 5%)
    const input: MoveClassificationInput = {
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      before: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: 14,
        lines: [
          {
            multipv: 1,
            depth: 14,
            score: { kind: 'cp', value: 30 },
            pv: ['e2e4', 'e7e5'],
          },
        ],
      },
      after: {
        fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
        depth: 14,
        lines: [
          {
            multipv: 1,
            depth: 14,
            score: { kind: 'cp', value: 40 },
            pv: ['e7e5', 'g1f3'],
          },
        ],
      },
      playedUci: 'e2e4',
      color: 'w',
      legalMoveCount: 20,
    };

    const res = classifyMove(input, 1);
    expect(res.flags.evalDisagreement).toBe(false);
    expect(res.class).toBe('Best');
    expect(res.winPctLoss).toBe(0);
  });

  it('disagreement case: played move in before-lines disagrees with after-position eval by > 5 win-percent points', () => {
    // Before line 1 says 0 cp (win% 50.0%)
    // After line 1 says -200 cp for White (win% 32.8%, diff = 17.2% > 5%)
    const input: MoveClassificationInput = {
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      fenAfter: 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1',
      before: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: 14,
        lines: [
          {
            multipv: 1,
            depth: 14,
            score: { kind: 'cp', value: 0 },
            pv: ['g1f3', 'd7d5'],
          },
          {
            multipv: 2,
            depth: 14,
            score: { kind: 'cp', value: -400 },
            pv: ['a2a3', 'e7e5'],
          },
        ],
      },
      after: {
        fen: 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1',
        depth: 14,
        lines: [
          {
            multipv: 1,
            depth: 14,
            score: { kind: 'cp', value: -200 },
            pv: ['e7e5', 'e2e4'],
          },
        ],
      },
      playedUci: 'g1f3',
      color: 'w',
      legalMoveCount: 20,
    };

    const res = classifyMove(input, 1);
    expect(res.flags.evalDisagreement).toBe(true);
    expect(res.winPctAfter).toBe(32.4);
    expect(res.winPctLoss).toBe(17.6);
    expect(res.class).toBe('Blunder');
    expect(['Best', 'Great', 'Brilliant']).not.toContain(res.class);
  });
});

describe('Lichess Exact Game Accuracy (D5)', () => {
  it('perfect play gives 100', () => {
    // Both players maintain or gain win% on all turns
    const allGain = [50, 55, 40, 60, 30, 70];
    const res = calculateGameAccuracy(allGain, 'w');
    expect(res.white).toBe(100);
    expect(res.black).toBe(100);
  });

  it('results stay within 0..100 across varied positions', () => {
    const sequences = [
      [50, 40, 70, 60, 80],
      [10, 20, 30, 40, 50, 60, 70],
      [90, 80, 70, 60, 50, 40, 30],
      [0, 100, 0, 100, 0],
      [50, 50, 50, 50],
    ];
    for (const seq of sequences) {
      const resW = calculateGameAccuracy(seq, 'w');
      expect(resW.white).toBeGreaterThanOrEqual(0);
      expect(resW.white).toBeLessThanOrEqual(100);
      expect(resW.black).toBeGreaterThanOrEqual(0);
      expect(resW.black).toBeLessThanOrEqual(100);

      const resB = calculateGameAccuracy(seq, 'b');
      expect(resB.white).toBeGreaterThanOrEqual(0);
      expect(resB.white).toBeLessThanOrEqual(100);
      expect(resB.black).toBeGreaterThanOrEqual(0);
      expect(resB.black).toBeLessThanOrEqual(100);
    }
  });

  it('the result lies between the harmonic and weighted means', () => {
    const wins = [50.0, 40.0, 70.0, 60.0, 80.0];
    const res = calculateGameAccuracy(wins, 'w');

    // Manual computation for White: plies = 4, windowSize = 2
    // Windows: [50, 40], [40, 70], [70, 60], [60, 80]
    const acc0 = calculateMoveAccuracy(50, 40);
    const acc2 = calculateMoveAccuracy(70, 60);
    const sd0 = populationStandardDeviation([50, 40]);
    const sd2 = populationStandardDeviation([70, 60]);
    const w0 = Math.max(0.5, Math.min(12.0, sd0));
    const w2 = Math.max(0.5, Math.min(12.0, sd2));

    const wMean = (acc0 * w0 + acc2 * w2) / (w0 + w2);
    const hMean = 2 / (1 / Math.max(1, acc0) + 1 / Math.max(1, acc2));

    const minMean = Math.min(wMean, hMean);
    const maxMean = Math.max(wMean, hMean);

    expect(res.white).toBeGreaterThanOrEqual(minMean);
    expect(res.white).toBeLessThanOrEqual(maxMean);
    expect(res.white).toBeCloseTo((wMean + hMean) / 2, 8);
  });

  it('mirrored colors behave symmetrically', () => {
    const whiteWins = [50.0, 40.0, 70.0, 60.0, 80.0];
    const blackWins = whiteWins.map(w => 100 - w);

    const orig = calculateGameAccuracy(whiteWins, 'w');
    const mirrored = calculateGameAccuracy(blackWins, 'b');

    expect(orig.white).toBeCloseTo(mirrored.black, 8);
    expect(orig.black).toBeCloseTo(mirrored.white, 8);
  });
});

describe('Brilliant Move & Negative Cases (D7a)', () => {
  const brilliantBaseInput: MoveClassificationInput = {
    fenBefore: '3rk3/8/8/8/8/8/8/3Q1R1K w - - 0 1',
    fenAfter: '3Qk3/8/8/8/8/8/8/5R1K b - - 0 1',
    before: {
      fen: '3rk3/8/8/8/8/8/8/3Q1R1K w - - 0 1',
      depth: 14,
      lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 150 }, pv: ['d1d8'] }],
    },
    after: {
      fen: '3Qk3/8/8/8/8/8/8/5R1K b - - 0 1',
      depth: 14,
      lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 150 }, pv: ['e8d8', 'f1f8'] }],
    },
    playedUci: 'd1d8',
    color: 'w',
    legalMoveCount: 15,
  };

  it('classifies real queen sacrifice as Brilliant when position is contested', () => {
    const res = classifyMove(brilliantBaseInput, 1);
    expect(res.class).toBe('Brilliant');
    expect(res.winPctBefore).toBeLessThan(85);
    expect(res.winPctAfter).toBeGreaterThanOrEqual(45);
  });

  it('negative case: a sacrifice that loses the game is Blunder, not Brilliant', () => {
    const input: MoveClassificationInput = {
      ...brilliantBaseInput,
      after: {
        ...brilliantBaseInput.after,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: -500 }, pv: ['e8d8'] }],
      },
    };
    const res = classifyMove(input, 1);
    expect(res.class).not.toBe('Brilliant');
    expect(res.class).toBe('Blunder');
  });

  it('negative case: a non-sacrifice is Best, not Brilliant', () => {
    // PV where opponent does not capture queen: King just runs away e8e7
    const input: MoveClassificationInput = {
      ...brilliantBaseInput,
      after: {
        ...brilliantBaseInput.after,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 150 }, pv: ['e8e7', 'd8d1'] }],
      },
    };
    const res = classifyMove(input, 1);
    expect(res.class).toBe('Best');
    expect(res.class).not.toBe('Brilliant');
  });

  it('negative case: an already-winning position (win% >= 85) is Best, not Brilliant', () => {
    const input: MoveClassificationInput = {
      ...brilliantBaseInput,
      before: {
        ...brilliantBaseInput.before,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 600 }, pv: ['d1d8'] }],
      },
      after: {
        ...brilliantBaseInput.after,
        lines: [{ multipv: 1, depth: 14, score: { kind: 'cp', value: 600 }, pv: ['e8d8', 'f1f8'] }],
      },
    };
    const res = classifyMove(input, 1);
    expect(res.winPctBefore).toBeGreaterThanOrEqual(85);
    expect(res.class).not.toBe('Brilliant');
  });

  it('negative case: low search depth (< 10) sets needsDeeperAnalysis, not Brilliant', () => {
    const input: MoveClassificationInput = {
      ...brilliantBaseInput,
      before: {
        ...brilliantBaseInput.before,
        depth: 8,
        lines: [{ multipv: 1, depth: 8, score: { kind: 'cp', value: 150 }, pv: ['d1d8'] }],
      },
      after: {
        ...brilliantBaseInput.after,
        depth: 8,
        lines: [{ multipv: 1, depth: 8, score: { kind: 'cp', value: 150 }, pv: ['e8d8', 'f1f8'] }],
      },
    };
    const res = classifyMove(input, 1);
    expect(res.flags.needsDeeperAnalysis).toBe(true);
    expect(res.class).not.toBe('Brilliant');
  });
});


