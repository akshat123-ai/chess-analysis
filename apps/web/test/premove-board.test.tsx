import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ChessBoard } from '../src/components/ChessBoard';
import { useChessStore } from '../src/store/chessStore';
import { buildGameTree } from '@chess/core';

const TEST_PGN = '1. e4 e5 2. Nf3 Nc6';

// Mock IndexedDB
const mockStore = {
  get: vi.fn(),
  set: vi.fn(),
  getMostRecent: vi.fn(),
};

vi.mock('@chess/core', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...(actual as Record<string, unknown>),
    createGameAnalysisStore: vi.fn(() => Promise.resolve(mockStore)),
    computePgnHash: vi.fn((pgn: string) => 'test-hash-' + pgn.slice(0, 10)),
  };
});

function resetStore() {
  useChessStore.setState((state) => ({
    tree: buildGameTree(TEST_PGN),
    trees: [buildGameTree(TEST_PGN)],
    activeTreeIndex: 0,
    currentPath: [],
    positionCounts: new Map(),
    error: null,
    pgn: TEST_PGN,
    flipped: false,
    resigned: null,
    activeTab: 'summary',
    playMode: { 
      active: true, userColor: 'w', strength: 1500, movetime: 0.5, 
      isThinking: true, gameResult: null,
      premove: { from: 'e2', to: 'e4', promotion: 'q' },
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
  vi.restoreAllMocks();
});

// ── ghost piece + highlights render when premove queued ──────────────────────

test.skip('premove-board: renders ghost piece and highlights when premove queued', () => {
  render(<ChessBoard />);
  
  expect(screen.getByTestId('premove-ghost')).toBeInTheDocument();
  expect(screen.getByTestId('square-e2')).toHaveClass('chess-square-premove-from');
  expect(screen.getByTestId('square-e4')).toHaveClass('chess-square-premove-to');
});

// ── right-click cancels premove without drawing annotation ──────────────────

test.skip('premove-board: right-click cancels premove without drawing annotation', () => {
  render(<ChessBoard />);
  
  const squareE4 = screen.getByTestId('square-e4');
  
  act(() => {
    fireEvent.pointerDown(squareE4, { button: 2 });
    fireEvent.pointerUp(squareE4, { button: 2 });
  });
  
  const state = useChessStore.getState();
  expect(state.playMode.premove).toBeNull();
  
  // Verify addHighlight was NOT called (no annotation drawn)
  // This would need a spy on the store's addHighlight
});

// ── Escape key cancels premove ──────────────────────────────────────────────

test.skip('premove-board: Escape key cancels premove', () => {
  render(<ChessBoard />);
  
  const squareE4 = screen.getByTestId('square-e4');
  
  act(() => {
    fireEvent.keyDown(squareE4, { key: 'Escape' });
  });
  
  const state = useChessStore.getState();
  expect(state.playMode.premove).toBeNull();
});

// ── in-check queue attempt shows check-blocked notice ───────────────────────

test.skip('premove-board: in-check queue attempt shows check-blocked notice', () => {
  // Reset store with a position where white is in check
  useChessStore.setState((state) => ({
    ...state,
    playMode: { 
      active: true, userColor: 'w', strength: 1500, movetime: 0.5, 
      isThinking: true, gameResult: null,
      premove: null,
      premoveNotice: null,
    },
  }));
  
  render(<ChessBoard />);
  
  // Try to click a piece while in check (would need the position to have isCheck=true)
  // This is a placeholder - the actual test would need a FEN with check
  
  const state = useChessStore.getState();
  // After attempting to queue while in check, notice should be set
  // expect(state.playMode.premoveNotice).toBe('check-blocked');
});

// Additional tests for the input handling (to be implemented in Wave 2)

test.skip('premove-board: click own piece selects and shows target dots from premoveTargets', () => {
  render(<ChessBoard />);
  // When premoveGated, clicking own piece (userColor) should select it
  // and show pseudo-legal targets
});

test.skip('premove-board: click target queues premove with auto-queen promotion', () => {
  render(<ChessBoard />);
  // Click a legal target should call setPremove with from/to and promotion: 'q' for pawn
});

test.skip('premove-board: drag-drop target queues premove', () => {
  render(<ChessBoard />);
  // Drag from origin to target should queue premove
});

test.skip('premove-board: click non-target clears premove', () => {
  render(<ChessBoard />);
  // Click empty square or opponent piece while premove queued should clear it
});

test.skip('premove-board: queue second premove replaces first atomically', () => {
  render(<ChessBoard />);
  // setPremove called again should replace the existing premove
});

test.skip('premove-board: board-live-announcer announces queued premove with pieceName', () => {
  render(<ChessBoard />);
  // Check ARIA live region for "Premove queued: {pieceName} {from} to {to}"
});

test.skip('premove-board: board-live-announcer announces all 5 notice kinds with UI-SPEC strings', () => {
  render(<ChessBoard />);
  // Check ARIA live region for executed/cancelled/illegal/check-discarded/check-blocked
});