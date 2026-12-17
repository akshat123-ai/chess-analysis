import React from 'react';
import { render, screen, cleanup, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EvalGraphTooltip } from '../src/components/EvalGraphTooltip';
import { MoveClassification, CoachOutput } from '@chess/core';
import ReactDOM from 'react-dom';

// Mock ResizeObserver for JSDOM
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Mock ReactDOM.createPortal to render inline instead of to document.body
// This avoids portal cleanup issues in JSDOM
const originalCreatePortal = ReactDOM.createPortal;
ReactDOM.createPortal = vi.fn((children: React.ReactNode, _container: Element | DocumentFragment) => {
  // Render children inline with a wrapper div that has the portal id
  // Use type assertion to bypass ReactPortal type check in tests
  return React.createElement('div', { id: 'eval-graph-tooltip', 'data-portal': 'true' }, children) as unknown as React.ReactPortal;
});

describe('EvalGraphTooltip content', () => {
  const baseData = {
    ply: 12,
    moveNumber: 6,
    color: 'w' as const,
    san: 'Nf3',
    evalWhite: { kind: 'cp' as const, value: 35 },
    winPercent: 56,
    classification: null,
    bestUci: '',
    coachAdvice: null,
  };

  const formatEvalLabel = (e: any) => e?.kind === 'cp' ? `${e.value > 0 ? '+' : ''}${e.value / 100}` : `M${e.value}`;

  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('tooltip shows SAN, eval (cp/mate), win% on hover', () => {
    // R7-01: Tooltip always shows move SAN, White-perspective eval, win%
    // Expected: Row 1: "6. Nf3" (move number + SAN); Row 2: "+0.35 · 56% win chance"
    // evalWhite.kind === 'mate' renders as "M3" / "-M2"

    act(() => {
      render(
        <EvalGraphTooltip
          data={baseData}
          anchorX={300}
          anchorY={300}
          isVisible={true}
          formatEvalLabel={formatEvalLabel}
        />
      );
    });

    // Row 1: Move identity - text is split across two spans
    expect(screen.getByText('6.')).toBeInTheDocument();
    expect(screen.getByText('Nf3')).toBeInTheDocument();

    // Row 2: Eval + win%
    expect(screen.getByTestId('graph-tooltip-eval')).toHaveTextContent('+0.35');
    expect(screen.getByTestId('graph-tooltip-winpct')).toHaveTextContent('56% win chance');
  });

  it('classification badge + glyph + swing when classification exists', () => {
    // R7-02, D-11: Conditional row 3 when classification data exists
    // Expected: Classification badge with glyph (CLASS_SYMBOLS) + class name
    // Color = var(--class-<class>); swing shows "−3.1% win chance · 42 cp"
    // Mistake → '?', Blunder → '⁇', Missed Win → '✕'

    const dataWithClassification = {
      ...baseData,
      classification: {
        ply: 12,
        color: 'w' as const,
        playedUci: 'g1f3',
        class: 'Mistake' as const,
        winPctBefore: 56,
        winPctAfter: 42,
        winPctLoss: 14,
        accuracy: 60,
        cpLoss: 100,
        flags: {
          forced: false,
          onlyMove: false,
          mateCreated: false,
          mateLost: false,
          mateDelayed: false,
          needsDeeperAnalysis: false,
          decidedPosition: false,
        },
        reliability: 'high' as const,
      },
    };

    act(() => {
      render(
        <EvalGraphTooltip
          data={dataWithClassification}
          anchorX={300}
          anchorY={300}
          isVisible={true}
          formatEvalLabel={formatEvalLabel}
        />
      );
    });

    // Classification badge with glyph
    expect(screen.getByText('? Mistake')).toBeInTheDocument();

    // Swing text
    expect(screen.getByText('−14.0% win chance · 100 cp')).toBeInTheDocument();

    // Color should use CSS var
    const badge = screen.getByText('? Mistake').closest('span');
    expect(badge).toHaveStyle({ color: 'var(--class-mistake)' });
  });

  it('best move row when bestUci exists', () => {
    // R7-02, D-11: Conditional row 4 when bestUci available
    // Expected: "Best Nf3" (SAN when derivable, UCI fallback)
    // Text color: var(--primary); label "Best" in var(--text-muted)

    const dataWithBestMove = {
      ...baseData,
      bestUci: 'g1f3',
    };

    act(() => {
      render(
        <EvalGraphTooltip
          data={dataWithBestMove}
          anchorX={300}
          anchorY={300}
          isVisible={true}
          formatEvalLabel={formatEvalLabel}
        />
      );
    });

    expect(screen.getByText('Best')).toBeInTheDocument();
    expect(screen.getByTestId('graph-tooltip-best')).toHaveTextContent('g1f3');
  });

  it('coach summary + refutation + motif when getCoachAdvice non-null', () => {
    // R7-02, D-11: Conditional row 5 when coachAdvice returns CoachOutput
    // Expected: advice.text in var(--text-secondary), proportional font, line-clamp: 3
    // refutation in 11px mono; "Motif: <motif>" at 11px opacity-60
    // getCoachAdvice returns null for Best/Excellent/Good — that is correct

    const mockCoachAdvice: CoachOutput = {
      category: 'inaccuracy',
      text: 'Develop your pieces before attacking.',
      refutation: 'e5',
      motif: 'development',
    };

    const dataWithCoach = {
      ...baseData,
      coachAdvice: mockCoachAdvice,
    };

    act(() => {
      render(
        <EvalGraphTooltip
          data={dataWithCoach}
          anchorX={300}
          anchorY={300}
          isVisible={true}
          formatEvalLabel={formatEvalLabel}
        />
      );
    });

    expect(screen.getByTestId('graph-tooltip-coach')).toHaveTextContent(
      'Develop your pieces before attacking.'
    );
    expect(screen.getByText('e5')).toBeInTheDocument();
    expect(screen.getByText('Motif: development')).toBeInTheDocument();
  });

  it('conditional rows 3–5 render only when data exists', () => {
    // R7-02, D-11: Rows 3, 4, 5 are conditional
    // Row 3: only when classification !== null
    // Row 4: only when bestUci exists and non-empty
    // Row 5: only when coachAdvice !== null
    // No empty rows rendered when data absent

    // Test with only base data (no classification, no bestUci, no coachAdvice)
    const { unmount } = render(
      <EvalGraphTooltip
        data={baseData}
        anchorX={300}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={formatEvalLabel}
      />
    );

    // Row 3 should not exist
    expect(screen.queryByText('?')).not.toBeInTheDocument();
    expect(screen.queryByText('Mistake')).not.toBeInTheDocument();
    expect(screen.queryByText('Blunder')).not.toBeInTheDocument();
    expect(screen.queryByText('Missed Win')).not.toBeInTheDocument();

    // Row 4 should not exist
    expect(screen.queryByText('Best')).not.toBeInTheDocument();

    // Row 5 should not exist
    expect(screen.queryByTestId('graph-tooltip-coach')).not.toBeInTheDocument();

    // Unmount and render with classification
    unmount();
    const dataWithClassification = {
      ...baseData,
      classification: {
        ply: 12,
        color: 'w' as const,
        playedUci: 'g1f3',
        class: 'Blunder' as const,
        winPctBefore: 56,
        winPctAfter: 20,
        winPctLoss: 36,
        accuracy: 10,
        cpLoss: 300,
        flags: {
          forced: false,
          onlyMove: false,
          mateCreated: false,
          mateLost: false,
          mateDelayed: false,
          needsDeeperAnalysis: false,
          decidedPosition: false,
        },
        reliability: 'high' as const,
      },
    };

    render(
      <EvalGraphTooltip
        data={dataWithClassification}
        anchorX={300}
        anchorY={300}
        isVisible={true}
        formatEvalLabel={formatEvalLabel}
      />
    );

    // Row 3 should now exist
    expect(screen.getByText('⁇ Blunder')).toBeInTheDocument();

    // Row 4 and 5 should still not exist
    expect(screen.queryByText('Best')).not.toBeInTheDocument();
    expect(screen.queryByTestId('graph-tooltip-coach')).not.toBeInTheDocument();
  });

  it('mate evaluation renders correctly', () => {
    // evalWhite.kind === 'mate' renders as "M3" / "-M2"
    const mateData = {
      ...baseData,
      evalWhite: { kind: 'mate' as const, value: 3, matedSide: 'b' as const },
    };

    act(() => {
      render(
        <EvalGraphTooltip
          data={mateData}
          anchorX={300}
          anchorY={300}
          isVisible={true}
          formatEvalLabel={formatEvalLabel}
        />
      );
    });

    expect(screen.getByTestId('graph-tooltip-eval')).toHaveTextContent('M3');
  });

  it('winPercent shows "—" when null', () => {
    const noWinPctData = {
      ...baseData,
      winPercent: null,
    };

    act(() => {
      render(
        <EvalGraphTooltip
          data={noWinPctData}
          anchorX={300}
          anchorY={300}
          isVisible={true}
          formatEvalLabel={formatEvalLabel}
        />
      );
    });

    expect(screen.getByTestId('graph-tooltip-winpct')).toHaveTextContent('—');
  });

  it('ply 0 renders "Start" for move number', () => {
    const startData = {
      ...baseData,
      ply: 0,
      moveNumber: 0,
      san: 'Start',
    };

    act(() => {
      render(
        <EvalGraphTooltip
          data={startData}
          anchorX={300}
          anchorY={300}
          isVisible={true}
          formatEvalLabel={formatEvalLabel}
        />
      );
    });

    // "Start" appears in two spans - move number and SAN
    expect(screen.getAllByText('Start')).toHaveLength(2);
  });
});