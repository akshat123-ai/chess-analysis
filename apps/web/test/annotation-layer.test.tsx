import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { AnnotationLayer, AnnotationControls } from '../src/features/annotations/AnnotationLayer';
import { useChessStore } from '../src/store/chessStore';
import { Arrow, SquareHighlight } from '@chess/core';
import React from 'react';

// Use vi.hoisted to define mocks before vi.mock (which is hoisted)
const { mockGetNodeAtPath, mockNormalizeFenKey } = vi.hoisted(() => ({
  mockGetNodeAtPath: vi.fn(() => ({
    fenAfter: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    uci: null,
    children: [],
  })),
  mockNormalizeFenKey: vi.fn((fen: string) => fen.trim().split(/\s+/).slice(0, 4).join(' ')),
}));

vi.mock('@chess/core', async () => {
  const actual = await vi.importActual('@chess/core');
  return {
    ...actual,
    getNodeAtPath: mockGetNodeAtPath,
    normalizeFenKey: mockNormalizeFenKey,
  };
});

// Mock the store
vi.mock('../src/store/chessStore', () => ({
  useChessStore: vi.fn(),
}));

// Test utilities
const fenKey = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';

interface AnnotationsByFen {
  [key: string]: { arrows: Arrow[]; highlights: SquareHighlight[] } | undefined;
}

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
  // Root-level clearAllAnnotations (actual implementation is at root, not under annotations)
  clearAllAnnotations: vi.fn(),
  // Annotation slice with per-FEN structure
  annotations: {
    annotationsByFen: {} as AnnotationsByFen,
    activeColor: '--accent',
    maxArrows: 20,
    maxHighlights: 20,
    addArrow: vi.fn(),
    removeArrow: vi.fn(),
    addHighlight: vi.fn(),
    removeHighlight: vi.fn(),
    setActiveColor: vi.fn(),
    setComment: vi.fn(),
    setNag: vi.fn(),
    loadAnnotations: vi.fn(),
    saveAnnotationsToStore: vi.fn(),
  },
  // Tree mutation
  treeMutation: {
    mutateTree: vi.fn(),
    undoTreeMutation: vi.fn(),
    undoSnapshot: null,
  },
  // Show threat
  showThreat: {
    showThreat: false,
    toggleShowThreat: vi.fn(),
  },
  toggleShowThreat: vi.fn(),
  // Audio
  audio: {
    muted: false,
    toggleMute: vi.fn(),
    initAudio: vi.fn(),
  },
  initAudio: vi.fn(),
  toggleMute: vi.fn(),
  ...overrides,
});

describe('AnnotationLayer - per-FEN rendering and shapes', () => {
  let mockStore: ReturnType<typeof createMockStore>;

  beforeEach(() => {
    mockStore = createMockStore();
    mockGetNodeAtPath.mockReset();
    mockGetNodeAtPath.mockReturnValue({
      fenAfter: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      uci: null,
      children: [],
    });
    (useChessStore as any).mockImplementation((selector?: any) => {
      if (typeof selector === 'function') {
        return selector(mockStore);
      }
      return mockStore;
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders zero arrows/highlights when annotationsByFen is empty for current FEN', () => {
    const { container } = render(<AnnotationLayer flipped={false} />);

    const svg = container.querySelector('[data-testid="annotation-layer-svg"]');
    expect(svg).toBeInTheDocument();

    // Should have no arrow or highlight groups
    const arrows = container.querySelectorAll('[data-testid^="annotation-arrow-"]');
    const highlights = container.querySelectorAll('[data-testid^="annotation-highlight-"]');
    expect(arrows.length).toBe(0);
    expect(highlights.length).toBe(0);
  });

  it('renders arrows and highlights from annotationsByFen for current FEN key', () => {
    const testArrow: Arrow = { id: 'arrow-1', from: 'e2', to: 'e4', color: '--accent' };
    const testHighlight: SquareHighlight = { id: 'highlight-1', square: 'e4', color: '--success', shape: 'ring' };

    mockStore.annotations.annotationsByFen[fenKey] = {
      arrows: [testArrow],
      highlights: [testHighlight],
    };

    const { container } = render(<AnnotationLayer flipped={false} />);

    const arrowEl = container.querySelector('[data-testid="annotation-arrow-arrow-1"]');
    const highlightEl = container.querySelector('[data-testid="annotation-highlight-highlight-1"]');

    expect(arrowEl).toBeInTheDocument();
    expect(arrowEl).toHaveAttribute('data-from', 'e2');
    expect(arrowEl).toHaveAttribute('data-to', 'e4');

    expect(highlightEl).toBeInTheDocument();
    expect(highlightEl).toHaveAttribute('data-square', 'e4');
    expect(highlightEl).toHaveAttribute('data-shape', 'ring');
  });

  it('renders filled-square shape with data-shape="square"', () => {
    const testHighlight: SquareHighlight = { id: 'highlight-square-1', square: 'd4', color: '--warning', shape: 'square' };

    mockStore.annotations.annotationsByFen[fenKey] = {
      arrows: [],
      highlights: [testHighlight],
    };

    const { container } = render(<AnnotationLayer flipped={false} />);

    const highlightEl = container.querySelector('[data-testid="annotation-highlight-highlight-square-1"]');
    expect(highlightEl).toBeInTheDocument();
    expect(highlightEl).toHaveAttribute('data-shape', 'square');

    // Check for rect element (filled square)
    const rect = highlightEl?.querySelector('rect');
    expect(rect).toBeInTheDocument();
    expect(rect).toHaveAttribute('rx', '6');
    expect(rect).toHaveAttribute('width', '88');
    expect(rect).toHaveAttribute('height', '88');
  });

  it('renders ring shape with data-shape="ring" (default)', () => {
    const testHighlight: SquareHighlight = { id: 'highlight-ring-1', square: 'd4', color: '--warning' }; // no shape = ring

    mockStore.annotations.annotationsByFen[fenKey] = {
      arrows: [],
      highlights: [testHighlight],
    };

    const { container } = render(<AnnotationLayer flipped={false} />);

    const highlightEl = container.querySelector('[data-testid="annotation-highlight-highlight-ring-1"]');
    expect(highlightEl).toBeInTheDocument();
    expect(highlightEl).toHaveAttribute('data-shape', 'ring');

    // Check for double circle (ring)
    const circles = highlightEl?.querySelectorAll('circle');
    expect(circles?.length).toBe(2);
  });

  it('per-FEN isolation: annotations at FEN A do not render at FEN B', () => {
    const fenA = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
    const fenB = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3';

    const testArrow: Arrow = { id: 'arrow-fenA', from: 'e2', to: 'e4', color: '--accent' };

    mockStore.annotations.annotationsByFen[fenA] = {
      arrows: [testArrow],
      highlights: [],
    };
    mockStore.annotations.annotationsByFen[fenB] = {
      arrows: [],
      highlights: [],
    };

    // Simulate being at FEN B - the normalized key for fenB
    mockGetNodeAtPath.mockReturnValue({
      fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
      fenBefore: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
      uci: null,
      children: [],
    });

    const { container } = render(<AnnotationLayer flipped={false} />);

    // Should NOT render the arrow from FEN A
    const arrowEl = container.querySelector('[data-testid="annotation-arrow-arrow-fenA"]');
    expect(arrowEl).not.toBeInTheDocument();
  });

  it('transposition sharing: same FEN key shares annotations', () => {
    const testArrow: Arrow = { id: 'arrow-shared', from: 'e2', to: 'e4', color: '--accent' };

    mockStore.annotations.annotationsByFen[fenKey] = {
      arrows: [testArrow],
      highlights: [],
    };

    // Two different paths that lead to same FEN (transposition) - both return same normalized FEN
    mockGetNodeAtPath
      .mockReturnValueOnce({ fenAfter: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', uci: null, children: [] })
      .mockReturnValueOnce({ fenAfter: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', uci: null, children: [] });

    const { container: container1 } = render(<AnnotationLayer flipped={false} />);
    const { container: container2 } = render(<AnnotationLayer flipped={false} />);

    // Both should render the same arrow
    expect(container1.querySelector('[data-testid="annotation-arrow-arrow-shared"]')).toBeInTheDocument();
    expect(container2.querySelector('[data-testid="annotation-arrow-arrow-shared"]')).toBeInTheDocument();
  });

  // Note: Cap enforcement (20 arrows/20 highlights) happens in the store's addArrow/addHighlight
  // The component just renders what's in the store. These are tested in store-annotations.test.ts
});

describe('AnnotationControls - per-FEN clear and counter', () => {
  let mockStore: ReturnType<typeof createMockStore>;

  beforeEach(() => {
    mockStore = createMockStore();
    mockGetNodeAtPath.mockReset();
    mockGetNodeAtPath.mockReturnValue({
      fenAfter: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      fenBefore: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      uci: null,
      children: [],
    });
    (useChessStore as any).mockImplementation((selector?: any) => {
      if (typeof selector === 'function') {
        return selector(mockStore);
      }
      return mockStore;
    });

    // Mock window.confirm
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('clear confirm dialog shows position-scoped text', () => {
    const { getByTestId } = render(<AnnotationControls />);

    const clearBtn = getByTestId('clear-annotations-btn');
    fireEvent.click(clearBtn);

    expect(window.confirm).toHaveBeenCalledWith(
      'Clear all annotations on this position? This cannot be undone.'
    );
  });

  it('clear all calls clearAllAnnotations with current fenKey', () => {
    const testArrow: Arrow = { id: 'arrow-1', from: 'e2', to: 'e4', color: '--accent' };

    mockStore.annotations.annotationsByFen[fenKey] = {
      arrows: [testArrow],
      highlights: [],
    };

    const { getByTestId } = render(<AnnotationControls />);

    const clearBtn = getByTestId('clear-annotations-btn');
    fireEvent.click(clearBtn);

    // clearAllAnnotations is at root level of store, not under annotations
    expect(mockStore.clearAllAnnotations).toHaveBeenCalledWith(fenKey);
  });

  it('counter shows per-FEN counts', () => {
    const arrows: Arrow[] = Array.from({ length: 5 }, (_, i) => ({
      id: `arrow-${i}`, from: 'e2', to: 'e4', color: '--accent'
    }));
    const highlights: SquareHighlight[] = Array.from({ length: 3 }, (_, i) => ({
      id: `highlight-${i}`, square: 'e4', color: '--success', shape: 'ring' as const
    }));

    mockStore.annotations.annotationsByFen[fenKey] = { arrows, highlights };
    mockStore.annotations.maxArrows = 20;
    mockStore.annotations.maxHighlights = 20;

    const { container } = render(<AnnotationControls />);

    // The counter shows as: "↗5/20 ⬤3" - check for the text content
    const counterText = container.textContent;
    expect(counterText).toContain('↗5/20');
    expect(counterText).toContain('⬤3');
  });
});