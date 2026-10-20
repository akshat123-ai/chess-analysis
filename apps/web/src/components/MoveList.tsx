import React, { useEffect, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { GameTree, PlyNode, MoveClassification, CLASS_SYMBOLS } from '@chess/core';
import { ChevronRight, ChevronLeft, SkipBack, SkipForward } from 'lucide-react';

interface MoveSpanProps {
  testId: string;
  label: string;
  san: string;
  path: number[];
  classification?: MoveClassification | null;
  onSelect: (path: number[]) => void;
}

const MoveSpan = React.memo(
  ({ testId, label, san, path, classification, onSelect }: MoveSpanProps) => {
    const pathKey = useMemo(() => path.join(','), [path]);
    const isSelected = useChessStore((s) => s.currentPath.length === path.length && s.currentPath.join(',') === pathKey);

    if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
      window.__renderedMoveSpans = ((window.__renderedMoveSpans || 0) + 1);
    }
    const symbol = classification ? CLASS_SYMBOLS[classification.class] || '' : '';
    const ariaLabel = classification
      ? `${label}${san} ${classification.class}${classification.provisional ? ' (provisional)' : ''}`
      : `${label}${san}`;

    return (
      <span
        data-testid={testId}
        aria-label={ariaLabel}
        onClick={() => onSelect(path)}
        className={`cursor-pointer inline-flex items-center gap-1 px-1.5 py-0.5 rounded transition-colors ${
          isSelected
            ? 'bg-[var(--accent)] text-white font-semibold shadow-xs'
            : 'hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <span className="font-mono">
          {label}
          {san}
        </span>
        {classification && (
          <span
            data-testid={`move-class-${classification.ply}`}
            id={`class-label-${classification.ply}`}
            aria-label={`${classification.class} ${symbol}`}
            className={`text-[10px] font-semibold px-1 rounded flex items-center gap-0.5 ${
              classification.provisional
                ? 'border border-dashed border-amber-400 bg-amber-500/10 text-amber-400'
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

export const MoveList: React.FC = () => {
  const tree = useChessStore(s => s.tree);
  const currentPath = useChessStore(s => s.currentPath);
  const goToPath = useChessStore(s => s.goToPath);
  const classifications = useChessStore(s => s.classification);

  const handleSelect = React.useCallback(
    (path: number[]) => {
      goToPath(path);
    },
    [goToPath]
  );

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

      if (e.key === 'ArrowLeft') {
        if (currentPath.length > 0) goToPath(currentPath.slice(0, -1));
      } else if (e.key === 'ArrowRight') {
        let node = tree.root;
        for (const idx of currentPath) node = node.children[idx];
        if (node.children.length > 0) goToPath([...currentPath, 0]);
      } else if (e.key === 'Home') {
        goToPath([]);
      } else if (e.key === 'End') {
        let node = tree.root;
        const p: number[] = [];
        while (node.children.length > 0) {
          p.push(0);
          node = node.children[0];
        }
        goToPath(p);
      } else if (e.key === 'ArrowUp') {
        if (currentPath.length > 0) {
          const lastIdx = currentPath[currentPath.length - 1];
          if (lastIdx > 0) {
            goToPath([...currentPath.slice(0, -1), lastIdx - 1]);
          }
        }
      } else if (e.key === 'ArrowDown') {
        if (currentPath.length > 0) {
          let node = tree.root;
          for (let i = 0; i < currentPath.length - 1; i++) node = node.children[currentPath[i]];
          const lastIdx = currentPath[currentPath.length - 1];
          if (lastIdx + 1 < node.children.length) {
            goToPath([...currentPath.slice(0, -1), lastIdx + 1]);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tree, currentPath, goToPath]);

  const moveListContent = useMemo(() => {
    const renderFromParent = (
      parentNode: PlyNode,
      parentPath: number[],
      plyCounter: { count: number }
    ): React.ReactNode => {
      const elements: React.ReactNode[] = [];
      let current = parentNode;
      let currPath = [...parentPath];

      while (current.children.length > 0) {
        const mainMove = current.children[0];
        const mainPath = [...currPath, 0];
        const mainPathKey = mainPath.join(',');
        const label =
          mainMove.color === 'w'
            ? `${mainMove.moveNumber}. `
            : current === parentNode
            ? `${mainMove.moveNumber}... `
            : '';

        plyCounter.count++;
        const currentPly = plyCounter.count;
        const moveClassification = classifications?.find(c => c.ply === currentPly);

        elements.push(
          <MoveSpan
            key={mainPathKey}
            testId={`move-${mainPath.join('-')}`}
            label={label}
            san={mainMove.san}
            path={mainPath}
            classification={moveClassification}
            onSelect={handleSelect}
          />
        );

        if (current.children.length > 1) {
          elements.push(
            <div
              key={`vars-${mainPathKey}`}
              className="pl-3 border-l-2 border-[var(--surface-border)] my-1 text-xs text-[var(--text-muted)] italic flex flex-wrap gap-1"
            >
              {current.children.slice(1).map((variation, vIdx) => {
                const varPath = [...currPath, vIdx + 1];
                const varPathKey = varPath.join(',');
                const varLabel =
                  variation.color === 'w'
                    ? `${variation.moveNumber}. `
                    : `${variation.moveNumber}... `;
                return (
                  <span key={varPathKey} className="mr-2">
                    ({' '}
                    <MoveSpan
                      testId={`move-${varPath.join('-')}`}
                      label={varLabel}
                      san={variation.san}
                      path={varPath}
                      onSelect={handleSelect}
                    />
                    {variation.children.length > 0 &&
                      renderFromParent(variation, varPath, { count: currentPly })}
                    )
                  </span>
                );
              })}
            </div>
          );
        }

        current = mainMove;
        currPath = mainPath;
      }
      return <div className="flex flex-wrap gap-1 items-center font-medium font-sans">{elements}</div>;
    };

    if (!tree || !tree.root || tree.root.children.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center p-6 text-center text-[var(--text-muted)]">
          <p className="text-xs font-medium" data-testid="move-list-empty-state">No moves yet. Play a move or load a game.</p>
        </div>
      );
    }

    return renderFromParent(tree.root, [], { count: 0 });
  }, [tree, classifications, handleSelect]);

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
    <div className="flex flex-col h-full bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-xl overflow-hidden shadow-md">
      <div className="bg-[var(--surface-2)] px-3 py-2 border-b border-[var(--surface-border)] flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Move History</h2>
        <span data-testid="move-list-header-count" className="text-[11px] font-mono text-[var(--text-muted)]">
          {totalPlies === 1 ? '1 ply' : `${totalPlies} plies`}
        </span>
      </div>

      <div
        data-testid="classification-legend"
        role="region"
        aria-label="Classification legend"
        className="px-3 py-1.5 border-b border-[var(--surface-border)] bg-[var(--surface-2)] text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-1.5"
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

      <div
        data-testid="move-list"
        data-scroll-region="true"
        tabIndex={0}
        aria-label="Move list"
        className="flex-1 overflow-y-auto p-3 leading-relaxed text-[var(--text-primary)] bg-[var(--surface-1)] outline-none"
      >
        {moveListContent}
      </div>

      <div className="bg-[var(--surface-2)] px-3 py-2 border-t border-[var(--surface-border)] flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            data-testid="nav-first"
            aria-label="First move"
            className="p-1.5 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => goToPath([])}
            title="First move (Home)"
          >
            <SkipBack size={16} />
          </button>
          <button
            data-testid="nav-prev"
            aria-label="Previous move"
            className="p-1.5 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => {
              if (currentPath.length > 0) goToPath(currentPath.slice(0, -1));
            }}
            title="Previous move (Left Arrow)"
          >
            <ChevronLeft size={16} />
          </button>
        </div>

        <div 
          data-testid="nav-counter"
          aria-label={`ply ${currentPath.length} / ${totalPlies}`}
          className="flex items-center justify-center px-2.5 py-0.5 rounded-md bg-[var(--surface-3)] border border-[var(--surface-border)] shadow-xs text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums select-none"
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
            className="p-1.5 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            onClick={() => {
              let node = tree.root;
              for (const idx of currentPath) node = node.children[idx];
              if (node.children.length > 0) goToPath([...currentPath, 0]);
            }}
            title="Next move (Right Arrow)"
          >
            <ChevronRight size={16} />
          </button>
          <button
            data-testid="nav-last"
            aria-label="Last move"
            className="p-1.5 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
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
            <SkipForward size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
