import { calculateAcpl, calculateGameAccuracy } from './accuracy';
import { CriticalMoment, GameClassificationSummary, MoveClass, MoveClassification, PlayerStats } from './types';

function createEmptyCounts(): Record<MoveClass, number> {
  return {
    Brilliant: 0,
    Great: 0,
    Best: 0,
    Excellent: 0,
    Good: 0,
    Inaccuracy: 0,
    Mistake: 0,
    Blunder: 0,
    'Missed Win': 0,
    Forced: 0,
    Book: 0,
  };
}

/**
 * Summarizes the classified plies for a full game.
 * Computes per-player accuracy (volatility-weighted harmonic mean), ACPL,
 * class counts, and extracts sorted critical moments.
 */
export function summarizeGame(plyClassifications: MoveClassification[]): GameClassificationSummary {
  const whiteMoves: MoveClassification[] = [];
  const blackMoves: MoveClassification[] = [];

  const whiteCounts = createEmptyCounts();
  const blackCounts = createEmptyCounts();

  const criticalMoments: CriticalMoment[] = [];

  for (const move of plyClassifications) {
    if (move.color === 'w') {
      whiteMoves.push(move);
      whiteCounts[move.class]++;
    } else {
      blackMoves.push(move);
      blackCounts[move.class]++;
    }

    // Critical moments: any inaccuracy, mistake, blunder, missed win, or significant win% swing (>= 5.0)
    if (
      move.class === 'Inaccuracy' ||
      move.class === 'Mistake' ||
      move.class === 'Blunder' ||
      move.class === 'Missed Win' ||
      move.winPctLoss >= 5.0
    ) {
      criticalMoments.push({
        ply: move.ply,
        color: move.color,
        playedUci: move.playedUci,
        bestUci: move.bestUci,
        class: move.class,
        winPctLoss: move.winPctLoss,
        winPctBefore: move.winPctBefore,
        winPctAfter: move.winPctAfter,
      });
    }
  }

  // Sort critical moments descending by win-percent swing
  criticalMoments.sort((a, b) => b.winPctLoss - a.winPctLoss);

  // Build White-perspective win percent sequence for all positions (ply 0 through N)
  let gameAccuracy = { white: 100, black: 100 };
  if (plyClassifications.length > 0) {
    const firstMove = plyClassifications[0];
    const initialWinWhite = firstMove.color === 'w' ? firstMove.winPctBefore : 100 - firstMove.winPctBefore;
    const allWinPercents = [
      initialWinWhite,
      ...plyClassifications.map(m => (m.color === 'w' ? m.winPctAfter : 100 - m.winPctAfter)),
    ];
    const startColor = firstMove.color;
    const rawAcc = calculateGameAccuracy(allWinPercents, startColor);
    gameAccuracy = {
      white: Math.round(rawAcc.white * 10) / 10,
      black: Math.round(rawAcc.black * 10) / 10,
    };
  }

  const whiteStats: PlayerStats = {
    accuracy: gameAccuracy.white,
    acpl: calculateAcpl(whiteMoves.map(m => m.cpLoss)),
    counts: whiteCounts,
  };

  const blackStats: PlayerStats = {
    accuracy: gameAccuracy.black,
    acpl: calculateAcpl(blackMoves.map(m => m.cpLoss)),
    counts: blackCounts,
  };

  return {
    white: whiteStats,
    black: blackStats,
    criticalMoments,
    classifications: plyClassifications,
  };
}

export type CriticalKind = 'all' | 'mistakes' | 'blunders' | 'inaccuracies';

/**
 * Pure helper function to find chronological ply indices matching mistake categories.
 * Used for next/previous mistake navigation in the UI.
 */
export function findCriticalPlies(
  summary: GameClassificationSummary,
  kind: CriticalKind = 'all'
): number[] {
  const matchingPlies: number[] = [];
  const list = summary.classifications || summary.criticalMoments || [];

  for (const move of list) {
    let match: boolean;
    switch (kind) {
      case 'blunders':
        match = move.class === 'Blunder';
        break;
      case 'mistakes':
        match = move.class === 'Mistake';
        break;
      case 'inaccuracies':
        match = move.class === 'Inaccuracy';
        break;
      case 'all':
      default:
        match =
          move.class === 'Blunder' ||
          move.class === 'Mistake' ||
          move.class === 'Inaccuracy' ||
          move.class === 'Missed Win';
        break;
    }

    if (match) {
      matchingPlies.push(move.ply);
    }
  }

  return matchingPlies.sort((a, b) => a - b);
}
