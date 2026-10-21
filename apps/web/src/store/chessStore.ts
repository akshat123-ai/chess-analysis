import { create } from 'zustand';
import {
  GameTree,
  PlyNode,
  buildGameTree,
  parsePgn,
  positionCountsForPath,
  addMove,
  getNodeAtPath,
  InvalidPgnError,
  ChessPosition,
  MoveClassification,
  GameClassificationSummary,
  getPositionsFromTree,
  AnalysisResult,
  Evaluation,
  pvToSan,
} from '@chess/core';
import type { WasmStockfishEngine } from '@chess/engine/wasm';
import { getApiBaseUrl } from '../utils/apiUrl';

export interface PlayModeState {
  active: boolean;
  userColor: 'w' | 'b';
  strength: number;
  movetime: number;
  isThinking: boolean;
  gameResult: string | null;
}

export interface LiveWasmState {
  isRunning: boolean;
  depth: number;
  eval: Evaluation | null;
  pv: string[];
  pvSan: string[];
}

export interface ChessState {
  tree: GameTree;
  trees: GameTree[];
  activeTreeIndex: number;
  currentPath: number[];
  positionCounts: Map<string, number>;
  error: string | null;
  pgn: string | null;
  flipped: boolean;
  resigned: 'w' | 'b' | null;

  // Play Mode State (Part 3)
  playMode: PlayModeState;

  // Ephemeral Preview State (Step 4)
  previewPath: string[] | null;
  previewFen: string | null;

  // Arrow toggles (Step 3)
  showBestMoveArrow: boolean;
  showPlayedMoveArrow: boolean;

  // Engine controls & settings (Step 7)
  engineSource: 'server' | 'wasm';
  deepPassDepth: number;

  // Server Analysis state
  isAnalyzing: boolean;
  jobId: string | null;
  analysisStatus: 'idle' | 'queued' | 'quick pass' | 'deep pass' | 'done' | 'failed' | 'cancelled';
  analysisProgress: { current: number; total: number; pass?: 'quick' | 'deep' };
  failedPositionsCount: number;
  classification: MoveClassification[];
  summary: GameClassificationSummary | null;
  evaluationsByFen: Record<string, AnalysisResult>;
  evaluationsByPly: Record<number, AnalysisResult>;
  currentAnalysis: AnalysisResult | null;

  // Live Browser WASM Analysis state (Step 7)
  liveWasm: LiveWasmState | null;

  // Actions
  loadPgn: (pgn: string) => void;
  loadFen: (fen: string) => void;
  selectGame: (index: number) => void;
  goToPath: (path: number[]) => void;
  makeMove: (sanOrUci: string) => void;
  clearError: () => void;
  setFlipped: (flipped: boolean | ((prev: boolean) => boolean)) => void;
  toggleFlipped: () => void;

  // Preview Actions
  setPreview: (moves: string[]) => void;
  clearPreview: () => void;
  addPreviewAsVariation: () => void;

  // Arrow Toggle Actions
  setShowBestMoveArrow: (show: boolean) => void;
  setShowPlayedMoveArrow: (show: boolean) => void;

  // Engine Config Actions
  setEngineSource: (source: 'server' | 'wasm') => void;
  setDeepPassDepth: (depth: number) => void;

  // Analysis Actions
  startServerAnalysis: (options?: { quickDepth?: number; deepDepth?: number }) => Promise<void>;
  cancelServerAnalysis: () => Promise<void>;
  setAnalysisResults: (classification: MoveClassification[], summary: GameClassificationSummary) => void;
  analyze: (depth?: number) => Promise<void>;

  // Live WASM Actions
  startLiveWasm: () => Promise<void>;
  stopLiveWasm: () => Promise<void>;

  // Play Mode Actions (Part 3)
  startPlayGame: (options: { userColor: 'w' | 'b' | 'random'; strength: number; movetime: number }) => Promise<void>;
  stopPlayGame: () => void;
  undoPlayMovePair: () => void;
  requestEnginePlayMove: () => Promise<void>;

  // Theme & Appearance Preferences (A1, A4)
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  boardTheme: 'green' | 'brown' | 'blue';
  setBoardTheme: (theme: 'green' | 'brown' | 'blue') => void;
  pieceSet: 'cburnett' | 'merida' | 'spatial' | 'chessnut';
  setPieceSet: (pieceSet: 'cburnett' | 'merida' | 'spatial' | 'chessnut') => void;
  initPreferences: () => void;

  // Game Feel Actions
  undoMove: () => void;
  redoMove: () => void;
  newGame: () => void;
  reset: () => void;
  resign: () => void;
}

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const defaultTree = buildGameTree('[Event "?"]\n\n*');

let activeWasmEngine: WasmStockfishEngine | null = null;
let activeEventSource: EventSource | null = null;

export const useChessStore = create<ChessState>((set, get) => ({
  tree: defaultTree,
  trees: [defaultTree],
  activeTreeIndex: 0,
  currentPath: [],
  positionCounts: new Map<string, number>([['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq', 1]]),
  error: null,
  pgn: null,
  flipped: false,
  resigned: null,

  playMode: {
    active: false,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: false,
    gameResult: null,
  },

  previewPath: null,
  previewFen: null,

  showBestMoveArrow: true,
  showPlayedMoveArrow: true,

  engineSource: 'server',
  deepPassDepth: 18,

  isAnalyzing: false,
  jobId: null,
  analysisStatus: 'idle',
  analysisProgress: { current: 0, total: 0 },
  failedPositionsCount: 0,
  classification: [],
  summary: null,
  evaluationsByFen: {},
  evaluationsByPly: {},
  currentAnalysis: null,

  liveWasm: null,

  setFlipped: (valOrFn) => {
    set(s => ({ flipped: typeof valOrFn === 'function' ? valOrFn(s.flipped) : valOrFn }));
  },
  toggleFlipped: () => {
    set(s => ({ flipped: !s.flipped }));
  },

  setShowBestMoveArrow: (show: boolean) => set({ showBestMoveArrow: show }),
  setShowPlayedMoveArrow: (show: boolean) => set({ showPlayedMoveArrow: show }),

  setEngineSource: (source: 'server' | 'wasm') => set({ engineSource: source }),
  setDeepPassDepth: (depth: number) => set({ deepPassDepth: Math.max(10, Math.min(30, depth)) }),

  setPreview: (moves: string[]) => {
    const state = get();
    if (!moves || moves.length === 0) {
      set({ previewPath: null, previewFen: null });
      return;
    }
    try {
      const node = getNodeAtPath(state.tree, state.currentPath);
      const currentFen = node.fenAfter || node.fenBefore || START_FEN;
      let pos = ChessPosition.fromFen(currentFen);
      for (const uci of moves) {
        const step = pos.applyMove(uci);
        pos = step.position;
      }
      set({ previewPath: moves, previewFen: pos.fenStr });
    } catch {
      // Ignore invalid preview moves
    }
  },

  clearPreview: () => set({ previewPath: null, previewFen: null }),

  addPreviewAsVariation: () => {
    const state = get();
    if (!state.previewPath || state.previewPath.length === 0) return;
    const firstMove = state.previewPath[0];
    set({ previewPath: null, previewFen: null });
    get().makeMove(firstMove);
  },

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
        resigned: null,
        previewPath: null,
        previewFen: null,
        classification: [],
        summary: null,
        evaluationsByFen: {},
        evaluationsByPly: {},
      });
    } catch (e: unknown) {
      const err = e as Error;
      set({ error: err?.message || 'Failed to parse PGN' });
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
        error: null,
        resigned: null,
        previewPath: null,
        previewFen: null,
        classification: [],
        summary: null,
        evaluationsByFen: {},
        evaluationsByPly: {},
      });
    }
  },

  loadFen: (fen: string) => {
    try {
      ChessPosition.fromFen(fen); // validate
      const pgn = `[SetUp "1"]\n[FEN "${fen}"]\n*`;
      const trees = parsePgn(pgn);
      set({
        trees,
        tree: trees[0],
        activeTreeIndex: 0,
        currentPath: [],
        positionCounts: positionCountsForPath(trees[0], []),
        error: null,
        resigned: null,
        previewPath: null,
        previewFen: null,
        classification: [],
        summary: null,
        evaluationsByFen: {},
        evaluationsByPly: {},
      });
    } catch (e: unknown) {
      const err = e as Error;
      set({ error: err?.message || 'Failed to parse FEN' });
    }
  },

  goToPath: (path: number[]) => {
    const state = get();
    try {
      getNodeAtPath(state.tree, path);
      let startMark: string | undefined = undefined;
      if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
        startMark = `goto-${performance.now()}`;
        performance.mark(startMark);
      }

      set({
        currentPath: path,
        positionCounts: positionCountsForPath(state.tree, path),
        previewPath: null,
        previewFen: null,
      });

      if (process.env.NEXT_PUBLIC_E2E === '1' && typeof window !== 'undefined' && startMark) {
        requestAnimationFrame(() => {
          performance.measure('chessboard-render', startMark);
          const measures = performance.getEntriesByName('chessboard-render');
          window.__perf = measures;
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

      if (newChildren === node.children) {
        state.goToPath([...state.currentPath, childIndex]);
        set({ error: null, previewPath: null, previewFen: null });
        return;
      }

      const newTree = { ...state.tree };
      const newPath = [...state.currentPath, childIndex];

      if (state.currentPath.length > 0) {
        const buildPath = (currNode: PlyNode, pathIdx: number): PlyNode => {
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
        error: null,
        previewPath: null,
        previewFen: null,
      });

      if (get().playMode.active) {
        const nextNode = getNodeAtPath(newTree, newPath);
        const nextFen = nextNode.fenAfter || nextNode.fenBefore || START_FEN;
        const nextPos = ChessPosition.fromFen(nextFen);
        const term = nextPos.getTerminalState();
        if (term.terminal !== 'none' || nextPos.isDraw()) {
          let res = '1/2-1/2';
          if (nextPos.isCheckmate()) res = nextPos.turn() === 'w' ? '0-1' : '1-0';
          set({
            playMode: {
              ...get().playMode,
              isThinking: false,
              gameResult: `${res} (${term.terminal !== 'none' ? term.terminal : 'draw'})`,
            },
          });
        } else if (nextPos.turn() !== get().playMode.userColor) {
          setTimeout(() => {
            get().requestEnginePlayMove();
          }, 30);
        }
      }
    } catch (e: unknown) {
      const err = e as Error;
      set({ error: err?.message || 'Invalid move' });
    }
  },

  setAnalysisResults: (classification: MoveClassification[], summary: GameClassificationSummary) => {
    set({ classification, summary });
  },

  startServerAnalysis: async (options?: { quickDepth?: number; deepDepth?: number }) => {
    const state = get();
    if (state.isAnalyzing) return;

    // Stop live WASM if running so both don't run simultaneously
    if (state.liveWasm?.isRunning) {
      await state.stopLiveWasm();
    }

    const positions = getPositionsFromTree(state.tree);
    if (positions.length === 0) return;

    set({
      isAnalyzing: true,
      error: null,
      analysisStatus: 'queued',
      analysisProgress: { current: 0, total: positions.length * 2, pass: 'quick' },
      failedPositionsCount: 0,
    });

    try {
      const apiUrl = getApiBaseUrl();
      const quickDepth = options?.quickDepth ?? 10;
      const deepDepth = options?.deepDepth ?? state.deepPassDepth ?? 18;

      const res = await fetch(`${apiUrl}/api/analyze-game`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          positions,
          quickDepth,
          deepDepth,
          pgn: state.pgn || undefined,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText);
      }

      const data = await res.json();
      const jobId = data.jobId;
      set({ jobId, analysisStatus: 'quick pass' });

      const es = new EventSource(`${apiUrl}/api/jobs/${jobId}/events`);
      activeEventSource = es;

      es.addEventListener('start', (e: MessageEvent) => {
        try {
          const d = JSON.parse(e.data);
          set(s => ({
            analysisProgress: { ...s.analysisProgress, total: d.total || positions.length * 2 },
            analysisStatus: 'quick pass',
          }));
        } catch {
          /* ignore */
        }
      });

      es.addEventListener('progress', (e: MessageEvent) => {
        try {
          const d = JSON.parse(e.data);
          const pass = d.pass === 'deep' ? 'deep pass' : 'quick pass';
          set(s => {
            const nextEvalsByFen = { ...s.evaluationsByFen };
            const nextEvalsByPly = { ...s.evaluationsByPly };
            if (d.position?.fen && d.result) {
              nextEvalsByFen[d.position.fen] = d.result;
            }
            if (d.position?.ply !== undefined && d.result) {
              nextEvalsByPly[d.position.ply] = d.result;
            }
            return {
              analysisProgress: { current: d.current, total: d.total, pass: d.pass },
              analysisStatus: pass,
              failedPositionsCount: d.error ? s.failedPositionsCount + 1 : s.failedPositionsCount,
              evaluationsByFen: nextEvalsByFen,
              evaluationsByPly: nextEvalsByPly,
            };
          });
        } catch {
          /* ignore */
        }
      });

      es.addEventListener('classification', (e: MessageEvent) => {
        try {
          const d = JSON.parse(e.data);
          set({ classification: d });
        } catch {
          /* ignore */
        }
      });

      es.addEventListener('summary', (e: MessageEvent) => {
        try {
          const d = JSON.parse(e.data);
          set({ summary: d });
        } catch {
          /* ignore */
        }
      });

      es.addEventListener('complete', () => {
        set({ isAnalyzing: false, analysisStatus: 'done', jobId: null });
        es.close();
        activeEventSource = null;
      });

      es.addEventListener('error', (e: Event) => {
        let msg = 'Analysis error';
        const me = e as MessageEvent;
        if (me && me.data) {
          try {
            const d = JSON.parse(me.data);
            msg = d.message || msg;
          } catch {
            msg = String(me.data);
          }
        }
        set({ isAnalyzing: false, analysisStatus: 'failed', error: msg, jobId: null });
        es.close();
        activeEventSource = null;
      });

      es.addEventListener('cancelled', () => {
        set({ isAnalyzing: false, analysisStatus: 'cancelled', jobId: null });
        es.close();
        activeEventSource = null;
      });
    } catch (err: unknown) {
      const error = err as Error;
      set({
        isAnalyzing: false,
        analysisStatus: 'failed',
        error: error?.message || 'Failed to start analysis',
        jobId: null,
      });
    }
  },

  cancelServerAnalysis: async () => {
    const { jobId } = get();
    if (jobId) {
      const apiUrl = getApiBaseUrl();
      try {
        await fetch(`${apiUrl}/api/jobs/${jobId}`, { method: 'DELETE' });
      } catch {
        /* ignore */
      }
    }
    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }
    set({ isAnalyzing: false, analysisStatus: 'cancelled', jobId: null });
  },

  analyze: async (depth: number = 10) => {
    const state = get();
    if (state.isAnalyzing) return;
    set({ isAnalyzing: true, error: null });

    try {
      const node = getNodeAtPath(state.tree, state.currentPath);
      const fen = node.fenAfter || node.fenBefore || START_FEN;

      const serverUrl = getApiBaseUrl();
      const response = await fetch(`${serverUrl}/api/analyze-position`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fen, depth }),
      });

      if (!response.ok) {
        throw new Error(`Analysis failed with status: ${response.status}`);
      }

      const result = await response.json();
      set(s => ({
        currentAnalysis: result,
        isAnalyzing: false,
        evaluationsByFen: { ...s.evaluationsByFen, [fen]: result },
      }));
    } catch (e: unknown) {
      const err = e as Error;
      set({ error: err?.message || 'Failed to analyze position', isAnalyzing: false });
    }
  },

  startLiveWasm: async () => {
    const state = get();
    if (state.isAnalyzing) {
      // Do not run WASM if server job is running
      return;
    }

    try {
      const node = getNodeAtPath(state.tree, state.currentPath);
      const currentFen = state.previewFen || node.fenAfter || node.fenBefore || START_FEN;

      if (!activeWasmEngine) {
        const { WasmStockfishEngine } = await import('@chess/engine/wasm');
        activeWasmEngine = new WasmStockfishEngine();
        await activeWasmEngine.init();
      }

      set({
        liveWasm: {
          isRunning: true,
          depth: 1,
          eval: { kind: 'cp', value: 0, depth: 1, pv: [], multipv: 1 },
          pv: [],
          pvSan: [],
        },
      });

      // Continuous analysis loop up to depth 25
      (async () => {
        for (let targetDepth = 2; targetDepth <= 25; targetDepth++) {
          if (!get().liveWasm?.isRunning) break;
          try {
            const res = await activeWasmEngine.analyze(currentFen, { depth: targetDepth });
            if (!get().liveWasm?.isRunning) break;
            const topEval = res.evaluation;
            const pv = topEval?.pv || [];
            const pvSan = pvToSan(currentFen, pv);
            set(s => {
              if (!s.liveWasm?.isRunning) return s;
              const nextEvalsByFen = { ...s.evaluationsByFen, [currentFen]: res };
              return {
                evaluationsByFen: nextEvalsByFen,
                liveWasm: {
                  isRunning: true,
                  depth: targetDepth,
                  eval: topEval || null,
                  pv,
                  pvSan,
                },
              };
            });
          } catch {
            break;
          }
        }
      })();
    } catch (err: unknown) {
      const error = err as Error;
      set({ error: error?.message || 'WASM Engine failed to initialize' });
    }
  },

  stopLiveWasm: async () => {
    if (activeWasmEngine) {
      await activeWasmEngine.stop();
    }
    set(s => ({
      liveWasm: s.liveWasm ? { ...s.liveWasm, isRunning: false } : null,
    }));
  },

  undoMove: () => {
    const state = get();
    if (state.currentPath.length > 0) {
      const parentPath = state.currentPath.slice(0, -1);
      const parentNode = getNodeAtPath(state.tree, parentPath) as PlyNode & { _undoneChildren?: PlyNode[] };
      const childIdx = state.currentPath[state.currentPath.length - 1];
      if (parentNode.children && parentNode.children.length > childIdx) {
        const undone = parentNode.children[childIdx];
        parentNode._undoneChildren = parentNode._undoneChildren || [];
        parentNode._undoneChildren.push(undone);
        parentNode.children.splice(childIdx, 1);
      }
      set({
        tree: { ...state.tree },
        currentPath: parentPath,
        positionCounts: positionCountsForPath(state.tree, parentPath),
        previewPath: null,
        previewFen: null,
      });
    }
  },

  redoMove: () => {
    const state = get();
    const node = getNodeAtPath(state.tree, state.currentPath) as PlyNode & { _undoneChildren?: PlyNode[] };
    if (node._undoneChildren && node._undoneChildren.length > 0) {
      const restored = node._undoneChildren.pop();
      if (restored) {
        node.children = node.children || [];
        node.children.push(restored);
        const nextPath = [...state.currentPath, node.children.length - 1];
        set({
          tree: { ...state.tree },
          currentPath: nextPath,
          positionCounts: positionCountsForPath(state.tree, nextPath),
          previewPath: null,
          previewFen: null,
        });
      }
    } else if (node.children && node.children.length > 0) {
      state.goToPath([...state.currentPath, 0]);
    }
  },

  newGame: () => {
    get().loadFen(START_FEN);
    set({
      resigned: null,
      error: null,
      previewPath: null,
      previewFen: null,
      classification: [],
      summary: null,
      evaluationsByFen: {},
      evaluationsByPly: {},
    });
  },

  resign: () => {
    const state = get();
    const node = getNodeAtPath(state.tree, state.currentPath);
    const fen = state.previewFen || node.fenAfter || node.fenBefore || START_FEN;
    const pos = ChessPosition.fromFen(fen);
    set({ resigned: pos.turn() });
  },

  startPlayGame: async (options: { userColor: 'w' | 'b' | 'random'; strength: number; movetime: number }) => {
    const effectiveColor = options.userColor === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : options.userColor;
    get().newGame();
    set({
      flipped: effectiveColor === 'b',
      playMode: {
        active: true,
        userColor: effectiveColor,
        strength: options.strength,
        movetime: options.movetime,
        isThinking: false,
        gameResult: null,
      },
    });

    if (effectiveColor === 'b') {
      setTimeout(() => {
        get().requestEnginePlayMove();
      }, 50);
    }
  },

  stopPlayGame: () => {
    set({
      playMode: {
        active: false,
        userColor: 'w',
        strength: 1500,
        movetime: 0.5,
        isThinking: false,
        gameResult: null,
      },
    });
  },

  undoPlayMovePair: () => {
    const state = get();
    if (state.currentPath.length >= 2) {
      state.undoMove();
      state.undoMove();
    } else if (state.currentPath.length === 1) {
      state.undoMove();
    }
    set({
      playMode: {
        ...get().playMode,
        gameResult: null,
        isThinking: false,
      },
    });
  },

  requestEnginePlayMove: async () => {
    const state = get();
    if (!state.playMode.active || state.playMode.isThinking) return;

    const node = getNodeAtPath(state.tree, state.currentPath);
    const fen = node.fenAfter || node.fenBefore || START_FEN;
    const pos = ChessPosition.fromFen(fen);
    const term = pos.getTerminalState();
    if (term.terminal !== 'none' || pos.isDraw()) {
      let res = '1/2-1/2';
      if (pos.isCheckmate()) res = pos.turn() === 'w' ? '0-1' : '1-0';
      set({
        playMode: {
          ...get().playMode,
          isThinking: false,
          gameResult: `${res} (${term.terminal !== 'none' ? term.terminal : 'draw'})`,
        },
      });
      return;
    }

    if (pos.turn() === state.playMode.userColor) return;

    set({ playMode: { ...get().playMode, isThinking: true } });

    try {
      const response = await fetch(`${getApiBaseUrl()}/api/play/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fen: pos.fen(),
          strength: state.playMode.strength,
          movetime: state.playMode.movetime,
        }),
      });

      if (!response.ok) {
        throw new Error(`Engine play request failed with status ${response.status}`);
      }

      const data = await response.json();
      if (data.move) {
        get().makeMove(data.san || data.move);
      }

      const nextNode = getNodeAtPath(get().tree, get().currentPath);
      const nextFen = nextNode.fenAfter || nextNode.fenBefore || START_FEN;
      const nextPos = ChessPosition.fromFen(nextFen);
      let gameResult = get().playMode.gameResult;
      const term = nextPos.getTerminalState();
      if (data.isTerminal || term.terminal !== 'none' || nextPos.isDraw()) {
        let res = data.result || '1/2-1/2';
        if (nextPos.isCheckmate()) res = nextPos.turn() === 'w' ? '0-1' : '1-0';
        gameResult = `${res}${data.reason ? ` (${data.reason})` : (term.terminal !== 'none' ? ` (${term.terminal})` : '')}`;
      }

      set({
        playMode: {
          ...get().playMode,
          isThinking: false,
          gameResult,
        },
      });
    } catch (err: unknown) {
      set({
        playMode: {
          ...get().playMode,
          isThinking: false,
        },
        error: (err as Error).message,
      });
    }
  },

  theme: 'dark',
  boardTheme: 'green',
  pieceSet: 'cburnett',

  initPreferences: () => {
    if (typeof window === 'undefined') return;
    try {
      const savedTheme = localStorage.getItem('chess-theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        get().setTheme(savedTheme);
      } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        get().setTheme('light');
      }
      const savedBoard = localStorage.getItem('chess-board-theme');
      if (savedBoard === 'green' || savedBoard === 'brown' || savedBoard === 'blue') {
        get().setBoardTheme(savedBoard);
      }
      const savedPiece = localStorage.getItem('chess-piece-set');
      if (savedPiece === 'cburnett' || savedPiece === 'merida' || savedPiece === 'spatial' || savedPiece === 'chessnut') {
        get().setPieceSet(savedPiece);
      }
    } catch (e) {
      void e;
    }
  },

  setTheme: (theme: 'dark' | 'light') => {
    try {
      localStorage.setItem('chess-theme', theme);
    } catch (e) {
      void e;
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
    }
    set({ theme });
  },

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },

  setBoardTheme: (boardTheme: 'green' | 'brown' | 'blue') => {
    try {
      localStorage.setItem('chess-board-theme', boardTheme);
    } catch (e) {
      void e;
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-board-theme', boardTheme);
    }
    set({ boardTheme });
  },

  setPieceSet: (pieceSet: 'cburnett' | 'merida' | 'spatial' | 'chessnut') => {
    try {
      localStorage.setItem('chess-piece-set', pieceSet);
    } catch (e) {
      void e;
    }
    set({ pieceSet });
  },

  clearError: () => set({ error: null }),
  reset: () => get().newGame(),
}));

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).useChessStore = useChessStore;
}
