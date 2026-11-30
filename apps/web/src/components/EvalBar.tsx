import React, { useMemo } from 'react';
import { Evaluation, formatEvalLabel, getEvalWinPercent, ChessPosition, getNodeAtPath } from '@chess/core';
import { useChessStore } from '../store/chessStore';
import { findPositionEvaluation, isMainlinePath, sameFen } from '../store/positionEval';

export interface EvalBarProps {
  evalWhite?: Evaluation | null;
  terminalState?: string | null;
  depth?: number | null;
  isAnalyzing?: boolean;
  flipped?: boolean;
}

export const EvalBar = React.memo<EvalBarProps>(({
  evalWhite: propEvalWhite,
  terminalState: propTerminalState,
  depth: propDepth,
  isAnalyzing: propIsAnalyzing,
  flipped: propFlipped,
}) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedEvalBar = ((window.__renderedEvalBar || 0) + 1);
  }
  const storeTree = useChessStore(s => s.tree);
  const storeCurrentPath = useChessStore(s => s.currentPath);
  const storePreviewFen = useChessStore(s => s.previewFen);
  const storeIsAnalyzing = useChessStore(s => s.isAnalyzing);
  const storeFlipped = useChessStore(s => s.flipped);
  const storeEvaluationsByFen = useChessStore(s => s.evaluationsByFen);
  const storeEvaluationsByPly = useChessStore(s => s.evaluationsByPly);
  const storeLiveWasm = useChessStore(s => s.liveWasm);

  const isFlipped = propFlipped !== undefined ? propFlipped : storeFlipped;
  const isAnalyzing = propIsAnalyzing !== undefined ? propIsAnalyzing : storeIsAnalyzing;

  // Resolve current position evaluation and terminal state if props not explicitly provided
  const currentPosData = useMemo(() => {
    if (propEvalWhite !== undefined || propTerminalState !== undefined) {
      return {
        evalWhite: propEvalWhite ?? null,
        terminalState: propTerminalState ?? null,
        depth: propDepth ?? null,
      };
    }

    try {
      const node = getNodeAtPath(storeTree, storeCurrentPath);
      const currentFen = storePreviewFen || node.fenAfter || node.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      let terminal: string | null = null;
      if (!storePreviewFen && node.terminalState) {
        terminal = node.terminalState !== 'none' ? node.terminalState : null;
      } else {
        const pos = ChessPosition.fromFen(currentFen);
        const term = pos.getTerminalState().terminal;
        terminal = term !== 'none' ? term : null;
      }

      // Live WASM only when its results belong to the position on screen.
      if (
        storeLiveWasm &&
        storeLiveWasm.isRunning &&
        storeLiveWasm.eval &&
        sameFen(storeLiveWasm.fen, currentFen)
      ) {
        return {
          evalWhite: storeLiveWasm.eval,
          terminalState: terminal !== 'none' ? terminal : null,
          depth: storeLiveWasm.depth || null,
        };
      }

      // Resolve strictly by FEN; `evaluationsByPly` is mainline-only.
      const cached = findPositionEvaluation(
        storeEvaluationsByFen,
        storeEvaluationsByPly,
        currentFen,
        storeCurrentPath.length,
        isMainlinePath(storeCurrentPath)
      );
      if (cached) {
        const topEval: Evaluation | null = cached.evaluation || (cached.variations?.[0]?.score ? {
          ...cached.variations[0].score,
          depth: cached.depth || cached.variations[0].depth || 0,
          pv: cached.variations[0].pv || [],
          multipv: cached.variations[0].multipv || 1,
        } : null);
        const depth = cached.depth || cached.evaluation?.depth || cached.variations?.[0]?.depth || null;
        return {
          evalWhite: topEval,
          terminalState: terminal !== 'none' ? terminal : null,
          depth,
        };
      }

      return {
        evalWhite: null,
        terminalState: terminal !== 'none' ? terminal : null,
        depth: null,
      };
    } catch {
      return { evalWhite: null, terminalState: null, depth: null };
    }
  }, [
    propEvalWhite,
    propTerminalState,
    propDepth,
    storeTree,
    storeCurrentPath,
    storePreviewFen,
    storeLiveWasm,
    storeEvaluationsByFen,
    storeEvaluationsByPly,
  ]);

  const { evalWhite, terminalState, depth } = currentPosData;

  const label = useMemo(() => {
    return formatEvalLabel(evalWhite, terminalState, isAnalyzing);
  }, [evalWhite, terminalState, isAnalyzing]);

  const winPercent = useMemo(() => {
    return getEvalWinPercent(evalWhite, terminalState);
  }, [evalWhite, terminalState]);

  const depthText = depth ? `d${depth}` : (isAnalyzing && !evalWhite ? '...' : '');

  // Height of white portion (0 to 100%)
  const whiteHeightPct = `${winPercent}%`;

  // Determine which physical end (top or bottom) displays the evaluation score.
  // White advantage (>= 50%) displays on White side (bottom if !isFlipped, top if isFlipped).
  // Black advantage (< 50%) displays on Black side (top if !isFlipped, bottom if isFlipped).
  const isWhiteAdvantage = winPercent >= 50;
  const isScoreAtTop = isFlipped ? isWhiteAdvantage : !isWhiteAdvantage;

  return (
    <div data-testid="eval-bar-root" className="h-full flex flex-col justify-center items-center py-1">
      <div
        data-testid="eval-bar"
        role="meter"
        aria-label={label}
        aria-valuenow={winPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="relative flex flex-col items-center justify-between w-5 sm:w-6 md:w-7 h-full min-h-0 bg-[#1c1a17] border border-[var(--surface-border)] rounded-md overflow-hidden select-none shadow-md shrink-0"
      >
        {/* Background tracks: White and Black bars */}
        <div className={`absolute inset-0 flex ${isFlipped ? 'flex-col' : 'flex-col-reverse'}`}>
          <div
            data-testid="eval-bar-white-fill"
            className="eval-bar-white-fill bg-[#f0f0f0] transition-all duration-300 ease-out"
            style={{ height: whiteHeightPct }}
          />
          <div
            data-testid="eval-bar-black-fill"
            className="bg-[#24221f] flex-1 transition-all duration-300 ease-out"
          />
        </div>

        {/* Top slot: either the Score Label or the top Side Marker */}
        {isScoreAtTop ? (
          <div className="relative z-10 w-full pt-1 px-0.5 flex flex-col items-center pointer-events-none">
            <span
              data-testid="eval-bar-label"
              aria-label={label}
              className={`text-[10px] sm:text-[11px] font-black font-mono tracking-tight drop-shadow-xs ${
                isFlipped ? 'text-slate-900' : 'text-white'
              }`}
            >
              {label}
            </span>
            {depthText && (
              <span
                data-testid="eval-bar-depth"
                aria-label={`Depth ${depth || 'unknown'}`}
                className={`text-[8px] sm:text-[9px] font-semibold ${
                  isFlipped ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                {depthText}
              </span>
            )}
          </div>
        ) : (
          <div className="relative z-10 pt-1 pointer-events-none flex items-center justify-center" aria-hidden="true">
            <span className={`text-[9px] font-bold tracking-wider ${isFlipped ? 'text-slate-600' : 'text-slate-400'}`}>
              {isFlipped ? 'W' : 'B'}
            </span>
          </div>
        )}

        {/* Bottom slot: either the Score Label or the bottom Side Marker */}
        {!isScoreAtTop ? (
          <div className="relative z-10 w-full pb-1 px-0.5 flex flex-col items-center pointer-events-none">
            {depthText && (
              <span
                data-testid="eval-bar-depth"
                aria-label={`Depth ${depth || 'unknown'}`}
                className={`text-[8px] sm:text-[9px] font-semibold ${
                  isFlipped ? 'text-slate-300' : 'text-slate-700'
                }`}
              >
                {depthText}
              </span>
            )}
            <span
              data-testid="eval-bar-label"
              aria-label={label}
              className={`text-[10px] sm:text-[11px] font-black font-mono tracking-tight drop-shadow-xs ${
                isFlipped ? 'text-white' : 'text-slate-900'
              }`}
            >
              {label}
            </span>
          </div>
        ) : (
          <div className="relative z-10 pb-1 pointer-events-none flex items-center justify-center" aria-hidden="true">
            <span className={`text-[9px] font-bold tracking-wider ${isFlipped ? 'text-slate-400' : 'text-slate-600'}`}>
              {isFlipped ? '▲ B' : '▼ W'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
});
EvalBar.displayName = 'EvalBar';
