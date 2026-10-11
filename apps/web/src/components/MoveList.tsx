import React, { useEffect, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { GameTree, PlyNode, MoveClassification, CLASS_SYMBOLS } from '@chess/core';
import { ChevronRight, ChevronLeft, SkipBack, SkipForward } from 'lucide-react';

interface MoveSpanProps {
  testId: string;
  label: string;
  san: string;
  isSelected: boolean;
  path: number[];
  classification?: MoveClassification | null;
  onSelect: (path: number[]) => void;
}

const MoveSpan = React.memo(
  ({ testId, label, san, isSelected, path, classification, onSelect }: MoveSpanProps) => {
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
        className={`cursor-pointer inline-flex items-center gap-1 px-1 py-0.5 rounded hover:bg-slate-200 transition-colors ${
          isSelected ? 'bg-blue-500 text-white hover:bg-blue-600' : ''
        }`}
      >
        <span>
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
                ? 'border border-dashed border-amber-400 bg-amber-500/10 text-amber-700'
                : 'bg-slate-200 text-slate-800'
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
    prev.isSelected === next.isSelected &&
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
  const currentPathKey = currentPath.join(',');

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
        const isSelected = mainPathKey === currentPathKey;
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
            isSelected={isSelected}
            path={mainPath}
            classification={moveClassification}
            onSelect={handleSelect}
          />
        );

        if (current.children.length > 1) {
          elements.push(
            <div
              key={`vars-${mainPathKey}`}
              className="pl-4 border-l-2 border-slate-300 my-1 text-sm text-slate-600 italic flex flex-wrap gap-1"
            >
              {current.children.slice(1).map((variation, vIdx) => {
                const varPath = [...currPath, vIdx + 1];
                const varPathKey = varPath.join(',');
                const isVarSelected = varPathKey === currentPathKey;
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
                      isSelected={isVarSelected}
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

    if (tree.root.children.length === 0) {
      return <span className="text-slate-400 italic">No moves yet.</span>;
    }
    return renderFromParent(tree.root, [], { count: 0 });
  }, [tree, currentPathKey, classifications, handleSelect]);

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
      <div className="bg-slate-800 text-white p-3 font-semibold text-lg flex items-center justify-between">
        <span>Game notation</span>
      </div>

      {/* Classification Legend */}
      <div
        data-testid="classification-legend"
        role="region"
        aria-label="Classification legend"
        className="p-2 border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600 flex flex-wrap gap-x-2.5 gap-y-1"
      >
        <span className="font-semibold text-slate-700">Legend:</span>
        <span>★ Best</span>
        <span>! Great</span>
        <span>✓ Excellent</span>
        <span>+ Good</span>
        <span>⁈ Inaccuracy</span>
        <span>? Mistake</span>
        <span>⁇ Blunder</span>
        <span>✕ Missed Win</span>
        <span className="border border-dashed border-amber-500 px-1 rounded text-amber-700 text-[10px]">
          dashed = provisional
        </span>
      </div>

      <div data-testid="move-list" tabIndex={0} aria-label="Move list" className="flex-1 overflow-y-auto p-4 leading-relaxed text-slate-800 outline-none">
        {moveListContent}
      </div>

      <div className="bg-slate-100 p-2 border-t border-slate-200 flex items-center justify-center gap-2">
        <button
          data-testid="nav-first"
          aria-label="First move"
          className="p-2 rounded hover:bg-slate-200 transition"
          onClick={() => goToPath([])}
        >
          <SkipBack size={20} />
        </button>
        <button
          data-testid="nav-prev"
          aria-label="Previous move"
          className="p-2 rounded hover:bg-slate-200 transition"
          onClick={() => {
            if (currentPath.length > 0) goToPath(currentPath.slice(0, -1));
          }}
        >
          <ChevronLeft size={20} />
        </button>
        <span
          data-testid="current-ply"
          className="text-xs font-mono font-semibold text-slate-700 px-1 select-none"
        >
          {currentPath.length}
        </span>
        <button
          data-testid="nav-next"
          aria-label="Next move"
          className="p-2 rounded hover:bg-slate-200 transition"
          onClick={() => {
            let node = tree.root;
            for (const idx of currentPath) node = node.children[idx];
            if (node.children.length > 0) goToPath([...currentPath, 0]);
          }}
        >
          <ChevronRight size={20} />
        </button>
        <button
          data-testid="nav-last"
          aria-label="Last move"
          className="p-2 rounded hover:bg-slate-200 transition"
          onClick={() => {
            let node = tree.root;
            const p: number[] = [];
            while (node.children.length > 0) {
              p.push(0);
              node = node.children[0];
            }
            goToPath(p);
          }}
        >
          <SkipForward size={20} />
        </button>
      </div>
    </div>
  );
};
