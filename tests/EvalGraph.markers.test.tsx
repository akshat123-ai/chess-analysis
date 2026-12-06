import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { EvalGraph } from '../apps/web/src/components/EvalGraph';

// Wave 0 stubs for EvalGraph markers + declutter (R6-04)
// Following Phase 7 Plan 00 pattern: it.skip() for Wave 0 stubs

describe('EvalGraph markers + declutter', () => {
  const mockPointsWithMarkers = [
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
      ply: 10,
      moveNumber: 5,
      color: 'w' as const,
      san: 'Nf3',
      fen: 'fen10',
      evalWhite: { kind: 'cp' as const, value: 150 },
      winPercent: 70,
      classification: {
        ply: 10,
        color: 'w' as const,
        playedUci: 'g1f3',
        class: 'Mistake' as const,
        winPctBefore: 52,
        winPctAfter: 35,
        winPctLoss: 17,
        accuracy: 60,
        cpLoss: 100,
        flags: {},
        reliability: 'high' as const,
      },
    },
    {
      ply: 20,
      moveNumber: 10,
      color: 'b' as const,
      san: 'Qh4',
      fen: 'fen20',
      evalWhite: { kind: 'cp' as const, value: -200 },
      winPercent: 30,
      classification: {
        ply: 20,
        color: 'b' as const,
        playedUci: 'd8h4',
        class: 'Blunder' as const,
        winPctBefore: 55,
        winPctAfter: 80,
        winPctLoss: 25,
        accuracy: 25,
        cpLoss: 250,
        flags: {},
        reliability: 'high' as const,
      },
    },
    {
      ply: 30,
      moveNumber: 15,
      color: 'w' as const,
      san: 'Bxf7',
      fen: 'fen30',
      evalWhite: { kind: 'cp' as const, value: 300 },
      winPercent: 85,
      classification: {
        ply: 30,
        color: 'w' as const,
        playedUci: 'c4f7',
        class: 'Missed Win' as const,
        winPctBefore: 85,
        winPctAfter: 55,
        winPctLoss: 30,
        accuracy: 40,
        cpLoss: 180,
        flags: {},
        reliability: 'high' as const,
      },
    },
  ];

  it.skip('critical markers (Mistake/Blunder/MissedWin) render at all zoom levels', () => {
    // R6-04, D-12: Critical markers in transform-tracked layer with r=8 hit targets
    // Expected: All three marker types render at 0.5x, 1x, 2x, 4x zoom
    // Markers use var(--class-mistake), var(--class-blunder), var(--class-missed-win) for fill
    // Marker ring uses var(--graph-marker-ring); glyph uses var(--accent-fg)
  });

  it.skip('markers have ≥8px hit target (r=8 in data coords inside transform layer)', () => {
    // R6-04, D-12: Marker circles have r=8 in data coordinates
    // Expected: Clickable at all zoom levels 0.5x–4x; CSS transform scales hit area correctly
  });

  it.skip('glyph labels hidden when adjacent markers <14px screen distance', () => {
    // R6-04, D-13: Decluttering hides glyph labels (not dots) when screen-space distance < 14px
    // Expected: At low zoom with dense markers, dots visible, labels hidden
    // declutterMarkers utility measures projected screenX, not dataX
  });

  it.skip('dots never hidden, only labels', () => {
    // R6-04, D-13: Decluttering never hides marker circles, only glyph text
    // Expected: All critical markers render circles regardless of density
  });
});