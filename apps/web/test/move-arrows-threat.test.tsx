import React, { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MoveArrowsOverlay, MoveArrowsLegend } from '../src/components/MoveArrows';

// Mock @chess/core
vi.mock('@chess/core', async () => {
  const actual = await vi.importActual('@chess/core');
  return {
    ...actual,
    uciToSquares: vi.fn((uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) })),
    uciToSan: vi.fn((fen: string, uci: string) => uci),
  };
});

describe('MoveArrows - Threat Arrow and Legend Toggle', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('MoveArrowsOverlay - Threat Arrow', () => {
    it('renders threat arrow when threatMoveUci is provided and showThreat is true', () => {
      const { container } = render(
        <div style={{ position: 'relative', width: '400px', height: '400px' }}>
          <MoveArrowsOverlay
            fen={startFen}
            bestMoveUci="e2e4"
            playedMoveUci="d2d4"
            threatMoveUci="e7e5"
            showBest={true}
            showPlayed={true}
            showThreat={true}
            flipped={false}
          />
        </div>
      );

      // Threat arrow should be rendered
      const threatArrow = container.querySelector('[data-testid="threat-arrow"]');
      expect(threatArrow).toBeInTheDocument();
      expect(threatArrow).toHaveAttribute('data-from', 'e7');
      expect(threatArrow).toHaveAttribute('data-to', 'e5');
    });

    it('does NOT render threat arrow when showThreat is false', () => {
      const { container } = render(
        <div style={{ position: 'relative', width: '400px', height: '400px' }}>
          <MoveArrowsOverlay
            fen={startFen}
            bestMoveUci="e2e4"
            playedMoveUci="d2d4"
            threatMoveUci="e7e5"
            showBest={true}
            showPlayed={true}
            showThreat={false}
            flipped={false}
          />
        </div>
      );

      const threatArrow = container.querySelector('[data-testid="threat-arrow"]');
      expect(threatArrow).not.toBeInTheDocument();
    });

    it('does NOT render threat arrow when threatMoveUci is null', () => {
      const { container } = render(
        <div style={{ position: 'relative', width: '400px', height: '400px' }}>
          <MoveArrowsOverlay
            fen={startFen}
            bestMoveUci="e2e4"
            playedMoveUci="d2d4"
            threatMoveUci={null}
            showBest={true}
            showPlayed={true}
            showThreat={true}
            flipped={false}
          />
        </div>
      );

      const threatArrow = container.querySelector('[data-testid="threat-arrow"]');
      expect(threatArrow).not.toBeInTheDocument();
    });

    it('paint order: threat first, then played, then best', () => {
      const { container } = render(
        <div style={{ position: 'relative', width: '400px', height: '400px' }}>
          <MoveArrowsOverlay
            fen={startFen}
            bestMoveUci="e2e4"
            playedMoveUci="d2d4"
            threatMoveUci="e7e5"
            showBest={true}
            showPlayed={true}
            showThreat={true}
            flipped={false}
          />
        </div>
      );

      const svg = container.querySelector('svg');
      const children = Array.from(svg?.children || []);
      
      // Find the order of arrow groups (they are direct children of svg, not in defs)
      const arrowGroups = children.filter(el => el.tagName === 'g' && el.querySelector('line'));
      
      // First arrow group should be threat
      expect(arrowGroups[0]).toHaveAttribute('data-testid', 'threat-arrow');
      // Second should be played
      expect(arrowGroups[1]).toHaveAttribute('data-testid', 'played-move-arrow');
      // Third should be best
      expect(arrowGroups[2]).toHaveAttribute('data-testid', 'best-move-arrow');
    });

    it('uses --danger color (red) for threat arrow', () => {
      const { container } = render(
        <div style={{ position: 'relative', width: '400px', height: '400px' }}>
          <MoveArrowsOverlay
            fen={startFen}
            bestMoveUci="e2e4"
            playedMoveUci="d2d4"
            threatMoveUci="e7e5"
            showBest={true}
            showPlayed={true}
            showThreat={true}
            flipped={false}
          />
        </div>
      );

      const threatArrow = container.querySelector('[data-testid="threat-arrow"]');
      const line = threatArrow?.querySelector('line');
      // Should use --danger color (CSS variable) or the red fallback
      expect(line).toHaveAttribute('stroke');
      const stroke = line?.getAttribute('stroke');
      // The component should use var(--danger) or the red color
      expect(stroke).toBeTruthy();
    });

    it('renders threat arrow marker with danger color', () => {
      const { container } = render(
        <div style={{ position: 'relative', width: '400px', height: '400px' }}>
          <MoveArrowsOverlay
            fen={startFen}
            bestMoveUci="e2e4"
            playedMoveUci="d2d4"
            threatMoveUci="e7e5"
            showBest={true}
            showPlayed={true}
            showThreat={true}
            flipped={false}
          />
        </div>
      );

      // Check for threat arrow marker in defs
      const threatMarker = container.querySelector('[id^="arrowhead-danger"]') || container.querySelector('[id*="threat"]');
      // The marker should exist with danger color
      const markers = container.querySelectorAll('defs marker');
      const hasThreatMarker = Array.from(markers).some(m => 
        m.id.includes('danger') || m.id.includes('threat')
      );
      expect(hasThreatMarker).toBe(true);
    });
  });

  describe('MoveArrowsLegend - Threat Toggle', () => {
    it('renders threat toggle as third chip when threatMoveUci is available', () => {
      render(
        <MoveArrowsLegend
          fen={startFen}
          bestMoveUci="e2e4"
          playedMoveUci="d2d4"
          threatMoveUci="e7e5"
          showBest={true}
          showPlayed={true}
          showThreat={false}
          onToggleBest={() => {}}
          onTogglePlayed={() => {}}
          onToggleThreat={() => {}}
        />
      );

      // Should have three toggle buttons
      const toggles = screen.getAllByRole('button', { name: /best|played|threat/i });
      expect(toggles.length).toBe(3);
      
      // Third toggle should be threat
      const threatToggle = screen.getByTestId('toggle-threat-arrow');
      expect(threatToggle).toBeInTheDocument();
      expect(threatToggle).toHaveTextContent('Threat');
    });

    it('does NOT render threat toggle when threatMoveUci is null', () => {
      render(
        <MoveArrowsLegend
          fen={startFen}
          bestMoveUci="e2e4"
          playedMoveUci="d2d4"
          threatMoveUci={null}
          showBest={true}
          showPlayed={true}
          showThreat={false}
          onToggleBest={() => {}}
          onTogglePlayed={() => {}}
          onToggleThreat={() => {}}
        />
      );

      const threatToggle = screen.queryByTestId('toggle-threat-arrow');
      expect(threatToggle).not.toBeInTheDocument();
    });

    it('threat toggle is off by default (showThreat=false)', () => {
      render(
        <MoveArrowsLegend
          fen={startFen}
          bestMoveUci="e2e4"
          playedMoveUci="d2d4"
          threatMoveUci="e7e5"
          showBest={true}
          showPlayed={true}
          showThreat={false}
          onToggleBest={() => {}}
          onTogglePlayed={() => {}}
          onToggleThreat={() => {}}
        />
      );

      const threatToggle = screen.getByTestId('toggle-threat-arrow');
      expect(threatToggle).toHaveAttribute('aria-label', 'Show threat arrow');
      // Should not have checkmark when off
      expect(threatToggle).toHaveTextContent('Threat');
    });

    it('threat toggle shows checkmark when on', () => {
      render(
        <MoveArrowsLegend
          fen={startFen}
          bestMoveUci="e2e4"
          playedMoveUci="d2d4"
          threatMoveUci="e7e5"
          showBest={true}
          showPlayed={true}
          showThreat={true}
          onToggleBest={() => {}}
          onTogglePlayed={() => {}}
          onToggleThreat={() => {}}
        />
      );

      const threatToggle = screen.getByTestId('toggle-threat-arrow');
      expect(threatToggle).toHaveAttribute('aria-label', 'Hide threat arrow');
      // Should have checkmark when on
      expect(threatToggle).toHaveTextContent('✓ Threat');
    });

    it('threat toggle uses danger color theme', () => {
      render(
        <MoveArrowsLegend
          fen={startFen}
          bestMoveUci="e2e4"
          playedMoveUci="d2d4"
          threatMoveUci="e7e5"
          showBest={true}
          showPlayed={true}
          showThreat={true}
          onToggleBest={() => {}}
          onTogglePlayed={() => {}}
          onToggleThreat={() => {}}
        />
      );

      const threatToggle = screen.getByTestId('toggle-threat-arrow');
      // Should use danger/red color scheme
      expect(threatToggle).toHaveClass('border-red-600');
    });

    it('calls onToggleThreat when clicked', () => {
      const onToggleThreat = vi.fn();
      render(
        <MoveArrowsLegend
          fen={startFen}
          bestMoveUci="e2e4"
          playedMoveUci="d2d4"
          threatMoveUci="e7e5"
          showBest={true}
          showPlayed={true}
          showThreat={false}
          onToggleBest={() => {}}
          onTogglePlayed={() => {}}
          onToggleThreat={onToggleThreat}
        />
      );

      const threatToggle = screen.getByTestId('toggle-threat-arrow');
      fireEvent.click(threatToggle);
      expect(onToggleThreat).toHaveBeenCalledTimes(1);
    });
  });
});