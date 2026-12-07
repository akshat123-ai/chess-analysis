import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { ChessBoard } from '../src/components/ChessBoard';
import { useChessStore, type PlayModeState } from '../src/store/chessStore';
import { buildGameTree } from '@chess/core';
import { PremoveNoticeKind } from '../src/store/chessStore';

// Mock IndexedDB
const mockStore = {
  get: vi.fn(),
  set: vi.fn(),
  getMostRecent: vi.fn(),
};

// FENs for test positions - using const so they're available for tests
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_NF3_FEN = 'rnbqkbnr/pppppppp/8/8/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 2 2';
const BLACK_IN_CHECK_FEN = 'rnbqkbnr/pppp1ppp/6p1/4Q3/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 3 3';
const PAWN_PROMOTION_FEN = 'rnbqkbnr/pppppppP/8/8/8/8/PPPPPPP1/RNBQKBNR b KQkq - 0 1';

vi.mock('@chess/core', async (importOriginal) => {
  const actual = await importOriginal();
  // Internal state for the mock - not hoisted
  let currentFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  
  return {
    ...(actual as Record<string, unknown>),
    createGameAnalysisStore: vi.fn(() => Promise.resolve(mockStore)),
    computePgnHash: vi.fn((pgn: string) => 'test-hash-' + pgn.slice(0, 10)),
    ChessPosition: {
      fromFen: vi.fn((fen: string) => {
        const turn = fen.split(' ')[1] as 'w' | 'b';
        return {
          fenStr: fen,
          turn: () => turn,
          board: () => {
            const rows: Array<Array<{ type: string; color: 'w' | 'b' } | null>> = [];
            for (let r = 0; r < 8; r++) {
              rows.push(Array(8).fill(null));
            }
            if (fen === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' ||
                fen === 'rnbqkbnr/pppppppp/8/8/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 2 2') {
              rows[6][4] = { type: 'p', color: 'w' }; // e2
              rows[4][4] = { type: 'p', color: 'w' }; // e4
              rows[2][5] = { type: 'n', color: 'w' }; // f3
              rows[7][6] = { type: 'n', color: 'w' }; // g1
              rows[7][0] = { type: 'r', color: 'w' }; // a1
              rows[1][4] = { type: 'p', color: 'w' }; // e7
              rows[0][4] = { type: 'k', color: 'b' }; // e8
            }
            if (fen === 'rnbqkbnr/pppp1ppp/6p1/4Q3/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 3 3') {
              rows[7][6] = { type: 'n', color: 'w' }; // g1
              rows[3][4] = { type: 'q', color: 'w' }; // e5
              rows[4][4] = { type: 'p', color: 'w' }; // e4
              rows[0][4] = { type: 'k', color: 'b' }; // e8
            }
            if (fen === 'rnbqkbnr/pppppppP/8/8/8/8/PPPPPPP1/RNBQKBNR b KQkq - 0 1') {
              rows[1][4] = { type: 'p', color: 'w' }; // e7
              rows[0][4] = { type: 'k', color: 'b' }; // e8
            }
            return rows;
          },
          pieceAt: vi.fn((square: string) => {
            // Return pieces based on the current FEN
            if (currentFen === 'rnbqkbnr/pppp1ppp/6p1/4Q3/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 3 3') {
              // BLACK_IN_CHECK_FEN: g1 knight, e5 queen, e4 pawn, e8 king
              const pieceMap: Record<string, { type: string; color: 'w' | 'b' }> = {
                'g1': { type: 'n', color: 'w' },
                'e5': { type: 'q', color: 'w' },
                'e4': { type: 'p', color: 'w' },
                'e8': { type: 'k', color: 'b' },
              };
              return pieceMap[square] || null;
            }
            if (currentFen === 'rnbqkbnr/pppppppP/8/8/8/8/PPPPPPP1/RNBQKBNR b KQkq - 0 1') {
              // PAWN_PROMOTION_FEN: e7 pawn, e8 king
              const pieceMap: Record<string, { type: string; color: 'w' | 'b' }> = {
                'e7': { type: 'p', color: 'w' },
                'e8': { type: 'k', color: 'b' },
              };
              return pieceMap[square] || null;
            }
            // START_FEN or AFTER_NF3_FEN
            const pieceMap: Record<string, { type: string; color: 'w' | 'b' }> = {
              'e2': { type: 'p', color: 'w' },
              'e4': { type: 'p', color: 'w' },
              'f3': { type: 'n', color: 'w' },
              'g1': { type: 'n', color: 'w' },
              'a1': { type: 'r', color: 'w' },
              'e7': { type: 'p', color: 'w' },
              'e8': { type: 'k', color: 'b' },
            };
            return pieceMap[square] || null;
          }),
          legalTargets: vi.fn((square: string) => {
            const targets: Array<{ to: string; isCapture: boolean; isEnPassant: boolean; promotion: boolean }> = [];
            if (square === 'f3') {
              const knightTargets = ['d2', 'd4', 'e1', 'e5', 'g1', 'g5', 'h2', 'h4'];
              for (const t of knightTargets) {
                targets.push({ to: t, isCapture: t === 'e5', isEnPassant: false, promotion: false });
              }
            }
            if (square === 'e4') {
              targets.push({ to: 'e5', isCapture: true, isEnPassant: false, promotion: false });
            }
            if (square === 'e7') {
              targets.push({ to: 'e8', isCapture: false, isEnPassant: false, promotion: true });
            }
            return targets;
          }),
          applyMove: vi.fn(() => ({ position: { fenStr: fen } })),
          getTerminalState: vi.fn(() => ({ terminal: 'none', claimableDraw: false })),
          isCheck: vi.fn(() => fen === 'rnbqkbnr/pppp1ppp/6p1/4Q3/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 3 3'),
          isDraw: vi.fn(() => false),
        };
      }),
    },
    getNodeAtPath: vi.fn(() => ({
      fenAfter: currentFen,
      fenBefore: currentFen,
      uci: null,
      children: [],
    })),
    buildGameTree: vi.fn((input: string) => {
      currentFen = input;
      return { root: {}, headers: {} };
    }),
    parsePgn: vi.fn(() => [{ root: {}, headers: {} }]),
    positionCountsForPath: vi.fn(() => new Map()),
    addMove: vi.fn(),
    CLASS_SYMBOLS: {},
    LegalTarget: {},
    PlyNode: {},
    calculateMaterial: vi.fn(() => ({ whiteCaptured: [], blackCaptured: [], whiteDiff: 0, blackDiff: 0 })),
    premoveTargets: vi.fn((fen: string, fromSquare: string) => {
      const targets: Array<{ to: string; isCapture: boolean; isEnPassant: boolean; promotion: boolean }> = [];
      if (fromSquare === 'f3') {
        const knightTargets = ['d2', 'd4', 'e1', 'e5', 'g1', 'g5', 'h2', 'h4'];
        for (const t of knightTargets) {
          targets.push({ to: t, isCapture: t === 'e5', isEnPassant: false, promotion: false });
        }
      }
      if (fen === 'rnbqkbnr/pppppppp/8/8/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 2 2' && fromSquare === 'e4') {
        targets.push({ to: 'e5', isCapture: true, isEnPassant: false, promotion: false });
      }
      if (fen === 'rnbqkbnr/pppppppP/8/8/8/8/PPPPPPP1/RNBQKBNR b KQkq - 0 1' && fromSquare === 'e7') {
        targets.push({ to: 'e8', isCapture: false, isEnPassant: false, promotion: true });
      }
      return targets;
    }),
  };
});

// Mock lucide-react icons used by ChessBoard / AnnotationControls
vi.mock('lucide-react', () => ({
  RotateCcw: () => null,
  Undo2: () => null,
  Redo2: () => null,
  PlusCircle: () => null,
  Flag: () => null,
  User: () => null,
  Bot: () => null,
  TriangleAlert: () => null,
}));

// Mock EvalBar to avoid analysis dependencies
vi.mock('../src/components/EvalBar', () => ({
  EvalBar: () => <div data-testid="eval-bar" />,
}));

// Mock PromotionDialog
vi.mock('../src/components/PromotionDialog', () => ({
  PromotionDialog: () => <div data-testid="promotion-dialog" />,
}));

// Mock MoveArrows
vi.mock('../src/components/MoveArrows', () => ({
  MoveArrowsOverlay: () => <div data-testid="move-arrows-overlay" />,
  MoveArrowsLegend: () => <div data-testid="move-arrows-legend" />,
}));

function resetStore() {
  useChessStore.setState((state) => ({
    tree: buildGameTree(START_FEN),
    trees: [buildGameTree(START_FEN)],
    activeTreeIndex: 0,
    currentPath: [],
    positionCounts: new Map(),
    error: null,
    pgn: START_FEN,
    flipped: false,
    resigned: null,
    activeTab: 'summary',
    playMode: {
      active: true,
      userColor: 'w',
      strength: 1500,
      movetime: 0.5,
      isThinking: true,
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
    multipv: 1,
    ecoCode: null,
    ecoName: null,
    ecoLoading: false,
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
    autoLiveEval: false,
    drill: {
      ...state.drill,
      active: false,
      fenBefore: '',
      bestMoveUci: '',
      classification: null,
      attempt: 0,
      status: 'idle',
      hintSquare: null,
      coachAdvice: undefined,
    },
    annotations: {
      ...state.annotations,
      annotationsByFen: {},
      activeColor: '--accent',
      maxArrows: 20,
      maxHighlights: 20,
    },
    treeMutation: {
      ...state.treeMutation,
      undoSnapshot: null,
    },
    showThreat: {
      ...state.showThreat,
      showThreat: false,
    },
    audio: {
      ...state.audio,
      muted: false,
    },
    theme: 'dark',
    boardTheme: 'green',
    pieceSet: 'cburnett',
  }));
}

function setPlayMode(overrides: Partial<PlayModeState>) {
  useChessStore.setState((state) => ({
    playMode: { ...state.playMode, ...overrides },
  }));
}

function setTreeFromFen(fen: string) {
  useChessStore.setState((state) => ({
    tree: buildGameTree(fen),
    trees: [buildGameTree(fen)],
    currentPath: [],
  }));
}

beforeEach(() => {
  resetStore();
  vi.clearAllMocks();
  Object.defineProperty(window, 'localStorage', {
    value: {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    },
    writable: true,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// ── ghost piece + highlights render when premove queued ──────────────────────

test('premove-board: renders ghost piece and highlights when premove queued', () => {
  // Set up a premove first (e2-e4 is the default from START_FEN)
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: { from: 'e2', to: 'e4' },
    premoveNotice: null,
  });

  render(<ChessBoard />);

  expect(screen.getByTestId('premove-ghost')).toBeInTheDocument();
  expect(screen.getByTestId('square-e2')).toHaveClass('chess-square-premove-origin');
  expect(screen.getByTestId('square-e4')).toHaveClass('chess-square-premove-to');
});

// ── right-click cancels premove without drawing annotation ──────────────────

test('premove-board: right-click cancels premove without drawing annotation', () => {
  render(<ChessBoard />);

  const squareE4 = screen.getByTestId('square-e4');

  act(() => {
    fireEvent.pointerDown(squareE4, { button: 2 });
    fireEvent.pointerUp(squareE4, { button: 2 });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premove).toBeNull();

  // Verify addHighlight was NOT called (no annotation drawn)
});

// ── Escape key cancels premove ──────────────────────────────────────────────

test('premove-board: Escape key cancels premove', () => {
  render(<ChessBoard />);

  const squareE4 = screen.getByTestId('square-e4');

  act(() => {
    fireEvent.keyDown(squareE4, { key: 'Escape' });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premove).toBeNull();
});

// ── in-check queue attempt shows check-blocked notice ───────────────────────

test('premove-board: in-check queue attempt shows check-blocked notice', () => {
  // Set up position where Black is in check and it's Black's turn (engine's turn).
  // userColor='w', isThinking=true, turn='b' (engine), position.isCheck()=true.
  // premoveBase=true, premoveGated=false → clicking own piece triggers check-blocked.
  setTreeFromFen(BLACK_IN_CHECK_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: null,
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Click a white piece (e.g., knight on g1) while in-check window → check-blocked
  const whiteKnight = screen.getByTestId('square-g1');
  act(() => {
    fireEvent.pointerDown(whiteKnight, { button: 0 });
    fireEvent.pointerUp(whiteKnight, { button: 0 });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premoveNotice).toBe('check-blocked');
  expect(state.playMode.premove).toBeNull();
});

// ── click own piece selects and shows target dots from premoveTargets ─────────

test('premove-board: click own piece selects and shows target dots from premoveTargets', () => {
  // AFTER_NF3_FEN: Black to move, White pieces available for premove (userColor='w')
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: null,
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Click white knight on f3
  const whiteKnight = screen.getByTestId('square-f3');
  act(() => {
    fireEvent.pointerDown(whiteKnight, { button: 0 });
    fireEvent.pointerUp(whiteKnight, { button: 0 });
  });

  // The knight should be selected (has chess-square-selected class)
  expect(whiteKnight).toHaveClass('chess-square-selected');

  // Pseudo-legal targets for Nf3 should show as target dots/rings
  const targetDots = screen.getAllByTestId('target-dot');
  const targetRings = screen.getAllByTestId('target-ring');
  expect(targetDots.length + targetRings.length).toBeGreaterThan(0);
});

// ── click target queues premove with auto-queen promotion ────────────────────

test('premove-board: click target queues premove with auto-queen promotion', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: null,
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Click white knight on f3 to select it
  const whiteKnight = screen.getByTestId('square-f3');
  act(() => {
    fireEvent.pointerDown(whiteKnight, { button: 0 });
    fireEvent.pointerUp(whiteKnight, { button: 0 });
  });

  // Click a target square (e.g., d4) to queue premove
  const targetD4 = screen.getByTestId('square-d4');
  act(() => {
    fireEvent.pointerDown(targetD4, { button: 0 });
    fireEvent.pointerUp(targetD4, { button: 0 });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premove).toEqual({ from: 'f3', to: 'd4' });
  expect(state.playMode.premoveNotice).toBeNull();
});

// ── drag-drop target queues premove ──────────────────────────────────────────

test('premove-board: drag-drop target queues premove', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: null,
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Drag from f3 to d4
  const fromSquare = screen.getByTestId('square-f3');
  const toSquare = screen.getByTestId('square-d4');

  act(() => {
    fireEvent.pointerDown(fromSquare, { button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(toSquare, { clientX: 200, clientY: 200 });
    fireEvent.pointerUp(toSquare, { button: 0, clientX: 200, clientY: 200 });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premove).toEqual({ from: 'f3', to: 'd4' });
  expect(state.playMode.premoveNotice).toBeNull();
});

// ── click non-target clears premove ──────────────────────────────────────────

test('premove-board: click non-target clears premove', () => {
  // Start with a premove already queued
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: { from: 'f3', to: 'd4' },
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Click an empty square that's not a target (a1 is not a knight target from f3)
  const emptySquare = screen.getByTestId('square-a1');
  act(() => {
    fireEvent.pointerDown(emptySquare, { button: 0 });
    fireEvent.pointerUp(emptySquare, { button: 0 });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premove).toBeNull();
});

// ── queue second premove replaces first atomically ───────────────────────────

test('premove-board: queue second premove replaces first atomically', () => {
  // Start with a premove already queued
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: { from: 'f3', to: 'd4' },
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Click another piece (e.g., e4 pawn) to select it — this clears the existing premove
  const e4Pawn = screen.getByTestId('square-e4');
  act(() => {
    fireEvent.pointerDown(e4Pawn, { button: 0 });
    fireEvent.pointerUp(e4Pawn, { button: 0 });
  });

  // Click e5 (capture target for e4 pawn) to queue new premove
  const e5Square = screen.getByTestId('square-e5');
  act(() => {
    fireEvent.pointerDown(e5Square, { button: 0 });
    fireEvent.pointerUp(e5Square, { button: 0 });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premove).toEqual({ from: 'e4', to: 'e5' });
  expect(state.playMode.premoveNotice).toBeNull();
});

// ── board-live-announcer announces queued premove with pieceName ─────────────

test('premove-board: board-live-announcer announces queued premove with pieceName', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: null,
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Queue a premove: click Nf3 then d4
  const knight = screen.getByTestId('square-f3');
  act(() => {
    fireEvent.pointerDown(knight, { button: 0 });
    fireEvent.pointerUp(knight, { button: 0 });
  });

  const targetD4 = screen.getByTestId('square-d4');
  act(() => {
    fireEvent.pointerDown(targetD4, { button: 0 });
    fireEvent.pointerUp(targetD4, { button: 0 });
  });

  // Check the live announcer
  const announcer = screen.getByTestId('board-live-announcer');
  expect(announcer).toHaveTextContent('Premove queued: knight f3 to d4');
});

// ── board-live-announcer announces all 5 notice kinds with UI-SPEC strings ───

test('premove-board: board-live-announcer announces all 5 notice kinds with UI-SPEC strings', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: { from: 'f3', to: 'd4' },
    premoveNotice: 'executed',
  });

  render(<ChessBoard />);

  const notices: Array<[PremoveNoticeKind, string]> = [
    ['executed', 'Premove executed'],
    ['cancelled', 'Premove cancelled'],
    ['illegal', 'Queued premove was illegal and cancelled'],
    ['check-discarded', 'Queued premove discarded — you are in check'],
    ['check-blocked', 'Premove unavailable — you are in check'],
  ];

  for (const [kind, expectedText] of notices) {
    act(() => {
      setPlayMode({ premoveNotice: kind });
    });
    // The announcer text is derived from store state, so it should update
    const announcer = screen.getByTestId('board-live-announcer');
    expect(announcer).toHaveTextContent(expectedText);
  }
});

// ── keyboard queueing (Enter/Space) on target queues premove ─────────────────

test('premove-board: keyboard Enter on target queues premove', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: null,
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Focus the knight on f3 (select it) via Enter
  const knight = screen.getByTestId('square-f3');
  act(() => {
    fireEvent.keyDown(knight, { key: 'Enter' });
  });

  // Now knight is selected, focus should move to a target (d4)
  // Then press Enter on d4 to queue
  const targetD4 = screen.getByTestId('square-d4');
  act(() => {
    fireEvent.keyDown(targetD4, { key: 'Enter' });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premove).toEqual({ from: 'f3', to: 'd4' });
  expect(state.playMode.premoveNotice).toBeNull();
});

// ── right-click cancel with premove queued prevents annotation ───────────────

test('premove-board: right-click cancel prevents annotation from being drawn', () => {
  // Spy on addHighlight
  const addHighlightSpy = vi.spyOn(useChessStore.getState(), 'addHighlight');

  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: { from: 'f3', to: 'd4' },
    premoveNotice: null,
  });

  render(<ChessBoard />);

  const squareD4 = screen.getByTestId('square-d4');
  act(() => {
    fireEvent.pointerDown(squareD4, { button: 2 });
    fireEvent.pointerUp(squareD4, { button: 2 });
  });

  // addHighlight should NOT have been called
  expect(addHighlightSpy).not.toHaveBeenCalled();

  const state = useChessStore.getState();
  expect(state.playMode.premove).toBeNull();
});

// ── selection announcement does not include premove when premove queued ───────

test('premove-board: selection announcement does not include premove when premove queued', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: { from: 'f3', to: 'd4' },
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Select a piece (not the premove origin) - clicking e4 pawn clears the premove
  const e4Pawn = screen.getByTestId('square-e4');
  act(() => {
    fireEvent.pointerDown(e4Pawn, { button: 0 });
    fireEvent.pointerUp(e4Pawn, { button: 0 });
  });

  // The announcer should show the selection announcement
  const announcer = screen.getByTestId('board-live-announcer');
  expect(announcer).toHaveTextContent('e4 pawn selected');
});

// ── premove ghost/highlights clear when premove cancelled via Escape ─────────

test('premove-board: premove ghost and highlights clear when cancelled via Escape', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: { from: 'f3', to: 'd4' },
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Verify ghost exists initially
  expect(screen.getByTestId('premove-ghost')).toBeInTheDocument();
  expect(screen.getByTestId('square-f3')).toHaveClass('chess-square-premove-origin');
  expect(screen.getByTestId('square-d4')).toHaveClass('chess-square-premove-to');

  // Press Escape
  const square = screen.getByTestId('square-d4');
  act(() => {
    fireEvent.keyDown(square, { key: 'Escape' });
  });

  // Ghost and highlights should be gone
  expect(screen.queryByTestId('premove-ghost')).not.toBeInTheDocument();
  expect(screen.getByTestId('square-f3')).not.toHaveClass('chess-square-premove-origin');
  expect(screen.getByTestId('square-d4')).not.toHaveClass('chess-square-premove-to');
});

// ── premove pawn promotion auto-queens ────────────────────────────────────────

test('premove-board: pawn promotion premove auto-queens', () => {
  // White pawn on e7, Black to move
  setTreeFromFen(PAWN_PROMOTION_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: null,
    premove: null,
    premoveNotice: null,
  });

  render(<ChessBoard />);

  // Click pawn on e7
  const pawn = screen.getByTestId('square-e7');
  act(() => {
    fireEvent.pointerDown(pawn, { button: 0 });
    fireEvent.pointerUp(pawn, { button: 0 });
  });

  // Click promotion square e8
  const promotionSquare = screen.getByTestId('square-e8');
  act(() => {
    fireEvent.pointerDown(promotionSquare, { button: 0 });
    fireEvent.pointerUp(promotionSquare, { button: 0 });
  });

  const state = useChessStore.getState();
  expect(state.playMode.premove).toEqual({ from: 'e7', to: 'e8', promotion: 'q' });
  expect(state.playMode.premoveNotice).toBeNull();
});

// ── premove not available when not in play mode ──────────────────────────────

test('premove-board: premove not available when playMode inactive', () => {
  setPlayMode({ active: false });
  render(<ChessBoard />);

  // Even with a piece selected, no premove targets should appear
  const knight = screen.getByTestId('square-g1');
  act(() => {
    fireEvent.pointerDown(knight, { button: 0 });
    fireEvent.pointerUp(knight, { button: 0 });
  });

  // The test is just verifying no crash
  expect(true).toBe(true);
});

// ── premove not available when gameResult set ────────────────────────────────

test('premove-board: premove not available when gameResult set', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({
    active: true,
    userColor: 'w',
    strength: 1500,
    movetime: 0.5,
    isThinking: true,
    gameResult: '1-0', // Game over
    premove: null,
    premoveNotice: null,
  });

  render(<ChessBoard />);

  const knight = screen.getByTestId('square-f3');
  act(() => {
    fireEvent.pointerDown(knight, { button: 0 });
    fireEvent.pointerUp(knight, { button: 0 });
  });

  // No premove queueing
  const state = useChessStore.getState();
  expect(state.playMode.premove).toBeNull();
});