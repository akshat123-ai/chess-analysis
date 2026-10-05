import { create } from 'zustand';
import { GameTree, buildGameTree, parsePgn, positionCountsForPath, addMove, getNodeAtPath, InvalidPgnError } from '@chess/core';
import { ChessPosition } from '@chess/core';

export interface ChessState {
  tree: GameTree;
  trees: GameTree[];
  activeTreeIndex: number;
  currentPath: number[];
  positionCounts: Map<string, number>;
  error: string | null;
  pgn: string | null;
  
  // Actions
  loadPgn: (pgn: string) => void;
  loadFen: (fen: string) => void;
  selectGame: (index: number) => void;
  goToPath: (path: number[]) => void;
  makeMove: (sanOrUci: string) => void;
  analyze: (depth?: number) => Promise<void>;
  clearError: () => void;
  
  // Analysis state
  isAnalyzing: boolean;
  currentAnalysis: any | null; // We'll refine this type
}

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const defaultTree = buildGameTree('[Event "?"]\n\n*');

export const useChessStore = create<ChessState>((set, get) => ({
  tree: defaultTree,
  trees: [defaultTree],
  activeTreeIndex: 0,
  currentPath: [],
  positionCounts: new Map<string, number>([['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq', 1]]),
  error: null,
  pgn: null,
  isAnalyzing: false,
  currentAnalysis: null,

  loadPgn: (pgn: string) => {
    try {
      const trees = parsePgn(pgn);
      if (trees.length === 0) throw new InvalidPgnError('No games found in PGN');
      set({
        trees,
        tree: trees[0],
        activeTreeIndex: 0,
        currentPath: [],
        positionCounts: positionCountsForPath(trees[0], []),
        error: null,
        pgn,
      });
    } catch (e: any) {
      set({ error: e.message || 'Failed to parse PGN' });
    }
  },

  selectGame: (index: number) => {
    const state = get();
    if (index >= 0 && index < state.trees.length) {
      set({
        tree: state.trees[index],
        activeTreeIndex: index,
        currentPath: [],
        positionCounts: positionCountsForPath(state.trees[index], []),
        error: null
      });
    }
  },

  loadFen: (fen: string) => {
    try {
      const pos = ChessPosition.fromFen(fen); // validate
      const pgn = `[SetUp "1"]\n[FEN "${fen}"]\n*`;
      const trees = parsePgn(pgn);
      set({
        trees,
        tree: trees[0],
        activeTreeIndex: 0,
        currentPath: [],
        positionCounts: positionCountsForPath(trees[0], []),
        error: null
      });
    } catch (e: any) {
      set({ error: e.message || 'Failed to parse FEN' });
    }
  },

  goToPath: (path: number[]) => {
    const state = get();
    try {
      // Validate path
      getNodeAtPath(state.tree, path);
      
      let startMark: string;
      if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
        startMark = `goto-${performance.now()}`;
        performance.mark(startMark);
      }

      set({
        currentPath: path,
        positionCounts: positionCountsForPath(state.tree, path)
      });

      if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            performance.measure('chessboard-render', startMark);
            const measures = performance.getEntriesByName('chessboard-render');
            (window as any).__perf = measures;
          });
        });
      }
    } catch {
      // Invalid path traversal ignored
    }
  },

  makeMove: (sanOrUci: string) => {
    const state = get();
    try {
      const node = getNodeAtPath(state.tree, state.currentPath);
      const addMoveRes = addMove(node, sanOrUci, state.positionCounts);
      const { newChildren, childIndex } = addMoveRes;
      
      // If it already existed, just go there
      if (newChildren === node.children) {
        state.goToPath([...state.currentPath, childIndex]);
        set({ error: null });
        return;
      }

      // Otherwise, we need to immutably update the tree
      // For a nested tree, updating immutably is complex, but wait!
      // In JavaScript, we can clone the path.
      const newTree = { ...state.tree };
      
      const newPath = [...state.currentPath, childIndex];
      
      // Rebuild the path
      if (state.currentPath.length > 0) {
        // We need to clone nodes down the path
        const buildPath = (currNode: any, pathIdx: number): any => {
          if (pathIdx === state.currentPath.length) {
            return { ...currNode, children: newChildren };
          }
          const childToUpdate = state.currentPath[pathIdx];
          const clonedChildren = [...currNode.children];
          clonedChildren[childToUpdate] = buildPath(currNode.children[childToUpdate], pathIdx + 1);
          return { ...currNode, children: clonedChildren };
        };
        newTree.root = buildPath(state.tree.root, 0);
      } else {
        newTree.root = { ...state.tree.root, children: newChildren };
      }

      set({
        tree: newTree,
        currentPath: newPath,
        positionCounts: positionCountsForPath(newTree, newPath),
        error: null
      });
    } catch (e: any) {
      set({ error: e.message || 'Invalid move' });
    }
  },
  analyze: async (depth: number = 10) => {
    const state = get();
    if (state.isAnalyzing) return;

    set({ isAnalyzing: true, error: null });

    try {
      const node = getNodeAtPath(state.tree, state.currentPath);
      const fen = node.fenAfter || node.fenBefore || START_FEN;

      const serverUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${serverUrl}/api/analyze-position`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fen, depth })
      });

      if (!response.ok) {
        throw new Error(`Analysis failed with status: ${response.status}`);
      }

      const result = await response.json();
      set({ currentAnalysis: result, isAnalyzing: false });
    } catch (e: any) {
      set({ error: e.message || 'Failed to analyze position', isAnalyzing: false });
    }
  },
  
  clearError: () => set({ error: null })
}));

if (typeof window !== 'undefined') {
  (window as any).useChessStore = useChessStore;
}
