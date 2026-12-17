import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EngineControls } from '../../src/components/EngineControls';
import { useChessStore } from '../../src/store/chessStore';

describe('EngineControls Component (Step 7)', () => {
  beforeEach(() => {
    useChessStore.setState({
      analysisStatus: 'idle',
      analysisProgress: { current: 0, total: 20 },
      failedPositionsCount: 0,
      error: null,
      engineSource: 'server',
      deepPassDepth: 18,
      liveWasm: null,
    });
  });

  it('renders status line in queued state (queued)', () => {
    render(<EngineControls statusOverride="queued" />);
    const statusLine = screen.getByTestId('engine-status-line');
    expect(statusLine).toHaveTextContent('queued');
  });

  it('renders status line in quick pass state (quick pass x/y)', () => {
    render(
      <EngineControls
        statusOverride="quick pass"
        progressOverride={{ current: 5, total: 20 }}
      />
    );
    const statusLine = screen.getByTestId('engine-status-line');
    expect(statusLine).toHaveTextContent('quick pass 5/20');
  });

  it('renders status line in deep pass state (deep pass x/y)', () => {
    render(
      <EngineControls
        statusOverride="deep pass"
        progressOverride={{ current: 14, total: 20 }}
      />
    );
    const statusLine = screen.getByTestId('engine-status-line');
    expect(statusLine).toHaveTextContent('deep pass 14/20');
  });

  it('renders status line in done state (done)', () => {
    render(<EngineControls statusOverride="done" />);
    const statusLine = screen.getByTestId('engine-status-line');
    expect(statusLine).toHaveTextContent('done');
  });

  it('renders status line showing failed positions count (N positions failed)', () => {
    render(
      <EngineControls
        statusOverride="done"
        failedCountOverride={3}
      />
    );
    const statusLine = screen.getByTestId('engine-status-line');
    expect(statusLine).toHaveTextContent('done (3 positions failed)');
  });

  it('shows fallback notice when server is busy or unreachable', () => {
    render(
      <EngineControls
        errorOverride="SERVER_BUSY: Server is overloaded"
      />
    );

    const fallback = screen.getByTestId('server-fallback-notice');
    expect(fallback).toBeInTheDocument();
    expect(screen.getByTestId('fallback-live-analysis-btn')).toBeInTheDocument();
  });

  it('toggles engine source between server and WASM', () => {
    render(<EngineControls />);

    const serverBtn = screen.getByTestId('engine-source-server');
    const wasmBtn = screen.getByTestId('engine-source-wasm');

    expect(useChessStore.getState().engineSource).toBe('server');

    fireEvent.click(wasmBtn);
    expect(useChessStore.getState().engineSource).toBe('wasm');

    fireEvent.click(serverBtn);
    expect(useChessStore.getState().engineSource).toBe('server');
  });

  it('controls depth for the deep pass within server allowed range', () => {
    render(<EngineControls />);

    const depthInput = screen.getByTestId('deep-depth-input');
    expect(depthInput).toHaveValue(18);
    expect(screen.getByText('(allowed: 10 - 30)')).toBeInTheDocument();

    fireEvent.change(depthInput, { target: { value: '22' } });
    expect(useChessStore.getState().deepPassDepth).toBe(22);
  });

  it('updates live WASM analysis depth over time (WASM live analysis updates depth over time)', async () => {
    // Simulate live WASM running and updating depth over time
    useChessStore.setState({
      liveWasm: {
        isRunning: true,
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: 4,
        eval: { kind: 'cp', value: 35, depth: 4, pv: ['g1f3'], multipv: 1 },
        pv: ['g1f3'],
        pvSan: ['Nf3'],
      },
    });

    const { rerender } = render(<EngineControls />);

    expect(screen.getByTestId('live-wasm-depth')).toHaveTextContent('Depth 4');
    expect(screen.getByTestId('live-wasm-eval')).toHaveTextContent('+0.35');
    expect(screen.getByTestId('live-wasm-pv')).toHaveTextContent('Nf3');

    // Simulate depth advancing to 8
    useChessStore.setState({
      liveWasm: {
        isRunning: true,
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        depth: 8,
        eval: { kind: 'cp', value: 45, depth: 8, pv: ['g1f3', 'd7d5'], multipv: 1 },
        pv: ['g1f3', 'd7d5'],
        pvSan: ['Nf3', 'd5'],
      },
    });

    rerender(<EngineControls />);
    expect(screen.getByTestId('live-wasm-depth')).toHaveTextContent('Depth 8');
    expect(screen.getByTestId('live-wasm-pv')).toHaveTextContent('Nf3 d5');
  });
});
