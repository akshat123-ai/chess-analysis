import { calculateAcpl, calculateGameAccuracy, weightedMean, harmonicMean, populationStandardDeviation } from './accuracy';
import { CriticalMoment, GameClassificationSummary, MoveClass, MoveClassification, PlayerStats } from './types';
import { calculateMaterial } from '../material';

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
export function summarizeGame(plyClassifications: MoveClassification[]): GameClassificationSummary & { phaseAccuracy: PhaseAccuracy; performanceElo: PerformanceElo } {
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

  const baseSummary: GameClassificationSummary = {
    white: whiteStats,
    black: blackStats,
    criticalMoments,
    classifications: plyClassifications,
  };

  // Compute phase accuracy and performance Elo
  const phaseAccuracy = calculatePhaseAccuracy(plyClassifications, plyClassifications.length);
  const performanceElo = calculatePerformanceElo(baseSummary);

  return {
    ...baseSummary,
    phaseAccuracy,
    performanceElo,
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

/**
 * Phase Accuracy — Opening / Middlegame / Endgame split
 * Per D-11: Opening = first 15 plies OR pieceCount > 32; Endgame = pieceCount <= 16; Middlegame = between
 * Accuracy per phase uses same weighted+harmonic mean methodology as overall accuracy.
 */
export interface PhaseAccuracy {
  opening: number | null;
  middlegame: number | null;
  endgame: number | null;
}

/**
 * Performance Elo — Lichess-style estimation for White and Black
 * Per D-12: Base = 1500 + (accuracy - 50) * 20 - ACPL * 2 ± opponentAdj
 * Opponent adjustment = (opponentAcc - 50) * 5
 * Clamped to [100, 3000]
 */
export interface PerformanceElo {
  white: number | null;
  black: number | null;
}

function countPieces(fen: string | undefined): number {
  if (!fen) return 32; // Default to starting position piece count
  const boardPart = fen.split(' ')[0];
  return boardPart.split('').filter(c => c !== '/' && c !== '1' && c !== '2' && c !== '3' && c !== '4' && c !== '5' && c !== '6' && c !== '7' && c !== '8').length;
}

function calculatePhaseAccuracyForMoves(moves: MoveClassification[]): number | null {
  if (moves.length === 0) return null;

  // Build win-percent sequence for these moves
  // We need the winPctBefore of the first move and winPctAfter of all moves
  // from the perspective of the side to move
  const firstMove = moves[0];
  const startColor = firstMove.color;
  const initialWin = firstMove.color === 'w' ? firstMove.winPctBefore : 100 - firstMove.winPctBefore;

  const allWinPercents = [
    initialWin,
    ...moves.map(m => (m.color === 'w' ? m.winPctAfter : 100 - m.winPctAfter)),
  ];

  const rawAcc = calculateGameAccuracy(allWinPercents, startColor);
  const accuracy = startColor === 'w' ? rawAcc.white : rawAcc.black;
  return Math.round(accuracy * 10) / 10;
}

/**
 * Calculates Opening / Middlegame / Endgame accuracy from classifications.
 * Phase boundaries:
 * - Opening: ply <= 15 OR pieceCount > 32 (ply takes precedence for opening boundary)
 * - Endgame: pieceCount <= 16
 * - Middlegame: everything else
 * Returns null for phases with 0 moves.
 */
export function calculatePhaseAccuracy(
  classifications: MoveClassification[],
  totalPlies: number
): PhaseAccuracy {
  if (classifications.length === 0) {
    return { opening: null, middlegame: null, endgame: null };
  }

  const openingMoves: MoveClassification[] = [];
  const middlegameMoves: MoveClassification[] = [];
  const endgameMoves: MoveClassification[] = [];

  for (const move of classifications) {
    const pieceCount = countPieces(move.fenBefore);
    const isOpening = move.ply <= 15 || pieceCount > 32;
    const isEndgame = pieceCount <= 16;

    if (isEndgame) {
      endgameMoves.push(move);
    } else if (isOpening) {
      openingMoves.push(move);
    } else {
      middlegameMoves.push(move);
    }
  }

  return {
    opening: calculatePhaseAccuracyForMoves(openingMoves),
    middlegame: calculatePhaseAccuracyForMoves(middlegameMoves),
    endgame: calculatePhaseAccuracyForMoves(endgameMoves),
  };
}

/**
 * Calculates Estimated Performance Elo for White and Black.
 * Lichess-style formula:
 *   perf = 1500 + (accuracy - 50) * 20 - ACPL * 2 + opponentAdj
 *   opponentAdj = (opponentAccuracy - 50) * 5
 * Clamped to [100, 3000].
 * Returns null if player counts are missing.
 */
export function calculatePerformanceElo(summary: GameClassificationSummary): PerformanceElo {
  if (!summary.white.counts || !summary.black.counts) {
    return { white: null, black: null };
  }

  const whiteAcc = summary.white.accuracy;
  const blackAcc = summary.black.accuracy;
  const whiteAcpl = summary.white.acpl;
  const blackAcpl = summary.black.acpl;

  const whitePerf = Math.round(
    1500 + (whiteAcc - 50) * 20 - whiteAcpl * 2 + (blackAcc - 50) * 5
  );
  const blackPerf = Math.round(
    1500 + (blackAcc - 50) * 20 - blackAcpl * 2 + (whiteAcc - 50) * 5
  );

  return {
    white: Math.max(100, Math.min(3000, whitePerf)),
    black: Math.max(100, Math.min(3000, blackPerf)),
  };
}