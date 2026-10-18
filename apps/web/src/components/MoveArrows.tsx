import React from 'react';
import { uciToSquares, uciToSan } from '@chess/core';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export interface MoveArrowsProps {
  fen: string;
  bestMoveUci?: string | null;
  playedMoveUci?: string | null;
  flipped?: boolean;
  showBest?: boolean;
  showPlayed?: boolean;
  onToggleBest?: () => void;
  onTogglePlayed?: () => void;
}

function getSquareCenter(sq: string, flipped: boolean): { x: number; y: number } | null {
  if (!sq || sq.length < 2) return null;
  const file = sq[0].toLowerCase();
  const rank = sq[1];
  const fileIdx = FILES.indexOf(file);
  const rankIdx = RANKS.indexOf(rank);
  if (fileIdx === -1 || rankIdx === -1) return null;

  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;

  return {
    x: (col + 0.5) * 100,
    y: (row + 0.5) * 100,
  };
}

export const MoveArrowsOverlay: React.FC<{
  fen: string;
  bestMoveUci?: string | null;
  playedMoveUci?: string | null;
  flipped?: boolean;
  showBest?: boolean;
  showPlayed?: boolean;
}> = ({
  fen,
  bestMoveUci,
  playedMoveUci,
  flipped = false,
  showBest = true,
  showPlayed = true,
}) => {
  const bestSquares = bestMoveUci ? uciToSquares(bestMoveUci) : null;
  const playedSquares = playedMoveUci ? uciToSquares(playedMoveUci) : null;

  const isDifferent =
    playedMoveUci && bestMoveUci && playedMoveUci.toLowerCase() !== bestMoveUci.toLowerCase();

  const bestFrom = bestSquares ? getSquareCenter(bestSquares.from, flipped) : null;
  const bestTo = bestSquares ? getSquareCenter(bestSquares.to, flipped) : null;

  const playedFrom = playedSquares && isDifferent ? getSquareCenter(playedSquares.from, flipped) : null;
  const playedTo = playedSquares && isDifferent ? getSquareCenter(playedSquares.to, flipped) : null;

  if ((!bestSquares || !showBest) && (!playedSquares || !showPlayed || !isDifferent)) {
    return null;
  }

  const renderArrow = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    color: string,
    markerId: string,
    testId: string,
    fromSq: string,
    toSq: string
  ) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) return null;

    // Shorten end point so arrowhead doesn't overshoot
    const shorten = 28;
    const endX = to.x - (dx / len) * shorten;
    const endY = to.y - (dy / len) * shorten;

    return (
      <g key={testId} data-testid={testId} data-from={fromSq} data-to={toSq}>
        <line
          x1={from.x}
          y1={from.y}
          x2={endX}
          y2={endY}
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          markerEnd={`url(#${markerId})`}
          opacity="0.85"
        />
        <circle cx={from.x} cy={from.y} r="12" fill={color} opacity="0.85" />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 800 800"
      className="absolute inset-0 w-full h-full pointer-events-none z-20"
      data-testid="move-arrows-svg"
    >
      <defs>
        <marker
          id="arrowhead-green"
          markerWidth="6"
          markerHeight="6"
          refX="3.5"
          refY="3"
          orient="auto"
        >
          <path d="M 0 0 L 6 3 L 0 6 z" fill="#22c55e" />
        </marker>
        <marker
          id="arrowhead-amber"
          markerWidth="6"
          markerHeight="6"
          refX="3.5"
          refY="3"
          orient="auto"
        >
          <path d="M 0 0 L 6 3 L 0 6 z" fill="#f59e0b" />
        </marker>
      </defs>

      {/* Played Move Arrow (amber/orange) */}
      {showPlayed &&
        playedFrom &&
        playedTo &&
        playedSquares &&
        renderArrow(
          playedFrom,
          playedTo,
          '#f59e0b',
          'arrowhead-amber',
          'played-move-arrow',
          playedSquares.from,
          playedSquares.to
        )}

      {/* Best Move Arrow (green) */}
      {showBest &&
        bestFrom &&
        bestTo &&
        bestSquares &&
        renderArrow(
          bestFrom,
          bestTo,
          '#22c55e',
          'arrowhead-green',
          'best-move-arrow',
          bestSquares.from,
          bestSquares.to
        )}
    </svg>
  );
};

export const MoveArrowsLegend: React.FC<{
  fen: string;
  bestMoveUci?: string | null;
  playedMoveUci?: string | null;
  showBest: boolean;
  showPlayed: boolean;
  onToggleBest: () => void;
  onTogglePlayed: () => void;
}> = ({
  fen,
  bestMoveUci,
  playedMoveUci,
  showBest,
  showPlayed,
  onToggleBest,
  onTogglePlayed,
}) => {
  const bestSan = bestMoveUci ? uciToSan(fen, bestMoveUci) : null;
  const playedSan = playedMoveUci ? uciToSan(fen, playedMoveUci) : null;
  const isDifferent =
    playedMoveUci && bestMoveUci && playedMoveUci.toLowerCase() !== bestMoveUci.toLowerCase();

  return (
    <div
      data-testid="arrow-legend"
      role="group"
      aria-label="Move Arrows Legend and Toggles"
      className="flex flex-wrap items-center gap-3 text-xs text-slate-300 py-1"
    >
      {bestSan && (
        <div className="flex items-center gap-1.5">
          <button
            data-testid="toggle-best-arrow"
            aria-label={showBest ? 'Hide best move arrow' : 'Show best move arrow'}
            onClick={onToggleBest}
            className={`px-2 py-0.5 rounded font-semibold border transition-colors ${
              showBest
                ? 'bg-emerald-100 dark:bg-emerald-950/80 border-emerald-600 text-emerald-800 dark:text-emerald-300'
                : 'bg-[var(--surface-2)] border-[var(--surface-border)] text-[var(--text-secondary)]'
            }`}
          >
            {showBest ? '✓ Best' : 'Best'}
          </button>
          <span data-testid="best-arrow-label" className="font-bold text-emerald-800 dark:text-emerald-400">
            Best: {bestSan}
          </span>
        </div>
      )}

      {playedSan && isDifferent && (
        <div className="flex items-center gap-1.5">
          <button
            data-testid="toggle-played-arrow"
            aria-label={showPlayed ? 'Hide played move arrow' : 'Show played move arrow'}
            onClick={onTogglePlayed}
            className={`px-2 py-0.5 rounded font-semibold border transition-colors ${
              showPlayed
                ? 'bg-amber-100 dark:bg-amber-950/80 border-amber-600 text-amber-900 dark:text-amber-300'
                : 'bg-[var(--surface-2)] border-[var(--surface-border)] text-[var(--text-secondary)]'
            }`}
          >
            {showPlayed ? '✓ Played' : 'Played'}
          </button>
          <span data-testid="played-arrow-label" className="font-bold text-amber-900 dark:text-amber-400">
            Played: {playedSan}
          </span>
        </div>
      )}
    </div>
  );
};
