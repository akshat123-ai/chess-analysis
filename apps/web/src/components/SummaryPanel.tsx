import React, { useMemo, useEffect, useCallback, useState, useRef } from 'react';
import { useChessStore } from '../store/chessStore';
import {
  GameClassificationSummary,
  MoveClassification,
  CLASS_SYMBOLS,
  MoveClass,
  findCriticalPlies,
  getCoachAdvice,
  CoachOutput,
  AnalysisVariation,
  ChessPosition,
  exportPgnWithAnnotations,
} from '@chess/core';
import { DrillMode } from '../features/drill/DrillMode';
import { getNodeAtPath } from '@chess/core';
import { BarChart2, Share2 } from 'lucide-react';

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
  const evaluationsByFen = useChessStore(s => s.evaluationsByFen);
  // Only pull the opening code when there are analyzed moves whose coach advice
  // embeds it. Subscribing unconditionally re-rendered this panel every time the
  // opening badge changed while stepping through a game.
  const ecoCode = useChessStore(s =>
    s.summary || (s.classification && s.classification.length > 0) ? s.ecoCode : null
  );
  const enterDrill = useChessStore(s => s.enterDrill);
  const tree = useChessStore(s => s.tree);
  const setReviewMode = useChessStore(s => s.setReviewMode);
  const setActiveTab = useChessStore(s => s.setActiveTab);
  const buildShareUrl = useChessStore(s => s.buildShareUrl);
  const [shareToast, setShareToast] = useState<{ message: string; action?: { label: string; onClick: () => void } } | null>(null);
  const shareTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerDownloadPgnFallback = useCallback(() => {
    const state = useChessStore.getState();
    const pgn = exportPgnWithAnnotations(state.tree, state.annotations.annotationsByFen);
    if (!pgn) return;
    const whiteName = (state.tree.headers.White || 'White').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || 'White';
    const blackName = (state.tree.headers.Black || 'Black').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || 'Black';
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = `${whiteName}-${blackName}-${dateStr}.pgn`;
    const blob = new Blob([pgn], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const handleShare = useCallback(async () => {
    try {
      const url = await buildShareUrl();
      try {
        await navigator.clipboard.writeText(url);
        setShareToast({ message: 'Link copied' });
      } catch {
        setShareToast({ message: 'Clipboard blocked. Link ready — press Ctrl+C' });
      }
      shareTimeoutRef.current = setTimeout(() => setShareToast(null), 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'TOO_LONG') {
        setShareToast({
          message: 'Game too long for URL — use Download .pgn',
          action: { label: 'Download .pgn', onClick: () => { triggerDownloadPgnFallback(); setShareToast(null); } },
        });
      } else {
        useChessStore.setState({ error: msg });
      }
    }
  }, [buildShareUrl, triggerDownloadPgnFallback]);

  // Cleanup toast timeout on unmount
  useEffect(() => {
    return () => {
      if (shareTimeoutRef.current) clearTimeout(shareTimeoutRef.current);
    };
  }, []);

  const summary = propSummary !== undefined ? propSummary : storeSummary;
  // Stub extension for phaseAccuracy/performanceElo (filled in Plan 02)
  const s = summary as GameClassificationSummary & { phaseAccuracy?: { opening?: number; middlegame?: number; endgame?: number }; performanceElo?: { white?: number; black?: number } } | null;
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

  // Helper: get FEN before a given ply (main line)
  const getFenBeforePly = useCallback((ply: number): string => {
    if (!tree || !tree.root || ply <= 0) return '';
    try {
      const path = Array(ply).fill(0);
      const node = getNodeAtPath(tree, path);
      return node?.fenBefore || '';
    } catch {
      return '';
    }
  }, [tree]);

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

  // Compute coach advice for each critical moment
  const criticalMomentsWithAdvice = useMemo(() => {
    return criticalMoments.map(m => {
      // Find the classification for this ply
      const cls = classification?.find(c => c.ply === m.ply);
      if (!cls) return { moment: m, advice: null };

      // Get FEN before this move from tree
      const fen = getFenBeforePly(m.ply);
      if (!fen) return { moment: m, advice: null };

      const position = ChessPosition.fromFen(fen);
      const variations = evaluationsByFen[fen]?.variations || [];

      if (variations.length === 0) return { moment: m, advice: null };

      const advice = getCoachAdvice({
        move: cls.playedUci,
        classification: cls,
        position,
        variations,
        ecoCode: ecoCode || undefined,
      });

      return { moment: m, advice, fen };
    });
  }, [criticalMoments, classification, evaluationsByFen, ecoCode, getFenBeforePly]);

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
        className="w-full text-center flex flex-col items-center justify-center py-4 px-2 gap-2.5"
      >
        <div className="w-10 h-10 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-muted)] mb-0.5">
          <BarChart2 size={20} />
        </div>
        <p className="text-[var(--text-secondary)] text-xs font-medium max-w-sm">
          No game analysis summary available yet. Run full analysis to view accuracy, ACPL, and critical moments.
        </p>
        <button
          type="button"
          data-testid="summary-start-analysis-btn"
          data-variant="primary"
          className="btn-primary text-xs cursor-pointer px-4 py-2 mt-0.5 rounded-md"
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
      className="w-full text-[var(--text-primary)] flex flex-col gap-3.5 relative"
    >
      <div className="flex justify-between items-center border-b border-[var(--surface-border)] pb-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          Game Analysis Summary
        </h2>
        <span className="text-[11px] text-[var(--text-muted)]">
          Shortcuts: <kbd className="bg-[var(--surface-2)] px-1 py-0.5 rounded border border-[var(--surface-border)] font-mono text-[var(--text-secondary)]">m</kbd> / <kbd className="bg-[var(--surface-2)] px-1 py-0.5 rounded border border-[var(--surface-border)] font-mono text-[var(--text-secondary)]">]</kbd> next, <kbd className="bg-[var(--surface-2)] px-1 py-0.5 rounded border border-[var(--surface-border)] font-mono text-[var(--text-secondary)]">Shift+M</kbd> / <kbd className="bg-[var(--surface-2)] px-1 py-0.5 rounded border border-[var(--surface-border)] font-mono text-[var(--text-secondary)]">[</kbd> prev
        </span>
      </div>

      {/* Accuracy & ACPL display */}
      <div className="grid grid-cols-2 gap-4 bg-[var(--surface-2)] p-3 rounded-lg border border-[var(--surface-border)]">
        <div className="flex flex-col">
          <span className="text-xs text-[var(--text-secondary)] font-semibold uppercase">White</span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span
              data-testid="white-accuracy"
              className="text-2xl font-black text-[var(--text-primary)] tracking-tight"
            >
              {summary.white.accuracy.toFixed(1)}%
            </span>
            <span data-testid="white-acpl" className="text-xs text-[var(--text-secondary)]">
              ACPL: {summary.white.acpl.toFixed(1)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-xs text-[var(--text-secondary)] font-semibold uppercase">Black</span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span data-testid="black-acpl" className="text-xs text-[var(--text-secondary)]">
              ACPL: {summary.black.acpl.toFixed(1)}
            </span>
            <span
              data-testid="black-accuracy"
              className="text-2xl font-black text-[var(--text-primary)] tracking-tight"
            >
              {summary.black.accuracy.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>

      {/* Phase Accuracy row (D-11) — hidden when any phase is null (game too short) */}
      {s?.phaseAccuracy && s.phaseAccuracy.opening != null && s.phaseAccuracy.middlegame != null && s.phaseAccuracy.endgame != null && (
        <div className="flex flex-wrap items-center justify-center gap-x-1.5 px-2">
          <span data-testid="phase-accuracy-opening" className="font-mono font-semibold text-xs text-[var(--text-secondary)]">
            Opening: {s.phaseAccuracy.opening.toFixed(1)}%
          </span>
          <span aria-hidden="true" className="text-xs text-[var(--text-muted)]">&middot;</span>
          <span data-testid="phase-accuracy-middlegame" className="font-mono font-semibold text-xs text-[var(--text-secondary)]">
            Middlegame: {s.phaseAccuracy.middlegame.toFixed(1)}%
          </span>
          <span aria-hidden="true" className="text-xs text-[var(--text-muted)]">&middot;</span>
          <span data-testid="phase-accuracy-endgame" className="font-mono font-semibold text-xs text-[var(--text-secondary)]">
            Endgame: {s.phaseAccuracy.endgame.toFixed(1)}%
          </span>
        </div>
      )}

      {/* Performance Elo row (Plan 02) */}
      {s?.performanceElo && (
        <div className="flex gap-4 justify-center text-sm font-mono text-[var(--text-primary)]">
          <span data-testid="performance-elo-white">White: {s.performanceElo.white ?? '—'}</span>
          <span data-testid="performance-elo-black">Black: {s.performanceElo.black ?? '—'}</span>
        </div>
      )}

      {/* Action Buttons: Start Game Review + Share Link */}
      <div className="flex gap-2 justify-center items-center">
        <button
          id="summary-start-review-btn"
          data-testid="summary-start-review-btn"
          onClick={() => {
            setReviewMode({ active: true, currentPly: 0 });
            setActiveTab('review');
          }}
          className="btn-primary text-xs px-4 py-2 rounded font-semibold transition"
          aria-label="Start Game Review"
        >
          Start Game Review
        </button>
        <button
          id="summary-share-link-btn"
          data-testid="summary-share-link-btn"
          onClick={handleShare}
          className="btn-secondary text-xs px-4 py-2 rounded font-semibold transition flex items-center gap-1"
          aria-label="Share link"
        >
          <Share2 size={13} aria-hidden="true" />
          Share Link
        </button>
      </div>

      {/* Mistake Navigation Buttons */}
      <div className="flex gap-2 justify-center items-center">
        <button
          id="prev-mistake-btn"
          data-testid="prev-mistake-btn"
          aria-label="Previous mistake shortcut Shift+M"
          onClick={goToPrevMistake}
          disabled={mistakePlies.length === 0}
          className="btn-secondary text-xs px-3 py-1.5 rounded font-semibold transition disabled:opacity-40"
        >
          ← Previous Mistake <span className="text-[var(--text-muted)] font-mono ml-1">[Shift+M]</span>
        </button>
        <button
          id="next-mistake-btn"
          data-testid="next-mistake-btn"
          aria-label="Next mistake shortcut M"
          onClick={goToNextMistake}
          disabled={mistakePlies.length === 0}
          className="btn-secondary text-xs px-3 py-1.5 rounded font-semibold transition disabled:opacity-40"
        >
          Next Mistake → <span className="text-[var(--text-muted)] font-mono ml-1">[M]</span>
        </button>
      </div>

      {/* Class Counts Summary - Clicking a count jumps to the first move of that class */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div data-testid="white-counts" className="bg-[var(--surface-2)] p-2.5 rounded border border-[var(--surface-border)]">
          <span className="font-bold text-[var(--text-primary)] block mb-1.5">White Move Counts:</span>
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
                    className="bg-[var(--surface-1)] hover:bg-[var(--surface-3)] border border-[var(--surface-border)] px-2 py-0.5 rounded text-[var(--text-primary)] text-left transition"
                  >
                    {cls} {symbol}: <span className="font-bold">{count}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <div data-testid="black-counts" className="bg-[var(--surface-2)] p-2.5 rounded border border-[var(--surface-border)]">
          <span className="font-bold text-[var(--text-primary)] block mb-1.5">Black Move Counts:</span>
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
                    className="bg-[var(--surface-1)] hover:bg-[var(--surface-3)] border border-[var(--surface-border)] px-2 py-0.5 rounded text-[var(--text-primary)] text-left transition"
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
          <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
            Top Critical Moments
          </h3>
          <div className="max-h-48 overflow-y-auto border border-[var(--surface-border)] rounded bg-[var(--surface-2)] divide-y divide-[var(--surface-border)]">
            {criticalMomentsWithAdvice.map(({ moment: m, advice, fen }, idx) => {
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
                  className="p-2 flex flex-col gap-1 hover:bg-[var(--surface-3)] cursor-pointer transition"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--text-muted)] font-mono text-[11px]">#{idx + 1}</span>
                      <span className="font-bold text-[var(--text-primary)]">
                        Ply {m.ply} ({m.color === 'w' ? 'White' : 'Black'})
                      </span>
                      <span className="font-mono text-[var(--text-secondary)]">{m.playedUci}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-medium text-amber-500 dark:text-amber-300">
                        {m.class} {symbol}
                      </span>
                      <span className="text-rose-500 dark:text-rose-400 font-semibold font-mono">
                        -{m.winPctLoss}% win chance
                      </span>
                    </div>
                  </div>
                  {advice && (
                    <div
                      className="text-xs text-[var(--text-secondary)] pl-6 border-l-2 border-[var(--accent)] ml-1"
                      style={{
                        fontSize: 'var(--font-sm)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {advice.text}
                      {advice.refutation && (
                        <span className="ml-2 text-[11px] opacity-70 font-mono">
                          {advice.refutation}
                        </span>
                      )}
                      {advice.motif && (
                        <span className="ml-2 text-[11px] opacity-60">
                          Motif: {advice.motif}
                        </span>
                      )}
                    </div>
                  )}
                  {/* Retry Mistake button for bad moves */}
                  {['Inaccuracy', 'Mistake', 'Blunder', 'Missed Win'].includes(m.class) && fen && (
                    <button
                      data-testid={`retry-mistake-${m.ply}`}
                      onClick={() => {
                        const cls = classification?.find(c => c.ply === m.ply);
                        if (cls) {
                          enterDrill({
                            fenBefore: fen,
                            bestMoveUci: m.bestUci || '',
                            classification: cls,
                          });
                        }
                      }}
                      className="mt-1.5 w-full btn-primary text-xs px-3 py-1.5 rounded font-semibold transition"
                      aria-label={`Retry ply ${m.ply} ${m.class} in Drill Mode`}
                    >
                      Retry Mistake
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Share toast (Plan 03 pattern) */}
      {shareToast && (
        <div
          data-testid="share-link-toast"
          className="absolute top-2 right-2 z-50 bg-[var(--surface-2)] border border-[var(--surface-border)] text-[var(--text-primary)] text-xs px-3 py-2 rounded-lg shadow-lg"
          role="status"
          aria-live="polite"
        >
          {shareToast.message}
          {shareToast.action && (
            <button
              data-testid="share-link-toast-action"
              onClick={shareToast.action.onClick}
              className="ml-2 text-[var(--accent)] underline cursor-pointer"
            >
              {shareToast.action.label}
            </button>
          )}
          {!shareToast.action && shareToast.message === 'Link copied' && (
            <button
              data-testid="share-link-toast-action"
              onClick={() => setShareToast(null)}
              className="ml-2 text-[var(--accent)] underline cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
});
SummaryPanel.displayName = 'SummaryPanel';
