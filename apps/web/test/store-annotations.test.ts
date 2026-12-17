import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { useChessStore } from '../src/store/chessStore';
import { Arrow, SquareHighlight, GameAnalysisRecord } from '@chess/core';
import { buildGameTree, getNodeAtPath, normalizeFenKey as coreNormalizeFenKey } from '@chess/core';

// ─────────────────────────────────────────────────────────────────────────────
// Phase 05: Store Annotations Tests (TDD)
// ─────────────────────────────────────────────────────────────────────────────

const TEST_PGN = '1. e4 e5 2. Nf3 Nc6';
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// Local copy of fenForState for tests (mirrors store implementation)
function fenForState(state: ReturnType<typeof useChessStore.getState>): string {
  try {
    const node = getNodeAtPath(state.tree, state.currentPath);
    return state.previewFen || node?.fenAfter || node?.fenBefore || START_FEN;
  } catch {
    return state.previewFen || START_FEN;
  }
}

// Local normalizeFenKey (core version not directly accessible in test context)
function normalizeFenKey(fen: string): string {
  return coreNormalizeFenKey(fen);
}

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
  // Reset Zustand store to initial state - only reset DATA properties, not functions
  // Functions are preserved from the store's initial state
  // Use functional setState to merge nested objects instead of replacing them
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
    playMode: { active: false, userColor: 'w', strength: 1500, movetime: 0.5, isThinking: false, gameResult: null, premove: null, premoveNotice: null },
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
  // Reset localStorage mock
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

// ── addArrow / addHighlight per-FEN isolation ────────────────────────────────

test('store-annotations: addArrow creates annotation at current FEN key', () => {
  const state = useChessStore.getState();

  act(() => {
    state.addArrow({ from: 'e2', to: 'e4', color: '--accent' });
  });

  const updatedState = useChessStore.getState();
  const fen = fenForState(updatedState);
  const fenKey = normalizeFenKey(fen);

  expect(updatedState.annotations.annotationsByFen[fenKey]).toBeDefined();
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows).toHaveLength(1);
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows[0]).toEqual(
    expect.objectContaining({ from: 'e2', to: 'e4', color: '--accent' }),
  );
});

test('store-annotations: addHighlight creates highlight at current FEN key', () => {
  const state = useChessStore.getState();

  act(() => {
    state.addHighlight({ square: 'e4', color: '--success' });
  });

  const updatedState = useChessStore.getState();
  const fen = fenForState(updatedState);
  const fenKey = normalizeFenKey(fen);

  expect(updatedState.annotations.annotationsByFen[fenKey]).toBeDefined();
  expect(updatedState.annotations.annotationsByFen[fenKey].highlights).toHaveLength(1);
  expect(updatedState.annotations.annotationsByFen[fenKey].highlights[0]).toEqual(
    expect.objectContaining({ square: 'e4', color: '--success' }),
  );
});

test('store-annotations: annotations are isolated per FEN key', () => {
  let state = useChessStore.getState();

  // Add arrow at root position
  act(() => {
    state.addArrow({ from: 'e2', to: 'e4', color: '--accent' });
  });

  // Navigate to first move to change position
  state = useChessStore.getState();
  act(() => {
    state.goToPath([0]);
  });

  // Add arrow at new position
  state = useChessStore.getState();
  act(() => {
    state.addArrow({ from: 'g1', to: 'f3', color: '--success' });
  });

  state = useChessStore.getState();
  const initialFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const initialFenKey = normalizeFenKey(initialFen);
  const afterMoveFen = fenForState(state);
  const afterMoveFenKey = normalizeFenKey(afterMoveFen);

  // First position should have e2-e4 arrow
  expect(state.annotations.annotationsByFen[initialFenKey].arrows).toHaveLength(1);
  expect(state.annotations.annotationsByFen[initialFenKey].arrows[0].from).toBe('e2');

  // Second position should have g1-f3 arrow
  expect(state.annotations.annotationsByFen[afterMoveFenKey].arrows).toHaveLength(1);
  expect(state.annotations.annotationsByFen[afterMoveFenKey].arrows[0].from).toBe('g1');
});

test('store-annotations: addArrow caps at maxArrows (20) per position', () => {
  let state = useChessStore.getState();

  act(() => {
    for (let i = 0; i < 22; i++) {
      state.addArrow({ from: 'a1', to: 'a2', color: '--accent' });
    }
  });

  state = useChessStore.getState();
  const fen = fenForState(state);
  const fenKey = normalizeFenKey(fen);

  expect(state.annotations.annotationsByFen[fenKey].arrows).toHaveLength(20);
});

test('store-annotations: addHighlight caps at maxHighlights (20) per position — one per square', () => {
  let state = useChessStore.getState();

  act(() => {
    // Add highlights to 22 DIFFERENT squares (a1, a2, a3, ...)
    const squares = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
    for (const sq of squares) {
      state.addHighlight({ square: sq, color: '--accent' });
    }
  });

  state = useChessStore.getState();
  const fen = fenForState(state);
  const fenKey = normalizeFenKey(fen);

  expect(state.annotations.annotationsByFen[fenKey].highlights).toHaveLength(20);
});

test('store-annotations: addHighlight toggles off when same shape on same square (D-13)', () => {
  let state = useChessStore.getState();

  act(() => {
    state.addHighlight({ square: 'a1', color: '--accent' }); // adds ring (default)
  });
  state = useChessStore.getState();
  let fenKey = normalizeFenKey(fenForState(state));
  expect(state.annotations.annotationsByFen[fenKey].highlights).toHaveLength(1);

  act(() => {
    state.addHighlight({ square: 'a1', color: '--accent' }); // toggles off
  });
  state = useChessStore.getState();
  fenKey = normalizeFenKey(fenForState(state));
  expect(state.annotations.annotationsByFen[fenKey].highlights).toHaveLength(0);
});

test('store-annotations: addHighlight converts ring to square on same square (D-13)', () => {
  let state = useChessStore.getState();

  act(() => {
    state.addHighlight({ square: 'a1', color: '--accent' }); // ring
  });
  state = useChessStore.getState();
  let fenKey = normalizeFenKey(fenForState(state));
  expect(state.annotations.annotationsByFen[fenKey].highlights[0].shape).toBe('ring');

  act(() => {
    state.addHighlight({ square: 'a1', color: '--accent', shape: 'square' }); // converts to square
  });
  state = useChessStore.getState();
  fenKey = normalizeFenKey(fenForState(state));
  expect(state.annotations.annotationsByFen[fenKey].highlights).toHaveLength(1);
  expect(state.annotations.annotationsByFen[fenKey].highlights[0].shape).toBe('square');
});

// ── clearAllAnnotations ──────────────────────────────────────────────────────

test('store-annotations: clearAllAnnotations without fenKey clears all positions', () => {
  let state = useChessStore.getState();

  // Add arrows at two different positions
  act(() => {
    state.addArrow({ from: 'e2', to: 'e4', color: '--accent' });
  });
  state = useChessStore.getState();
  act(() => {
    state.goToPath([0]);
    state.addArrow({ from: 'g1', to: 'f3', color: '--success' });
  });

  state = useChessStore.getState();
  act(() => {
    state.clearAllAnnotations();
  });

  state = useChessStore.getState();
  expect(Object.keys(state.annotations.annotationsByFen)).toHaveLength(0);
});

test('store-annotations: clearAllAnnotations with fenKey clears only that position', () => {
  let state = useChessStore.getState();

  act(() => {
    state.addArrow({ from: 'e2', to: 'e4', color: '--accent' });
  });
  state = useChessStore.getState();
  act(() => {
    state.goToPath([0]);
    state.addArrow({ from: 'g1', to: 'f3', color: '--success' });
  });

  state = useChessStore.getState();
  const initialFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const initialFenKey = normalizeFenKey(initialFen);

  act(() => {
    state.clearAllAnnotations(initialFenKey);
  });

  state = useChessStore.getState();
  expect(state.annotations.annotationsByFen[initialFenKey]).toBeUndefined();
  // Other position should still have its annotations
  const afterMoveFen = fenForState(state);
  const afterMoveFenKey = normalizeFenKey(afterMoveFen);
  expect(state.annotations.annotationsByFen[afterMoveFenKey].arrows).toHaveLength(1);
});

// ── setComment / setNag ──────────────────────────────────────────────────────

test('store-annotations: setComment adds comment to node at path', () => {
  const state = useChessStore.getState();

  act(() => {
    state.setComment([0], 'Good move');
  });

  const updatedState = useChessStore.getState();
  const node = updatedState.tree.root.children[0];
  expect(node.comment).toBe('Good move');
});

test('store-annotations: setComment with empty string removes comment', () => {
  let state = useChessStore.getState();

  // First add a comment
  act(() => {
    state.setComment([0], 'Good move');
  });
  state = useChessStore.getState();
  let node = state.tree.root.children[0];
  expect(node.comment).toBe('Good move');

  // Then clear it
  act(() => {
    state.setComment([0], '');
  });
  state = useChessStore.getState();
  node = state.tree.root.children[0];
  expect(node.comment).toBeUndefined();
});

test('store-annotations: setNag adds NAG to node at path (max one per move)', () => {
  const state = useChessStore.getState();

  act(() => {
    state.setNag([0], 1); // Good move (!)
  });

  const updatedState = useChessStore.getState();
  const node = updatedState.tree.root.children[0];
  expect(node.nags).toEqual([1]);
});

test('store-annotations: setNag replaces existing NAG', () => {
  let state = useChessStore.getState();

  act(() => {
    state.setNag([0], 1); // Good move
  });
  state = useChessStore.getState();
  let node = state.tree.root.children[0];
  expect(node.nags).toEqual([1]);

  act(() => {
    state.setNag([0], 2); // Poor move
  });
  state = useChessStore.getState();
  node = state.tree.root.children[0];
  expect(node.nags).toEqual([2]);
});

// ── loadAnnotations legacy migration ─────────────────────────────────────────

test('store-annotations: loadAnnotations migrates legacy annotations to current FEN', () => {
  const state = useChessStore.getState();

  const legacyRecord: GameAnalysisRecord = {
    id: 'test-1',
    pgn: TEST_PGN,
    annotations: {
      arrows: [{ id: 'a1', from: 'e2', to: 'e4', color: '--accent' }],
      highlights: [{ id: 'h1', square: 'e4', color: '--danger' }],
    },
    savedAt: Date.now(),
  };

  act(() => {
    state.loadAnnotations(legacyRecord);
  });

  const updatedState = useChessStore.getState();
  const fen = fenForState(updatedState);
  const fenKey = normalizeFenKey(fen);

  expect(updatedState.annotations.annotationsByFen[fenKey]).toBeDefined();
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows).toHaveLength(1);
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows[0].from).toBe('e2');
  expect(updatedState.annotations.annotationsByFen[fenKey].highlights).toHaveLength(1);
  expect(updatedState.annotations.annotationsByFen[fenKey].highlights[0].square).toBe('e4');
});

test('store-annotations: loadAnnotations prefers annotationsByFen over legacy', () => {
  const state = useChessStore.getState();

  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const fenKey = normalizeFenKey(fen);

  const record: GameAnalysisRecord = {
    id: 'test-2',
    pgn: TEST_PGN,
    annotations: {
      arrows: [{ id: 'a1', from: 'e2', to: 'e4', color: '--accent' }],
      highlights: [],
    },
    annotationsByFen: {
      [fenKey]: {
        arrows: [{ id: 'a2', from: 'd2', to: 'd4', color: '--success' }],
        highlights: [{ id: 'h1', square: 'd5', color: '--warning' }],
      },
    },
    savedAt: Date.now(),
  };

  act(() => {
    state.loadAnnotations(record);
  });

  const updatedState = useChessStore.getState();
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows).toHaveLength(1);
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows[0].from).toBe('d2');
  expect(updatedState.annotations.annotationsByFen[fenKey].highlights).toHaveLength(1);
  expect(updatedState.annotations.annotationsByFen[fenKey].highlights[0].square).toBe('d5');
});

// ── saveAnnotationsToStore includes annotationsByFen ─────────────────────────

test('store-annotations: saveAnnotationsToStore includes annotationsByFen in record', async () => {
  let state = useChessStore.getState();

  act(() => {
    state.addArrow({ from: 'e2', to: 'e4', color: '--accent' });
  });

  state = useChessStore.getState();
  await act(async () => {
    await state.saveAnnotationsToStore();
  });

  expect(mockStore.set).toHaveBeenCalled();
  const savedRecord = mockStore.set.mock.calls[0][0];
  expect(savedRecord.annotationsByFen).toBeDefined();
  expect(typeof savedRecord.annotationsByFen).toBe('object');
});

// ── mutateTree / undoTreeMutation ────────────────────────────────────────────

test('store-annotations: mutateTree stores undoSnapshot before mutation', () => {
  let state = useChessStore.getState();
  const originalTree = state.tree;

  act(() => {
    state.mutateTree((tree) => {
      // Simulate a truncate (removes children)
      return {
        ...tree,
        root: { ...tree.root, children: [] },
      };
    });
  });

  state = useChessStore.getState();
  expect(state.treeMutation.undoSnapshot).toBe(originalTree);
  expect(state.tree).not.toBe(originalTree);
});

test('store-annotations: undoTreeMutation restores previous tree', () => {
  let state = useChessStore.getState();
  const originalTree = state.tree;

  act(() => {
    state.mutateTree((tree) => ({
      ...tree,
      root: { ...tree.root, children: [] },
    }));
  });

  state = useChessStore.getState();
  expect(state.tree).not.toBe(originalTree);

  act(() => {
    state.undoTreeMutation();
  });

  state = useChessStore.getState();
  expect(state.tree).toBe(originalTree);
  expect(state.treeMutation.undoSnapshot).toBeNull();
});

test('store-annotations: undoTreeMutation no-op when no snapshot', () => {
  const state = useChessStore.getState();

  act(() => {
    state.undoTreeMutation();
  });

  // Should not throw and state unchanged
  const updatedState = useChessStore.getState();
  expect(updatedState.tree).toBe(state.tree);
});

// ── showThreat ───────────────────────────────────────────────────────────────

test('store-annotations: showThreat defaults to false', () => {
  const state = useChessStore.getState();

  expect(state.showThreat.showThreat).toBe(false);
});

test('store-annotations: toggleShowThreat flips boolean and persists to localStorage', () => {
  let state = useChessStore.getState();

  act(() => {
    state.showThreat.toggleShowThreat();
  });

  state = useChessStore.getState();
  expect(state.showThreat.showThreat).toBe(true);
  expect(window.localStorage.setItem).toHaveBeenCalledWith('chess.showThreat', 'true');

  act(() => {
    state.showThreat.toggleShowThreat();
  });

  state = useChessStore.getState();
  expect(state.showThreat.showThreat).toBe(false);
  expect(window.localStorage.setItem).toHaveBeenCalledWith('chess.showThreat', 'false');
});

test('store-annotations: showThreat loads from localStorage on initPreferences', () => {
  // Get the mocked localStorage from beforeEach and configure it
  const mockedLocalStorage = (window.localStorage as unknown as { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn> });
  mockedLocalStorage.getItem.mockImplementation((key: string) => {
    if (key === 'chess.showThreat') return 'true';
    return null;
  });

  act(() => {
    useChessStore.getState().initPreferences();
  });

  const updatedState = useChessStore.getState();
  expect(updatedState.showThreat.showThreat).toBe(true);
});

// ── parsePgnAnnotations integration ──────────────────────────────────────────

test('store-annotations: loadPgn uses parsePgnAnnotations and loads annotationsByFen', () => {
  const state = useChessStore.getState();

  const pgnWithAnnotations = '1. e4 {[%cal Gg1f3] [%csl Re4]} e5 2. Nf3 Nc6';

  act(() => {
    state.loadPgn(pgnWithAnnotations);
  });

  // Navigate to first move where the annotation is located
  act(() => {
    state.goToPath([0]);
  });

  const updatedState = useChessStore.getState();
  const fen = fenForState(updatedState);
  const fenKey = normalizeFenKey(fen);

  // Should have parsed annotations from PGN
  expect(updatedState.annotations.annotationsByFen[fenKey]).toBeDefined();
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows).toHaveLength(1);
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows[0].from).toBe('g1');
  expect(updatedState.annotations.annotationsByFen[fenKey].arrows[0].to).toBe('f3');
  expect(updatedState.annotations.annotationsByFen[fenKey].highlights).toHaveLength(1);
  expect(updatedState.annotations.annotationsByFen[fenKey].highlights[0].square).toBe('e4');
});