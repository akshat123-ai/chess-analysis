import React, { useEffect, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { GameTree, PlyNode } from '@chess/core';
import { ChevronRight, ChevronLeft, SkipBack, SkipForward } from 'lucide-react';

interface MoveSpanProps {
  testId: string;
  label: string;
  san: string;
  isSelected: boolean;
  path: number[];
  onSelect: (path: number[]) => void;
}

const MoveSpan = React.memo(
  ({ testId, label, san, isSelected, path, onSelect }: MoveSpanProps) => {
    if (typeof window !== 'undefined') {
      (window as any).__renderedMoveSpans = ((window as any).__renderedMoveSpans || 0) + 1;
    }
    return (
      <span 
        data-testid={testId}
        onClick={() => onSelect(path)}
        className={`cursor-pointer px-1 py-0.5 rounded hover:bg-slate-200 transition-colors ${isSelected ? 'bg-blue-500 text-white hover:bg-blue-600' : ''}`}
      >
        {label}{san}
      </span>
    );
  },
  (prev, next) => (
    prev.isSelected === next.isSelected &&
    prev.testId === next.testId &&
    prev.label === next.label &&
    prev.san === next.san &&
    prev.onSelect === next.onSelect
  )
);

export const MoveList: React.FC = () => {
  // Split selectors to minimize re-renders:
  // - tree only changes on load/move (not on path navigation)
  // - currentPath changes on every ply step
  // - goToPath is stable (action)
  const tree = useChessStore(s => s.tree);
  const currentPath = useChessStore(s => s.currentPath);
  const goToPath = useChessStore(s => s.goToPath);
  const currentPathKey = currentPath.join(',');

  const handleSelect = React.useCallback((path: number[]) => {
    goToPath(path);
  }, [goToPath]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input/textarea
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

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

  // Memoize the rendered move list – only re-render when tree or currentPath changes.
  // Using currentPathKey as a stable string to avoid array reference churn.
  const moveListContent = useMemo(() => {
    const renderFromParent = (parentNode: PlyNode, parentPath: number[]): React.ReactNode => {
      const elements: React.ReactNode[] = [];
      let current = parentNode;
      let currPath = [...parentPath];

      while (current.children.length > 0) {
        const mainMove = current.children[0];
        const mainPath = [...currPath, 0];
        const mainPathKey = mainPath.join(',');
        const isSelected = mainPathKey === currentPathKey;
        const label = mainMove.color === 'w' ? `${mainMove.moveNumber}. ` : (current === parentNode ? `${mainMove.moveNumber}... ` : '');

        elements.push(
          <MoveSpan
            key={mainPathKey}
            testId={`move-${mainPath.join('-')}`}
            label={label}
            san={mainMove.san}
            isSelected={isSelected}
            path={mainPath}
            onSelect={handleSelect}
          />
        );

        // Handle variations
        if (current.children.length > 1) {
          elements.push(
            <div key={`vars-${mainPathKey}`} className="pl-4 border-l-2 border-slate-300 my-1 text-sm text-slate-600 italic flex flex-wrap gap-1">
              {current.children.slice(1).map((variation, vIdx) => {
                const varPath = [...currPath, vIdx + 1];
                const varPathKey = varPath.join(',');
                const isVarSelected = varPathKey === currentPathKey;
                const varLabel = variation.color === 'w' ? `${variation.moveNumber}. ` : `${variation.moveNumber}... `;
                return (
                  <span key={varPathKey} className="mr-2">
                    ( <MoveSpan
                        testId={`move-${varPath.join('-')}`}
                        label={varLabel}
                        san={variation.san}
                        isSelected={isVarSelected}
                        path={varPath}
                        onSelect={handleSelect}
                      />
                      {variation.children.length > 0 && renderFromParent(variation, varPath)} )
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
    return renderFromParent(tree.root, []);
  }, [tree, currentPathKey, handleSelect]);

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
      <div className="bg-slate-800 text-white p-3 font-semibold text-lg flex items-center gap-2">
        Game notation
      </div>
      <div data-testid="move-list" className="flex-1 overflow-y-auto p-4 leading-relaxed text-slate-800">
        {moveListContent}
      </div>
      
      <div className="bg-slate-100 p-2 border-t border-slate-200 flex justify-center gap-2">
        <button data-testid="nav-first" className="p-2 rounded hover:bg-slate-200 transition" onClick={() => goToPath([])}><SkipBack size={20}/></button>
        <button data-testid="nav-prev" className="p-2 rounded hover:bg-slate-200 transition" onClick={() => {
          if (currentPath.length > 0) goToPath(currentPath.slice(0, -1));
        }}><ChevronLeft size={20}/></button>
        <button data-testid="nav-next" className="p-2 rounded hover:bg-slate-200 transition" onClick={() => {
          // Go forward on mainline of current node
          let node = tree.root;
          for (const idx of currentPath) node = node.children[idx];
          if (node.children.length > 0) goToPath([...currentPath, 0]);
        }}><ChevronRight size={20}/></button>
        <button data-testid="nav-last" className="p-2 rounded hover:bg-slate-200 transition" onClick={() => {
          let node = tree.root;
          const p: number[] = [];
          while (node.children.length > 0) {
            p.push(0);
            node = node.children[0];
          }
          goToPath(p);
        }}><SkipForward size={20}/></button>
      </div>
    </div>
  );
};
