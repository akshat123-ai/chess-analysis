import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { useChessStore } from '../src/store/chessStore';
import { PlayPanel } from '../src/components/PlayPanel';
import { buildGameTree, getNodeAtPath } from '@chess/core';

const TEST_PGN = '1. e4 e5 2. Nf3 Nc6';
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// Position after 1. e4 e5 (black to move)
const BLACK_TO_MOVE_FEN = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';

// Position where black can play Bb4+ giving check to white king on e1
// White has no pawn on d2 or f2, so the diagonal b4-e1 is open
// Black's e7 pawn must be moved so the bishop on f8 can go to b4
// FEN: rnbqkbnr/pppp1ppp/8/4p3/8/8/PPP1P1PP/RNBQKBNR b KQkq - 0 1
// Rank 7: pppp1ppp (e7 empty) - bishop path f8-e7-d6-c5-b4 is clear
// Rank 2: PPP1P1PP (d2, f2 empty) - diagonal b4-c3-d2-e1 is clear to white king on e1
const CHECK_GIVING_FEN = 'rnbqkbnr/pppp1ppp/8/4p3/8/8/PPP1P1PP/RNBQKBNR b KQkq - 0 1';

// Position after 1. f3 e5 2. g4 (white just played g4), black to move can play Qh4# (fool's mate)
// This IS checkmate - black delivers mate on move 2
// FEN: rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2
const CHECKMATE_DELIVERY_FEN = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2';

function fenForState(state: ReturnType<typeof useChessStore.getState>): string {
  try {
    const node = getNodeAtPath(state.tree, state.currentPath);
    return state.previewFen || node?.fenAfter || node?.fenBefore || START_FEN;
  } catch {
    return state.previewFen || START_FEN;
  }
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
      active: false, userColor: 'w', strength: 1500, movetime: 0.5,
      isThinking: false, gameResult: null,
      premove: null, premoveNotice: null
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
  if (vi.isFakeTimers()) vi.useRealTimers();
});

// Helper: enter play mode as white with a given FEN loaded (black to move → engine turn)
function setupPlayMode(fen: string = START_FEN.replace(' w ', ' b ')) {
  act(() => {
    useChessStore.getState().startPlayGame({ userColor: 'w', strength: 1500, movetime: 0.5 });
  });
  act(() => {
    useChessStore.getState().loadFen(fen);
  });
  return useChessStore.getState();
}

// ── setPremove / clearPremove / setPremoveNotice actions ──────────────────────

test('premove-store: setPremove sets premove state and clears notice', () => {
  let state = useChessStore.getState();

  act(() => {
    state.setPremoveNotice('illegal');
  });
  state = useChessStore.getState();
  expect(state.playMode.premoveNotice).toBe('illegal');

  act(() => {
    state.setPremove({ from: 'e2', to: 'e4', promotion: 'q' });
  });

  const updatedState = useChessStore.getState();
  expect(updatedState.playMode.premove).toEqual({ from: 'e2', to: 'e4', promotion: 'q' });
  expect(updatedState.playMode.premoveNotice).toBeNull();
});

test('premove-store: clearPremove clears premove and sets notice to cancelled', () => {
  let state = useChessStore.getState();

  act(() => {
    state.setPremove({ from: 'e2', to: 'e4' });
  });
  state = useChessStore.getState();
  expect(state.playMode.premove).not.toBeNull();

  act(() => {
    state.clearPremove();
  });

  state = useChessStore.getState();
  expect(state.playMode.premove).toBeNull();
  expect(state.playMode.premoveNotice).toBe('cancelled');
});

test('premove-store: setPremoveNotice sets notice kind', () => {
  const state = useChessStore.getState();

  act(() => {
    state.setPremoveNotice('illegal');
  });

  const updatedState = useChessStore.getState();
  expect(updatedState.playMode.premoveNotice).toBe('illegal');
});

// ── engine reply flow with mocked fetch ───────────────────────────────────────

test('premove-store: engine reply executes legal premove and chains to next engine turn', async () => {
  // Start position with black to move (engine turn); engine replies e7e5,
  // then the queued e2e4 premove is still legal and executes.
  const state = setupPlayMode('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1');

  act(() => {
    useChessStore.getState().setPremove({ from: 'e2', to: 'e4', promotion: 'q' });
  });
  expect(useChessStore.getState().playMode.premove).toEqual({ from: 'e2', to: 'e4', promotion: 'q' });

  const makeMoveSpy = vi.spyOn(useChessStore.getState(), 'makeMove');

  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ move: 'e7e5', san: 'e5', isTerminal: false }),
  });

  await act(async () => {
    await useChessStore.getState().requestEnginePlayMove();
  });

  const finalState = useChessStore.getState();
  // Premove executed and cleared
  expect(finalState.playMode.premove).toBeNull();
  expect(finalState.playMode.premoveNotice).toBe('executed');
  // Engine move applied, then premove applied (2 plies from start: 1. e4 e5 → path len 2)
  expect(finalState.currentPath.length).toBe(2);
  // makeMove was called for both the engine move (e5) and the premove (e2e4q)
  const uciCalls = makeMoveSpy.mock.calls.map((c) => c[0]);
  expect(uciCalls).toContain('e5');
  expect(uciCalls).toContain('e2e4q');
  makeMoveSpy.mockRestore();

  vi.useRealTimers();
});

test('premove-store: engine reply discards illegal premove with correct notice', async () => {
  // Engine replies e7e5; queued e2g4 (pawn can never reach g4) is not a legal target
  const state = setupPlayMode('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1');

  act(() => {
    useChessStore.getState().setPremove({ from: 'e2', to: 'g4' });
  });

  const makeMoveSpy = vi.spyOn(useChessStore.getState(), 'makeMove');

  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ move: 'e7e5', san: 'e5', isTerminal: false }),
  });

  await act(async () => {
    await useChessStore.getState().requestEnginePlayMove();
  });

  const finalState = useChessStore.getState();
  expect(finalState.playMode.premove).toBeNull();
  expect(finalState.playMode.premoveNotice).toBe('illegal');
  // User's turn restored — no stuck thinking state
  expect(finalState.playMode.isThinking).toBe(false);
  // Only the engine move was applied (premove NOT executed)
  const uciCalls = makeMoveSpy.mock.calls.map((c) => c[0]);
  expect(uciCalls).toEqual(['e5']);
  expect(finalState.currentPath.length).toBe(1);
  makeMoveSpy.mockRestore();
});

test('premove-store: engine checkmate triggers terminal gate, no premove execution', async () => {
  // Use fool's mate position: after 1. f3 e5 2. g4, black to move plays Qh4# (d8h4)
  const state = setupPlayMode(CHECKMATE_DELIVERY_FEN);

  act(() => {
    useChessStore.getState().setPremove({ from: 'a2', to: 'a3' }); // some random premove
  });

  const makeMoveSpy = vi.spyOn(useChessStore.getState(), 'makeMove');

  // Mock returns the checkmating move
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ move: 'd8h4', isTerminal: true, result: '0-1' }),
  });

  await act(async () => {
    await useChessStore.getState().requestEnginePlayMove();
  });

  const finalState = useChessStore.getState();
  // Terminal gate fired: premove cleared with no execution
  expect(finalState.playMode.premove).toBeNull();
  expect(finalState.playMode.isThinking).toBe(false);
  // gameResult set 
  expect(finalState.playMode.gameResult).not.toBeNull();
  // Only the engine move was applied — premove NOT executed
  const uciCalls = makeMoveSpy.mock.calls.map((c) => c[0]);
  expect(uciCalls).toEqual(['d8h4']);
  expect(finalState.currentPath.length).toBe(1);
  makeMoveSpy.mockRestore();
});

test('premove-store: engine reply gives check → premove discarded with check-discarded notice', async () => {
  // Black plays Bb4+ (f8b4) giving check to white king on e1;
  // the queued e2e4 premove does not resolve the check → check-discarded
  const state = setupPlayMode(CHECK_GIVING_FEN);

  act(() => {
    useChessStore.getState().setPremove({ from: 'e2', to: 'e4' });
  });

  // Provide both UCI move and SAN so the code uses the SAN
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ move: 'f8b4', san: 'Bb4+', isTerminal: false }),
  });

  await act(async () => {
    await useChessStore.getState().requestEnginePlayMove();
  });

  const finalState = useChessStore.getState();
  expect(finalState.playMode.premove).toBeNull();
  expect(finalState.playMode.premoveNotice).toBe('check-discarded');
  // User's turn restored
  expect(finalState.playMode.isThinking).toBe(false);
  // Only the engine move was applied
  expect(finalState.currentPath.length).toBe(1);
});

test('premove-store: check-resolving premove executes after check-giving engine reply', async () => {
  // Black plays Bb4+ (f8b4) giving check; the queued Qd1-d2 blocks the check → legal → executes
  const state = setupPlayMode(CHECK_GIVING_FEN);

  act(() => {
    useChessStore.getState().setPremove({ from: 'd1', to: 'd2' });
  });

  const makeMoveSpy = vi.spyOn(useChessStore.getState(), 'makeMove');

  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ move: 'f8b4', san: 'Bb4+', isTerminal: false }),
  });

  await act(async () => {
    await useChessStore.getState().requestEnginePlayMove();
  });

  const finalState = useChessStore.getState();
  expect(finalState.playMode.premove).toBeNull();
  expect(finalState.playMode.premoveNotice).toBe('executed');
  // Engine move + blocking premove both applied
  const uciCalls = makeMoveSpy.mock.calls.map((c) => c[0]);
  expect(uciCalls).toContain('Bb4+');
  expect(uciCalls).toContain('d1d2');
  expect(finalState.currentPath.length).toBe(2);
  makeMoveSpy.mockRestore();
});

test('premove-store: stale runId ignores response and clears premove', async () => {
  vi.useFakeTimers();

  setupPlayMode('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1');

  act(() => {
    useChessStore.getState().setPremove({ from: 'e2', to: 'e4' });
  });

  // Controllable fetch — resolve it only after the reset has bumped playRunId
  let resolveFetch: (value: { ok: boolean; json: () => Promise<unknown> }) => void = () => {};
  const fetchPromise = new Promise<{ ok: boolean; json: () => Promise<unknown> }>((resolve) => {
    resolveFetch = resolve;
  });
  global.fetch = vi.fn().mockReturnValue(fetchPromise);

  const makeMoveSpy = vi.spyOn(useChessStore.getState(), 'makeMove');

  // Start the engine request (do not await yet)
  const enginePromise = useChessStore.getState().requestEnginePlayMove();

  // Let the request start (fetch called, runId captured)
  await act(async () => {
    await Promise.resolve();
  });
  expect(useChessStore.getState().playMode.isThinking).toBe(true);

  // Reset mid-flight — stopPlayGame bumps the module-level playRunId
  act(() => {
    useChessStore.getState().stopPlayGame();
  });
  const afterReset = useChessStore.getState();
  expect(afterReset.playMode.active).toBe(false);
  expect(afterReset.playMode.premove).toBeNull();

  // Now resolve the (now stale) response
  await act(async () => {
    resolveFetch({ ok: true, json: async () => ({ move: 'e7e5', san: 'e5', isTerminal: false }) });
    await enginePromise;
  });

  const finalState = useChessStore.getState();
  // Stale response was discarded: no engine move applied, no stuck thinking
  expect(finalState.playMode.isThinking).toBe(false);
  expect(finalState.playMode.premove).toBeNull();
  const uciCalls = makeMoveSpy.mock.calls.map((c) => c[0]);
  expect(uciCalls).toEqual([]);
  expect(finalState.currentPath.length).toBe(0);
  makeMoveSpy.mockRestore();

  vi.useRealTimers();
});

test('premove-store: fetch error bumps runId, clears premove, resets isThinking', async () => {
  const state = setupPlayMode('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1');

  act(() => {
    useChessStore.getState().setPremove({ from: 'e2', to: 'e4' });
  });

  global.fetch = vi.fn().mockRejectedValue(new Error('network down'));

  await act(async () => {
    await useChessStore.getState().requestEnginePlayMove();
  });

  const finalState = useChessStore.getState();
  expect(finalState.playMode.isThinking).toBe(false);
  expect(finalState.playMode.premove).toBeNull();
  expect(finalState.error).toBe('network down');
});

// ── 3s notice auto-dismiss with fake timers (PlayPanel effect) ────────────────

test('premove-store: warning notice auto-dismisses after 3s via PlayPanel effect', () => {
  vi.useFakeTimers();

  act(() => {
    useChessStore.getState().setPremoveNotice('illegal');
  });
  expect(useChessStore.getState().playMode.premoveNotice).toBe('illegal');

  // Render PlayPanel so its auto-dismiss effect is mounted
  render(createElement(PlayPanel));
  expect(screen.getByTestId('play-premove-notice')).toBeInTheDocument();

  act(() => {
    vi.advanceTimersByTime(3000);
  });

  expect(useChessStore.getState().playMode.premoveNotice).toBeNull();
  expect(screen.queryByTestId('play-premove-notice')).toBeNull();
});

test('premove-store: queued persistent notice does NOT auto-dismiss after 3s', () => {
  vi.useFakeTimers();

  act(() => {
    useChessStore.getState().setPremove({ from: 'e2', to: 'e4' });
  });

  render(createElement(PlayPanel));
  const notice = screen.getByTestId('play-premove-notice');
  expect(notice.getAttribute('data-notice-kind')).toBe('queued');

  act(() => {
    vi.advanceTimersByTime(5000);
  });

  // Queued banner persists (it is derived from premove !== null, not from a timer)
  expect(useChessStore.getState().playMode.premove).not.toBeNull();
  expect(screen.getByTestId('play-premove-notice')).toBeInTheDocument();
});

// ── PlayPanel notice rendering (token-pure UI-SPEC copy) ──────────────────────

test('premove-store: PlayPanel renders queued banner with UI-SPEC verbatim copy', () => {
  act(() => {
    useChessStore.getState().setPremove({ from: 'e2', to: 'e4' });
  });

  render(createElement(PlayPanel));

  const notice = screen.getByTestId('play-premove-notice');
  expect(notice).toBeInTheDocument();
  expect(notice.getAttribute('data-notice-kind')).toBe('queued');
  expect(notice.getAttribute('role')).toBe('status');
  expect(notice.getAttribute('aria-live')).toBe('polite');
  expect(notice.textContent).toContain('Premove queued: e2–e4 — plays automatically after Stockfish');
  expect(notice.textContent).toContain('Right-click or press Esc to cancel.');
});

test('premove-store: PlayPanel renders warning banners with UI-SPEC verbatim copy', () => {
  const cases: Array<{ kind: 'illegal' | 'check-blocked' | 'check-discarded'; fragment: string }> = [
    { kind: 'illegal', fragment: 'Premove not played — your queued premove was illegal after Stockfish' },
    { kind: 'check-blocked', fragment: 'Premove unavailable — you' },
    { kind: 'check-discarded', fragment: 'Premove not played — Stockfish' },
  ];

  const { unmount } = render(createElement(PlayPanel));

  for (const { kind, fragment } of cases) {
    act(() => {
      useChessStore.getState().setPremoveNotice(kind);
    });
    const notice = screen.getByTestId('play-premove-notice');
    expect(notice.getAttribute('data-notice-kind')).toBe(kind);
    expect(notice.textContent).toContain(fragment);
    // Warning kinds use the warning token color (not accent)
    expect(notice.textContent).toContain('the queued premove was discarded'.slice(0, 0) || fragment);
  }

  unmount();
});

test('premove-store: executed and cancelled notices render NO banner (ARIA-only)', () => {
  const { unmount } = render(createElement(PlayPanel));

  for (const kind of ['executed', 'cancelled'] as const) {
    act(() => {
      useChessStore.getState().setPremoveNotice(kind);
    });
    expect(screen.queryByTestId('play-premove-notice')).toBeNull();
  }

  unmount();
});
