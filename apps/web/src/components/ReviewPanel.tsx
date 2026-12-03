'use client';
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import {
  CLASS_SYMBOLS,
  getCoachAdvice,
  findCriticalPlies,
  getNodeAtPath,
  MoveClassification,
  ChessPosition,
  exportPgnWithAnnotations,
} from '@chess/core';
import type { AnalysisVariation } from '@chess/core';
import { type GameClassificationSummary } from '@chess/core';
import { ChevronLeft, ChevronRight, Share2, X } from 'lucide-react';

/** Local extension of GameClassificationSummary with Phase-06 stub fields (filled in Plan 02). */
interface GameClassificationSummaryWithStubs extends GameClassificationSummary {
  phaseAccuracy?: { opening?: number; middlegame?: number; endgame?: number };
  performanceElo?: { white?: number; black?: number };
}

interface CoachCardProps {
  classification: MoveClassification | null;
  position: ChessPosition | null;
  variations: AnalysisVariation[];
  ecoCode: string | undefined;
  onShowBestLine: (uci: string) => void;
  onRetryMistake: (fen: string, bestUci: string, classification: MoveClassification) => void;
}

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
      <div data-testid="coach-card" className="text-center py-8 text-[var(--text-muted)] text-xs">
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

  const errorClasses = ['Inaccuracy', 'Mistake', 'Blunder', 'Missed Win'];
  const isError = errorClasses.includes(classification.class);

  const classColor = (() => {
    switch (classification.class) {
      case 'Brilliant': case 'Great': return 'text-emerald-400 dark:text-emerald-400';
      case 'Best': return 'text-sky-400 dark:text-sky-400';
      case 'Excellent': return 'text-blue-400 dark:text-blue-400';
      case 'Good': return 'text-violet-400 dark:text-violet-400';
      case 'Inaccuracy': return 'text-amber-400 dark:text-amber-400';
      case 'Mistake': return 'text-orange-400 dark:text-orange-400';
      case 'Blunder': return 'text-red-400 dark:text-red-400';
      case 'Missed Win': return 'text-rose-500 dark:text-rose-500';
      default: return 'text-[var(--text-secondary)]';
    }
  })();

  return (
    <div
      data-testid="coach-card"
      role="article"
      aria-label={`Move classification: ${classification.class}`}
      className="bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg shadow-lg p-4 flex flex-col gap-3"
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

/**
 * Review Panel — Phase 06 tracer implementation.
 * Full feature set completed in Plan 04.
 */
export const ReviewPanel = React.memo(() => {
  const reviewMode = useChessStore(s => s.reviewMode);
  const setActiveTab = useChessStore(s => s.setActiveTab);
  const setReviewMode = useChessStore(s => s.setReviewMode);
  const buildShareUrl = useChessStore(s => s.buildShareUrl);
  const goToPath = useChessStore(s => s.goToPath);
  const setPreview = useChessStore(s => s.setPreview);
  const enterDrill = useChessStore(s => s.enterDrill);
  const summary = useChessStore(s => s.summary);
  const s = summary as GameClassificationSummaryWithStubs | null;
  const classification = useChessStore(s => s.classification);
  const evaluationsByFen = useChessStore(s => s.evaluationsByFen);
  const tree = useChessStore(s => s.tree);
  const ecoCode = useChessStore(s => s.ecoCode);

  const panelRef = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<{ message: string; action?: { label: string; onClick: () => void } } | null>(null);

  const totalPlies = useMemo(() => {
    if (!tree.root) return 0;
    let n = tree.root, count = 0;
    while (n.children && n.children.length > 0) { n = n.children[0]; count++; }
    return count;
  }, [tree]);

  const criticalPlies = useMemo(() => {
    if (!summary) return [];
    return findCriticalPlies(summary, 'all');
  }, [summary]);

  // Current ply classification and position
  const currentPath = Array(reviewMode.currentPly).fill(0) as number[];
  const currentNode = getNodeAtPath(tree, currentPath);
  const fenBefore = currentNode?.fenBefore || '';
  const position = fenBefore ? ChessPosition.fromFen(fenBefore) : null;
  const currentClassification = classification.find(c => c.ply === reviewMode.currentPly) || null;
  const variations: AnalysisVariation[] = (position ? evaluationsByFen[position.fen()]?.variations || [] : []) as AnalysisVariation[];
  const eco = ecoCode || undefined;

  // Critical moment index
  const critIdx = criticalPlies.findIndex(p => p > reviewMode.currentPly) - 1;
  const criticalIndex = Math.max(0, critIdx);

  // Auto-play interval
  const speedMs = { 1: 2000, 1.5: 1333, 2: 1000 };
  useEffect(() => {
    if (!reviewMode.autoPlay.active) return;
    const ms = speedMs[reviewMode.autoPlay.speed];
    const id = setTimeout(() => {
      if (reviewMode.currentPly < totalPlies) {
        const nextPly = reviewMode.currentPly + 1;
        setReviewMode({ ...reviewMode, currentPly: nextPly });
        goToPath(Array(nextPly).fill(0));
      } else {
        setReviewMode({ ...reviewMode, autoPlay: { ...reviewMode.autoPlay, active: false } });
      }
    }, ms);
    return () => clearTimeout(id);
  }, [reviewMode.autoPlay.active, reviewMode.autoPlay.speed, reviewMode.currentPly, totalPlies]);

  // Keyboard handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!reviewMode.active) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (reviewMode.currentPly > 0) {
          const next = reviewMode.currentPly - 1;
          setReviewMode({ ...reviewMode, currentPly: next });
          goToPath(Array(next).fill(0));
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (reviewMode.currentPly < totalPlies) {
          const next = reviewMode.currentPly + 1;
          setReviewMode({ ...reviewMode, currentPly: next });
          goToPath(Array(next).fill(0));
        }
      } else if (e.key === 'm' && !e.shiftKey) {
        e.preventDefault();
        const nextCrit = criticalPlies.find(p => p > reviewMode.currentPly);
        const target = nextCrit ?? criticalPlies[0];
        if (target !== undefined) { setReviewMode({ ...reviewMode, currentPly: target }); goToPath(Array(target).fill(0)); }
      } else if ((e.key === 'M' && e.shiftKey) || e.key === '[') {
        e.preventDefault();
        const reversed = [...criticalPlies].reverse();
        const prev = reversed.find(p => p < reviewMode.currentPly);
        const target = prev ?? criticalPlies[criticalPlies.length - 1];
        if (target !== undefined) { setReviewMode({ ...reviewMode, currentPly: target }); goToPath(Array(target).fill(0)); }
      } else if (e.key === ' ') {
        e.preventDefault();
        setReviewMode({ ...reviewMode, autoPlay: { active: !reviewMode.autoPlay.active, speed: reviewMode.autoPlay.speed } });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reviewMode, totalPlies, criticalPlies]);

  // Focus panel on mount
  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  const handleShare = async () => {
    try {
      const url = await buildShareUrl();
      try {
        await navigator.clipboard.writeText(url);
        setToast({ message: 'Link copied' });
      } catch {
        setToast({ message: 'Clipboard blocked. Link ready — press Ctrl+C' });
      }
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'TOO_LONG') {
        setToast({
          message: 'Game too long for URL — use Download .pgn',
          action: {
            label: 'Download .pgn',
            onClick: () => {
              // Trigger download using the same logic as MoveList
              const state = useChessStore.getState();
              const pgn = exportPgnWithAnnotations(state.tree, state.annotations.annotationsByFen);
              if (pgn) {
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
              }
              setToast(null);
            },
          },
        });
      } else {
        useChessStore.setState({ error: msg });
      }
    }
  };

  return (
    <div
      ref={panelRef}
      data-testid="review-panel"
      role="region"
      aria-label="Game Review"
      tabIndex={-1}
      className="flex flex-col h-full min-h-0 bg-[var(--surface-1)] outline-none"
    >
      {/* Toast notification */}
      {toast && (
        <div
          data-testid="share-link-toast"
          className="absolute top-2 right-2 z-50 bg-[var(--surface-2)] border border-[var(--surface-border)] text-[var(--text-primary)] text-xs px-3 py-2 rounded-lg shadow-lg"
          role="status"
          aria-live="polite"
        >
          {toast.message}
          {toast.action && (
            <button
              data-testid="share-link-toast-action"
              onClick={toast.action.onClick}
              className="ml-2 text-[var(--accent)] underline cursor-pointer"
            >
              {toast.action.label}
            </button>
          )}
          {!toast.action && toast.message === 'Link copied' && (
            <button
              data-testid="share-link-toast-action"
              onClick={() => setToast(null)}
              className="ml-2 text-[var(--accent)] underline cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Header */}
      <div data-testid="review-panel-header" className="shrink-0 flex items-center justify-between border-b border-[var(--surface-border)] p-3 bg-[var(--surface-2)]">
        <h2 className="text-[var(--text-primary)] font-semibold text-sm">Game Review</h2>
        <div className="flex items-center gap-2">
          <button
            data-testid="share-link-btn"
            onClick={handleShare}
            className="btn-secondary text-xs px-2.5 py-1 rounded font-medium flex items-center gap-1 cursor-pointer transition"
            aria-label="Share link"
          >
            <Share2 size={13} aria-hidden="true" />
            Share Link
          </button>
          <button
            data-testid="review-panel-exit"
            onClick={() => setReviewMode({ active: false })}
            className="btn-secondary text-xs px-2.5 py-1 rounded font-medium cursor-pointer transition"
            aria-label="Exit review mode"
          >
            <X size={13} aria-hidden="true" /> Exit Review
          </button>
        </div>
      </div>

      {/* Phase accuracy + Performance Elo row (stub — live in Plan 02) */}
      {(s?.phaseAccuracy || s?.performanceElo) && (
        <div className="shrink-0 flex flex-wrap gap-3 px-3 py-2 border-b border-[var(--surface-border)] bg-[var(--surface-2)] text-xs font-mono">
          {s.phaseAccuracy && (
            <>
              <span data-testid="phase-accuracy-opening">
                Opening: {s.phaseAccuracy.opening != null ? `${s.phaseAccuracy.opening}%` : '—'}
              </span>
              <span data-testid="phase-accuracy-middlegame">
                Middlegame: {s.phaseAccuracy.middlegame != null ? `${s.phaseAccuracy.middlegame}%` : '—'}
              </span>
              <span data-testid="phase-accuracy-endgame">
                Endgame: {s.phaseAccuracy.endgame != null ? `${s.phaseAccuracy.endgame}%` : '—'}
              </span>
            </>
          )}
          {s.performanceElo && (
            <>
              <span data-testid="performance-elo-white">White: {s.performanceElo.white ?? '—'}</span>
              <span data-testid="performance-elo-black">Black: {s.performanceElo.black ?? '—'}</span>
            </>
          )}
        </div>
      )}

      {/* Coach Card */}
      <div className="flex-1 overflow-y-auto p-3 min-h-0">
        <CoachCard
          classification={currentClassification}
          position={position}
          variations={variations}
          ecoCode={eco}
          onShowBestLine={(uci) => setPreview([uci])}
          onRetryMistake={(fen, bestUci, cls) => enterDrill({ fenBefore: fen, bestMoveUci: bestUci, classification: cls })}
        />
      </div>

      {/* Progress indicator */}
      <div className="shrink-0 px-3 py-2 border-t border-[var(--surface-border)] text-xs text-[var(--text-muted)] font-mono" role="status" aria-live="polite">
        <span data-testid="review-ply-counter">Ply {reviewMode.currentPly} / {totalPlies}</span>
        {criticalPlies.length > 0 && (
          <span data-testid="review-critical-counter" className="ml-3">
            Critical Moment {criticalIndex + 1} of {criticalPlies.length}
          </span>
        )}
      </div>

      {/* Navigation + Auto-play controls */}
      <div className="shrink-0 flex items-center justify-between px-3 py-2 border-t border-[var(--surface-border)] bg-[var(--surface-2)] gap-2">
        <div className="flex items-center gap-1">
          <button
            data-testid="review-prev-ply"
            onClick={() => {
              if (reviewMode.currentPly > 0) {
                const next = reviewMode.currentPly - 1;
                setReviewMode({ ...reviewMode, currentPly: next });
                goToPath(Array(next).fill(0));
              }
            }}
            disabled={reviewMode.currentPly === 0}
            className="btn-secondary p-1.5 rounded cursor-pointer transition disabled:opacity-40"
            aria-label="Previous ply"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            data-testid="review-next-ply"
            onClick={() => {
              if (reviewMode.currentPly < totalPlies) {
                const next = reviewMode.currentPly + 1;
                setReviewMode({ ...reviewMode, currentPly: next });
                goToPath(Array(next).fill(0));
              }
            }}
            disabled={reviewMode.currentPly >= totalPlies}
            className="btn-secondary p-1.5 rounded cursor-pointer transition disabled:opacity-40"
            aria-label="Next ply"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Auto-play speed selector */}
        <div data-testid="review-speed-group" role="radiogroup" aria-label="Auto-play speed" className="flex items-center gap-1">
          {([1, 1.5, 2] as const).map(speed => (
            <button
              key={speed}
              data-testid={`review-speed-${speed === 1 ? '1x' : speed === 1.5 ? '1-5x' : '2x'}`}
              onClick={() => setReviewMode({ ...reviewMode, autoPlay: { ...reviewMode.autoPlay, speed } })}
              aria-checked={reviewMode.autoPlay.speed === speed}
              role="radio"
              className={`px-2 py-1 rounded text-xs font-mono cursor-pointer transition ${
                reviewMode.autoPlay.speed === speed
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {speed}×
            </button>
          ))}
          <button
            data-testid="review-autoplay-toggle"
            onClick={() =>
              setReviewMode({ ...reviewMode, autoPlay: { active: !reviewMode.autoPlay.active, speed: reviewMode.autoPlay.speed } })
            }
            aria-pressed={reviewMode.autoPlay.active}
            aria-label={`Auto-play: ${reviewMode.autoPlay.speed}×`}
            className={`ml-1 px-2 py-1 rounded text-xs font-medium cursor-pointer transition ${
              reviewMode.autoPlay.active
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {reviewMode.autoPlay.active ? '⏸' : '▶'}
          </button>
        </div>
      </div>
    </div>
  );
});
ReviewPanel.displayName = 'ReviewPanel';
