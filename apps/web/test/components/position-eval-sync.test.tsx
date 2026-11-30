import React from 'react';
import { render, screen, cleanup, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ChessPosition } from '@chess/core';
import { useChessStore } from '../../src/store/chessStore';
import { LinesPanel } from '../../src/components/LinesPanel';
import { EvalBar } from '../../src/components/EvalBar';
import { ChessBoard } from '../../src/components/ChessBoard';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const e4Fen = ChessPosition.fromFen(START_FEN).applyMove('e2e4').position.fenStr;

function mainlineResult(fen: string, pv: string[]) {
  return {
    fen,
    depth: 20,
    evaluation: { kind: 'cp' as const, value: 500, depth: 20, pv, multipv: 1 },
    variations: [
      {
        multipv: 1,
        depth: 20,
        score: { kind: 'cp' as const, value: 500 },
        pv,
      },
    ],
  };
}

describe('position-scoped evaluation sync', () => {
  beforeEach(() => {
    useChessStore.getState().loadPgn('1. e4 e5 2. Nf3 Nc6 *');
    useChessStore.getState().goToPath([]);
  });

  afterEach(() => {
    cleanup();
    useChessStore.setState({ liveWasm: null });
  });

  it('never leaks a mainline PV into a same-ply branch (LinesPanel + ChessBoard)', () => {
    // Mainline ply 1 (after 1.e4) is analysed with a very specific PV.
    useChessStore.setState({
      evaluationsByFen: {},
      evaluationsByPly: {
        1: mainlineResult(e4Fen, ['a7a6']),
      },
      multipv: 3,
      liveWasm: null,
    });

    // Play a different first move, creating a branch at the same ply depth.
    act(() => {
      useChessStore.getState().makeMove('d2d4');
    });

    const state = useChessStore.getState();
    expect(state.currentPath).toEqual([1]);
    expect(state.previewFen).toBeNull();

    // LinesPanel must not show the mainline variation's PV.
    render(<LinesPanel />);
    expect(screen.queryByTestId('candidate-line-1')).toBeNull();
    expect(screen.queryByTestId('pv-move-1-0')).toBeNull();

    // ChessBoard must not draw the mainline best-move arrow on the branch.
    render(<ChessBoard />);
    expect(screen.getByTestId('chessboard')).toBeInTheDocument();
    expect(screen.queryByTestId('best-move-arrow')).toBeNull();
  });

  it('still shows analysis for the genuine mainline position', () => {
    useChessStore.setState({
      evaluationsByFen: {},
      evaluationsByPly: {
        1: mainlineResult(e4Fen, ['a7a6']),
      },
      multipv: 3,
      liveWasm: null,
    });

    act(() => {
      useChessStore.getState().goToPath([0]);
    });

    render(<LinesPanel />);
    expect(screen.getByTestId('candidate-line-1')).toBeInTheDocument();
    expect(screen.getByTestId('pv-move-1-0')).toHaveTextContent('a6');

    render(<ChessBoard />);
    expect(screen.getByTestId('best-move-arrow')).toHaveAttribute('data-from', 'a7');
    expect(screen.getByTestId('best-move-arrow')).toHaveAttribute('data-to', 'a6');
  });

  it('suppresses a live WASM PV tagged with a different FEN (LinesPanel + EvalBar)', () => {
    // Move first so the position-change subscriber is not what clears the PV:
    // this isolates the component-level FEN gate.
    act(() => {
      useChessStore.getState().goToPath([0]);
    });

    useChessStore.setState({
      evaluationsByFen: {},
      evaluationsByPly: {},
      liveWasm: {
        isRunning: true,
        // Stale: this belongs to the position two plies earlier.
        fen: START_FEN,
        depth: 22,
        eval: { kind: 'cp', value: 999, depth: 22, pv: ['d7d5'], multipv: 1 },
        pv: ['d7d5'],
        pvSan: ['d5'],
        runId: 1,
      },
    });

    const { rerender } = render(
      <>
        <LinesPanel />
        <EvalBar />
      </>
    );

    expect(screen.queryByTestId('candidate-line-1')).toBeNull();
    expect(screen.queryByTestId('pv-move-1-0')).toBeNull();
    expect(screen.getByTestId('eval-bar-label')).toHaveTextContent('-');

    // Re-tag the results with the current position: they become displayable.
    act(() => {
      const live = useChessStore.getState().liveWasm!;
      useChessStore.setState({ liveWasm: { ...live, fen: e4Fen } });
    });

    rerender(
      <>
        <LinesPanel />
        <EvalBar />
      </>
    );

    expect(screen.getByTestId('candidate-line-1')).toBeInTheDocument();
    expect(screen.getByTestId('pv-move-1-0')).toHaveTextContent('d5');
    expect(screen.getByTestId('eval-bar-label')).toHaveTextContent('+9.99');
  });
});
