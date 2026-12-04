import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { useChessStore } from '../../src/store/chessStore';
import Page from '../../src/app/page';

describe('Chess Component Features', () => {
  beforeEach(() => {
    useChessStore.getState().loadFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  });

  it('renders navigation buttons', () => {
    render(<Page />);
    expect(screen.getByTestId('nav-first')).toBeInTheDocument();
    expect(screen.getByTestId('nav-prev')).toBeInTheDocument();
    expect(screen.getByTestId('nav-next')).toBeInTheDocument();
    expect(screen.getByTestId('nav-last')).toBeInTheDocument();
  });

  it('renders board flip button and flips board', () => {
    render(<Page />);
    const flipBtn = screen.getByTestId('flip-board');
    expect(flipBtn).toBeInTheDocument();
    fireEvent.click(flipBtn);
    // Board gets flipped, which might change squares layout
    expect(screen.getByTestId('square-h1')).toBeInTheDocument();
  });

  it('shows invalid FEN error banner', () => {
    render(<Page />);
    const fenInput = screen.getByTestId('fen-input');
    fireEvent.change(fenInput, { target: { value: 'invalid fen' } });
    fireEvent.click(screen.getByTestId('load-fen-btn'));
    expect(screen.getByTestId('error-banner')).toBeInTheDocument();
  });

  it('shows invalid PGN error banner', () => {
    render(<Page />);
    const pgnInput = screen.getByTestId('pgn-input');
    fireEvent.change(pgnInput, { target: { value: 'invalid pgn' } });
    fireEvent.click(screen.getByTestId('load-pgn-btn'));
    expect(screen.getByTestId('error-banner')).toBeInTheDocument();
  });

  it('routes DEGRADED share notices to the subtle banner, not the destructive error banner', () => {
    useChessStore.setState({ error: 'DEGRADED:https://example.com/#s=abc123' });
    render(<Page />);
    expect(screen.getByTestId('degraded-share-banner')).toHaveTextContent('Share link shortened — some details omitted to fit the URL.');
    expect(screen.queryByTestId('error-banner')).not.toBeInTheDocument();
  });

  it('game picker works', () => {
    useChessStore.getState().loadPgn('[Event "1"]\n\n1. e4 *\n\n[Event "2"]\n\n1. d4 *');
    render(<Page />);
    const select = screen.getByTestId('game-picker');
    expect(select.children).toHaveLength(2);
    fireEvent.change(select, { target: { value: '1' } });
    expect((select as HTMLSelectElement).value).toBe('1');
  });

  it('king vs king shows game-over insufficient material', () => {
    useChessStore.getState().loadFen('8/8/8/8/8/4k3/8/4K3 w - - 0 1');
    render(<Page />);
    expect(screen.getByTestId('game-over')).toHaveTextContent('Draw (Insufficient Material)');
  });

  it('fifty-move rule shows claimable draw notice', () => {
    useChessStore.getState().loadFen('4k3/8/8/8/8/8/8/R3K3 w - - 100 80');
    render(<Page />);
    expect(screen.getByTestId('claimable-draw')).toBeInTheDocument();
  });

  it('threefold repetition shows claimable draw notice', () => {
    useChessStore.getState().loadPgn('1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 *');
    // We must navigate to the end of the variation to see the 3rd repetition
    useChessStore.getState().goToPath([0, 0, 0, 0, 0, 0, 0, 0]);
    render(<Page />);
    expect(screen.getByTestId('claimable-draw')).toBeInTheDocument();
  });

  it('copy buttons are present', () => {
    render(<Page />);
    expect(screen.getByTestId('copy-fen')).toBeInTheDocument();
    expect(screen.getByTestId('copy-pgn')).toBeInTheDocument();
  });

  it('picker presets load all verified historical games with known results and plies (Q8)', () => {
    render(<Page />);
    const select = screen.getByTestId('picker-preset-select') as HTMLSelectElement;
    expect(select).toBeInTheDocument();

    const expectedGames = [
      { label: 'Opera Game', result: '1-0', plies: 33 },
      { label: 'Evergreen Game', result: '1-0', plies: 47 },
      { label: 'Kasparov vs Topalov', result: '1-0', plies: 87 },
      { label: 'Byrne vs Fischer', result: '0-1', plies: 82 },
    ];

    for (const eg of expectedGames) {
      const option = Array.from(select.options).find(o => o.text.includes(eg.label));
      expect(option).toBeDefined();
      fireEvent.change(select, { target: { value: option!.value } });

      const state = useChessStore.getState();
      expect(state.tree.headers.Result).toBe(eg.result);

      let plies = 0;
      let curr = state.tree.root;
      while (curr.children.length > 0) {
        plies++;
        curr = curr.children[0];
      }
      expect(plies).toBe(eg.plies);
    }
  });
});
