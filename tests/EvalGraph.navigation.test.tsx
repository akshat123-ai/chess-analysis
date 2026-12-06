import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { EvalGraph } from '../apps/web/src/components/EvalGraph';

// Wave 0 stubs for EvalGraph click navigation (R6-03)
// Following Phase 7 Plan 00 pattern: it.skip() for Wave 0 stubs

describe('EvalGraph click navigation', () => {
  const mockPoints = [
    {
      ply: 0,
      moveNumber: 0,
      color: 'w' as const,
      san: 'Start',
      fen: 'start',
      evalWhite: { kind: 'cp' as const, value: 20 },
      winPercent: 52,
      classification: null,
    },
    {
      ply: 1,
      moveNumber: 1,
      color: 'w' as const,
      san: 'e4',
      fen: 'fen1',
      evalWhite: { kind: 'cp' as const, value: 30 },
      winPercent: 55,
      classification: null,
    },
    {
      ply: 2,
      moveNumber: 1,
      color: 'b' as const,
      san: 'e5',
      fen: 'fen2',
      evalWhite: { kind: 'cp' as const, value: 25 },
      winPercent: 53,
      classification: null,
    },
  ];

  it.skip('Analysis mode: click calls goToPath + scrolls MoveList', () => {
    // R6-03, D-06: Analysis mode click calls goToPath and scrolls MoveList
    // Expected: onSelectPly prop called, or store.goToPath invoked
    // MoveList row for target ply scrolls into view ({ block: 'nearest' })
  });

  it.skip('Review mode: click calls goToPath + updates currentPly + pauses autoPlay', () => {
    // R6-03, D-07: Review mode click updates goToPath AND reviewMode.currentPly
    // Expected: store.setReviewMode({ autoPlay: { active: false } }) called if autoPlay active
    // reviewMode.currentPly updated to clicked ply
  });

  it.skip('Play mode: click navigation disabled, aria-disabled=true', () => {
    // R6-03, D-08: Play mode (playMode.active === true) disables click navigation
    // Expected: Click on graph is no-op; graph has aria-disabled="true", cursor-not-allowed
    // Tooltip still works on hover
  });

  it.skip('keyboard ArrowLeft/Right/Enter navigates points', () => {
    // R6-03: Keyboard navigation via ArrowLeft/Right/Enter on focused graph
    // Expected: ArrowLeft/Right moves focusedIndex; Enter calls onSelectPly with current point
    // Focus ring visible on focused point (var(--focus-ring))
  });
});