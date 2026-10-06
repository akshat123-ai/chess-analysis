import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { EvalBar } from '../../src/components/EvalBar';
import { Evaluation } from '@chess/core';

const makeEval = (kind: 'cp' | 'mate', value: number, depth = 18): Evaluation => ({
  kind,
  value,
  depth,
  pv: [],
  multipv: 1,
});

describe('EvalBar Component (Step 1)', () => {
  it('renders centipawn evaluation with matching text and aria-label (cp)', () => {
    render(
      <EvalBar
        evalWhite={makeEval('cp', 35, 18)}
        depth={18}
        isAnalyzing={false}
      />
    );

    const bar = screen.getByTestId('eval-bar');
    expect(bar).toBeInTheDocument();
    expect(bar).toHaveAttribute('aria-label', '+0.35');

    const label = screen.getByTestId('eval-bar-label');
    expect(label).toHaveTextContent('+0.35');
    expect(label).toHaveAttribute('aria-label', '+0.35');

    const depth = screen.getByTestId('eval-bar-depth');
    expect(depth).toHaveTextContent('d18');

    const whiteFill = screen.getByTestId('eval-bar-white-fill');
    // Win percent for +0.35 should be ~55%
    expect(whiteFill.style.height).toMatch(/5\d(\.\d+)?%/);
  });

  it('renders negative centipawns (-1.2)', () => {
    render(
      <EvalBar
        evalWhite={makeEval('cp', -120, 16)}
        depth={16}
        isAnalyzing={false}
      />
    );

    const label = screen.getByTestId('eval-bar-label');
    expect(label).toHaveTextContent('-1.2');
    expect(label).toHaveAttribute('aria-label', '-1.2');
  });

  it('renders mate evaluation and full bar (mate)', () => {
    // White mate in 3 (M3): 100% win rate (full bar)
    const { rerender } = render(
      <EvalBar
        evalWhite={makeEval('mate', 3, 20)}
        depth={20}
        isAnalyzing={false}
      />
    );

    let label = screen.getByTestId('eval-bar-label');
    expect(label).toHaveTextContent('M3');
    expect(label).toHaveAttribute('aria-label', 'M3');
    let whiteFill = screen.getByTestId('eval-bar-white-fill');
    expect(whiteFill.style.height).toBe('100%');

    // Black mate in 2 (-M2): 0% win rate
    rerender(
      <EvalBar
        evalWhite={makeEval('mate', -2, 15)}
        depth={15}
        isAnalyzing={false}
      />
    );

    label = screen.getByTestId('eval-bar-label');
    expect(label).toHaveTextContent('-M2');
    expect(label).toHaveAttribute('aria-label', '-M2');
    whiteFill = screen.getByTestId('eval-bar-white-fill');
    expect(whiteFill.style.height).toBe('0%');

    // Terminal checkmate (1-0)
    rerender(
      <EvalBar
        evalWhite={null}
        terminalState="checkmate"
        isAnalyzing={false}
      />
    );

    label = screen.getByTestId('eval-bar-label');
    expect(label).toHaveTextContent('1-0');
    expect(label).toHaveAttribute('aria-label', '1-0');
    whiteFill = screen.getByTestId('eval-bar-white-fill');
    expect(whiteFill.style.height).toBe('100%');
  });

  it('clamps extreme evaluations to ceiling values (clamped extremes)', () => {
    // Extreme positive +10000 cp (clamped to CP_CEILING: 97.5%)
    const { rerender } = render(
      <EvalBar
        evalWhite={makeEval('cp', 10000, 18)}
        depth={18}
        isAnalyzing={false}
      />
    );

    let whiteFill = screen.getByTestId('eval-bar-white-fill');
    expect(whiteFill.style.height).toBe('97.5%');

    // Extreme negative -10000 cp (clamped to -CP_CEILING: 2.5%)
    rerender(
      <EvalBar
        evalWhite={makeEval('cp', -10000, 18)}
        depth={18}
        isAnalyzing={false}
      />
    );

    whiteFill = screen.getByTestId('eval-bar-white-fill');
    expect(whiteFill.style.height).toBe('2.5%');
  });

  it('supports flipped board orientation (flipped board)', () => {
    render(
      <EvalBar
        evalWhite={makeEval('cp', 50, 14)}
        depth={14}
        isAnalyzing={false}
        flipped={true}
      />
    );

    const bar = screen.getByTestId('eval-bar');
    expect(bar).toBeInTheDocument();
    // Flipped orientation puts White at the top (flex-col instead of flex-col-reverse)
    const track = bar.querySelector('.absolute.inset-0');
    expect(track?.className).toContain('flex-col');
    expect(track?.className).not.toContain('flex-col-reverse');

    // Marker shows Black at bottom
    expect(bar).toHaveTextContent('▲ B');
  });

  it('shows analyzing state when eval is missing and isAnalyzing is true (missing eval)', () => {
    const { rerender } = render(
      <EvalBar
        evalWhite={null}
        isAnalyzing={true}
      />
    );

    let label = screen.getByTestId('eval-bar-label');
    expect(label).toHaveTextContent('analyzing…');
    expect(label).toHaveAttribute('aria-label', 'analyzing…');

    // When missing eval and not analyzing, shows '-'
    rerender(
      <EvalBar
        evalWhite={null}
        isAnalyzing={false}
      />
    );

    label = screen.getByTestId('eval-bar-label');
    expect(label).toHaveTextContent('-');
    expect(label).toHaveAttribute('aria-label', '-');
  });
});
