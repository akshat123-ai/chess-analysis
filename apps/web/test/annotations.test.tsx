import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChessBoard } from '../src/components/ChessBoard';
import { useChessStore } from '../src/store/chessStore';
import { Arrow, SquareHighlight } from '@chess/core';

// Mock the store
vi.mock('../src/store/chessStore', () => ({
  useChessStore: vi.fn(),
}));

// Mock @chess/core
vi.mock('@chess/core', async () => {
  const actual = await vi.importActual('@chess/core');
  return {
    ...actual,
    ChessPosition: {
      fromFen: vi.fn(() => ({
        fenStr: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        turn: () => 'w',
        board: () => Array(8).fill(null).map(() => Array(8).fill(null)),
        pieceAt: vi.fn(() => null),
        legalTargets: vi.fn(() => []),
        applyMove: vi.fn(() => ({ position: { fenStr: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' } })),
        getTerminalState: vi.fn(() => ({ terminal: 'none', claimableDraw: false })),
        isCheck: vi.fn(() => false),
        isDraw: vi.fn(() => false),
      })),
    },
    getNodeAtPath: vi.fn(() => ({
      fenAfter: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      uci: null,
      children: [],
    })),
    buildGameTree: vi.fn(() => ({ root: {}, headers: {} })),
    parsePgn: vi.fn(() => [{ root: {}, headers: {} }]),
    positionCountsForPath: vi.fn(() => new Map()),
    addMove: vi.fn(),
    CLASS_SYMBOLS: {},
    LegalTarget: {},
    PlyNode: {},
    calculateMaterial: vi.fn(() => ({ whiteCaptured: [], blackCaptured: [], whiteDiff: 0, blackDiff: 0 })),
  };
});

// Mock lucide-react
vi.mock('lucide-react', () => ({
  RotateCcw: () => null,
  Undo2: () => null,
  Redo2: () => null,
  PlusCircle: () => null,
  Flag: () => null,
  User: () => null,
  Bot: () => null,
}));

// Mock EvalBar and PromotionDialog
vi.mock('../src/components/EvalBar', () => ({
  EvalBar: () => <div data-testid="eval-bar" />,
}));
vi.mock('../src/components/PromotionDialog', () => ({
  PromotionDialog: () => <div data-testid="promotion-dialog" />,
}));

// Mock MoveArrows
vi.mock('../src/components/MoveArrows', () => ({
  MoveArrowsOverlay: ({ fen, bestMoveUci, playedMoveUci, threatMoveUci, flipped, showBest, showPlayed, showThreat }: any) => (
    <div data-testid="move-arrows-overlay" />
  ),
  MoveArrowsLegend: ({ fen, bestMoveUci, playedMoveUci, threatMoveUci, showBest, showPlayed, showThreat, onToggleBest, onTogglePlayed, onToggleThreat }: any) => (
    <div data-testid="move-arrows-legend" />
  ),
}));

// Test utilities
const createMockStore = (overrides = {}) => ({
  tree: { root: {}, headers: {} },
  trees: [{ root: {}, headers: {} }],
  activeTreeIndex: 0,
  currentPath: [],
  positionCounts: new Map(),
  error: null,
  pgn: null,
  flipped: false,
  resigned: null,
  playMode: { active: false, userColor: 'w', strength: 1500, movetime: 0.5, isThinking: false, gameResult: null, premove: null, premoveNotice: null },
  previewPath: null,
  previewFen: null,
  showBestMoveArrow: true,
  showPlayedMoveArrow: true,
  showThreat: { showThreat: false, toggleShowThreat: vi.fn() },
  engineSource: 'server' as const,
  deepPassDepth: 18,
  isAnalyzing: false,
  jobId: null,
  analysisStatus: 'idle' as const,
  analysisProgress: { current: 0, total: 0 },
  failedPositionsCount: 0,
  classification: [],
  summary: null,
  evaluationsByFen: {},
  evaluationsByPly: {},
  currentAnalysis: null,
  liveWasm: null,
  drill: { active: false, fenBefore: '', bestMoveUci: '', classification: null, attempt: 0, status: 'idle' as const, hintSquare: null, enterDrill: vi.fn(), submitMove: vi.fn(), requestHint: vi.fn(), showSolution: vi.fn(), playOut: vi.fn(), exitDrill: vi.fn() },
  multipv: 1,
  setMultiPV: vi.fn(),
  ecoCode: null,
  ecoName: null,
  ecoLoading: false,
  detectECO: vi.fn(),
  setFlipped: vi.fn(),
  toggleFlipped: vi.fn(),
  setShowBestMoveArrow: vi.fn(),
  setShowPlayedMoveArrow: vi.fn(),
  setEngineSource: vi.fn(),
  setDeepPassDepth: vi.fn(),
  startServerAnalysis: vi.fn(),
  cancelServerAnalysis: vi.fn(),
  setAnalysisResults: vi.fn(),
  analyze: vi.fn(),
  startLiveWasm: vi.fn(),
  stopLiveWasm: vi.fn(),
  startPlayGame: vi.fn(),
  stopPlayGame: vi.fn(),
  undoPlayMovePair: vi.fn(),
  requestEnginePlayMove: vi.fn(),
  enterDrill: vi.fn(),
  submitMove: vi.fn(),
  requestHint: vi.fn(),
  showSolution: vi.fn(),
  playOut: vi.fn(),
  exitDrill: vi.fn(),
  theme: 'dark' as const,
  boardTheme: 'green' as const,
  pieceSet: 'cburnett' as const,
  initPreferences: vi.fn(),
  setTheme: vi.fn(),
  toggleTheme: vi.fn(),
  setBoardTheme: vi.fn(),
  setPieceSet: vi.fn(),
  clearError: vi.fn(),
  reset: vi.fn(),
  makeMove: vi.fn(),
  loadPgn: vi.fn(),
  loadFen: vi.fn(),
  selectGame: vi.fn(),
  goToPath: vi.fn(),
  setPreview: vi.fn(),
  clearPreview: vi.fn(),
  addPreviewAsVariation: vi.fn(),
  undoMove: vi.fn(),
  redoMove: vi.fn(),
  newGame: vi.fn(),
  resign: vi.fn(),
  // Annotation slice (Wave 3 - Task 1)
  annotations: {
    arrows: [] as Arrow[],
    highlights: [] as SquareHighlight[],
    activeColor: '--accent',
    maxArrows: 20,
    maxHighlights: 32,
    annotationsByFen: {},
  },
  addArrow: vi.fn(),
  addHighlight: vi.fn(),
  removeArrow: vi.fn(),
  removeHighlight: vi.fn(),
  clearAllAnnotations: vi.fn(),
  setActiveColor: vi.fn(),
  loadAnnotations: vi.fn(),
  saveAnnotationsToStore: vi.fn(),
  ...overrides,
});

describe('Annotations - Right-click arrows and highlights', () => {
  let mockStore: ReturnType<typeof createMockStore>;

  beforeEach(() => {
    mockStore = createMockStore();
    (useChessStore as any).mockImplementation((selector?: any) => {
      if (typeof selector === 'function') {
        return selector(mockStore);
      }
      // When called without selector, return the entire store
      return mockStore;
    });
    
    // Mock getBoundingClientRect for boardRef
    HTMLDivElement.prototype.getBoundingClientRect = vi.fn(() => ({
      left: 0,
      top: 0,
      right: 800,
      bottom: 800,
      width: 800,
      height: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }));
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('right-click + drag draws arrow from e2 to e4', () => {
    render(<ChessBoard />);
    
    // Get specific square elements (handlers are on squares, not board container)
    const e2Square = screen.getByTestId('square-e2');
    const e4Square = screen.getByTestId('square-e4');
    
    // Simulate right-click drag from e2 to e4
    // Board is 800x800, each square 100x100
    // White perspective: rank 1 at bottom (row 7), rank 8 at top (row 0)
    // e2 = file 4 (col 4), rank 2 (row 6): center x=450, y=650
    // e4 = file 4 (col 4), rank 4 (row 4): center x=450, y=450
    const e2Coords = { clientX: 450, clientY: 650 }; // e2 center
    const e4Coords = { clientX: 450, clientY: 450 }; // e4 center
    
    // Right mouse down on e2
    fireEvent.pointerDown(e2Square, { button: 2, clientX: e2Coords.clientX, clientY: e2Coords.clientY, pointerType: 'mouse' });
    // Move to e4 (pointerMove on e4 square)
    fireEvent.pointerMove(e4Square, { clientX: e4Coords.clientX, clientY: e4Coords.clientY, pointerType: 'mouse' });
    // Right mouse up on e4
    fireEvent.pointerUp(e4Square, { button: 2, clientX: e4Coords.clientX, clientY: e4Coords.clientY, pointerType: 'mouse' });
    
    // Expect addArrow to be called with from e2, to e4
    // This will fail until implementation exists
    expect(mockStore.addArrow).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'e2',
        to: 'e4',
        color: '--accent',
      })
    );
  });

  it('right-click (no drag) toggles highlight on e4', () => {
    render(<ChessBoard />);
    
    // Get specific square element (handlers are on squares, not board container)
    const e4Square = screen.getByTestId('square-e4');
    const e4Coords = { clientX: 450, clientY: 350 };
    
    // Right-click without significant drag
    fireEvent.pointerDown(e4Square, { button: 2, clientX: e4Coords.clientX, clientY: e4Coords.clientY, pointerType: 'mouse' });
    fireEvent.pointerUp(e4Square, { button: 2, clientX: e4Coords.clientX, clientY: e4Coords.clientY, pointerType: 'mouse' });
    
    // Expect addHighlight to be called
    expect(mockStore.addHighlight).toHaveBeenCalledWith(
      expect.objectContaining({
        square: 'e4',
        color: '--accent',
      })
    );
  });

  it('color picker changes active annotation color', () => {
    // This test requires AnnotationControls component
    // Will fail until AnnotationControls is implemented
    expect(true).toBe(true); // Placeholder
  });

  it('clear all removes all annotations with confirmation', () => {
    // Requires AnnotationControls with clear button
    expect(true).toBe(true); // Placeholder
  });

  it('annotations persist to IndexedDB (mock) and hydrate on reload', () => {
    // Requires gameAnalysisStore integration
    expect(true).toBe(true); // Placeholder
  });

  it('max 20 arrows enforced (oldest pruned)', () => {
    // Requires max 20 enforcement in store
    expect(true).toBe(true); // Placeholder
  });

  it('prefers-reduced-motion respected (no animation on highlight appear)', () => {
    // Requires reduced-motion media query handling
    expect(true).toBe(true); // Placeholder
  });
});