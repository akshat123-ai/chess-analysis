import { create } from 'zustand';
import {
  GameTree,
  PlyNode,
  buildGameTree,
  parsePgn,
  parsePgnAnnotations,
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
  Arrow,
  SquareHighlight,
  GameAnalysisRecord,
  createGameAnalysisStore,
  computePgnHash,
  normalizeFenKey,
  promoteToMainline,
  promoteUp,
  deleteVariation,
  truncateFromNode,
  exportPgnWithAnnotations,
  calculatePhaseAccuracy,
  calculatePerformanceElo,
} from '@chess/core';
import type { TerminalState, ClaimableDraw } from '@chess/core';
import type { WasmStockfishEngine } from '@chess/engine/wasm';
import { getApiBaseUrl } from '../utils/apiUrl';
import { findEvaluationByFen, sameFen } from './positionEval';
import { judgeDrillMove, DrillResult, CoachOutput } from '@chess/core';
import { audioEngine } from '../features/audio/AudioEngine';

export type PremoveNoticeKind = 'illegal' | 'check-blocked' | 'check-discarded' | 'executed' | 'cancelled';

// ---------------------------------------------------------------------------
// Central ARIA announcer queue (Phase 10 — D-12/D-13/D-14/D-15, NFR2-03)
//
// One coalescing polite queue plus a dedicated assertive channel for game
// results. Polite messages coalesce (latest message per event class wins)
// and are batch-committed once per animation frame — no per-event DOM
// writes. An assertive game-result emission preempts the pending polite
// tail immediately. Premove messages stay on the Phase 9
// board-live-announcer (D-12 frozen) and never route through this queue.
// ---------------------------------------------------------------------------

export type AnnouncePriority = 'polite' | 'assertive';

export interface AnnouncerOptions {
  /**
   * Batch-commit scheduler for the polite queue. Defaults to
   * requestAnimationFrame (falling back to setTimeout(0) where rAF is
   * unavailable, e.g. some test runtimes). Injectable so unit tests can
   * drive flushes deterministically.
   */
  schedule?: (fn: () => void) => number;
  /** Cancels a pending batch scheduled via `schedule`. */
  cancel?: (id: number) => void;
}

export interface Announcer {
  /** Attach (or detach, with null) the live regions this queue writes to. */
  mount(polite: HTMLElement | null, assertive: HTMLElement | null): void;
  /** Queue a polite `eventClass` message, or write an assertive one now. */
  emit(eventClass: string, message: string, priority?: AnnouncePriority): void;
}

export function createAnnouncer(options: AnnouncerOptions = {}): Announcer {
  let politeRegion: HTMLElement | null = null;
  let assertiveRegion: HTMLElement | null = null;

  const defaultSchedule: NonNullable<AnnouncerOptions['schedule']> = (fn) =>
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => fn())
      : (setTimeout(fn, 0) as unknown as number);
  const schedule = options.schedule ?? defaultSchedule;
  const cancel = options.cancel ?? ((id: number) => {
    try {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
    } catch {
      /* id belongs to the setTimeout fallback — cleared below */
    }
    try {
      clearTimeout(id);
    } catch {
      /* id belongs to the rAF scheduler — nothing to clear */
    }
  });

  // Coalescing tail: eventClass -> latest message (class insertion order kept).
  const pending = new Map<string, string>();
  let scheduled = false; // boolean flag: is a flush already scheduled/pending?

  const flush = () => {
    scheduled = false;
    if (pending.size === 0) return;
    const text = [...pending.values()].join(' ');
    pending.clear();
    if (politeRegion) politeRegion.textContent = text;
  };

  return {
    mount(polite, assertive) {
      politeRegion = polite;
      assertiveRegion = assertive;
    },
    emit(eventClass, message, priority = 'polite') {
      if (priority === 'assertive') {
        // Preempt: drop the pending polite tail and clear the region now,
        // so a mate is the last thing the screen reader reads.
        pending.clear();
        if (scheduled) {
          // In the real rAF scheduler, we'd cancel the frame here.
          // For the test sync scheduler, there's nothing to cancel.
          scheduled = false;
        }
        if (politeRegion) politeRegion.textContent = '';
        if (assertiveRegion && assertiveRegion.textContent !== message) {
          assertiveRegion.textContent = message;
        }
        return;
      }
      pending.set(eventClass, message);
      if (!scheduled) {
        scheduled = true;
        schedule(flush);
      }
    },
  };
}

/** App-level announcer wired to the regions mounted in `app/page.tsx`. */
export const centralAnnouncer = createAnnouncer();

/**
 * Locked game-result copy (D-14 + OQ-4; UI-SPEC §ARIA Live-Region table).
 * Returns null when no locked copy applies (e.g. a claimable threefold that
 * is not yet terminal, or a checkmate without a resolvable winner).
 */
export function gameResultAnnouncement(input: {
  terminal: TerminalState;
  claimableDraw?: ClaimableDraw | null;
  /** Side to move at the terminal position — resolves the checkmate winner. */
  sideToMove?: 'w' | 'b' | null;
  /** Side that resigned. */
  resignedBy?: 'w' | 'b' | null;
}): string | null {
  if (input.resignedBy) {
    return input.resignedBy === 'w' ? 'White resigns, black wins' : 'Black resigns, white wins';
  }
  switch (input.terminal) {
    case 'checkmate':
      if (input.sideToMove === 'w') return 'Checkmate, black wins';
      if (input.sideToMove === 'b') return 'Checkmate, white wins';
      return null;
    case 'stalemate':
      return 'Draw by stalemate';
    case 'insufficient':
      return 'Draw by insufficient material';
    case 'fivefold-repetition':
      return 'Draw by fivefold repetition';
    case 'seventy-five-move':
      // Automatic 75-move draw — the same rule family as the 50-move claim.
      return 'Draw by fifty-move rule';
    default:
      break;
  }
  if (input.claimableDraw === 'fifty-move') return 'Draw by fifty-move rule';
  return null;
}

/**
 * Locked graph-navigation copy (D-14): user-initiated graph navigation
 * only ("Jumped to move N, SAN"). Suppressed while review auto-play is
 * active — auto-play steps and auto-pan (transform-only, never navigates)
 * must not queue announcements nobody asked for.
 */
export function graphNavAnnouncement(
  moveNumber: number,
  san: string,
  ctx?: { reviewAutoPlayActive?: boolean },
): string | null {
  if (ctx?.reviewAutoPlayActive) return null;
  return `Jumped to move ${moveNumber}, ${san}`;
}

export interface PlayModeState {
  active: boolean;
  userColor: 'w' | 'b';
  strength: number;
  movetime: number;
  isThinking: boolean;
  gameResult: string | null;
  // Premove state (Phase 9)
  premove: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' } | null;
  premoveNotice: PremoveNoticeKind | null;
}

export interface DrillState {
  active: boolean;
  fenBefore: string;
  bestMoveUci: string;
  classification: MoveClassification | null;
  attempt: number;
  status: 'idle' | 'solving' | 'solved' | 'failed';
  hintSquare: string | null;
  coachAdvice?: CoachOutput;
  enterDrill: (params: { fenBefore: string; bestMoveUci: string; classification: MoveClassification }) => void;
  submitMove: (uci: string) => DrillResult;
  requestHint: () => string;
  showSolution: () => void;
  playOut: () => void;
  exitDrill: () => void;
}

export interface LiveWasmState {
  isRunning: boolean;
  fen: string; // Position this PV/eval belongs to (guards cross-position leakage)
  depth: number;
  eval: Evaluation | null;
  pv: string[];
  pvSan: string[];
  runId?: number; // Token to track current analysis for restart on position change
}

// MultiPV State (Task 1)
export interface MultiPVState {
  multipv: 1 | 2 | 3 | 4 | 5;
  setMultiPV: (n: 1 | 2 | 3 | 4 | 5) => void;
}

// Tree Mutation State (Phase 05)
export interface TreeMutationState {
  mutateTree: (fn: (tree: GameTree) => GameTree) => void;
  undoTreeMutation: () => void;
  undoSnapshot: GameTree | null;
}

// Show Threat State (Phase 05 - D-15)
export interface ShowThreatState {
  showThreat: boolean;
  toggleShowThreat: () => void;
}

// Annotation State (Wave 3 - Task 1 / Phase 05)
export interface AnnotationState {
  annotationsByFen: Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }>;
  activeColor: string;
  maxArrows: number;
  maxHighlights: number;
  addArrow: (arrow: Omit<Arrow, 'id'>) => void;
  removeArrow: (id: string) => void;
  addHighlight: (highlight: Omit<SquareHighlight, 'id'>) => void;
  removeHighlight: (id: string) => void;
  clearAllAnnotations: (fenKey?: string) => void;
  setActiveColor: (color: string) => void;
  setComment: (path: number[], comment: string) => void;
  setNag: (path: number[], nag: number) => void;
  loadAnnotations: (record: GameAnalysisRecord | undefined) => void;
  saveAnnotationsToStore: () => Promise<void>;
}

// Audio State (Wave 3 - Task 2)
export interface AudioState {
  muted: boolean;
  toggleMute: () => boolean;
  initAudio: () => void;
}

// Review Mode State (Phase 06)
export interface ReviewModeAutoPlay {
  active: boolean;
  speed: 1 | 1.5 | 2;
}

export interface ReviewModeState {
  active: boolean;
  currentPly: number;
  autoPlay: ReviewModeAutoPlay;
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

  // UI State
  activeTab: 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play' | 'review' | 'explorer';
  setActiveTab: (tab: 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play' | 'review' | 'explorer') => void;

  // Share-hash loading guard (prevents async IndexedDB hydration from clobbering share payload)
  _loadingFromShareHash: boolean;
  loadFromShareHashTimeout: ReturnType<typeof setTimeout> | null;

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

  // MultiPV State (Task 1)
  multipv: 1 | 2 | 3 | 4 | 5;
  setMultiPV: (n: 1 | 2 | 3 | 4 | 5) => void;

  // ECO State (Task 2)
  ecoCode: string | null;
  ecoName: string | null;
  ecoLoading: boolean;
  detectECO: (fens: string[]) => Promise<void>;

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
  autoLiveEval: boolean; // Auto-start WASM analysis on position changes (real browser only)

  // Drill State (Wave 4)
  drill: DrillState;

  // Annotation State (Wave 3 - Task 1 / Phase 05)
  annotations: AnnotationState;

  // Tree Mutation State (Phase 05)
  treeMutation: TreeMutationState;

  // Show Threat State (Phase 05 - D-15)
  showThreat: ShowThreatState;

  // Audio State (Wave 3 - Task 2)
  audio: AudioState;

  // Review Mode State (Phase 06)
  reviewMode: ReviewModeState;
  setReviewMode: (patch: Partial<ReviewModeState>) => void;
  buildShareUrl: () => Promise<string>;
  loadFromShareHash: (hash: string) => Promise<void>;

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
  setAutoLiveEval: (enabled: boolean) => void;

  // Play Mode Actions (Part 3)
  startPlayGame: (options: { userColor: 'w' | 'b' | 'random'; strength: number; movetime: number }) => Promise<void>;
  stopPlayGame: () => void;
  undoPlayMovePair: () => void;
  requestEnginePlayMove: () => Promise<void>;
  // Premove Actions (Phase 9)
  setPremove: (premove: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' }) => void;
  clearPremove: () => void;
  setPremoveNotice: (notice: PremoveNoticeKind | null) => void;

  // Drill Actions (Wave 4)
  enterDrill: (params: { fenBefore: string; bestMoveUci: string; classification: MoveClassification }) => void;
  submitMove: (uci: string) => DrillResult;
  requestHint: () => string;
  showSolution: () => void;
  playOut: () => void;
  exitDrill: () => void;

  // Annotation Actions (Wave 3 - Task 1 / Phase 05)
  addArrow: (arrow: Omit<Arrow, 'id'>) => void;
  removeArrow: (fenKey: string, id: string) => void;
  addHighlight: (highlight: Omit<SquareHighlight, 'id'>) => void;
  removeHighlight: (fenKey: string, id: string) => void;
  clearAllAnnotations: (fenKey?: string) => void;
  setActiveColor: (color: string) => void;
  setComment: (path: number[], comment: string) => void;
  setNag: (path: number[], nag: number) => void;
  loadAnnotations: (record: GameAnalysisRecord | undefined) => void;
  saveAnnotationsToStore: () => Promise<void>;
  initializeFromStore: () => Promise<void>;

  // Tree Mutation Actions (Phase 05)
  mutateTree: (fn: (tree: GameTree) => GameTree) => void;
  undoTreeMutation: () => void;

  // Show Threat Actions (Phase 05 - D-15)
  toggleShowThreat: () => void;

  // Audio Actions (Wave 3 - Task 2)
  initAudio: () => void;
  toggleMute: () => boolean;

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
// Guards against out-of-order opening lookups while the user steps quickly.
let ecoRequestId = 0;
const defaultTree = buildGameTree('[Event "?"]\n\n*');

/**
 * Rebuild the analysis caches from persisted results.
 *
 * Persisted results are an unordered list (previously saved via
 * `Object.values(evaluationsByFen)`), so array index is NOT ply number.
 * `evaluationsByPly` is rebuilt by walking the mainline and matching each
 * node's FEN against the stored result FENs.
 */
function buildEvaluationMaps(tree: GameTree, results: AnalysisResult[]) {
  const evaluationsByFen: Record<string, AnalysisResult> = {};
  for (const result of results) {
    if (result.fen) evaluationsByFen[result.fen] = result;
  }

  const evaluationsByPly: Record<number, AnalysisResult> = {};
  let node: PlyNode | null = tree.root;
  let ply = 0;
  while (node) {
    const fen = node.fenAfter || node.fenBefore;
    const cached = findEvaluationByFen(evaluationsByFen, fen);
    if (cached) evaluationsByPly[ply] = cached;

    node = node.children && node.children.length > 0 ? node.children[0] : null;
    ply++;
  }

  return { evaluationsByFen, evaluationsByPly };
}

let activeWasmEngine: WasmStockfishEngine | null = null;
let wasmInitPromise: Promise<WasmStockfishEngine> | null = null;
let activeWasmJob: Promise<unknown> | null = null;
let activeEventSource: EventSource | null = null;
let liveWasmRunId = 0;
let liveRestartTimer: ReturnType<typeof setTimeout> | null = null;

// playRunId for stale response guard in requestEnginePlayMove (Phase 9, Pitfall P5)
let playRunId = 0;
const bumpPlayRunId = () => { playRunId += 1; };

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
  _loadingFromShareHash: false,
  loadFromShareHashTimeout: null,

  activeTab: 'summary' as const,
  setActiveTab: (tab: 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play' | 'review' | 'explorer') => {
    set({ activeTab: tab });
    if (tab !== 'review' && get().reviewMode.autoPlay.active) {
      set(s => ({ reviewMode: { ...s.reviewMode, autoPlay: { ...s.reviewMode.autoPlay, active: false } } }));
    }
  },

  playMode: {
    active: false,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: false,
    gameResult: null,
    premove: null,
    premoveNotice: null,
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
  autoLiveEval: false, // Only start automatically in real browser, not in jsdom tests

  // MultiPV State (Task 1) - default 1, loaded from localStorage
  multipv: 1,
  setMultiPV: (n: 1 | 2 | 3 | 4 | 5) => {
    set({ multipv: n });
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('chess.multipv', String(n));
      } catch (e) {
        void e;
      }
    }
  },

  // ECO State (Task 2)
  ecoCode: null,
  ecoName: null,
  ecoLoading: false,
  detectECO: async (fens: string[]) => {
    // Navigation can outpace opening detection (rapid arrow keys). Only the
    // newest request may commit its result.
    const requestId = ++ecoRequestId;
    try {
      if (fens.length === 0) {
        if (get().ecoCode !== null || get().ecoName !== null || get().ecoLoading) {
          set({ ecoCode: null, ecoName: null, ecoLoading: false });
        }
        return;
      }
      // The ECO book is a FEN → opening map, so callers pass the FENs along the
      // line under review. Replaying the whole move list here (the previous
      // behaviour) made every navigation O(ply) work on a 1000-ply game.
      const { detectGameOpening } = await import('@chess/core/eco');
      const opening = await detectGameOpening(fens);
      if (requestId !== ecoRequestId) return;
      const ecoCode = opening?.eco ?? null;
      const ecoName = opening?.name ?? null;
      if (get().ecoCode !== ecoCode || get().ecoName !== ecoName || get().ecoLoading) {
        set({ ecoCode, ecoName, ecoLoading: false });
      }
    } catch (e) {
      if (requestId !== ecoRequestId) return;
      if (get().ecoCode !== null || get().ecoName !== null || get().ecoLoading) {
        set({ ecoCode: null, ecoName: null, ecoLoading: false });
      }
    }
  },

  drill: {
    active: false,
    fenBefore: '',
    bestMoveUci: '',
    classification: null as MoveClassification | null,
    attempt: 0,
    status: 'idle' as const,
    hintSquare: null,
    coachAdvice: undefined,
    enterDrill: () => {},
    submitMove: () => ({ solved: false, cpLoss: 0, winPercentDrop: 0 }),
    requestHint: () => '',
    showSolution: () => {},
    playOut: () => {},
    exitDrill: () => {},
  },

  // Annotation State initial (Wave 3 - Task 1 / Phase 05)
  annotations: {
    annotationsByFen: {},
    activeColor: '--accent',
    maxArrows: 20,
    maxHighlights: 20,
    addArrow: () => {},
    removeArrow: () => {},
    addHighlight: () => {},
    removeHighlight: () => {},
    clearAllAnnotations: () => {},
    setActiveColor: () => {},
    setComment: (path: number[], comment: string) => {
      get().mutateTree(tree => {
        function build(curr: PlyNode, idx: number): PlyNode {
          if (idx === path.length) {
            return { ...curr, comment: comment || undefined };
          }
          const childIdx = path[idx];
          const clonedChildren = [...curr.children];
          clonedChildren[childIdx] = build(curr.children[childIdx], idx + 1);
          return { ...curr, children: clonedChildren };
        }
        return { ...tree, root: build(tree.root, 0) };
      });
    },
    setNag: (path: number[], nag: number) => {
      get().mutateTree(tree => {
        function build(curr: PlyNode, idx: number): PlyNode {
          if (idx === path.length) {
            return { ...curr, nags: [nag] };
          }
          const childIdx = path[idx];
          const clonedChildren = [...curr.children];
          clonedChildren[childIdx] = build(curr.children[childIdx], idx + 1);
          return { ...curr, children: clonedChildren };
        }
        return { ...tree, root: build(tree.root, 0) };
      });
    },
    loadAnnotations: () => {},
    saveAnnotationsToStore: async () => {},
  },

  // Tree Mutation State initial (Phase 05) — real implementation; top-level delegates here
  treeMutation: {
    mutateTree: (fn: (tree: GameTree) => GameTree) => {
      const state = get();
      const currentTree = state.tree;
      const newTree = fn(currentTree);

      // Mutations can invalidate the selection: deleting or truncating the
      // node at currentPath leaves a dangling path that makes every later
      // getNodeAtPath call throw ("Invalid path: index N out of bounds"),
      // crashing the app into the error boundary. Clamp the selection to the
      // deepest prefix that still exists in the new tree, and drop any move
      // preview (its moves may no longer exist; goToPath clears previews too).
      const currentPath = clampPathToTree(newTree, state.currentPath);

      // Store undo snapshot before mutation
      set(s => ({
        tree: newTree,
        currentPath,
        previewPath: null,
        positionCounts: positionCountsForPath(newTree, currentPath),
        treeMutation: { ...s.treeMutation, undoSnapshot: currentTree },
      }));
    },
    undoTreeMutation: () => {
      const state = get();
      const snapshot = state.treeMutation.undoSnapshot;
      if (snapshot) {
        // The pre-mutation tree may not contain the post-mutation selection
        // (e.g. undoing a promote-to-mainline that re-parented it), so clamp
        // here too before restoring.
        const currentPath = clampPathToTree(snapshot, state.currentPath);
        set(s => ({
          tree: snapshot,
          currentPath,
          previewPath: null,
          positionCounts: positionCountsForPath(snapshot, currentPath),
          treeMutation: { ...s.treeMutation, undoSnapshot: null },
        }));
      }
    },
    undoSnapshot: null,
  },

  // Show Threat State initial (Phase 05 - D-15)
  showThreat: {
    showThreat: false,
    toggleShowThreat: () => {
      set(s => {
        const next = !s.showThreat.showThreat;
        if (typeof window !== 'undefined') {
          try { localStorage.setItem('chess.showThreat', String(next)); } catch { void 0; }
        }
        return { showThreat: { ...s.showThreat, showThreat: next } };
      });
    },
  },
  toggleShowThreat: () => get().showThreat.toggleShowThreat(),

  // Audio State initial (Wave 3 - Task 2)
  audio: {
    muted: false,
    toggleMute: () => false,
    initAudio: () => {},
  },

  // Review Mode State initial (Phase 06)
  reviewMode: {
    active: false,
    currentPly: 0,
    autoPlay: { active: false, speed: 1 },
  },
  setReviewMode: (patch) => set(s => ({ reviewMode: { ...s.reviewMode, ...patch } })),
  buildShareUrl: async () => {
    const state = get();
    const pgn = exportPgnWithAnnotations(state.tree, state.annotations.annotationsByFen);
    const { buildShareUrlWithDegradation } = await import('@chess/core');
    const result = await buildShareUrlWithDegradation({
      pgn,
      ply: state.currentPath.length,
      ann: state.annotations.annotationsByFen,
      summary: state.summary || undefined,
    });
    if (result.tooLong) {
      throw new Error('TOO_LONG');
    }
    if (result.degraded) {
      // Show subtle toast via store error (non-blocking)
      // Using a special prefix to distinguish from actual errors
      set(s => ({ error: 'DEGRADED:' + result.url }));
      // Clear the degraded message after a short delay
      setTimeout(() => {
        const currentError = get().error;
        if (currentError?.startsWith('DEGRADED:')) {
          set({ error: null });
        }
      }, 3000);
    }
    return result.url;
  },
  loadFromShareHash: async (hash: string) => {
    const { parseSharePayload } = await import('@chess/core');
    const payload = await parseSharePayload(hash);
    if (!payload) throw new Error('INVALID_HASH');
    // Guard against async IndexedDB hydration clobbering share payload (WR-01)
    set({ _loadingFromShareHash: true });
    get().loadPgn(payload.pgn);
    if (payload.ann) {
      set(s => ({ annotations: { ...s.annotations, annotationsByFen: payload.ann! } }));
    }
    if (payload.summary) {
      // Restore summary; the async IndexedDB hydration in loadPgn will overwrite
      // classifications but we preserve the summary for immediate display
      set(s => ({ summary: payload.summary! }));
    }
    // Clamp to actual game length (mainline depth) instead of hardcoded 100 (CR-03)
    const state = get();
    let maxPly = 0;
    let node = state.tree.root;
    while (node.children && node.children.length > 0) {
      node = node.children[0];
      maxPly++;
    }
    const targetPly = Math.min(payload.ply, maxPly);
    // Track timeout ID for cleanup (WR-02)
    const timeoutId = setTimeout(() => {
      set(s => ({ loadFromShareHashTimeout: null }));
      get().goToPath(Array(targetPly).fill(0));
    }, 0);
    set({ loadFromShareHashTimeout: timeoutId });
    // Clear the guard after navigation fires
    setTimeout(() => set({ _loadingFromShareHash: false }), 0);
  },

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
      get().clearPremove();
      bumpPlayRunId();
      // Clear any pending share-hash navigation (WR-02)
      const timeout = get().loadFromShareHashTimeout;
      if (timeout !== null) {
        clearTimeout(timeout);
        set({ loadFromShareHashTimeout: null });
      }
      // Parse PGN with annotation extraction (Phase 05)
      const { trees, annotationsByFen } = parsePgnAnnotations(pgn);
      if (trees.length === 0) throw new InvalidPgnError('No games found in PGN');

      // Synchronously update Zustand state first (tests depend on this)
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
        annotations: { ...get().annotations, annotationsByFen },
      });

      // Asynchronously hydrate saved IndexedDB analysis/annotations in background
      // Guard with pgn check + _loadingFromShareHash flag to prevent race conditions
      // if loadPgn called again OR if we're loading from a share hash (share payload is authoritative)
      const currentPgn = pgn;
      (async () => {
        try {
          const store = await createGameAnalysisStore();
          const id = computePgnHash(currentPgn);
          const record = await store.get(id);
          // Only hydrate if this PGN is still the current one AND not loading from share hash
          if (get().pgn === currentPgn && !get()._loadingFromShareHash && record) {
            get().loadAnnotations(record);
            // Also restore full analysis data if available
            if (record.analysis) {
              const { evaluationsByFen, evaluationsByPly } = buildEvaluationMaps(
                trees[0],
                record.analysis.results
              );
              set({
                classification: record.analysis.classifications || [],
                summary: null, // Summary can be recomputed from classification
                evaluationsByFen,
                evaluationsByPly,
              });
            }
          }
        } catch {
          // Silent failure — in-memory state is authoritative
        }
      })();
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
      get().clearPremove();
      bumpPlayRunId();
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

      // Auto-pause review mode auto-play on board move (D-16)
      const rm = get().reviewMode;
      if (rm.autoPlay.active) {
        set(s => ({ reviewMode: { ...s.reviewMode, autoPlay: { ...s.reviewMode.autoPlay, active: false } } }));
      }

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
              premove: null,
              premoveNotice: null,
            },
          });
          // D-13: game result routes to the assertive region and preempts the
          // pending polite queue tail immediately (locked copy per D-14/OQ-4).
          const sr = gameResultAnnouncement({
            terminal: term.terminal,
            claimableDraw: term.claimableDraw,
            sideToMove: nextPos.turn(),
          });
          if (sr) centralAnnouncer.emit('game-result', sr, 'assertive');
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
    const totalPlies = classification.length;
    const phaseAccuracy = calculatePhaseAccuracy(classification, totalPlies);
    const performanceElo = calculatePerformanceElo(summary);
    const enrichedSummary = {
      ...summary,
      phaseAccuracy,
      performanceElo,
    };
    set({ classification, summary: enrichedSummary });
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
          multipv: state.multipv,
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
        body: JSON.stringify({ fen, depth, multipv: state.multipv }),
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

    const runId = ++liveWasmRunId;

    try {
      const node = getNodeAtPath(state.tree, state.currentPath);
      const currentFen = state.previewFen || node.fenAfter || node.fenBefore || START_FEN;

      if (!activeWasmEngine) {
        if (!wasmInitPromise) {
          wasmInitPromise = (async () => {
            const { WasmStockfishEngine } = await import('@chess/engine/wasm');
            const engine = new WasmStockfishEngine();
            await engine.init();
            activeWasmEngine = engine;
            return engine;
          })().catch((err) => {
            wasmInitPromise = null;
            throw err;
          });
        }
        await wasmInitPromise;
      }

      if (runId !== liveWasmRunId) return;

      set({
        liveWasm: {
          isRunning: true,
          fen: currentFen,
          depth: 0,
          eval: null,
          pv: [],
          pvSan: [],
          runId,
        },
      });

      const engine = activeWasmEngine;
      if (!engine) return;

      // Continuous analysis loop up to depth 25
      (async () => {
        for (let targetDepth = 2; targetDepth <= 25; targetDepth++) {
          if (runId !== liveWasmRunId || !get().liveWasm?.isRunning) break;
          try {
            const job = engine.analyze(currentFen, { depth: targetDepth });
            activeWasmJob = job;
            let res;
            try {
              res = await job;
            } finally {
              if (activeWasmJob === job) activeWasmJob = null;
            }
            if (runId !== liveWasmRunId || !get().liveWasm?.isRunning) break;
            const topEval = res.evaluation;
            const pv = topEval?.pv || [];
            const pvSan = pvToSan(currentFen, pv);
            set(s => {
              if (!s.liveWasm?.isRunning || s.liveWasm.runId !== runId) return s;
              // Never resurrect results for a position the user has left.
              if (!sameFen(s.liveWasm.fen, currentFen)) return s;
              const nextEvalsByFen = { ...s.evaluationsByFen, [currentFen]: res };
              return {
                evaluationsByFen: nextEvalsByFen,
                liveWasm: {
                  isRunning: true,
                  fen: currentFen,
                  depth: targetDepth,
                  eval: topEval || null,
                  pv,
                  pvSan,
                  runId,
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
    liveWasmRunId++;
    const job = activeWasmJob;
    if (activeWasmEngine) {
      await activeWasmEngine.stop();
    }
    // Wait for the aborted search to emit bestmove before any new search starts.
    // Restarting while Stockfish is still unwinding traps the WASM worker.
    if (job) {
      await Promise.race([
        job.catch(() => undefined),
        new Promise(resolve => setTimeout(resolve, 1000)),
      ]);
      if (activeWasmJob === job) activeWasmJob = null;
    }
    set(s => ({
      liveWasm: s.liveWasm ? { ...s.liveWasm, isRunning: false } : null,
    }));
  },

  setAutoLiveEval: (enabled: boolean) => {
    set({ autoLiveEval: enabled });
    if (enabled) {
      if (isRealBrowserSession()) void get().startLiveWasm();
    } else {
      void get().stopLiveWasm();
    }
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
    bumpPlayRunId();
    get().clearPremove();
    const state = get();
    const node = getNodeAtPath(state.tree, state.currentPath);
    const fen = state.previewFen || node.fenAfter || node.fenBefore || START_FEN;
    const pos = ChessPosition.fromFen(fen);
    set({ resigned: pos.turn() });
    // D-13: resignation is an assertive game result (OQ-4 locked copy).
    const sr = gameResultAnnouncement({ terminal: 'none', resignedBy: pos.turn() });
    if (sr) centralAnnouncer.emit('game-result', sr, 'assertive');
  },

  startPlayGame: async (options: { userColor: 'w' | 'b' | 'random'; strength: number; movetime: number }) => {
    const effectiveColor = options.userColor === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : options.userColor;
    bumpPlayRunId();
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
        premove: null,
        premoveNotice: null,
      },
    });

    if (effectiveColor === 'b') {
      setTimeout(() => {
        get().requestEnginePlayMove();
      }, 50);
    }
  },

  stopPlayGame: () => {
    bumpPlayRunId();
    get().clearPremove();
    set({
      playMode: {
        active: false,
        userColor: 'w',
        strength: 1500,
        movetime: 0.5,
        isThinking: false,
        gameResult: null,
        premove: null,
        premoveNotice: null,
      },
    });
  },

  // Premove Actions (Phase 9)
  setPremove: (premove: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' }) => {
    set(s => ({
      playMode: {
        ...s.playMode,
        premove,
        premoveNotice: null, // Clear any previous notice when new premove is set
      },
    }));
  },

  clearPremove: () => {
    set(s => ({
      playMode: {
        ...s.playMode,
        premove: null,
        // Only broadcast a "Premove cancelled" notice when a premove was
        // actually queued. Reset paths (new game / load PGN / load FEN / undo)
        // call this unconditionally; when no premove is active a spurious
        // "cancelled" notice leaks into the board-live-announcer (P13-03),
        // which is wrong for non-play contexts and collides with other "Cancel"
        // text on screen. Leave the notice untouched when nothing was queued.
        premoveNotice: s.playMode.premove ? 'cancelled' : s.playMode.premoveNotice,
      },
    }));
  },

  setPremoveNotice: (notice: PremoveNoticeKind | null) => {
    set(s => ({
      playMode: {
        ...s.playMode,
        premoveNotice: notice,
      },
    }));
  },

  undoPlayMovePair: () => {
    bumpPlayRunId();
    get().clearPremove();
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
        premove: null,
        premoveNotice: null,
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
          premove: null,
          premoveNotice: null,
        },
      });
      // D-13: assertive game result (deduped by the announcer when the same
      // result already announced via makeMove's terminal path).
      const sr = gameResultAnnouncement({
        terminal: term.terminal,
        claimableDraw: term.claimableDraw,
        sideToMove: pos.turn(),
      });
      if (sr) centralAnnouncer.emit('game-result', sr, 'assertive');
      return;
    }

    if (pos.turn() === state.playMode.userColor) return;

    set({ playMode: { ...get().playMode, isThinking: true, premoveNotice: null } });
    // Capture the runId BEFORE fetch so the response can be discarded if a
    // game reset (stop/undo/load/resign) happens while the request is in
    // flight (Pitfall P5 — pre-existing stale-response latent bug).
    const runId = playRunId;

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

      // Stale guard (first thing after the await, before any processing):
      // a reset happened mid-flight — discard the response silently.
      if (playRunId !== runId) {
        set({ playMode: { ...get().playMode, isThinking: false } });
        get().clearPremove();
        return;
      }

      if (data.move) {
        get().makeMove(data.san || data.move);
        // D-14: announce the engine move politely — unless that move just
        // ended the game: the assertive game-result emission above already
        // preempted the polite tail, and it must be the last word.
        if (!get().playMode.gameResult) {
          centralAnnouncer.emit('engine-move', `Stockfish: ${data.san ?? data.move}`);
        }
      }

      const nextNode = getNodeAtPath(get().tree, get().currentPath);
      const nextFen = nextNode.fenAfter || nextNode.fenBefore || START_FEN;
      const nextPos = ChessPosition.fromFen(nextFen);

      // Terminal gate (D-08 step 2, Pitfall P11): if the engine move ended the
      // game, never execute the queued premove.
      const nextTerm = nextPos.getTerminalState();
      if (nextTerm.terminal !== 'none' || nextPos.isDraw()) {
        get().clearPremove();
        set({ playMode: { ...get().playMode, isThinking: false } });
        return;
      }

      // Premove validation/execution (D-08 step 3)
      const pre = get().playMode.premove;
      if (pre) {
        const legal = nextPos.legalTargets(pre.from).some((t) => t.to === pre.to);
        if (legal) {
          get().clearPremove();
          get().setPremoveNotice('executed');
          const premoveUci = `${pre.from}${pre.to}${pre.promotion ?? ''}`;
          get().makeMove(premoveUci);
          // makeMove's 30ms tick chains the next engine turn automatically;
          // isThinking must drop before that tick fires or the tick returns early.
          set({ playMode: { ...get().playMode, isThinking: false } });
        } else {
          const notice = nextPos.isCheck() ? 'check-discarded' : 'illegal';
          get().clearPremove();
          get().setPremoveNotice(notice);
          // Illegal/discarded: user's turn is restored, no engine chain.
          set({ playMode: { ...get().playMode, isThinking: false } });
        }
      } else {
        set({ playMode: { ...get().playMode, isThinking: false } });
      }
    } catch (err: unknown) {
      bumpPlayRunId();
      get().clearPremove();
      set({
        playMode: {
          ...get().playMode,
          isThinking: false,
        },
        error: (err as Error).message,
      });
    }
  },

  // Drill Actions (Wave 4)
  enterDrill: (params: { fenBefore: string; bestMoveUci: string; classification: MoveClassification }) => {
    // Auto-pause review mode auto-play when entering drill (D-16)
    if (get().reviewMode.autoPlay.active) {
      set(s => ({ reviewMode: { ...s.reviewMode, autoPlay: { ...s.reviewMode.autoPlay, active: false } } }));
    }
    set((state) => ({
      drill: {
        active: true,
        fenBefore: params.fenBefore,
        bestMoveUci: params.bestMoveUci,
        classification: params.classification,
        attempt: 1,
        status: 'solving',
        hintSquare: null,
        coachAdvice: undefined,
        // Use root store actions (stable references) instead of drill state functions
        enterDrill: state.enterDrill,
        submitMove: state.submitMove,
        requestHint: state.requestHint,
        showSolution: state.showSolution,
        playOut: state.playOut,
        exitDrill: state.exitDrill,
      },
    }));
  },

  submitMove: (uci: string) => {
    const state = get();
    const { fenBefore, bestMoveUci, classification } = state.drill;
    
    if (!fenBefore || !bestMoveUci || !classification) {
      return { solved: false, cpLoss: 0, winPercentDrop: 0 };
    }

    // Get the current analysis variations for judgment
    const evaluations = state.evaluationsByFen[fenBefore];
    const variations = evaluations?.variations || [];

    // Create position from fenBefore for coach advice
    const position = ChessPosition.fromFen(fenBefore);

    const result = judgeDrillMove({
      userMove: uci,
      bestMove: bestMoveUci,
      variations,
      classification,
      position,
    });

    const nextAttempt = state.drill.attempt + 1;
    const nextStatus = result.solved ? 'solved' : 'failed';

    set({
      drill: {
        ...state.drill,
        attempt: nextAttempt,
        status: nextStatus,
        hintSquare: result.solved ? null : null, // Clear hint on new attempt
        coachAdvice: result.coachAdvice,
      },
    });

    return result;
  },

  requestHint: () => {
    const state = get();
    const { bestMoveUci } = state.drill;
    
    // Extract from-square from bestMove UCI (first 2 chars)
    const hintSquare = bestMoveUci.length >= 2 ? bestMoveUci.substring(0, 2) : '';
    
    set({
      drill: {
        ...state.drill,
        hintSquare,
      },
    });
    
    return hintSquare;
  },

  showSolution: () => {
    const state = get();
    // The solution animation is handled by the UI component
    // This just marks that solution was shown
    set({
      drill: {
        ...state.drill,
        status: 'solved', // Mark as solved after showing solution
      },
    });
  },

  playOut: () => {
    const state = get();
    const { fenBefore } = state.drill;
    
    // Exit drill and start play mode from the drill position
    state.exitDrill();
    
    // Use the current play mode settings to play from this position
    // The play mode will use the current position
    if (state.playMode.active) {
      // Already in play mode, just ensure we're at the right position
      // The position is already set via fenBefore
    } else {
      // Start play mode from the drill position
      state.startPlayGame({
        userColor: state.flipped ? 'b' : 'w', // Use board orientation as user color hint
        strength: state.playMode.strength || 1500,
        movetime: state.playMode.movetime || 0.5,
      });
    }
  },

  exitDrill: () => {
    set({
      drill: {
        active: false,
        fenBefore: '',
        bestMoveUci: '',
        classification: null as MoveClassification | null,
        attempt: 0,
        status: 'idle',
        hintSquare: null,
        coachAdvice: undefined,
        enterDrill: get().drill.enterDrill,
        submitMove: get().drill.submitMove,
        requestHint: get().drill.requestHint,
        showSolution: get().drill.showSolution,
        playOut: get().drill.playOut,
        exitDrill: get().drill.exitDrill,
      },
    });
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
      // MultiPV initialization from localStorage (Task 1)
      const savedMultipv = localStorage.getItem('chess.multipv');
      if (savedMultipv) {
        const mpv = Number(savedMultipv);
        if (mpv >= 1 && mpv <= 5) {
          get().setMultiPV(mpv as 1 | 2 | 3 | 4 | 5);
        }
      }
      // Audio mute initialization (Wave 3 - Task 2)
      get().initAudio();
      // Show Threat initialization (Phase 05 - D-15)
      const savedShowThreat = localStorage.getItem('chess.showThreat');
      if (savedShowThreat === 'true' || savedShowThreat === 'false') {
        set(s => ({ showThreat: { ...s.showThreat, showThreat: savedShowThreat === 'true' } }));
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

  // Annotation Actions (Wave 3 - Task 1)
  addArrow: (arrow: Omit<Arrow, 'id'>) => {
    const state = get();
    const fen = fenForState(state);
    const fenKey = normalizeFenKey(fen);
    set(s => {
      const posAnnotations = s.annotations.annotationsByFen[fenKey] || { arrows: [], highlights: [] };
      const newArrows = [...posAnnotations.arrows];
      if (newArrows.length >= s.annotations.maxArrows) newArrows.shift();
      newArrows.push({ ...arrow, id: `arrow-${Date.now()}-${Math.random().toString(36).substring(2, 9)}` });
      return { annotations: { ...s.annotations, annotationsByFen: { ...s.annotations.annotationsByFen, [fenKey]: { ...posAnnotations, arrows: newArrows } } } };
    });
    get().saveAnnotationsToStore();
  },

  removeArrow: (fenKey: string, id: string) => {
    set(s => {
      const posAnnotations = s.annotations.annotationsByFen[fenKey];
      if (!posAnnotations) return s;
      return { annotations: { ...s.annotations, annotationsByFen: { ...s.annotations.annotationsByFen, [fenKey]: { ...posAnnotations, arrows: posAnnotations.arrows.filter(a => a.id !== id) } } } };
    });
    get().saveAnnotationsToStore();
  },

  addHighlight: (highlight: Omit<SquareHighlight, 'id'>) => {
    const state = get();
    const fen = fenForState(state);
    const fenKey = normalizeFenKey(fen);
    set(s => {
      const posAnnotations = s.annotations.annotationsByFen[fenKey] || { arrows: [], highlights: [] };
      const newHighlights = [...posAnnotations.highlights];

      // Default shape to 'ring' if not provided
      const newShape = highlight.shape ?? 'ring';

      // Convert ring <-> square on same square (D-13): find existing highlight on this square
      const existingIdx = newHighlights.findIndex(h => h.square === highlight.square);
      if (existingIdx >= 0) {
        const existing = newHighlights[existingIdx];
        // If shapes differ, convert; if same, toggle off (remove)
        if (existing.shape !== newShape) {
          newHighlights[existingIdx] = { ...existing, shape: newShape };
        } else {
          newHighlights.splice(existingIdx, 1);
        }
      } else {
        // New highlight on empty square
        if (newHighlights.length >= s.annotations.maxHighlights) newHighlights.shift();
        newHighlights.push({ ...highlight, shape: newShape, id: `highlight-${Date.now()}-${Math.random().toString(36).substring(2, 9)}` });
      }

      return { annotations: { ...s.annotations, annotationsByFen: { ...s.annotations.annotationsByFen, [fenKey]: { ...posAnnotations, highlights: newHighlights } } } };
    });
    get().saveAnnotationsToStore();
  },

  removeHighlight: (fenKey: string, id: string) => {
    set(s => {
      const posAnnotations = s.annotations.annotationsByFen[fenKey];
      if (!posAnnotations) return s;
      return { annotations: { ...s.annotations, annotationsByFen: { ...s.annotations.annotationsByFen, [fenKey]: { ...posAnnotations, highlights: posAnnotations.highlights.filter(h => h.id !== id) } } } };
    });
    get().saveAnnotationsToStore();
  },

  clearAllAnnotations: (fenKey?: string) => {
    set(s => {
      if (fenKey) {
        const { [fenKey]: removed, ...rest } = s.annotations.annotationsByFen;
        return { annotations: { ...s.annotations, annotationsByFen: rest } };
      }
      return { annotations: { ...s.annotations, annotationsByFen: {} } };
    });
    get().saveAnnotationsToStore();
  },

  setActiveColor: (color: string) => {
    set(s => ({ annotations: { ...s.annotations, activeColor: color } }));
  },

  // Set comment on a node — delegates to annotations slice (single implementation)
  setComment: (path: number[], comment: string) => {
    get().annotations.setComment(path, comment);
  },

  // Set NAG on a node — delegates to annotations slice (single implementation)
  setNag: (path: number[], nag: number) => {
    get().annotations.setNag(path, nag);
  },

  loadAnnotations: (record: GameAnalysisRecord | undefined) => {
    if (record) {
      // Migrate legacy annotations to current FEN key (D-15)
      const legacyArrows = record.annotations?.arrows || [];
      const legacyHighlights = record.annotations?.highlights || [];
      const currentFen = fenForState(get());
      const currentFenKey = normalizeFenKey(currentFen);

      // Start with annotationsByFen from record (if present), else empty
      const annotationsByFen: Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }> = record.annotationsByFen || {};

      // If legacy annotations exist and no annotationsByFen, migrate them to current FEN
      if ((legacyArrows.length > 0 || legacyHighlights.length > 0) && Object.keys(annotationsByFen).length === 0) {
        annotationsByFen[currentFenKey] = { arrows: legacyArrows, highlights: legacyHighlights };
      }

      set(s => ({ annotations: { ...s.annotations, annotationsByFen } }));

      // Also restore full analysis data if available
      if (record.analysis) {
        const { evaluationsByFen, evaluationsByPly } = buildEvaluationMaps(
          get().tree,
          record.analysis.results
        );
        set({
          classification: record.analysis.classifications || [],
          summary: null,
          evaluationsByFen,
          evaluationsByPly,
        });
      }
    }
  },

  saveAnnotationsToStore: async () => {
    const state = get();
    const pgn = state.pgn;
    if (!pgn) return;

    const id = computePgnHash(pgn);
    const store = await createGameAnalysisStore();

    const record: GameAnalysisRecord = {
      id,
      pgn,
      analysis: {
        results: Object.values(state.evaluationsByFen),
        classifications: state.classification,
      },
      annotations: {
        // Legacy flat structure - include current position's annotations for backward compatibility
        arrows: state.annotations.annotationsByFen[normalizeFenKey(fenForState(state))]?.arrows || [],
        highlights: state.annotations.annotationsByFen[normalizeFenKey(fenForState(state))]?.highlights || [],
      },
      annotationsByFen: state.annotations.annotationsByFen,
      savedAt: Date.now(),
    };

    await store.set(record);
  },

  // Tree mutation with undo snapshot — delegates to treeMutation slice (single implementation)
  mutateTree: (fn: (tree: GameTree) => GameTree) => {
    get().treeMutation.mutateTree(fn);
  },

  // Undo last tree mutation — delegates to treeMutation slice (single implementation)
  undoTreeMutation: () => {
    get().treeMutation.undoTreeMutation();
  },

  // Initialize store from IndexedDB (most recent game)
  initializeFromStore: async () => {
    const store = await createGameAnalysisStore();
    const record = await store.getMostRecent();
    if (record) {
      // Load the PGN which will set up the game tree
      const trees = parsePgn(record.pgn);
      if (trees.length > 0) {
        set({
          trees,
          tree: trees[0],
          activeTreeIndex: 0,
          currentPath: [],
          positionCounts: positionCountsForPath(trees[0], []),
          error: null,
          pgn: record.pgn,
          resigned: null,
          previewPath: null,
          previewFen: null,
          classification: [],
          summary: null,
          evaluationsByFen: {},
          evaluationsByPly: {},
        });
        // Load annotations and full analysis data
        get().loadAnnotations(record);
      }
    }
  },

  // Audio Actions (Wave 3 - Task 2) - delegate to audioEngine singleton
  initAudio: () => {
    audioEngine.initFromStorage();
    const muted = audioEngine.isMuted();
    set(s => ({ audio: { ...s.audio, muted } }));
  },
  toggleMute: () => {
    const nextMuted = audioEngine.toggleMute();
    set(s => ({ audio: { ...s.audio, muted: nextMuted } }));
    return nextMuted;
  },

  clearError: () => set({ error: null }),
  reset: () => get().newGame(),
}));

/**
 * Returns the deepest prefix of `path` that exists in `tree`, so a selection
 * that outlived a tree mutation (delete/truncate/promote/undo) always points
 * at a real node instead of making getNodeAtPath throw.
 */
function clampPathToTree(tree: GameTree, path: number[]): number[] {
  const valid: number[] = [];
  let node: PlyNode = tree.root;
  for (const index of path) {
    if (index < 0 || index >= node.children.length) break;
    valid.push(index);
    node = node.children[index];
  }
  return valid;
}

function isRealBrowserSession(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    !/jsdom/i.test(navigator.userAgent)
  );
}

function fenForState(state: ChessState): string {
  try {
    const node = getNodeAtPath(state.tree, state.currentPath);
    return state.previewFen || node.fenAfter || node.fenBefore || START_FEN;
  } catch {
    return state.previewFen || START_FEN;
  }
}

// Invalidate live WASM results the instant the displayed position changes.
// Components also gate on `liveWasm.fen === currentFen`; this clears the stale
// PV/eval eagerly so a capture line can never render moves for a prior board.
useChessStore.subscribe((state, prev) => {
  const positionChanged =
    state.currentPath !== prev.currentPath ||
    state.tree !== prev.tree ||
    state.previewFen !== prev.previewFen ||
    state.previewPath !== prev.previewPath;
  if (!positionChanged) return;

  const currentFen = fenForState(state);
  const live = state.liveWasm;
  if (live && !sameFen(live.fen, currentFen)) {
    useChessStore.setState((s) =>
      s.liveWasm && !sameFen(s.liveWasm.fen, currentFen)
        ? {
            liveWasm: {
              ...s.liveWasm,
              fen: currentFen,
              eval: null,
              pv: [],
              pvSan: [],
            },
          }
        : {}
    );
  }

  if (!state.autoLiveEval || !isRealBrowserSession()) return;

  if (liveRestartTimer) clearTimeout(liveRestartTimer);
  liveRestartTimer = setTimeout(() => {
    liveRestartTimer = null;
    const current = useChessStore.getState();
    if (!current.autoLiveEval) return;
    void (async () => {
      await current.stopLiveWasm();
      if (useChessStore.getState().autoLiveEval) {
        await useChessStore.getState().startLiveWasm();
      }
    })();
  }, 150);
});

if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
  (window as unknown as Record<string, unknown>).useChessStore = useChessStore;
}
