import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useChessStore } from '../store/chessStore';
import { PlyNode, MoveClassification, CLASS_SYMBOLS, getCoachAdvice, CoachOutput, AnalysisVariation, ChessPosition, GameTree } from '@chess/core';
import { ChevronRight, ChevronLeft, SkipBack, SkipForward } from 'lucide-react';

interface MoveSpanProps {
  testId: string;
  label: string;
  san: string;
  path: number[];
  classification?: MoveClassification | null;
  onSelect: (path: number[]) => void;
  variations?: AnalysisVariation[];
  position?: ChessPosition;
  ecoCode?: string;
}

// Helper to get FEN for a given path
const getFenForPath = (tree: GameTree, path: number[]): string => {
  if (!tree || !tree.root) return '';
  let node = tree.root;
  for (const idx of path) {
    if (!node.children || !node.children[idx]) return '';
    node = node.children[idx];
  }
  return node.fenBefore || node.fenAfter || '';
};

const MoveSpan = React.memo(
  ({ testId, label, san, path, classification, onSelect, variations, position, ecoCode }: MoveSpanProps) => {
    const pathKey = useMemo(() => path.join(','), [path]);
    const isSelected = useChessStore((s) => s.currentPath.length === path.length && s.currentPath.join(',') === pathKey);

    // Coach tooltip state
    const [showTooltip, setShowTooltip] = useState(false);
    const [coachAdvice, setCoachAdvice] = useState<CoachOutput | null>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);

    // Compute coach advice when classification exists
    useEffect(() => {
      if (classification && position && variations && variations.length > 0) {
        const advice = getCoachAdvice({
          move: classification.playedUci,
          classification,
          position,
          variations,
          ecoCode,
        });
        setCoachAdvice(advice);
      } else {
        setCoachAdvice(null);
      }
    }, [classification, position, variations, ecoCode]);

    if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
      window.__renderedMoveSpans = ((window.__renderedMoveSpans || 0) + 1);
    }
    const symbol = classification ? CLASS_SYMBOLS[classification.class] || '' : '';
    const ariaLabel = classification
      ? `${label}${san} ${classification.class}${classification.provisional ? ' (provisional)' : ''}`
      : `${label}${san}`;

    const handleMouseEnter = () => {
      if (coachAdvice) {
        setShowTooltip(true);
      }
    };

    const handleMouseLeave = () => {
      setShowTooltip(false);
    };

    return (
      <span
        data-testid={testId}
        aria-label={ariaLabel}
        onClick={() => onSelect(path)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`relative move-span cursor-pointer inline-flex items-center justify-between w-full px-2 py-0.5 rounded transition-colors ${
          isSelected
            ? 'selected-move bg-[var(--accent)] text-white font-semibold shadow-xs'
            : 'hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <span className="relative font-mono text-xs">
          <span className="sr-only">{label}</span>
          {san}
        </span>
        {classification && (
          <span
            data-testid={`move-class-${classification.ply}`}
            id={`class-label-${classification.ply}`}
            aria-label={`${classification.class} ${symbol}`}
            className={`text-[10px] font-semibold px-1 rounded flex items-center gap-0.5 shrink-0 ${
              classification.provisional
                ? 'border border-dashed border-amber-400 bg-amber-500/10 text-amber-400'
                : isSelected
                ? 'bg-white text-slate-900 font-bold'
                : 'bg-[var(--surface-3)] text-[var(--text-primary)]'
            }`}
          >
            <span>{classification.class}</span>
            <span>{symbol}</span>
            {classification.provisional && (
              <span
                data-testid={`provisional-badge-${classification.ply}`}
                className="text-[8px] font-normal italic opacity-90 ml-0.5"
              >
                provisional
              </span>
            )}
          </span>
        )}
        {showTooltip && coachAdvice && (
          <div
            ref={tooltipRef}
            role="tooltip"
            aria-live="polite"
            data-testid="coach-tooltip"
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 max-w-[280px] text-xs leading-snug"
            style={{
              background: 'var(--surface-2)',
              border: '1px solid var(--accent)',
              borderLeft: '3px solid var(--accent)',
              boxShadow: 'var(--shadow-md)',
              padding: 'var(--space-2) var(--space-3)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {coachAdvice.text}
            {coachAdvice.refutation && (
              <div className="mt-1 text-[11px] opacity-80 font-mono">
                {coachAdvice.refutation}
              </div>
            )}
            {coachAdvice.motif && (
              <div className="mt-1 text-[11px] opacity-70">
                Motif: {coachAdvice.motif}
              </div>
            )}
          </div>
        )}
      </span>
    );
  },
  (prev, next) => (
    prev.testId === next.testId &&
    prev.label === next.label &&
    prev.san === next.san &&
    prev.classification?.class === next.classification?.class &&
    prev.classification?.provisional === next.classification?.provisional &&
    prev.onSelect === next.onSelect
  )
);

interface MoveRow {
  moveNumber: number;
  white?: {
    node: PlyNode;
    path: number[];
    ply: number;
  };
  whiteVariations?: { node: PlyNode; path: number[] }[];
  black?: {
    node: PlyNode;
    path: number[];
    ply: number;
  };
  blackVariations?: { node: PlyNode; path: number[] }[];
}

export const MoveList: React.FC = () => {
  const tree = useChessStore((s) => s.tree);
  const currentPath = useChessStore((s) => s.currentPath);
  const goToPath = useChessStore((s) => s.goToPath);
  const classifications = useChessStore((s) => s.classification);
  const evaluationsByFen = useChessStore((s) => s.evaluationsByFen);
  const ecoCode = useChessStore((s) => s.ecoCode);
  const [showLegend, setShowLegend] = useState(false);
  const legendBtnRef = useRef<HTMLButtonElement>(null);

  // Escape key closes the legend disclosure and restores focus to the toggle button
  useEffect(() => {
    if (!showLegend) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setShowLegend(false);
        legendBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [showLegend]);

  const handleSelect = React.useCallback(
    (path: number[]) => {
      goToPath(path);
    },
    [goToPath]
  );

  // Auto-scroll the currently selected move into view
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      const container = document.querySelector('[data-testid="move-list"]');
      const selectedEl = container?.querySelector('.selected-move') as HTMLElement | null;
      if (container && selectedEl && typeof selectedEl.scrollIntoView === 'function') {
        const cRect = container.getBoundingClientRect();
        const eRect = selectedEl.getBoundingClientRect();
        if (eRect.top < cRect.top || eRect.bottom > cRect.bottom) {
          selectedEl.scrollIntoView({ block: 'nearest', behavior: 'auto' });
        }
      }
    });
    return () => cancelAnimationFrame(frameId);
  }, [currentPath]);

  const treeRef = useRef(tree);
  treeRef.current = tree;
  const currentPathRef = useRef(currentPath);
  currentPathRef.current = currentPath;
  const goToPathRef = useRef(goToPath);
  goToPathRef.current = goToPath;

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (
        e.target instanceof HTMLElement &&
        (e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target.getAttribute('data-testid') === 'eval-graph' ||
          Boolean(e.target.closest('[data-testid="eval-graph"]')))
      ) {
        return;
      }

      const cp = currentPathRef.current;
      const tr = treeRef.current;
      const gtp = goToPathRef.current;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (cp.length > 0) gtp(cp.slice(0, -1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        let node = tr.root;
        for (const idx of cp) node = node.children[idx];
        if (node.children.length > 0) gtp([...cp, 0]);
      } else if (e.key === 'Home') {
        e.preventDefault();
        gtp([]);
      } else if (e.key === 'End') {
        e.preventDefault();
        let node = tr.root;
        const p: number[] = [];
        while (node.children.length > 0) {
          p.push(0);
          node = node.children[0];
        }
        gtp(p);
      } else if (e.key === 'ArrowUp') {
        if (cp.length > 0) {
          const lastIdx = cp[cp.length - 1];
          if (lastIdx > 0) {
            gtp([...cp.slice(0, -1), lastIdx - 1]);
          }
        }
      } else if (e.key === 'ArrowDown') {
        if (cp.length > 0) {
          let node = tr.root;
          for (let i = 0; i < cp.length - 1; i++) node = node.children[cp[i]];
          const lastIdx = cp[cp.length - 1];
          if (lastIdx + 1 < node.children.length) {
            gtp([...cp.slice(0, -1), lastIdx + 1]);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Transform game tree into paired move rows
  const rows = useMemo(() => {
    if (!tree || !tree.root || tree.root.children.length === 0) return [];

    const result: MoveRow[] = [];
    let current = tree.root;
    let currPath: number[] = [];
    let plyCounter = 0;

    while (current.children.length > 0) {
      const whiteChild = current.children[0];
      const whitePath = [...currPath, 0];
      plyCounter++;
      const whitePly = plyCounter;
      const whiteVariations = current.children.slice(1).map((v, i) => ({
        node: v,
        path: [...currPath, i + 1],
      }));

      let blackData: { node: PlyNode; path: number[]; ply: number } | undefined;
      let blackVariations: { node: PlyNode; path: number[] }[] | undefined;

      current = whiteChild;
      currPath = whitePath;

      if (current.children.length > 0) {
        const blackChild = current.children[0];
        const blackPath = [...currPath, 0];
        plyCounter++;
        const blackPly = plyCounter;
        blackVariations = current.children.slice(1).map((v, i) => ({
          node: v,
          path: [...currPath, i + 1],
        }));

        blackData = {
          node: blackChild,
          path: blackPath,
          ply: blackPly,
        };

        current = blackChild;
        currPath = blackPath;
      }

      result.push({
        moveNumber: whiteChild.moveNumber,
        white: {
          node: whiteChild,
          path: whitePath,
          ply: whitePly,
        },
        whiteVariations: whiteVariations.length > 0 ? whiteVariations : undefined,
        black: blackData,
        blackVariations: blackVariations && blackVariations.length > 0 ? blackVariations : undefined,
      });
    }

    return result;
  }, [tree]);

  const totalPlies = useMemo(() => {
    if (!tree || !tree.root) return 0;
    let plies = 0;
    let curr = tree.root;
    while (curr.children && curr.children.length > 0) {
      plies++;
      curr = curr.children[0];
    }
    return plies;
  }, [tree]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-xl overflow-hidden shadow-md">
      {/* Header */}
      <div className="bg-[var(--surface-2)] px-3 py-2 border-b border-[var(--surface-border)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Move History</h2>
          <span data-testid="move-list-header-count" className="text-[11px] font-mono text-[var(--text-muted)]">
            {totalPlies === 1 ? '1 ply' : `${totalPlies} plies`}
          </span>
        </div>
        <button
          ref={legendBtnRef}
          type="button"
          data-testid="toggle-legend-btn"
          tabIndex={0}
          aria-expanded={showLegend}
          aria-controls="classification-legend"
          onClick={() => setShowLegend((prev) => !prev)}
          className={`px-2 py-0.5 rounded text-[11px] font-medium border transition cursor-pointer focus:outline-2 focus:outline-[var(--accent)] focus:outline-offset-1 focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            showLegend
              ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
              : 'bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--surface-border)]'
          }`}
        >
          Legend
        </button>
      </div>

      {/* Classification Legend (Collapsible disclosure, closed by default) */}
      <div
        id="classification-legend"
        data-testid="classification-legend"
        role="region"
        aria-label="Classification legend"
        className={`px-3 py-1.5 border-b border-[var(--surface-border)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-1.5 shrink-0 ${
          showLegend ? 'flex' : 'hidden'
        }`}
        style={{ display: showLegend ? 'flex' : 'none' }}
      >
        <span className="font-semibold text-[var(--text-primary)] mr-1">Legend:</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-emerald-800 dark:text-emerald-400 font-medium text-[11px]">★ Best</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-blue-700 dark:text-blue-400 font-medium text-[11px]">! Great</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-teal-800 dark:text-teal-400 font-medium text-[11px]">✓ Excellent</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 font-medium text-[11px]">+ Good</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-amber-800 dark:text-amber-300 font-medium text-[11px]">⁈ Inaccuracy</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-orange-800 dark:text-orange-400 font-medium text-[11px]">? Mistake</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-red-700 dark:text-red-400 font-medium text-[11px]">⁇ Blunder</span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-purple-700 dark:text-purple-400 font-medium text-[11px]">✕ Missed Win</span>
        <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-dashed border-amber-600/80 dark:border-amber-400/80 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[10px] ml-1">
          dashed = provisional
        </span>
      </div>

      {/* Move List Content */}
      <div
        data-testid="move-list"
        data-scroll-region="true"
        tabIndex={0}
        aria-label="Move list"
        className="flex-1 overflow-y-auto min-h-0 text-[var(--text-primary)] bg-[var(--surface-1)] outline-none"
      >
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-6 text-center text-[var(--text-muted)]">
            <p className="text-xs font-medium" data-testid="move-list-empty-state">
              No moves yet. Play a move or load a game.
            </p>
          </div>
        ) : (
          <table data-testid="move-table" className="relative w-full text-xs text-left border-collapse table-fixed">
            <thead className="sticky top-0 bg-[var(--surface-2)] text-[var(--text-secondary)] border-b border-[var(--surface-border)] select-none z-10 font-semibold text-[11px]">
              <tr>
                <th scope="col" className="w-10 py-1 px-2 text-center text-[var(--text-muted)]">#</th>
                <th scope="col" className="w-[45%] py-1 px-2">White</th>
                <th scope="col" className="w-[45%] py-1 px-2">Black</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--surface-border)]/40">
              {rows.map((row) => (
                <React.Fragment key={`row-${row.moveNumber}`}>
                  <tr className="hover:bg-[var(--surface-hover)]/50 transition-colors">
                    <td className="w-10 py-0.5 px-2 text-center font-mono text-[11px] text-[var(--text-muted)] select-none">
                      {row.moveNumber}.
                    </td>
                    <td className="py-0.5 px-1 align-middle">
                      {row.white && (
                        <MoveSpan
                          testId={`move-${row.white.path.join('-')}`}
                          label={`${row.moveNumber}. `}
                          san={row.white.node.san}
                          path={row.white.path}
                          classification={classifications?.find((c) => c.ply === row.white!.ply)}
                          onSelect={handleSelect}
                          variations={evaluationsByFen[getFenForPath(tree, row.white.path)]?.variations}
                          position={getFenForPath(tree, row.white.path) ? ChessPosition.fromFen(getFenForPath(tree, row.white.path)) : undefined}
                          ecoCode={ecoCode || undefined}
                        />
                      )}
                    </td>
                    <td className="py-0.5 px-1 align-middle">
                      {row.black && (
                        <MoveSpan
                          testId={`move-${row.black.path.join('-')}`}
                          label={`${row.moveNumber}... `}
                          san={row.black.node.san}
                          path={row.black.path}
                          classification={classifications?.find((c) => c.ply === row.black!.ply)}
                          onSelect={handleSelect}
                          variations={evaluationsByFen[getFenForPath(tree, row.black.path)]?.variations}
                          position={getFenForPath(tree, row.black.path) ? ChessPosition.fromFen(getFenForPath(tree, row.black.path)) : undefined}
                          ecoCode={ecoCode || undefined}
                        />
                      )}
                    </td>
                  </tr>

                  {/* White variations */}
                  {row.whiteVariations?.map((v) => (
                    <tr key={`wvar-${v.path.join('-')}`} className="bg-[var(--surface-2)]/40">
                      <td colSpan={3} className="px-3 py-1 text-[11px] text-[var(--text-muted)] italic border-l-2 border-[var(--surface-border)]">
                        <span className="mr-1">( {row.moveNumber}.</span>
                        <MoveSpan
                          testId={`move-${v.path.join('-')}`}
                          label={`${row.moveNumber}. `}
                          san={v.node.san}
                          path={v.path}
                          onSelect={handleSelect}
                        />
                        <span className="ml-1">)</span>
                      </td>
                    </tr>
                  ))}

                  {/* Black variations */}
                  {row.blackVariations?.map((v) => (
                    <tr key={`bvar-${v.path.join('-')}`} className="bg-[var(--surface-2)]/40">
                      <td colSpan={3} className="px-3 py-1 text-[11px] text-[var(--text-muted)] italic border-l-2 border-[var(--surface-border)]">
                        <span className="mr-1">( {row.moveNumber}...</span>
                        <MoveSpan
                          testId={`move-${v.path.join('-')}`}
                          label={`${row.moveNumber}... `}
                          san={v.node.san}
                          path={v.path}
                          onSelect={handleSelect}
                        />
                        <span className="ml-1">)</span>
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Navigation Footer */}
      <div className="bg-[var(--surface-2)] px-3 py-1.5 border-t border-[var(--surface-border)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            data-testid="nav-first"
            aria-label="First move"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => goToPath([])}
            title="First move (Home)"
          >
            <SkipBack size={15} />
          </button>
          <button
            data-testid="nav-prev"
            aria-label="Previous move"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => {
              if (currentPath.length > 0) goToPath(currentPath.slice(0, -1));
            }}
            title="Previous move (Left Arrow)"
          >
            <ChevronLeft size={15} />
          </button>
        </div>

        <div
          data-testid="nav-counter"
          aria-label={`ply ${currentPath.length} / ${totalPlies}`}
          className="flex items-center justify-center px-2 py-0.5 rounded-md bg-[var(--surface-3)] border border-[var(--surface-border)] shadow-xs text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums select-none"
        >
          <span>ply&nbsp;</span>
          <span
            data-testid="current-ply"
            className="text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums select-none"
          >
            {currentPath.length}
          </span>
          <span>&nbsp;/&nbsp;{totalPlies}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            data-testid="nav-next"
            aria-label="Next move"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => {
              let node = tree.root;
              for (const idx of currentPath) node = node.children[idx];
              if (node.children.length > 0) goToPath([...currentPath, 0]);
            }}
            title="Next move (Right Arrow)"
          >
            <ChevronRight size={15} />
          </button>
          <button
            data-testid="nav-last"
            aria-label="Last move"
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => {
              let node = tree.root;
              const p: number[] = [];
              while (node.children.length > 0) {
                p.push(0);
                node = node.children[0];
              }
              goToPath(p);
            }}
            title="Last move (End)"
          >
            <SkipForward size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
