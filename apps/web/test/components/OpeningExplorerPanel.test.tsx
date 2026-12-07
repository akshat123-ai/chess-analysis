import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { OpeningExplorerPanel, ExplorerResponse } from '../../src/components/OpeningExplorerPanel';
import { useChessStore, PlayModeState } from '../../src/store/chessStore';
import { ChessPosition, normalizeFenKey } from '@chess/core';
import type { GameTree, PlyNode } from '@chess/core';
import * as eco from '@chess/core/eco';

// The local ECO fallback is loaded lazily via a dynamic import inside the panel.
// We mock the subpath so the heavy 8.8k-node tree never loads in jsdom, and so
// we can control what `getOpening` returns for the fallback tests.
vi.mock('@chess/core/eco', () => ({ getOpening: vi.fn() }));

const mockGetOpening = vi.mocked(eco.getOpening);

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const originalFetch = global.fetch;

function defaultPlayMode(): PlayModeState {
  return { active: false, userColor: 'w', strength: 1500, movetime: 0.5, isThinking: false, gameResult: null, premove: null, premoveNotice: null };
}

function fenAfterUci(uci: string): string {
  return ChessPosition.fromFen(START_FEN).applyMove(uci).position.fenStr;
}

function childNode(san: string, uci: string, fenAfter: string): PlyNode {
  return {
    san,
    uci,
    fenBefore: START_FEN,
    fenAfter,
    moveNumber: 1,
    color: 'w',
    isTerminal: false,
    terminalState: 'none',
    claimableDraw: null,
    children: [],
  };
}

function makeTree(children: PlyNode[] = []): GameTree {
  return {
    headers: {},
    root: {
      san: '',
      uci: '',
      fenBefore: START_FEN,
      fenAfter: START_FEN,
      moveNumber: 1,
      color: 'w',
      isTerminal: false,
      terminalState: 'none',
      claimableDraw: null,
      children,
    },
  };
}

function explorerResponse(overrides?: Partial<ExplorerResponse>): ExplorerResponse {
  return {
    white: 50,
    draws: 10,
    black: 40,
    moves: [
      { uci: 'd2d4', san: 'd4', white: 20, draws: 10, black: 30, averageRating: 2100, opening: { eco: 'D00', name: "Queen's Pawn" } },
      { uci: 'e2e4', san: 'e4', white: 40, draws: 15, black: 45, averageRating: 2200, opening: { eco: 'C00', name: 'French Defense' } },
    ],
    ...overrides,
  };
}

function jsonResponse(data: unknown) {
  return { ok: true, status: 200, json: async () => data };
}

/** Advance the 350ms debounce (and any chained setTimeout) and flush the async
 *  fetch -> json -> setData microtask chain so the panel re-renders. */
async function tick(ms: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
  for (let i = 0; i < 8; i++) {
    await act(async () => {});
  }
}

/** Read the URL the panel last requested from the mocked fetch. */
function lastUrl(fetchMock: ReturnType<typeof vi.fn>): URL {
  const raw = fetchMock.mock.calls.at(-1)![0];
  return new URL(String(raw));
}

describe('OpeningExplorerPanel component', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    mockGetOpening.mockResolvedValue(null);
    useChessStore.setState({
      tree: makeTree(),
      currentPath: [],
      previewFen: null,
      previewPath: null,
      playMode: defaultPlayMode(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    global.fetch = originalFetch;
  });

  it('renders the idle empty state with the attribution link when no data is present', () => {
    global.fetch = vi.fn();
    render(<OpeningExplorerPanel isActive />);

    // Before the 350ms debounce fires there is no data and no loading state.
    expect(screen.getByText('No opening data available')).toBeInTheDocument();
    expect(screen.getByText('Try a different position or database')).toBeInTheDocument();
    // No moves table yet (only the skeleton or the populated table use this list role).
    expect(screen.queryByRole('list', { name: 'Opening moves' })).toBeNull();
    expect(screen.getByText('Opening stats via Lichess Explorer')).toBeInTheDocument();
  });

  it('shows pulsing loading skeletons while a request is in flight', async () => {
    vi.useFakeTimers();
    global.fetch = vi.fn(() => new Promise<Response>(() => {})); // stays pending
    render(<OpeningExplorerPanel isActive />);

    await tick(350);

    const skeletons = screen.getAllByRole('listitem');
    expect(skeletons).toHaveLength(4);
    skeletons.forEach((el) => expect(el).toHaveClass('animate-pulse'));
  });

  it('renders the moves table with SAN, three-segment win% bar and average rating (masters)', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    render(<OpeningExplorerPanel isActive />);

    await tick(350);

    expect(screen.getByText('d4')).toBeInTheDocument();
    expect(screen.getByText('e4')).toBeInTheDocument();
    // Three-segment win% bar exposes its distribution via the aria-label.
    expect(screen.getByRole('img', { name: 'White 20, Draw 10, Black 30' })).toBeInTheDocument();
    expect(screen.getByText('2100')).toBeInTheDocument();

    const url = lastUrl(fetchMock);
    expect(url.searchParams.get('db')).toBe('masters');
    expect(url.searchParams.get('speeds')).toBeNull(); // speed param is lichess-only
  });

  it('sends the speeds parameter when the Lichess Online database is selected', async () => {
    vi.useFakeTimers();
    localStorage.setItem('chess.explorerPrefs', JSON.stringify({ db: 'lichess', speeds: ['bullet', 'blitz'] }));
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    render(<OpeningExplorerPanel isActive />);

    await tick(350);

    const url = lastUrl(fetchMock);
    expect(url.searchParams.get('db')).toBe('lichess');
    expect(url.searchParams.get('speeds')).toBe('bullet,blitz');
    expect(screen.getByText('e4')).toBeInTheDocument();
  });

  it('switches the database via the pills, updates the fetch param and persists the preference', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    render(<OpeningExplorerPanel isActive />);

    // Both database pills render.
    expect(screen.getByText('Masters')).toBeInTheDocument();
    expect(screen.getByText('Lichess Online')).toBeInTheDocument();

    // Default db is masters (localStorage cleared in beforeEach).
    await tick(350);
    expect(lastUrl(fetchMock).searchParams.get('db')).toBe('masters');

    // Switch to Lichess Online.
    fireEvent.click(screen.getByText('Lichess Online'));
    await tick(350);
    expect(lastUrl(fetchMock).searchParams.get('db')).toBe('lichess');
    expect(JSON.parse(localStorage.getItem('chess.explorerPrefs')!)).toEqual({
      db: 'lichess',
      speeds: ['blitz', 'rapid', 'classical'],
    });
  });

  it('shows all four speed pills for Lichess Online, toggles them and persists the choice', async () => {
    vi.useFakeTimers();
    localStorage.setItem(
      'chess.explorerPrefs',
      JSON.stringify({ db: 'lichess', speeds: ['bullet', 'blitz', 'rapid', 'classical'] })
    );
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    render(<OpeningExplorerPanel isActive />);

    expect(screen.getByText('Bullet')).toBeInTheDocument();
    expect(screen.getByText('Blitz')).toBeInTheDocument();
    expect(screen.getByText('Rapid')).toBeInTheDocument();
    expect(screen.getByText('Classical')).toBeInTheDocument();

    // Initial fetch carries all four speeds.
    await tick(350);
    expect(lastUrl(fetchMock).searchParams.get('speeds')).toBe('bullet,blitz,rapid,classical');

    // Toggle Bullet off.
    fireEvent.click(screen.getByText('Bullet'));
    await tick(350);
    expect(lastUrl(fetchMock).searchParams.get('speeds')).toBe('blitz,rapid,classical');
    expect(JSON.parse(localStorage.getItem('chess.explorerPrefs')!)).toEqual({
      db: 'lichess',
      speeds: ['blitz', 'rapid', 'classical'],
    });
  });

  it('hides the speed pills when the Masters database is selected', () => {
    global.fetch = vi.fn();
    // localStorage cleared -> db defaults to masters.
    render(<OpeningExplorerPanel isActive={false} />);

    expect(screen.queryByText('Bullet')).toBeNull();
    expect(screen.queryByText('Blitz')).toBeNull();
    expect(screen.queryByText('Rapid')).toBeNull();
    expect(screen.queryByText('Classical')).toBeNull();
    expect(screen.getByText('Masters')).toBeInTheDocument();
    expect(screen.getByText('Lichess Online')).toBeInTheDocument();
  });

  it('navigates to the matching tree child by UCI when a move is clicked in analysis mode', async () => {
    vi.useFakeTimers();
    // Root children order differs from the explorer move order so the click must
    // match by UCI, not by position: d2d4 is the second child (index 1).
    const tree = makeTree([
      childNode('e4', 'e2e4', fenAfterUci('e2e4')),
      childNode('d4', 'd2d4', fenAfterUci('d2d4')),
    ]);
    useChessStore.setState({ tree, currentPath: [] });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    render(<OpeningExplorerPanel isActive />);

    await tick(350);
    fireEvent.click(screen.getByText('d4')); // explorer uci d2d4 -> goToPath([1])

    expect(useChessStore.getState().currentPath).toEqual([1]);
  });

  it('plays the move via makeMove when a move is clicked in play mode', async () => {
    vi.useFakeTimers();
    const tree = makeTree([childNode('e4', 'e2e4', fenAfterUci('e2e4'))]);
    // userColor 'b' so that after 1.e4 it is still the "user"'s side and no engine
    // reply is scheduled.
    useChessStore.setState({
      tree,
      currentPath: [],
      playMode: { ...defaultPlayMode(), active: true, userColor: 'b' },
    });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    render(<OpeningExplorerPanel isActive />);

    await tick(350);
    fireEvent.click(screen.getByText('e4')); // makeMove('e2e4')

    const state = useChessStore.getState();
    expect(state.currentPath).toEqual([0]);
    expect(state.tree.root.children[0].uci).toBe('e2e4');
  });

  it('renders an ECO badge with the opening name as a tooltip', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    render(<OpeningExplorerPanel isActive />);

    await tick(350);

    const badge = screen.getByText('C00');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveAttribute('title', 'French Defense');
  });

  it('debounces rapid position changes into a single request and aborts the superseded one', async () => {
    vi.useFakeTimers();
    const signals: AbortSignal[] = [];
    const fetchMock = vi.fn().mockImplementation((_url: string, init: { signal: AbortSignal }) => {
      signals.push(init.signal);
      return new Promise(() => {}); // never resolves so supersede is observable
    });
    global.fetch = fetchMock;

    const fenA = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const fenB = 'rnbqkbnr/ppp1pppp/8/8/3p4/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const fenC = 'rnbqkbnr/pp1ppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1';
    const fenD = 'rnbqkbnr/pp1ppppp/8/8/3PP3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1';

    useChessStore.setState({ tree: makeTree(), currentPath: [], previewFen: fenA });
    render(<OpeningExplorerPanel isActive />);

    // Three rapid position changes, none 350ms apart.
    await act(async () => {
      useChessStore.setState({ previewFen: fenB });
    });
    await act(async () => {
      useChessStore.setState({ previewFen: fenC });
    });
    await tick(350);

    // Only the last settled position triggers a fetch.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(lastUrl(fetchMock).searchParams.get('fen')).toBe(normalizeFenKey(fenC));

    // A further position change supersedes the in-flight request: the first
    // request's AbortController signal is cancelled.
    await act(async () => {
      useChessStore.setState({ previewFen: fenD });
    });
    await tick(350);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(signals[0].aborted).toBe(true);
  });

  it('shows the inline fallback banner with a Retry button on failure, and retry refetches', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    mockGetOpening.mockResolvedValue(null);
    render(<OpeningExplorerPanel isActive />);

    await tick(350);
    expect(screen.getByText('Explorer unavailable — using local ECO book')).toBeInTheDocument();
    expect(screen.getByText('Retry Connection')).toBeInTheDocument();

    // Retry fires a fresh (non-debounced) request that now succeeds.
    fireEvent.click(screen.getByText('Retry Connection'));
    await act(async () => {
      for (let i = 0; i < 8; i++) await Promise.resolve();
    });
    expect(screen.getByText('e4')).toBeInTheDocument();
    expect(screen.queryByText('Retry Connection')).toBeNull();
  });

  it('falls back to local ECO book continuations when Lichess is unreachable', async () => {
    vi.useFakeTimers();
    global.fetch = vi.fn().mockRejectedValue(new Error('network down'));
    mockGetOpening.mockResolvedValue({ eco: 'B00', name: 'Nimzowitsch Defense', ply: 2, moves: [] });
    useChessStore.setState({ tree: makeTree(), currentPath: [] }); // root fenAfter = START_FEN
    render(<OpeningExplorerPanel isActive />);

    await tick(350);

    // buildLocalFallback derives synthetic continuations from the local book,
    // each carrying the matched opening's ECO.
    const items = screen.getAllByRole('listitem');
    expect(items.length).toBeGreaterThan(5);
    expect(screen.getAllByText('B00').length).toBe(items.length);
    expect(screen.getByText('Explorer unavailable — using local ECO book')).toBeInTheDocument();
  });

  it('renders the Lichess attribution link with noopener noreferrer', () => {
    global.fetch = vi.fn();
    render(<OpeningExplorerPanel isActive={false} />);

    const link = screen.getByText('Opening stats via Lichess Explorer');
    expect(link).toHaveAttribute('href', 'https://lichess.org/opening');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows the empty state when the server returns no moves', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ white: 0, draws: 0, black: 0, moves: [] }));
    global.fetch = fetchMock;
    render(<OpeningExplorerPanel isActive />);

    await tick(350);

    expect(screen.getByText('No opening data available')).toBeInTheDocument();
    expect(screen.getByText('Try a different position or database')).toBeInTheDocument();
  });

  it('persists database and speed preferences to localStorage under chess.explorerPrefs', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    localStorage.setItem('chess.explorerPrefs', JSON.stringify({ db: 'lichess', speeds: ['bullet'] }));
    render(<OpeningExplorerPanel isActive />);

    // Changing the database persists both keys together.
    fireEvent.click(screen.getByText('Masters'));
    expect(JSON.parse(localStorage.getItem('chess.explorerPrefs')!)).toEqual({
      db: 'masters',
      speeds: ['bullet'],
    });
  });

  it('does not fetch until the panel is active, then fires on activation', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(explorerResponse()));
    global.fetch = fetchMock;
    const { rerender } = render(<OpeningExplorerPanel isActive={false} />);

    // Inactive for a long time -> no request.
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // Becomes active -> the debounce fires.
    rerender(<OpeningExplorerPanel isActive />);
    await tick(350);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // Every server error class degrades to the inline fallback banner — never a
  // global error boundary.
  const explorerErrorCases = [
    { code: 'UPSTREAM_RATE_LIMITED', status: 429 },
    { code: 'UPSTREAM_AUTH_FAILED', status: 401 },
    { code: 'UPSTREAM_UNAVAILABLE', status: 503 },
    { code: 'INVALID_REQUEST', status: 400 },
  ];

  explorerErrorCases.forEach(({ code, status }) => {
    it(`degrades to the inline fallback banner on ${code} (status ${status})`, async () => {
      vi.useFakeTimers();
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status,
        json: async () => ({ error: code, message: 'upstream rejected the request' }),
      });
      mockGetOpening.mockResolvedValue(null);
      render(<OpeningExplorerPanel isActive />);

      await tick(350);

      expect(screen.getByText('Explorer unavailable — using local ECO book')).toBeInTheDocument();
      // The panel stays mounted and self-contained (no global error surfaced).
      expect(screen.getByText('Opening stats via Lichess Explorer')).toBeInTheDocument();
    });
  });
});