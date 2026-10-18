import React, { useMemo } from 'react';
import { Evaluation, formatEvalLabel, getEvalWinPercent, ChessPosition, getNodeAtPath } from '@chess/core';
import { useChessStore } from '../store/chessStore';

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

      // Check live WASM first if running
      if (storeLiveWasm && storeLiveWasm.isRunning && storeLiveWasm.eval) {
        return {
          evalWhite: storeLiveWasm.eval,
          terminalState: terminal !== 'none' ? terminal : null,
          depth: storeLiveWasm.depth || null,
        };
      }

      // Check evaluationsByFen, then evaluationsByPly
      const cached = storeEvaluationsByFen?.[currentFen] || storeEvaluationsByPly?.[storeCurrentPath.length];
      if (cached) {
        const topEval = cached.evaluation || cached.variations?.[0]?.score || null;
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
            className="bg-[#f0f0f0] transition-all duration-300 ease-out"
            style={{ height: whiteHeightPct }}
          />
          <div
            data-testid="eval-bar-black-fill"
            className="bg-[#24221f] flex-1 transition-all duration-300 ease-out"
          />
        </div>

        {/* Top text label / depth indicator */}
        <div className="relative z-10 w-full pt-1 px-0.5 flex flex-col items-center pointer-events-none">
          <span
            data-testid="eval-bar-label"
            aria-label={label}
            className="text-[10px] sm:text-[11px] font-black font-mono tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] text-white"
          >
            {label}
          </span>
          {depthText && (
            <span
              data-testid="eval-bar-depth"
              aria-label={`Depth ${depth || 'unknown'}`}
              className="text-[8px] sm:text-[9px] font-semibold text-slate-300 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]"
            >
              {depthText}
            </span>
          )}
        </div>

        {/* Bottom marker */}
        <div className="relative z-10 pb-0.5 pointer-events-none" aria-hidden="true">
          <span className={`text-[8px] sm:text-[9px] font-bold drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] ${isFlipped ? 'text-white' : 'text-slate-800'}`}>
            {isFlipped ? '▲ B' : '▼ W'}
          </span>
        </div>
      </div>
    </div>
  );
});
EvalBar.displayName = 'EvalBar';
