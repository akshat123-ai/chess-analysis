import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { SummaryPanel } from '../../src/components/SummaryPanel';
import { GameClassificationSummary, MoveClassification } from '@chess/core';

describe('SummaryPanel Component (Step 6)', () => {
  const mockSummary: GameClassificationSummary = {
    white: {
      accuracy: 94.234,
      acpl: 12.456,
      counts: {
        Brilliant: 1,
        Great: 1,
        Best: 5,
        Excellent: 2,
        Good: 1,
        Inaccuracy: 1,
        Mistake: 0,
        Blunder: 0,
        'Missed Win': 0,
        Forced: 0,
        Book: 0,
      },
    },
    black: {
      accuracy: 71.849,
      acpl: 45.012,
      counts: {
        Brilliant: 0,
        Great: 0,
        Best: 3,
        Excellent: 1,
        Good: 1,
        Inaccuracy: 2,
        Mistake: 2,
        Blunder: 1,
        'Missed Win': 0,
        Forced: 0,
        Book: 0,
      },
    },
    criticalMoments: [
      {
        ply: 8,
        color: 'b',
        class: 'Blunder',
        winPctBefore: 50,
        winPctAfter: 15,
        winPctLoss: 35,
        playedUci: 'd8d4',
      },
      {
        ply: 4,
        color: 'b',
        class: 'Mistake',
        winPctBefore: 50,
        winPctAfter: 30,
        winPctLoss: 20,
        playedUci: 'f7f6',
      },
    ],
  };

  const mockClassification: MoveClassification[] = [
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
    },
    {
      ply: 2,
      color: 'b',
      playedUci: 'e7e5',
      class: 'Best',
      winPctBefore: 52,
      winPctAfter: 52,
      winPctLoss: 0,
      accuracy: 100,
      cpLoss: 0,
      flags: {} as any,
      reliability: 'high',
    },
    {
      ply: 3,
      color: 'w',
      playedUci: 'g1f3',
      class: 'Inaccuracy',
      winPctBefore: 52,
      winPctAfter: 47,
      winPctLoss: 5,
      accuracy: 75,
      cpLoss: 40,
      flags: {} as any,
      reliability: 'high',
    },
    {
      ply: 4,
      color: 'b',
      playedUci: 'f7f6',
      class: 'Mistake',
      winPctBefore: 50,
      winPctAfter: 30,
      winPctLoss: 20,
      accuracy: 50,
      cpLoss: 150,
      flags: {} as any,
      reliability: 'high',
    },
    {
      ply: 8,
      color: 'b',
      playedUci: 'd8d4',
      class: 'Blunder',
      winPctBefore: 50,
      winPctAfter: 15,
      winPctLoss: 35,
      accuracy: 20,
      cpLoss: 280,
      flags: {} as any,
      reliability: 'high',
    },
  ];

  it('renders per-player accuracy with one decimal, ACPL, and class counts', () => {
    render(<SummaryPanel summary={mockSummary} classification={mockClassification} />);

    // White accuracy (one decimal) & ACPL
    expect(screen.getByTestId('white-accuracy')).toHaveTextContent('94.2%');
    expect(screen.getByTestId('white-acpl')).toHaveTextContent('ACPL: 12.5');

    // Black accuracy (one decimal) & ACPL
    expect(screen.getByTestId('black-accuracy')).toHaveTextContent('71.8%');
    expect(screen.getByTestId('black-acpl')).toHaveTextContent('ACPL: 45.0');

    // Class counts
    expect(screen.getByTestId('class-count-w-Best')).toHaveTextContent('Best ★: 5');
    expect(screen.getByTestId('class-count-b-Blunder')).toHaveTextContent('Blunder ⁇: 1');
  });

  it('clicking a class count jumps to the first move of that class', () => {
    const handleSelect = vi.fn();
    render(
      <SummaryPanel
        summary={mockSummary}
        classification={mockClassification}
        onSelectPly={handleSelect}
      />
    );

    // Click on Black Mistake count
    const blackMistakeBtn = screen.getByTestId('class-count-b-Mistake');
    fireEvent.click(blackMistakeBtn);

    // First Black Mistake is at ply 4
    expect(handleSelect).toHaveBeenCalledWith(4);

    // Click on White Inaccuracy count
    const whiteInaccBtn = screen.getByTestId('class-count-w-Inaccuracy');
    fireEvent.click(whiteInaccBtn);

    // First White Inaccuracy is at ply 3
    expect(handleSelect).toHaveBeenCalledWith(3);
  });

  it('renders critical moments list with click-to-jump', () => {
    const handleSelect = vi.fn();
    render(
      <SummaryPanel
        summary={mockSummary}
        classification={mockClassification}
        onSelectPly={handleSelect}
      />
    );

    expect(screen.getByTestId('critical-moments-section')).toBeInTheDocument();

    // Top critical moment is ply 8 (35% loss)
    const momentPly8 = screen.getByTestId('critical-moment-8');
    expect(momentPly8).toHaveTextContent('Ply 8 (Black)');
    expect(momentPly8).toHaveTextContent('Blunder');

    // Clicking jumps to ply 8
    fireEvent.click(momentPly8);
    expect(handleSelect).toHaveBeenCalledWith(8);
  });

  it('navigates next and previous mistakes via buttons and keyboard shortcuts', () => {
    const handleSelect = vi.fn();
    render(
      <SummaryPanel
        summary={mockSummary}
        classification={mockClassification}
        onSelectPly={handleSelect}
      />
    );

    // Click next mistake button
    const nextBtn = screen.getByTestId('next-mistake-btn');
    fireEvent.click(nextBtn);
    // At ply 0, next mistake is first mistake in list (ply 3 Inaccuracy)
    expect(handleSelect).toHaveBeenCalledWith(3);

    // Keyboard shortcut 'm' for next mistake
    fireEvent.keyDown(window, { key: 'm' });
    expect(handleSelect).toHaveBeenCalledWith(3);

    // Keyboard shortcut 'Shift+M' for previous mistake
    fireEvent.keyDown(window, { key: 'M', shiftKey: true });
    // From ply 0, previous wraps to last mistake in list (ply 8 Blunder)
    expect(handleSelect).toHaveBeenCalledWith(8);
  });
});
