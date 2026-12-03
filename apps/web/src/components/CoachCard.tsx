'use client';
import React from 'react';
import { getCoachAdvice, CLASS_SYMBOLS, MoveClassification, ChessPosition, AnalysisVariation } from '@chess/core';

export interface CoachCardProps {
  classification: MoveClassification | null;
  position: ChessPosition | null;
  variations: AnalysisVariation[];
  ecoCode: string | undefined;
  onShowBestLine: (uci: string) => void;
  onRetryMistake: (fen: string, bestUci: string, classification: MoveClassification) => void;
}

const errorClasses = ['Inaccuracy', 'Mistake', 'Blunder', 'Missed Win'];

const getClassColor = (classification: MoveClassification): string => {
  switch (classification.class) {
    case 'Brilliant':
    case 'Great':
      return 'text-emerald-400 dark:text-emerald-400';
    case 'Best':
      return 'text-sky-400 dark:text-sky-400';
    case 'Excellent':
      return 'text-blue-400 dark:text-blue-400';
    case 'Good':
      return 'text-violet-400 dark:text-violet-400';
    case 'Inaccuracy':
      return 'text-amber-400 dark:text-amber-400';
    case 'Mistake':
      return 'text-orange-400 dark:text-orange-400';
    case 'Blunder':
      return 'text-red-400 dark:text-red-400';
    case 'Missed Win':
      return 'text-rose-500 dark:text-rose-500';
    default:
      return 'text-[var(--text-secondary)]';
  }
};

export const CoachCard = React.memo<CoachCardProps>(({
  classification,
  position,
  variations,
  ecoCode,
  onShowBestLine,
  onRetryMistake,
}) => {
  if (!classification) {
    return (
      <div
        data-testid="coach-card"
        className="text-center py-8 text-[var(--text-muted)] text-xs"
      >
        No analysis available for this position.
      </div>
    );
  }

  const advice = getCoachAdvice({
    move: classification.playedUci,
    classification,
    position: position!,
    variations,
    ecoCode,
  });

  const isError = errorClasses.includes(classification.class);
  const classColor = getClassColor(classification);

  return (
    <div
      data-testid="coach-card"
      role="article"
      aria-label={`Move classification: ${classification.class}`}
      className="coach-card-inner flex flex-col gap-3"
    >
      {/* Classification badge + swing */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            data-testid="coach-card-class-badge"
            className={`font-mono font-bold text-sm ${classColor}`}
          >
            {CLASS_SYMBOLS[classification.class]} {classification.class}
          </span>
        </div>
        <span
          data-testid="coach-card-swing"
          className="text-xs font-mono text-[var(--text-secondary)]"
        >
          -{classification.winPctLoss.toFixed(1)}% win chance · {classification.cpLoss} cp
        </span>
      </div>

      {/* Coach explanation */}
      {advice && (
        <p
          data-testid="coach-card-text"
          className="text-xs text-[var(--text-secondary)] leading-relaxed min-h-[3rem] max-h-[5rem] overflow-y-auto"
        >
          {advice.text}
          {advice.refutation && (
            <span className="ml-2 text-[11px] opacity-70 font-mono">{advice.refutation}</span>
          )}
          {advice.motif && (
            <span className="ml-2 text-[11px] opacity-60">Motif: {advice.motif}</span>
          )}
        </p>
      )}

      {/* Action buttons */}
      <div className="flex gap-2 pt-1">
        <button
          data-testid="coach-card-show-best"
          onClick={() => onShowBestLine(classification.bestUci || '')}
          className="btn-secondary text-xs px-3 py-1.5 rounded font-semibold transition cursor-pointer"
        >
          Show Best Line
        </button>
        {isError && classification.playedUci && (
          <button
            data-testid="coach-card-retry"
            onClick={() => {
              const fen = position?.fen() || '';
              onRetryMistake(fen, classification.bestUci || '', classification);
            }}
            className="btn-primary text-xs px-3 py-1.5 rounded font-semibold transition cursor-pointer"
          >
            Retry Mistake
          </button>
        )}
      </div>
    </div>
  );
});
CoachCard.displayName = 'CoachCard';