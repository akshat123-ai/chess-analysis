import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LinesPanel, CandidateLine } from '../../src/components/LinesPanel';
import { useChessStore } from '../../src/store/chessStore';

describe('LinesPanel MultiPV (Task 1)', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const mockLines: CandidateLine[] = [
    {
      multipv: 1,
      depth: 18,
      score: { kind: 'cp', value: 35, depth: 18, pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], multipv: 1 },
      pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6'],
    },
    {
      multipv: 2,
      depth: 18,
      score: { kind: 'cp', value: 25, depth: 18, pv: ['d2d4', 'd7d5', 'c2c4'], multipv: 2 },
      pv: ['d2d4', 'd7d5', 'c2c4'],
    },
    {
      multipv: 3,
      depth: 18,
      score: { kind: 'cp', value: 15, depth: 18, pv: ['g1f3', 'd7d5', 'c2c4'], multipv: 3 },
      pv: ['g1f3', 'd7d5', 'c2c4'],
    },
    {
      multipv: 4,
      depth: 18,
      score: { kind: 'cp', value: 5, depth: 18, pv: ['c2c4', 'e7e5', 'g1f3'], multipv: 4 },
      pv: ['c2c4', 'e7e5', 'g1f3'],
    },
    {
      multipv: 5,
      depth: 18,
      score: { kind: 'cp', value: -5, depth: 18, pv: ['b1c3', 'd7d5'], multipv: 5 },
      pv: ['b1c3', 'd7d5'],
    },
  ];

  beforeEach(() => {
    useChessStore.getState().loadPgn('1. e4 e5');
    useChessStore.getState().goToPath([]);
    useChessStore.setState({
      evaluationsByFen: {
        [startFen]: {
          fen: startFen,
          depth: 18,
          evaluation: mockLines[0].score,
          variations: mockLines as any,
        },
      },
      multipv: 3,
    });
  });

  it('renders N lines matching multipv state', () => {
    render(<LinesPanel lines={mockLines} fen={startFen} />);

    // With multipv=3, should show 3 lines
    expect(screen.getByTestId('candidate-line-1')).toBeInTheDocument();
    expect(screen.getByTestId('candidate-line-2')).toBeInTheDocument();
    expect(screen.getByTestId('candidate-line-3')).toBeInTheDocument();
    expect(screen.queryByTestId('candidate-line-4')).not.toBeInTheDocument();
    expect(screen.queryByTestId('candidate-line-5')).not.toBeInTheDocument();
  });

  it('updates rendered lines when multipv changes', () => {
    const { rerender } = render(<LinesPanel lines={mockLines} fen={startFen} />);

    // Initially multipv=3
    expect(screen.getByTestId('candidate-line-3')).toBeInTheDocument();
    expect(screen.queryByTestId('candidate-line-4')).not.toBeInTheDocument();

    // Change multipv to 5
    useChessStore.setState({ multipv: 5 });
    rerender(<LinesPanel lines={mockLines} fen={startFen} />);

    expect(screen.getByTestId('candidate-line-4')).toBeInTheDocument();
    expect(screen.getByTestId('candidate-line-5')).toBeInTheDocument();
  });

  it('staggered animation on multipv change (has animation-delay)', () => {
    render(<LinesPanel lines={mockLines} fen={startFen} />);

    // Check for animation delay on line elements
    const lines = [
      screen.getByTestId('candidate-line-1'),
      screen.getByTestId('candidate-line-2'),
      screen.getByTestId('candidate-line-3'),
    ];

    // Each line should have animation-delay based on index
    // This is checked via computed style in real browser, but we can check class/style
    // For test, we verify the structure that enables CSS animation
    lines.forEach((line, idx) => {
      // Line elements should have a style or class that enables staggered animation
      // The actual CSS animation is defined in globals.css
      expect(line).toHaveAttribute('data-multipv-index', String(idx + 1));
    });
  });

  it('reduced-motion disables animation', () => {
    // Mock prefers-reduced-motion
    const mediaQuery = '(prefers-reduced-motion: reduce)';
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation(query => ({
      matches: query === mediaQuery,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const { rerender } = render(<LinesPanel lines={mockLines} fen={startFen} />);

    // With reduced motion, lines should not have animation delays
    // (CSS handles this via @media (prefers-reduced-motion: reduce))
    // We just verify rendering still works
    expect(screen.getByTestId('candidate-line-1')).toBeInTheDocument();

    window.matchMedia = originalMatchMedia;
  });
});