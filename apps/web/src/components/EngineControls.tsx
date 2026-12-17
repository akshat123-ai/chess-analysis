import React, { useState, useEffect } from 'react';
import { useChessStore } from '../store/chessStore';
import { formatEvalLabel } from '@chess/core';

export interface EngineControlsProps {
  statusOverride?: string;
  progressOverride?: { current: number; total: number; pass?: string };
  failedCountOverride?: number;
  errorOverride?: string | null;
  onStartAnalysis?: () => void;
  onCancelAnalysis?: () => void;
  onStartLiveWasm?: () => void;
  onStopLiveWasm?: () => void;
}

export const EngineControls = React.memo<EngineControlsProps>(({
  statusOverride,
  progressOverride,
  failedCountOverride,
  errorOverride,
  onStartAnalysis,
  onCancelAnalysis,
  onStartLiveWasm,
  onStopLiveWasm,
}) => {
  const storeIsAnalyzing = useChessStore(s => s.isAnalyzing);
  const storeAnalysisStatus = useChessStore(s => s.analysisStatus);
  const storeProgress = useChessStore(s => s.analysisProgress);
  const storeFailedCount = useChessStore(s => s.failedPositionsCount);
  const storeError = useChessStore(s => s.error);
  const storeMultipv = useChessStore(s => s.multipv);
  const storeSetMultiPV = useChessStore(s => s.setMultiPV);
  const storeEngineSource = useChessStore(s => s.engineSource);
  const storeSetEngineSource = useChessStore(s => s.setEngineSource);
  const storeDeepPassDepth = useChessStore(s => s.deepPassDepth);
  const storeSetDeepPassDepth = useChessStore(s => s.setDeepPassDepth);
  const storeStartServerAnalysis = useChessStore(s => s.startServerAnalysis);
  const storeCancelServerAnalysis = useChessStore(s => s.cancelServerAnalysis);
  const storeLiveWasm = useChessStore(s => s.liveWasm);
  const storeStartLiveWasm = useChessStore(s => s.startLiveWasm);
  const storeStopLiveWasm = useChessStore(s => s.stopLiveWasm);
  const storeAutoLiveEval = useChessStore(s => s.autoLiveEval);
  const storeSetAutoLiveEval = useChessStore(s => s.setAutoLiveEval);

  const status = statusOverride !== undefined ? statusOverride : storeAnalysisStatus;
  const progress = progressOverride !== undefined ? progressOverride : storeProgress;
  const failedCount =
    failedCountOverride !== undefined ? failedCountOverride : storeFailedCount;
  const error = errorOverride !== undefined ? errorOverride : storeError;

  const isAnalyzing = status === 'queued' || status === 'quick pass' || status === 'deep pass' || storeIsAnalyzing;
  const isLiveWasmRunning = Boolean(storeLiveWasm?.isRunning);

  // Format Status Line
  let statusLineText = 'Idle';
  if (status === 'queued') {
    statusLineText = 'queued';
  } else if (status === 'quick pass') {
    statusLineText = `quick pass ${progress.current}/${progress.total}`;
  } else if (status === 'deep pass') {
    statusLineText = `deep pass ${progress.current}/${progress.total}`;
  } else if (status === 'done') {
    statusLineText = 'done';
  } else if (status === 'failed') {
    statusLineText = 'failed';
  } else if (status === 'cancelled') {
    statusLineText = 'cancelled';
  }

  if (failedCount > 0 && (status === 'done' || status === 'quick pass' || status === 'deep pass')) {
    statusLineText += ` (${failedCount} positions failed)`;
  }

  const handleStart = () => {
    if (onStartAnalysis) onStartAnalysis();
    else storeStartServerAnalysis();
  };

  const handleCancel = () => {
    if (onCancelAnalysis) onCancelAnalysis();
    else storeCancelServerAnalysis();
  };

  const handleStartWasm = () => {
    if (onStartLiveWasm) onStartLiveWasm();
    else storeStartLiveWasm();
  };

  const handleStopWasm = () => {
    if (onStopLiveWasm) onStopLiveWasm();
    else storeStopLiveWasm();
  };

  const isServerBusyOrUnreachable = Boolean(
    error && (error.includes('SERVER_BUSY') || error.includes('Failed to fetch') || error.includes('Network Error'))
  );

  return (
    <div
      data-testid="engine-controls"
      role="region"
      aria-label="Engine Analysis Controls"
      className="bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg p-4 text-[var(--text-primary)] shadow-md flex flex-col gap-4"
    >
      <div className="flex justify-between items-center border-b border-[var(--surface-border)] pb-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          Engine Controls & Live Analysis
        </h2>

        {/* Engine Source Toggle (Server Native / Browser WASM) */}
        <div
          data-testid="engine-source-toggle"
          role="radiogroup"
          aria-label="Engine analysis source"
          className="flex bg-[var(--surface-2)] p-0.5 rounded border border-[var(--surface-border)] text-xs"
        >
          <button
            data-testid="engine-source-server"
            role="radio"
            aria-checked={storeEngineSource === 'server'}
            aria-label="Server Native Engine"
            onClick={() => storeSetEngineSource('server')}
            className={`px-2.5 py-1 rounded font-medium transition ${
              storeEngineSource === 'server'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Server Native
          </button>
          <button
            data-testid="engine-source-wasm"
            role="radio"
            aria-checked={storeEngineSource === 'wasm'}
            aria-label="Browser WASM Engine"
            onClick={() => storeSetEngineSource('wasm')}
            className={`px-2.5 py-1 rounded font-medium transition ${
              storeEngineSource === 'wasm'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Browser WASM
          </button>
        </div>
      </div>

      {/* Fallback Notice when server is unreachable or busy */}
      {isServerBusyOrUnreachable && (
        <div
          data-testid="server-fallback-notice"
          className="bg-amber-500/10 border border-amber-500/30 rounded p-3 text-xs text-amber-700 dark:text-amber-300 flex flex-col gap-2"
        >
          <div className="font-semibold flex items-center gap-1.5 text-amber-600 dark:text-amber-300">
            <span>⚠️</span> Server is currently busy or unreachable.
          </div>
          <div>
            You can analyze positions directly in your browser with the local WebAssembly Stockfish engine.
          </div>
          <div>
            <button
              data-testid="fallback-live-analysis-btn"
              aria-label="Start live browser analysis as fallback"
              onClick={handleStartWasm}
              disabled={isLiveWasmRunning}
              className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-bold px-3 py-1 rounded transition text-xs disabled:opacity-50 focus:ring-[var(--accent)] outline-none"
            >
              Start Browser WASM Analysis
            </button>
          </div>
        </div>
      )}

      {/* Main Analysis Controls: Depth, Start, Cancel */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface-2)] p-3 rounded border border-[var(--surface-border)]">
        <div className="flex items-center gap-2">
          <label htmlFor="deep-depth-input" className="text-xs text-[var(--text-secondary)] font-medium">
            Deep Pass Depth:
          </label>
          <input
            id="deep-depth-input"
            data-testid="deep-depth-input"
            aria-label="Deep pass target depth"
            type="number"
            min={10}
            max={30}
            value={storeDeepPassDepth}
            onChange={e => storeSetDeepPassDepth(Number(e.target.value))}
            disabled={isAnalyzing}
            className="w-16 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded px-2 py-1 text-xs text-[var(--text-primary)] font-mono outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
          />
          <span className="text-xs text-[var(--text-secondary)] font-mono">(allowed: 10 - 30)</span>
        </div>

        {/* MultiPV Selector (Task 1) */}
        <div className="flex items-center gap-2" role="group" aria-label="MultiPV selector">
          <label className="text-xs text-[var(--text-secondary)] font-medium">MultiPV:</label>
          <div className="flex gap-1" data-testid="multipv-selector" role="radiogroup" aria-label="Number of principal variations">
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                data-testid={`multipv-chip-${n}`}
                role="radio"
                aria-checked={storeMultipv === n}
                aria-label={`MultiPV ${n}`}
                onClick={() => storeSetMultiPV(n as 1 | 2 | 3 | 4 | 5)}
                onKeyDown={e => {
                  const currentMultipv = useChessStore.getState().multipv;
                  if (e.key === 'ArrowRight' && currentMultipv < 5) {
                    e.preventDefault();
                    storeSetMultiPV((currentMultipv + 1) as 1 | 2 | 3 | 4 | 5);
                  } else if (e.key === 'ArrowLeft' && currentMultipv > 1) {
                    e.preventDefault();
                    storeSetMultiPV((currentMultipv - 1) as 1 | 2 | 3 | 4 | 5);
                  } else if ((e.key === '+' || e.key === '=') && currentMultipv < 5) {
                    e.preventDefault();
                    storeSetMultiPV((currentMultipv + 1) as 1 | 2 | 3 | 4 | 5);
                  } else if (e.key === '-' && currentMultipv > 1) {
                    e.preventDefault();
                    storeSetMultiPV((currentMultipv - 1) as 1 | 2 | 3 | 4 | 5);
                  }
                }}
                tabIndex={storeMultipv === n ? 0 : -1}
                className={`w-8 h-8 text-xs font-bold rounded transition-all duration-150 flex items-center justify-center ${
                  storeMultipv === n
                    ? 'bg-[var(--accent)] text-white shadow-xs ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface-1)]'
                    : 'bg-[var(--surface-1)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isAnalyzing ? (
            <button
              data-testid="start-analysis-btn"
              aria-label="Start full game analysis"
              onClick={handleStart}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs px-4 py-1.5 rounded font-bold transition shadow-xs cursor-pointer"
            >
              Start Analysis
            </button>
          ) : (
            <button
              data-testid="cancel-analysis-btn"
              aria-label="Cancel running analysis"
              onClick={handleCancel}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs px-4 py-1.5 rounded font-bold transition shadow-xs"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Status Line */}
      <div className="flex items-center justify-between bg-[var(--surface-2)] px-3 py-2 rounded border border-[var(--surface-border)] text-xs">
        <span className="text-[var(--text-secondary)] font-medium">Analysis Status:</span>
        <span
          data-testid="engine-status-line"
          aria-label={`Status: ${statusLineText}`}
          className="font-mono font-bold text-[var(--primary)]"
        >
          {statusLineText}
        </span>
      </div>

      {/* Live WASM Browser Analysis Section */}
      <div className="border-t border-[var(--surface-border)] pt-3 flex flex-col gap-2">
        <div className="flex justify-between items-center">
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Live Browser Analysis (Current Position)
          </span>
          {!isLiveWasmRunning ? (
            <button
              data-testid="start-live-wasm-btn"
              aria-label="Start live browser analysis"
              onClick={handleStartWasm}
              disabled={isAnalyzing}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs px-3 py-1 rounded font-semibold transition disabled:opacity-40"
            >
              Start Live WASM
            </button>
          ) : (
            <button
              data-testid="stop-live-wasm-btn"
              aria-label="Stop live browser analysis"
              onClick={handleStopWasm}
              className="btn-secondary text-rose-500 dark:text-rose-400 text-xs px-3 py-1"
            >
              Stop Live WASM
            </button>
          )}
        </div>

        <label className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={storeAutoLiveEval}
            onChange={e => storeSetAutoLiveEval(e.target.checked)}
            className="accent-indigo-600"
          />
          Auto Live Eval — re-analyze after every move
        </label>

        {storeLiveWasm && (
          <div
            data-testid="live-wasm-results"
            className="bg-[var(--surface-2)] p-2.5 rounded border border-indigo-500/30 text-xs flex flex-col gap-1.5 font-mono"
          >
            <div className="flex justify-between items-center">
              <span className="text-indigo-600 dark:text-indigo-300 font-bold">
                {isLiveWasmRunning ? 'WASM Stockfish Active' : 'WASM Stockfish Stopped'}
              </span>
              <span data-testid="live-wasm-depth" className="text-[var(--text-muted)]">
                Depth {storeLiveWasm.depth}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[var(--text-secondary)]">Eval:</span>
              <span data-testid="live-wasm-eval" className="text-[var(--primary)] font-bold">
                {formatEvalLabel(storeLiveWasm.eval)}
              </span>
            </div>
            {storeLiveWasm.pvSan && storeLiveWasm.pvSan.length > 0 && (
              <div className="text-[11px] text-[var(--text-primary)] truncate">
                <span className="text-[var(--text-muted)] mr-1.5">PV:</span>
                <span data-testid="live-wasm-pv">{storeLiveWasm.pvSan.join(' ')}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
EngineControls.displayName = 'EngineControls';
