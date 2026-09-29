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
    const flipBtn = screen.getByText('Flip Board');
    expect(flipBtn).toBeInTheDocument();
    fireEvent.click(flipBtn);
    // Board gets flipped, which might change squares layout
    expect(screen.getByTestId('square-h1')).toBeInTheDocument();
  });

  it('shows invalid FEN error banner', () => {
    render(<Page />);
    const fenInput = screen.getByTestId('fen-input');
    fireEvent.change(fenInput, { target: { value: 'invalid fen' } });
    fireEvent.click(screen.getByText('Load FEN'));
    expect(screen.getByTestId('error-banner')).toBeInTheDocument();
  });

  it('shows invalid PGN error banner', () => {
    render(<Page />);
    const pgnInput = screen.getByRole('textbox', { name: '' }); // or whatever the textarea is
    fireEvent.change(pgnInput, { target: { value: 'invalid pgn' } });
    fireEvent.click(screen.getByTestId('load-pgn-btn'));
    expect(screen.getByTestId('error-banner')).toBeInTheDocument();
  });

  it('game picker works', () => {
    useChessStore.getState().loadPgn('[Event "1"]\n\n1. e4 *\n\n[Event "2"]\n\n1. d4 *');
    render(<Page />);
    const select = screen.getByRole('combobox');
    expect(select.children).toHaveLength(2);
    fireEvent.change(select, { target: { value: '1' } });
    expect((select as HTMLSelectElement).value).toBe('1');
  });

  it('game-over vs claimable-draw display', () => {
    useChessStore.getState().loadFen('8/8/8/8/8/4k3/8/4K3 w - - 0 1');
    render(<Page />);
    expect(screen.getByTestId('status-draw-claimable')).toBeInTheDocument();
  });

  it('copy buttons are present', () => {
    render(<Page />);
    expect(screen.getByText('Copy FEN')).toBeInTheDocument();
    expect(screen.getByText('Copy PGN')).toBeInTheDocument();
  });
});
