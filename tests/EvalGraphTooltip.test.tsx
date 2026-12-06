import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { EvalGraphTooltip } from '../apps/web/src/components/EvalGraphTooltip';
import { MoveClassification, CoachOutput } from '@chess/core';

// Wave 0 stubs for EvalGraphTooltip content (R7-01, R7-02)
// Following Phase 7 Plan 00 pattern: it.skip() for Wave 0 stubs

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

  const formatEvalLabel = (eval: any) => eval?.kind === 'cp' ? `${eval.value > 0 ? '+' : ''}${eval.value / 100}` : `M${eval.value}`;

  it.skip('tooltip shows SAN, eval (cp/mate), win% on hover', () => {
    // R7-01: Tooltip always shows move SAN, White-perspective eval, win%
    // Expected: Row 1: "6. Nf3" (move number + SAN); Row 2: "+0.35 · 56% win chance"
    // evalWhite.kind === 'mate' renders as "M3" / "-M2"
  });

  it.skip('classification badge + glyph + swing when classification exists', () => {
    // R7-02, D-11: Conditional row 3 when classification data exists
    // Expected: Classification badge with glyph (CLASS_SYMBOLS) + class name
    // Color = var(--class-<class>); swing shows "−3.1% win chance · 42 cp"
    // Mistake → '?', Blunder → '⁇', Missed Win → '✕'
  });

  it.skip('best move row when bestUci exists', () => {
    // R7-02, D-11: Conditional row 4 when bestUci available
    // Expected: "Best Nf3" (SAN when derivable, UCI fallback)
    // Text color: var(--primary); label "Best" in var(--text-muted)
  });

  it.skip('coach summary + refutation + motif when getCoachAdvice non-null', () => {
    // R7-02, D-11: Conditional row 5 when coachAdvice returns CoachOutput
    // Expected: advice.text in var(--text-secondary), proportional font, line-clamp: 3
    // refutation in 11px mono; "Motif: <motif>" at 11px opacity-60
    // getCoachAdvice returns null for Best/Excellent/Good — that is correct
  });

  it.skip('conditional rows 3–5 render only when data exists', () => {
    // R7-02, D-11: Rows 3, 4, 5 are conditional
    // Row 3: only when classification !== null
    // Row 4: only when bestUci exists and non-empty
    // Row 5: only when coachAdvice !== null
    // No empty rows rendered when data absent
  });
});