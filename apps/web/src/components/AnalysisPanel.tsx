import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { getApiBaseUrl } from '../utils/apiUrl';
import {
  getPositionsFromTree,
  findCriticalPlies,
  MoveClassification,
  GameClassificationSummary,
} from '@chess/core';

export const CLASS_SYMBOLS: Record<string, string> = {
  Brilliant: '!!',
  Great: '!',
  Best: '★',
  Excellent: '✓',
  Good: '+',
  Inaccuracy: '⁈',
  Mistake: '?',
  Blunder: '⁇',
  'Missed Win': '✕',
  Forced: '□',
  Book: '📖',
};

interface AnalysisPanelProps {
  initialClassification?: MoveClassification[];
  initialSummary?: GameClassificationSummary;
}

export const AnalysisPanel = React.memo<AnalysisPanelProps>(({
  initialClassification,
  initialSummary,
}) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedAnalysisPanel = ((window.__renderedAnalysisPanel || 0) + 1);
  }
  const tree = useChessStore(s => s.tree);
  const pgn = useChessStore(s => s.pgn);
  const goToPath = useChessStore(s => s.goToPath);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const storeClassification = useChessStore(s => s.classification);
  const storeSummary = useChessStore(s => s.summary);
  const [classification, setClassification] = useState<MoveClassification[]>(
    initialClassification || []
  );
  const [summary, setSummary] = useState<GameClassificationSummary | null>(
    initialSummary || null
  );

  const effectiveClassification =
    classification.length > 0 ? classification : storeClassification || [];
  const effectiveSummary = summary;

  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (initialClassification) setClassification(initialClassification);
  }, [initialClassification]);

  useEffect(() => {
    if (initialSummary) setSummary(initialSummary);
  }, [initialSummary]);

  const mistakePlies = useMemo(() => {
    if (effectiveSummary) {
      const list = effectiveSummary.classifications || effectiveSummary.criticalMoments || [];
      return list
        .filter(c => ['Mistake', 'Blunder', 'Missed Win'].includes(c.class))
        .map(c => c.ply)
        .sort((a, b) => a - b);
    }
    return effectiveClassification
      .filter(c => ['Mistake', 'Blunder', 'Missed Win'].includes(c.class))
      .map(c => c.ply)
      .sort((a, b) => a - b);
  }, [effectiveSummary, effectiveClassification]);

  const goToNextMistake = () => {
    if (mistakePlies.length === 0) return;
    const curPly = useChessStore.getState().currentPath?.length ?? 0;
    const next = mistakePlies.find((p: number) => p > curPly);
    const target = next !== undefined ? next : mistakePlies[0];
    goToPath(Array(target).fill(0));
  };

  const goToPrevMistake = () => {
    if (mistakePlies.length === 0) return;
    const curPly = useChessStore.getState().currentPath?.length ?? 0;
    const reversed = [...mistakePlies].reverse();
    const prev = reversed.find((p: number) => p < curPly);
    const target = prev !== undefined ? prev : mistakePlies[mistakePlies.length - 1];
    goToPath(Array(target).fill(0));
  };

  const startAnalysis = async () => {
    if (!tree) return;

    const positions = getPositionsFromTree(tree);

    setAnalyzing(true);
    setError(null);
    setProgress({ current: 0, total: 0 });

    try {
      const apiUrl = getApiBaseUrl();
      const res = await fetch(`${apiUrl}/api/analyze-game`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positions, depth: 10, pgn: pgn || undefined }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      const data = await res.json();
      setJobId(data.jobId);

      const es = new EventSource(`${apiUrl}/api/jobs/${data.jobId}/events`);
      eventSourceRef.current = es;

      es.addEventListener('start', (e: MessageEvent) => {
        const d = JSON.parse(e.data);
        setProgress({ current: 0, total: d.total });
      });

      es.addEventListener('progress', (e: MessageEvent) => {
        const d = JSON.parse(e.data);
        setProgress({ current: d.current, total: d.total });
      });

      es.addEventListener('classification', (e: MessageEvent) => {
        try {
          const d = JSON.parse(e.data);
          setClassification(d);
        } catch {
          /* ignore malformed classification event */
        }
      });

      es.addEventListener('summary', (e: MessageEvent) => {
        try {
          const d = JSON.parse(e.data);
          setSummary(d);
        } catch {
          /* ignore malformed summary event */
        }
      });

      es.addEventListener('complete', () => {
        setAnalyzing(false);
        setJobId(null);
        es.close();
      });

      es.addEventListener('error', (e: Event) => {
        const me = e as MessageEvent;
        if (me && me.data) {
          try {
            const d = JSON.parse(me.data);
            setError(d.message || 'Analysis error');
          } catch {
            setError(String(me.data));
          }
        }
        setAnalyzing(false);
        setJobId(null);
        es.close();
      });

      es.addEventListener('cancelled', () => {
        setAnalyzing(false);
        setJobId(null);
        es.close();
      });
    } catch (err: unknown) {
      const error = err as Error;
      setError(error?.message || 'Analysis request failed');
      setAnalyzing(false);
    }
  };

  const stopAnalysis = async () => {
    if (jobId) {
      const apiUrl = getApiBaseUrl();
      try {
        await fetch(`${apiUrl}/api/jobs/${jobId}`, {
          method: 'DELETE',
        });
      } catch {
        // ignore cancel error
      }
    }
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setAnalyzing(false);
    setJobId(null);
  };

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  return (
    <div data-testid="analysis-panel" className="bg-[var(--surface-1)] p-4 rounded-lg shadow-md border border-[var(--surface-border)] text-[var(--text-primary)]">
      <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-4">Analysis</h2>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 p-3 rounded mb-4 text-xs">
          {error}
          {error.includes('SERVER_BUSY') && (
            <div className="mt-2 text-amber-600 dark:text-amber-300 font-medium">
              Fallback notice: Server is currently busy. Please try again later.
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-4 mb-4">
        <button
          data-testid="start-full-analysis-btn"
          aria-label="Start Full Analysis"
          onClick={startAnalysis}
          disabled={analyzing || !tree}
          className="btn-primary text-xs px-4 py-2 font-semibold cursor-pointer"
        >
          {analyzing ? 'Analyzing...' : 'Start Full Analysis'}
        </button>
        {analyzing && (
          <button
            onClick={stopAnalysis}
            className="bg-red-600 text-white px-4 py-2 rounded font-semibold hover:bg-red-700 transition"
          >
            Cancel
          </button>
        )}
      </div>

      {analyzing && progress.total > 0 && (
        <div className="mb-4">
          <div className="flex justify-between text-xs text-[var(--text-muted)] mb-1">
            <span>Analyzing positions...</span>
            <span>
              {progress.current} / {progress.total}
            </span>
          </div>
          <div className="w-full bg-[var(--surface-3)] rounded-full h-2">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Accuracy & Mistake Navigation */}
      {effectiveSummary && (
        <div className="bg-[var(--surface-2)] p-3 rounded-lg border border-[var(--surface-border)] mb-3">
          <div className="flex justify-between items-center mb-2.5">
            <div>
              <span className="text-[var(--text-muted)] text-[11px] uppercase tracking-wider block font-semibold">White Accuracy</span>
              <span className="text-base font-bold text-[var(--text-primary)]" data-testid="white-accuracy">
                {effectiveSummary.white.accuracy}%
              </span>
              <span className="text-xs text-[var(--text-muted)] ml-2">ACPL: {effectiveSummary.white.acpl}</span>
            </div>
            <div className="text-right">
              <span className="text-[var(--text-muted)] text-[11px] uppercase tracking-wider block font-semibold">Black Accuracy</span>
              <span className="text-base font-bold text-[var(--text-primary)]" data-testid="black-accuracy">
                {effectiveSummary.black.accuracy}%
              </span>
              <span className="text-xs text-[var(--text-muted)] mr-2">ACPL: {effectiveSummary.black.acpl}</span>
            </div>
          </div>

          {/* Navigation buttons */}
          <div className="flex gap-2 justify-center mb-2.5">
            <button
              id="prev-mistake-btn"
              data-testid="prev-mistake-btn"
              onClick={goToPrevMistake}
              disabled={mistakePlies.length === 0}
              className="bg-[var(--surface-3)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)] text-xs px-2.5 py-1 rounded border border-[var(--surface-border)] transition disabled:opacity-40 cursor-pointer"
            >
              Previous Mistake
            </button>
            <button
              id="next-mistake-btn"
              data-testid="next-mistake-btn"
              onClick={goToNextMistake}
              disabled={mistakePlies.length === 0}
              className="bg-[var(--surface-3)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)] text-xs px-2.5 py-1 rounded border border-[var(--surface-border)] transition disabled:opacity-40 cursor-pointer"
            >
              Next Mistake
            </button>
          </div>

          {/* Class Counts Summary */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div data-testid="white-counts">
              <span className="font-semibold text-[var(--text-secondary)] block mb-1">White Move Counts:</span>
              <div className="flex flex-wrap gap-1">
                {Object.entries(effectiveSummary.white.counts)
                  .filter(([_, count]) => count > 0)
                  .map(([cls, count]) => (
                    <span
                      key={cls}
                      className="bg-[var(--surface-1)] border border-[var(--surface-border)] px-1.5 py-0.5 rounded text-[11px] text-[var(--text-secondary)]"
                    >
                      {cls} {CLASS_SYMBOLS[cls] || ''}: {count}
                    </span>
                  ))}
              </div>
            </div>
            <div data-testid="black-counts">
              <span className="font-semibold text-[var(--text-secondary)] block mb-1">Black Move Counts:</span>
              <div className="flex flex-wrap gap-1">
                {Object.entries(effectiveSummary.black.counts)
                  .filter(([_, count]) => count > 0)
                  .map(([cls, count]) => (
                    <span
                      key={cls}
                      className="bg-[var(--surface-1)] border border-[var(--surface-border)] px-1.5 py-0.5 rounded text-[11px] text-[var(--text-secondary)]"
                    >
                      {cls} {CLASS_SYMBOLS[cls] || ''}: {count}
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Analysis Table showing moves and classifications */}
      {effectiveClassification.length > 0 && (
        <MoveClassificationsTable classification={effectiveClassification} goToPath={goToPath} />
      )}
    </div>
  );
});
AnalysisPanel.displayName = 'AnalysisPanel';

const MoveClassificationsTable: React.FC<{
  classification: MoveClassification[];
  goToPath: (path: number[]) => void;
}> = React.memo(({ classification, goToPath }) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedAnalysisTable = ((window.__renderedAnalysisTable || 0) + 1);
  }
  const currentPly = useChessStore(s => s.currentPath.length);

  return (
    <div className="mt-4">
      <h3 className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-2">Move Classifications</h3>
      <div className="max-h-60 overflow-y-auto border border-[var(--surface-border)] rounded">
        <table className="w-full text-left text-xs text-[var(--text-primary)]">
          <thead className="bg-[var(--surface-2)] text-[var(--text-secondary)] sticky top-0 border-b border-[var(--surface-border)]">
            <tr>
              <th className="p-2">Ply</th>
              <th className="p-2">Move</th>
              <th className="p-2">Class</th>
              <th className="p-2">Loss</th>
              <th className="p-2">Accuracy</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--surface-border)] bg-[var(--surface-1)]">
            {classification.map(c => {
              const symbol = CLASS_SYMBOLS[c.class] || '';
              const isCurrent = c.ply === currentPly;
              return (
                <tr
                  key={c.ply}
                  onClick={() => goToPath(Array(c.ply).fill(0))}
                  className={`cursor-pointer hover:bg-[var(--surface-2)] transition ${
                    isCurrent ? 'bg-[var(--surface-2)] font-bold' : ''
                  }`}
                  data-testid={`analysis-row-${c.ply}`}
                >
                  <td className="p-2 text-[var(--text-muted)]">{c.ply}</td>
                  <td className="p-2 font-mono">{c.playedUci}</td>
                  <td className="p-2 font-medium" data-testid={`class-label-${c.ply}`}>
                    {c.class} {symbol}
                  </td>
                  <td className="p-2">{c.winPctLoss}%</td>
                  <td className="p-2">{c.accuracy}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});
MoveClassificationsTable.displayName = 'MoveClassificationsTable';
