import React, { useMemo, useEffect, useCallback } from 'react';
import { useChessStore } from '../store/chessStore';
import {
  GameClassificationSummary,
  MoveClassification,
  CLASS_SYMBOLS,
  MoveClass,
  findCriticalPlies,
} from '@chess/core';

export interface SummaryPanelProps {
  summary?: GameClassificationSummary | null;
  classification?: MoveClassification[];
  onSelectPly?: (ply: number) => void;
}

export const SummaryPanel = React.memo<SummaryPanelProps>(({
  summary: propSummary,
  classification: propClassification,
  onSelectPly: propOnSelectPly,
}) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedSummaryPanel = ((window.__renderedSummaryPanel || 0) + 1);
  }
  const storeSummary = useChessStore(s => s.summary);
  const storeClassification = useChessStore(s => s.classification);
  const storeGoToPath = useChessStore(s => s.goToPath);

  const summary = propSummary !== undefined ? propSummary : storeSummary;
  const classification =
    propClassification !== undefined ? propClassification : storeClassification;

  const onSelect = useCallback(
    (ply: number) => {
      if (propOnSelectPly) {
        propOnSelectPly(ply);
      } else {
        storeGoToPath(Array(ply).fill(0));
      }
    },
    [propOnSelectPly, storeGoToPath]
  );

  // Plies considered mistakes for navigation
  const mistakePlies = useMemo(() => {
    const allowedClasses = propOnSelectPly
      ? ['Inaccuracy', 'Mistake', 'Blunder', 'Missed Win']
      : ['Mistake', 'Blunder', 'Missed Win'];

    if (classification && classification.length > 0) {
      return classification
        .filter(c => allowedClasses.includes(c.class))
        .map(c => c.ply)
        .sort((a, b) => a - b);
    }
    if (summary) {
      const list = summary.classifications || summary.criticalMoments || [];
      return list
        .filter(c => allowedClasses.includes(c.class))
        .map(c => c.ply)
        .sort((a, b) => a - b);
    }
    return [];
  }, [summary, classification, propOnSelectPly]);

  const goToNextMistake = useCallback(() => {
    if (mistakePlies.length === 0) return;
    const curPly = useChessStore.getState().currentPath.length;
    const next = mistakePlies.find(p => p > curPly);
    const target = next !== undefined ? next : mistakePlies[0];
    onSelect(target);
  }, [mistakePlies, onSelect]);

  const goToPrevMistake = useCallback(() => {
    if (mistakePlies.length === 0) return;
    const curPly = useChessStore.getState().currentPath.length;
    const reversed = [...mistakePlies].reverse();
    const prev = reversed.find(p => p < curPly);
    const target = prev !== undefined ? prev : mistakePlies[mistakePlies.length - 1];
    onSelect(target);
  }, [mistakePlies, onSelect]);

  // Global Keyboard shortcuts: 'm' / ']' for next mistake, 'Shift+M' / '[' for previous mistake
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if ((e.key === 'm' && !e.shiftKey) || e.key === ']') {
        e.preventDefault();
        goToNextMistake();
      } else if ((e.key === 'M' && e.shiftKey) || e.key === '[') {
        e.preventDefault();
        goToPrevMistake();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goToNextMistake, goToPrevMistake]);

  // Top 10 critical moments by win-percent swing
  const criticalMoments = useMemo(() => {
    if (!summary?.criticalMoments || summary.criticalMoments.length === 0) {
      // Fallback: derive from classification
      return [...classification]
        .sort((a, b) => b.winPctLoss - a.winPctLoss)
        .slice(0, 10);
    }
    return [...summary.criticalMoments]
      .sort((a, b) => b.winPctLoss - a.winPctLoss)
      .slice(0, 10);
  }, [summary, classification]);

  const jumpToFirstClassMove = (color: 'w' | 'b', cls: string) => {
    const firstMove = classification.find(c => c.color === color && c.class === cls);
    if (firstMove) {
      onSelect(firstMove.ply);
    }
  };

  if (!summary) {
    return (
      <div
        data-testid="summary-panel"
        className="bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg p-4 sm:p-6 text-center flex flex-col items-center justify-center gap-3"
      >
        <p className="text-[var(--text-secondary)] text-sm">
          No game analysis summary available yet. Run full analysis to view accuracy, ACPL, and critical moments.
        </p>
        <button
          type="button"
          data-testid="summary-start-analysis-btn"
          data-variant="primary"
          className="btn-primary text-xs cursor-pointer"
          onClick={() => {
            const tab = document.querySelector('[data-testid="tab-analysis"]') as HTMLElement;
            tab?.click();
          }}
        >
          Start analysis
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="summary-panel"
      role="region"
      aria-label="Game Analysis Summary"
      className="bg-slate-900 border border-slate-700 rounded-lg p-4 text-slate-200 shadow-xl flex flex-col gap-4"
    >
      <div className="flex justify-between items-center border-b border-slate-800 pb-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
          Game Analysis Summary
        </h2>
        <span className="text-[11px] text-slate-400">
          Shortcuts: <kbd className="bg-slate-800 px-1 py-0.5 rounded border border-slate-700 font-mono text-slate-300">m</kbd> / <kbd className="bg-slate-800 px-1 py-0.5 rounded border border-slate-700 font-mono text-slate-300">]</kbd> next, <kbd className="bg-slate-800 px-1 py-0.5 rounded border border-slate-700 font-mono text-slate-300">Shift+M</kbd> / <kbd className="bg-slate-800 px-1 py-0.5 rounded border border-slate-700 font-mono text-slate-300">[</kbd> prev
        </span>
      </div>

      {/* Accuracy & ACPL display */}
      <div className="grid grid-cols-2 gap-4 bg-slate-950/60 p-3 rounded-lg border border-slate-800">
        <div className="flex flex-col">
          <span className="text-xs text-slate-400 font-semibold uppercase">White</span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span
              data-testid="white-accuracy"
              className="text-2xl font-black text-white tracking-tight"
            >
              {summary.white.accuracy.toFixed(1)}%
            </span>
            <span data-testid="white-acpl" className="text-xs text-slate-400">
              ACPL: {summary.white.acpl.toFixed(1)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-xs text-slate-400 font-semibold uppercase">Black</span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span data-testid="black-acpl" className="text-xs text-slate-400">
              ACPL: {summary.black.acpl.toFixed(1)}
            </span>
            <span
              data-testid="black-accuracy"
              className="text-2xl font-black text-white tracking-tight"
            >
              {summary.black.accuracy.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Mistake Navigation Buttons */}
      <div className="flex gap-2 justify-center items-center">
        <button
          id="prev-mistake-btn"
          data-testid="prev-mistake-btn"
          aria-label="Previous mistake shortcut Shift+M"
          onClick={goToPrevMistake}
          disabled={mistakePlies.length === 0}
          className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs px-3 py-1.5 rounded font-semibold transition disabled:opacity-40"
        >
          ← Previous Mistake <span className="text-slate-400 font-mono ml-1">[Shift+M]</span>
        </button>
        <button
          id="next-mistake-btn"
          data-testid="next-mistake-btn"
          aria-label="Next mistake shortcut M"
          onClick={goToNextMistake}
          disabled={mistakePlies.length === 0}
          className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs px-3 py-1.5 rounded font-semibold transition disabled:opacity-40"
        >
          Next Mistake → <span className="text-slate-400 font-mono ml-1">[M]</span>
        </button>
      </div>

      {/* Class Counts Summary - Clicking a count jumps to the first move of that class */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div data-testid="white-counts" className="bg-slate-950/40 p-2.5 rounded border border-slate-800">
          <span className="font-bold text-slate-300 block mb-1.5">White Move Counts:</span>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(summary.white.counts)
              .filter(([_, count]) => count > 0)
              .map(([cls, count]) => {
                const symbol = CLASS_SYMBOLS[cls as MoveClass] || '';
                return (
                  <button
                    key={`white-${cls}`}
                    data-testid={`class-count-w-${cls}`}
                    aria-label={`Jump to first White ${cls}`}
                    onClick={() => jumpToFirstClassMove('w', cls)}
                    className="bg-slate-800 hover:bg-slate-700 border border-slate-750 px-2 py-0.5 rounded text-slate-200 text-left transition hover:border-slate-500"
                  >
                    {cls} {symbol}: <span className="font-bold">{count}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <div data-testid="black-counts" className="bg-slate-950/40 p-2.5 rounded border border-slate-800">
          <span className="font-bold text-slate-300 block mb-1.5">Black Move Counts:</span>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(summary.black.counts)
              .filter(([_, count]) => count > 0)
              .map(([cls, count]) => {
                const symbol = CLASS_SYMBOLS[cls as MoveClass] || '';
                return (
                  <button
                    key={`black-${cls}`}
                    data-testid={`class-count-b-${cls}`}
                    aria-label={`Jump to first Black ${cls}`}
                    onClick={() => jumpToFirstClassMove('b', cls)}
                    className="bg-slate-800 hover:bg-slate-700 border border-slate-750 px-2 py-0.5 rounded text-slate-200 text-left transition hover:border-slate-500"
                  >
                    {cls} {symbol}: <span className="font-bold">{count}</span>
                  </button>
                );
              })}
          </div>
        </div>
      </div>

      {/* Critical Moments List (Top 10 by win-percent swing) with click-to-jump */}
      {criticalMoments.length > 0 && (
        <div data-testid="critical-moments-section" className="mt-1">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
            Top Critical Moments
          </h3>
          <div className="max-h-48 overflow-y-auto border border-slate-800 rounded bg-slate-950/50 divide-y divide-slate-800/80">
            {criticalMoments.map((m, idx) => {
              const symbol = CLASS_SYMBOLS[m.class] || '';
              return (
                <div
                  key={`crit-${m.ply}-${idx}`}
                  data-testid={`critical-moment-${m.ply}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`Jump to critical moment ply ${m.ply} ${m.playedUci} ${m.class} with ${m.winPctLoss}% swing`}
                  onClick={() => onSelect(m.ply)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') onSelect(m.ply);
                  }}
                  className="p-2 flex items-center justify-between text-xs hover:bg-slate-800/70 cursor-pointer transition"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 font-mono text-[11px]">#{idx + 1}</span>
                    <span className="font-bold text-slate-200">
                      Ply {m.ply} ({m.color === 'w' ? 'White' : 'Black'})
                    </span>
                    <span className="font-mono text-slate-400">{m.playedUci}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-amber-300">
                      {m.class} {symbol}
                    </span>
                    <span className="text-red-400 font-semibold font-mono">
                      -{m.winPctLoss}% win chance
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
SummaryPanel.displayName = 'SummaryPanel';
