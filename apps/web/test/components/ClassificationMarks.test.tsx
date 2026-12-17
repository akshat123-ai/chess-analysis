import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { MoveList } from '../../src/components/MoveList';
import { ChessBoard } from '../../src/components/ChessBoard';
import { useChessStore } from '../../src/store/chessStore';
import { MoveClassification } from '@chess/core';

describe('Classification Marks Component (Step 5)', () => {
  const mockClassifications: MoveClassification[] = [
    {
      ply: 1,
      color: 'w',
      playedUci: 'e2e4',
      class: 'Best',
      winPctBefore: 50,
      winPctAfter: 52,
      winPctLoss: 0,
      accuracy: 100,
      cpLoss: 0,
      flags: {} as any,
      reliability: 'high',
      provisional: false,
    },
    {
      ply: 2,
      color: 'b',
      playedUci: 'e7e5',
      class: 'Blunder',
      winPctBefore: 52,
      winPctAfter: 20,
      winPctLoss: 32,
      accuracy: 20,
      cpLoss: 300,
      flags: {} as any,
      reliability: 'high',
      provisional: true, // Provisional classification from quick pass
    },
  ];

  beforeEach(() => {
    useChessStore.getState().loadPgn('1. e4 e5');
    useChessStore.setState({
      classification: mockClassifications,
    });
  });

  it('renders symbol + text label with aria-label and legend in MoveList (labels)', () => {
    render(<MoveList />);

    // Legend is present
    expect(screen.getByTestId('classification-legend')).toBeInTheDocument();
    expect(screen.getByTestId('classification-legend')).toHaveTextContent('★ Best');
    expect(screen.getByTestId('classification-legend')).toHaveTextContent('⁇ Blunder');

    // Move 1 (Best) has text label + symbol + aria-label
    const move1Class = screen.getByTestId('move-class-1');
    expect(move1Class).toHaveTextContent('Best');
    expect(move1Class).toHaveTextContent('★');
    expect(move1Class).toHaveAttribute('aria-label', expect.stringContaining('Best ★'));

    // Move 2 (Blunder) has text label + symbol
    const move2Class = screen.getByTestId('move-class-2');
    expect(move2Class).toHaveTextContent('Blunder');
    expect(move2Class).toHaveTextContent('⁇');
  });

  it('renders a badge on the destination square of the last move on ChessBoard (badges)', () => {
    // Navigate to ply 1 (1. e4) - destination square is e4
    useChessStore.getState().goToPath([0]);

    render(<ChessBoard />);

    // Destination square e4 has the class badge for ply 1 (Best ★)
    const badge = screen.getByTestId('class-badge-e4');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveTextContent('★');
    expect(badge).toHaveAttribute('aria-label', 'Best');

    // Square e4 contains the badge
    const squareE4 = screen.getByTestId('square-e4');
    expect(squareE4).toContainElement(badge);
  });

  it('renders provisional classifications with dashed style and "provisional" indicator (provisional state)', () => {
    // Navigate to ply 2 (1...e5), which has provisional: true
    useChessStore.getState().goToPath([0, 0]);

    // In MoveList:
    const { unmount } = render(<MoveList />);
    const provisionalBadge = screen.getByTestId('provisional-badge-2');
    expect(provisionalBadge).toBeInTheDocument();
    expect(provisionalBadge).toHaveTextContent('provisional');

    const move2Class = screen.getByTestId('move-class-2');
    expect(move2Class.className).toContain('border-dashed');
    unmount();

    // On ChessBoard: at path [0,0] (after black's move, white to move),
    // the component shows white's move classification (ply 1, e2e4 -> e4)
    render(<ChessBoard />);
    const boardBadge = screen.getByTestId('class-badge-e4');
    expect(boardBadge).toBeInTheDocument();
    expect(boardBadge).toHaveTextContent('★'); // Best classification symbol
    expect(boardBadge).toHaveAttribute('aria-label', 'Best');
    // Note: provisional classification (ply 2) is shown in MoveList but not on board
    // because board shows classification for the player whose turn it is
  });
});
