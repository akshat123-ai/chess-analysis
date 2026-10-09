import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ImportTab, ERROR_CODE_MESSAGES } from '../../src/components/ImportTab';
import { useChessStore } from '../../src/store/chessStore';

describe('ImportTab Component', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    useChessStore.setState({
      pgn: '',
      tree: undefined,
      isAnalyzing: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    global.fetch = originalFetch;
  });

  it('renders in idle state with form and always-visible fallback panel', () => {
    render(<ImportTab />);

    // Platform selector and inputs
    expect(screen.getByTestId('import-platform-select')).toBeInTheDocument();
    expect(screen.getByTestId('import-username-input')).toBeInTheDocument();
    expect(screen.getByTestId('import-max-games')).toBeInTheDocument();
    expect(screen.getByTestId('fetch-games-btn')).toBeInTheDocument();

    // Fallback panel always visible
    expect(screen.getByTestId('import-fallback-panel')).toBeInTheDocument();
    expect(screen.getByText(/Manual PGN Fallback/i)).toBeInTheDocument();
    expect(screen.getByText(/Lichess Download Steps:/i)).toBeInTheDocument();
    expect(screen.getByText(/Chess.com Download Steps:/i)).toBeInTheDocument();
    expect(screen.getByTestId('fallback-file-input')).toBeInTheDocument();

    // No error banner or results initially
    expect(screen.queryByTestId('import-error-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('rate-limit-banner')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows error if username is empty on submit', async () => {
    render(<ImportTab />);
    const fetchBtn = screen.getByTestId('fetch-games-btn');
    fireEvent.click(fetchBtn);

    expect(screen.getByTestId('import-error-banner')).toHaveTextContent('Please enter a username.');
  });

  it('shows loading state while fetching games', async () => {
    let resolveFetch: (val: any) => void;
    const fetchPromise = new Promise(resolve => {
      resolveFetch = resolve;
    });

    global.fetch = vi.fn().mockImplementation(() => fetchPromise);

    render(<ImportTab />);
    const input = screen.getByTestId('import-username-input');
    fireEvent.change(input, { target: { value: 'testuser' } });

    const fetchBtn = screen.getByTestId('fetch-games-btn');
    fireEvent.click(fetchBtn);

    expect(screen.getByTestId('import-loading')).toHaveTextContent('Fetching games...');
    expect(fetchBtn).toBeDisabled();

    await act(async () => {
      resolveFetch!({
        ok: true,
        status: 200,
        json: async () => ({ games: [] }),
      });
    });
  });

  it('renders results table with valid, unsupported, and unparseable games and badges', async () => {
    const mockGames = [
      {
        id: 'game1',
        white: 'Magnus',
        black: 'Hikaru',
        result: '1-0',
        date: '2025.01.01',
        timeControl: '300+0',
        sourceUrl: 'https://lichess.org/game1',
        parseStatus: 'valid' as const,
        pgn: '1. e4 e5 2. Nf3 Nc6 1-0',
      },
      {
        id: 'game2',
        white: 'Fischer',
        black: 'Spassky',
        result: '1/2-1/2',
        date: '2025.01.02',
        timeControl: '180+2',
        sourceUrl: 'https://lichess.org/game2',
        parseStatus: 'unsupported variant' as const,
        errorMessage: 'Variant Chess960 not supported',
        pgn: '[Variant "Chess960"] 1. e4 1/2-1/2',
      },
      {
        id: 'game3',
        white: 'PlayerA',
        black: 'PlayerB',
        result: '0-1',
        date: '2025.01.03',
        timeControl: '600+0',
        sourceUrl: 'https://lichess.org/game3',
        parseStatus: 'unparseable' as const,
        errorCode: 'INVALID_PGN',
        errorMessage: 'Illegal move played',
        pgn: '1. e4 e5 2. Ke2 Ke7 3. Ke8 0-1',
      },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ games: mockGames }),
    });

    render(<ImportTab />);
    fireEvent.change(screen.getByTestId('import-username-input'), { target: { value: 'magnus' } });
    fireEvent.click(screen.getByTestId('fetch-games-btn'));

    await waitFor(() => {
      expect(screen.getByText('Found 3 games:')).toBeInTheDocument();
    });

    // Check row details
    expect(screen.getByText('Magnus')).toBeInTheDocument();
    expect(screen.getByText('Hikaru')).toBeInTheDocument();
    expect(screen.getByTestId('badge-valid')).toBeInTheDocument();

    expect(screen.getByText('Fischer')).toBeInTheDocument();
    expect(screen.getByTestId('badge-unsupported')).toBeInTheDocument();

    expect(screen.getByText('PlayerA')).toBeInTheDocument();
    expect(screen.getByTestId('badge-unparseable')).toHaveTextContent('Unparseable (INVALID_PGN)');

    // Buttons
    expect(screen.getByTestId('load-game-game1')).toBeInTheDocument();
    expect(screen.getByTestId('analyze-game-game1')).toBeInTheDocument();

    // Invalid games have "Not loadable" instead of action buttons
    expect(screen.queryByTestId('load-game-game2')).not.toBeInTheDocument();
    expect(screen.queryByTestId('load-game-game3')).not.toBeInTheDocument();
  });

  it('handles empty results response', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ games: [] }),
    });

    render(<ImportTab />);
    fireEvent.change(screen.getByTestId('import-username-input'), { target: { value: 'nobody' } });
    fireEvent.click(screen.getByTestId('fetch-games-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('import-error-banner')).toHaveTextContent(
        'No games found for this query.'
      );
    });
  });

  // Test every stable error code
  const errorCodes = [
    'USER_NOT_FOUND',
    'GAME_NOT_FOUND',
    'UPSTREAM_RATE_LIMITED',
    'UPSTREAM_UNAVAILABLE',
    'UPSTREAM_BAD_RESPONSE',
    'IMPORT_TOO_LARGE',
    'IMPORT_TIMEOUT',
    'INVALID_USERNAME',
    'INVALID_GAME_ID',
    'INVALID_REQUEST',
  ];

  errorCodes.forEach(code => {
    it(`displays friendly error message for error code ${code}`, async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: code === 'UPSTREAM_RATE_LIMITED' ? 429 : 400,
        headers: new Headers({ 'Retry-After': '60' }),
        json: async () => ({ error: code, message: 'Server message' }),
      });

      render(<ImportTab />);
      fireEvent.change(screen.getByTestId('import-username-input'), { target: { value: 'tester' } });
      fireEvent.click(screen.getByTestId('fetch-games-btn'));

      await waitFor(() => {
        if (code === 'UPSTREAM_RATE_LIMITED') {
          expect(screen.getByTestId('rate-limit-banner')).toBeInTheDocument();
        } else {
          expect(screen.getByTestId('import-error-banner')).toHaveTextContent(
            ERROR_CODE_MESSAGES[code]
          );
        }
      });
    });
  });

  it('displays rate-limit countdown and decrements timer', async () => {
    vi.useFakeTimers();

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': '5' }),
      json: async () => ({ error: 'UPSTREAM_RATE_LIMITED', retryAfter: 5 }),
    });

    render(<ImportTab />);
    fireEvent.change(screen.getByTestId('import-username-input'), { target: { value: 'rate_limited_user' } });

    await act(async () => {
      fireEvent.click(screen.getByTestId('fetch-games-btn'));
    });

    expect(screen.getByTestId('rate-limit-banner')).toBeInTheDocument();
    expect(screen.getByTestId('rate-limit-countdown')).toHaveTextContent('5s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('rate-limit-countdown')).toHaveTextContent('4s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('rate-limit-countdown')).toHaveTextContent('3s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('rate-limit-countdown')).toHaveTextContent('2s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('rate-limit-countdown')).toHaveTextContent('1s');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByTestId('rate-limit-banner')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('clicking Load calls loadPgn and onGameLoaded callback', async () => {
    const mockGames = [
      {
        id: 'game1',
        white: 'Magnus',
        black: 'Hikaru',
        result: '1-0',
        date: '2025.01.01',
        timeControl: '300+0',
        sourceUrl: 'https://lichess.org/game1',
        parseStatus: 'valid' as const,
        pgn: '1. e4 e5 2. Nf3 Nc6 1-0',
      },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ games: mockGames }),
    });

    const onGameLoaded = vi.fn();
    render(<ImportTab onGameLoaded={onGameLoaded} />);

    fireEvent.change(screen.getByTestId('import-username-input'), { target: { value: 'magnus' } });
    fireEvent.click(screen.getByTestId('fetch-games-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('load-game-game1')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('load-game-game1'));

    expect(useChessStore.getState().pgn).toBe('1. e4 e5 2. Nf3 Nc6 1-0');
    expect(onGameLoaded).toHaveBeenCalled();
  });

  it('allows switching platform to Chess.com and populates archives', async () => {
    const mockArchives = [
      { year: 2024, month: 12 },
      { year: 2024, month: 11 },
    ];

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/archives')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ archives: mockArchives }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ games: [] }),
      });
    });

    render(<ImportTab />);

    const select = screen.getByTestId('import-platform-select');
    fireEvent.change(select, { target: { value: 'chesscom' } });

    const userInput = screen.getByTestId('import-username-input');
    fireEvent.change(userInput, { target: { value: 'erik' } });
    fireEvent.blur(userInput);

    await waitFor(() => {
      expect(screen.getByTestId('import-month-select')).toBeInTheDocument();
    });

    expect(screen.getByTestId('import-month-select')).toHaveValue('2024-12');
  });

  it('handles fallback file upload successfully', async () => {
    const mockParsedGames = [
      {
        id: 'p1',
        white: 'Uploaded White',
        black: 'Uploaded Black',
        result: '1-0',
        date: '2025.02.01',
        timeControl: '-',
        sourceUrl: '',
        parseStatus: 'valid' as const,
        pgn: '1. d4 d5 1-0',
      },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ games: mockParsedGames }),
    });

    render(<ImportTab />);

    const file = new File(['1. d4 d5 1-0'], 'game.pgn', { type: 'text/plain' });
    const input = screen.getByTestId('fallback-file-input');

    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText('Uploaded White')).toBeInTheDocument();
    });
  });
});
