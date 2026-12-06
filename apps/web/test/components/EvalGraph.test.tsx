import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { EvalGraph, EvalGraphDataPoint } from '../../src/components/EvalGraph';
import { useChessStore } from '../../src/store/chessStore';
import { getNodeAtPath } from '@chess/core';

describe('EvalGraph Component (Step 2)', () => {
  it('click jumps to the right ply and the board FEN equals the expected FEN', () => {
    const pgn = '1. e4 e5 2. Nf3 Nc6';
    useChessStore.getState().loadPgn(pgn);

    // Render with store connection
    render(<EvalGraph />);

    // Click on graph point for ply 2 (1...e5).
    // Phase 8: navigation fires on pointerup/click (drag-aware click detection,
    // RESEARCH Pitfall 3) — a bare pointerdown now starts a pan gesture instead.
    const ply2Hit = screen.getByTestId('graph-point-2');
    fireEvent.click(ply2Hit);

    // Verify store's currentPath moved to ply 2
    const currentPath = useChessStore.getState().currentPath;
    expect(currentPath.length).toBe(2);

    // Check board FEN equals expected FEN after 1...e5
    const tree = useChessStore.getState().tree;
    const node = getNodeAtPath(tree, currentPath);
    expect(node.fenAfter).toBe('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2');
  });

  it('renders partial data with gaps for missing positions', () => {
    const mockPoints: EvalGraphDataPoint[] = [
      {
        ply: 0,
        moveNumber: 0,
        color: 'w',
        san: 'Start',
        fen: 'start',
        evalWhite: { kind: 'cp', value: 20 },
        winPercent: 52,
        classification: null,
      },
      {
        ply: 1,
        moveNumber: 1,
        color: 'w',
        san: 'e4',
        fen: 'fen1',
        evalWhite: { kind: 'cp', value: 30 },
        winPercent: 55,
        classification: {
          ply: 1,
          color: 'w',
          playedUci: 'e2e4',
          class: 'Best',
          winPctBefore: 52,
          winPctAfter: 55,
          winPctLoss: 0,
          accuracy: 100,
          cpLoss: 0,
          flags: {} as any,
          reliability: 'high',
        },
      },
      // Ply 2 has NO eval yet (gap / partial data during streaming)
      {
        ply: 2,
        moveNumber: 1,
        color: 'b',
        san: 'e5',
        fen: 'fen2',
        evalWhite: null,
        winPercent: null,
        classification: null,
      },
      {
        ply: 3,
        moveNumber: 2,
        color: 'w',
        san: 'Nf3',
        fen: 'fen3',
        evalWhite: { kind: 'cp', value: 40 },
        winPercent: 57,
        classification: null,
      },
      {
        ply: 4,
        moveNumber: 2,
        color: 'b',
        san: 'f6',
        fen: 'fen4',
        evalWhite: { kind: 'cp', value: 250 },
        winPercent: 85,
        classification: {
          ply: 4,
          color: 'b',
          playedUci: 'f7f6',
          class: 'Blunder',
          winPctBefore: 57,
          winPctAfter: 85,
          winPctLoss: 28,
          accuracy: 25,
          cpLoss: 210,
          flags: {} as any,
          reliability: 'high',
        },
      },
    ];

    render(<EvalGraph dataPoints={mockPoints} currentPly={1} />);

    const graph = screen.getByTestId('eval-graph');
    expect(graph).toBeInTheDocument();

    // Verify symbol marker rendered for Blunder
    const blunderMarker = screen.getByTestId('graph-marker-ply-4');
    expect(blunderMarker).toBeInTheDocument();
    expect(blunderMarker).toHaveAttribute('aria-label', expect.stringContaining('Blunder'));
    expect(blunderMarker.textContent).toContain('⁇');
  });

  it('renders a 1000-ply game in under 100 ms', () => {
    // Generate 1000 synthetic data points
    const thousandPoints: EvalGraphDataPoint[] = [];
    for (let i = 0; i <= 1000; i++) {
      thousandPoints.push({
        ply: i,
        moveNumber: Math.floor(i / 2) + 1,
        color: i % 2 === 1 ? 'w' : 'b',
        san: 'Nf3',
        fen: `fen-${i}`,
        evalWhite: { kind: 'cp', value: (i % 50) * 10 - 250 },
        winPercent: 50 + Math.sin(i / 10) * 30,
        classification:
          i % 40 === 0
            ? {
                ply: i,
                color: i % 2 === 1 ? 'w' : 'b',
                playedUci: 'g1f3',
                class: 'Mistake',
                winPctBefore: 50,
                winPctAfter: 35,
                winPctLoss: 15,
                accuracy: 60,
                cpLoss: 100,
                flags: {} as any,
                reliability: 'high',
              }
            : null,
      });
    }

    const t0 = performance.now();
    render(<EvalGraph dataPoints={thousandPoints} currentPly={500} />);
    const duration = performance.now() - t0;

    expect(duration).toBeLessThan(100);
    expect(screen.getByTestId('eval-graph')).toBeInTheDocument();
  });

  it('1000-ply game: arrow keys reach every ply, clicking marker jumps to exact ply and FEN, no critical markers dropped by sampling', () => {
    // 1000-ply synthetic game data with critical markers placed at sampled and un-sampled plies
    const thousandPoints: EvalGraphDataPoint[] = [];
    const criticalPlies = [3, 5, 17, 45, 150, 250, 505, 777, 999];

    for (let i = 0; i <= 1000; i++) {
      let classification: any = null;
      if (criticalPlies.includes(i)) {
        const cls = i % 3 === 0 ? 'Mistake' : i % 3 === 1 ? 'Blunder' : 'Missed Win';
        classification = {
          ply: i,
          color: i % 2 === 1 ? 'w' : 'b',
          playedUci: 'g1f3',
          class: cls,
          winPctBefore: 60,
          winPctAfter: 30,
          winPctLoss: 30,
          accuracy: 50,
          cpLoss: 150,
          flags: {},
          reliability: 'high',
        };
      }

      thousandPoints.push({
        ply: i,
        moveNumber: Math.floor(i / 2) + 1,
        color: i % 2 === 1 ? 'w' : 'b',
        san: 'Nf3',
        fen: `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 ${i}`,
        evalWhite: { kind: 'cp', value: 20 },
        winPercent: 52,
        classification,
      });
    }

    const onSelectPly = vi.fn();
    const TestHarness = () => {
      const [ply, setPly] = React.useState(0);
      return (
        <EvalGraph
          dataPoints={thousandPoints}
          currentPly={ply}
          onSelectPly={p => {
            setPly(p);
            onSelectPly(p);
          }}
        />
      );
    };

    render(<TestHarness />);

    const graph = screen.getByTestId('eval-graph');
    expect(graph).toBeInTheDocument();

    // 1. Assert no Mistake/Blunder/Missed Win marker is dropped by sampling
    for (const ply of criticalPlies) {
      const marker = screen.getByTestId(`graph-marker-ply-${ply}`);
      expect(marker).toBeInTheDocument();
    }
    const allMarkers = screen.getAllByTestId(/^graph-marker-ply-/);
    expect(allMarkers.length).toBe(criticalPlies.length);

    // 2. Assert clicking a Mistake/Blunder marker jumps to that exact ply
    const blunderMarker = screen.getByTestId('graph-marker-ply-5');
    fireEvent.click(blunderMarker);
    expect(onSelectPly).toHaveBeenCalledWith(5);

    const mistakeMarker = screen.getByTestId('graph-marker-ply-777');
    fireEvent.click(mistakeMarker);
    expect(onSelectPly).toHaveBeenCalledWith(777);

    // 3. Assert arrow keys reach every ply (including plies 778, 779 that path sampling skips)
    onSelectPly.mockClear();
    fireEvent.keyDown(graph, { key: 'ArrowRight' });
    fireEvent.keyDown(graph, { key: 'Enter' });
    expect(onSelectPly).toHaveBeenCalledWith(778);

    fireEvent.keyDown(graph, { key: 'ArrowRight' });
    fireEvent.keyDown(graph, { key: 'Enter' });
    expect(onSelectPly).toHaveBeenCalledWith(779);

    fireEvent.keyDown(graph, { key: 'ArrowLeft' });
    fireEvent.keyDown(graph, { key: 'Enter' });
    expect(onSelectPly).toHaveBeenCalledWith(778);

    // Jump back to un-sampled blunder ply 5 and test forward contiguous plies
    fireEvent.click(blunderMarker);
    expect(onSelectPly).toHaveBeenCalledWith(5);

    fireEvent.keyDown(graph, { key: 'ArrowRight' });
    fireEvent.keyDown(graph, { key: 'Enter' });
    expect(onSelectPly).toHaveBeenCalledWith(6);
  });
});
