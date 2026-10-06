import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { PositionDetailsPanel } from '../../src/components/PositionDetailsPanel';

describe('PositionDetailsPanel Component (Step 8)', () => {
  it('displays position details for starting position', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    render(<PositionDetailsPanel fen={startFen} pgn="1. e4 e5" />);

    expect(screen.getByTestId('pos-details-turn')).toHaveTextContent('White');
    expect(screen.getByTestId('pos-details-move-num')).toHaveTextContent('1');
    expect(screen.getByTestId('pos-details-halfmove')).toHaveTextContent('0');
    expect(screen.getByTestId('pos-details-castling')).toHaveTextContent('KQkq');
    expect(screen.getByTestId('pos-details-ep')).toHaveTextContent('None');
    expect(screen.getByTestId('pos-details-claimable-draw')).toHaveTextContent('None');
    expect(screen.getByTestId('pos-details-result')).toHaveTextContent('In progress');
    expect(screen.getByTestId('pos-details-material')).toHaveTextContent('Equal');

    // FEN and PGN panels stay
    expect(screen.getByTestId('pos-details-fen')).toHaveTextContent(startFen);
    expect(screen.getByTestId('copy-fen-btn')).toBeInTheDocument();
    expect(screen.getByTestId('pos-details-pgn')).toHaveTextContent('1. e4 e5');
  });

  it('detects en passant square and material imbalance', () => {
    // White played e5, Black played d5 (ep square is d6)
    const epFen = 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3';
    const { rerender } = render(<PositionDetailsPanel fen={epFen} />);

    expect(screen.getByTestId('pos-details-ep')).toHaveTextContent('d6');

    // White up a queen (+9 material advantage)
    const queenUpFen = 'rnb1kbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    rerender(<PositionDetailsPanel fen={queenUpFen} />);

    expect(screen.getByTestId('pos-details-turn')).toHaveTextContent('Black');
    expect(screen.getByTestId('pos-details-material')).toHaveTextContent('+9 (White)');
  });

  it('displays terminal game results correctly (checkmate, stalemate)', () => {
    // Scholar's Mate delivered: 1-0 White won by checkmate
    const mateFen = 'r1bqkb1r/pppp1Qpp/2n5/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4';
    const { rerender } = render(<PositionDetailsPanel fen={mateFen} />);

    expect(screen.getByTestId('pos-details-result')).toHaveTextContent('1-0 (White won by checkmate)');

    // Stalemate position
    const stalemateFen = '4k3/4P3/4K3/8/8/8/8/8 b - - 0 1';
    rerender(<PositionDetailsPanel fen={stalemateFen} />);

    expect(screen.getByTestId('pos-details-result')).toHaveTextContent('1/2-1/2 (Draw by stalemate)');
  });
});
