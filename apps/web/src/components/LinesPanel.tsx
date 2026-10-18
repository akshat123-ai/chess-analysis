import React, { useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import {
  Evaluation,
  AnalysisVariation,
  formatEvalLabel,
  pvToSan,
  getNodeAtPath,
  STARTING_FEN,
} from '@chess/core';

export interface CandidateLine {
  multipv: number;
  depth: number;
  score: Evaluation;
  pv: string[];
}

export interface LinesPanelProps {
  fen?: string;
  lines?: CandidateLine[];
  isActive?: boolean;
}

const EMPTY_PATH: number[] = [];

export const LinesPanel = React.memo<LinesPanelProps>(({
  fen: propFen,
  lines: propLines,
  isActive = true,
}) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedLinesPanel = ((window.__renderedLinesPanel || 0) + 1);
  }
  const storeTree = useChessStore(s => s.tree);
  const storeCurrentPath = useChessStore(s => (isActive ? s.currentPath : EMPTY_PATH));
  const storePreviewPath = useChessStore(s => s.previewPath);
  const storeSetPreview = useChessStore(s => s.setPreview);
  const storeClearPreview = useChessStore(s => s.clearPreview);
  const storeAddPreviewAsVariation = useChessStore(s => s.addPreviewAsVariation);
  const storeEvaluationsByFen = useChessStore(s => s.evaluationsByFen);
  const storeEvaluationsByPly = useChessStore(s => s.evaluationsByPly);
  const storeLiveWasm = useChessStore(s => s.liveWasm);

  const baseFen = useMemo(() => {
    if (!isActive) return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    if (propFen) return propFen;
    try {
      const node = getNodeAtPath(storeTree, storeCurrentPath);
      return node.fenAfter || node.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    } catch {
      return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }
  }, [isActive, propFen, storeTree, storeCurrentPath]);

  const candidateLines: CandidateLine[] = useMemo(() => {
    if (!isActive) return [];
    if (propLines) return propLines;

    // Live WASM if active
    if (storeLiveWasm && storeLiveWasm.isRunning && storeLiveWasm.eval) {
      return [
        {
          multipv: 1,
          depth: storeLiveWasm.depth,
          score: storeLiveWasm.eval,
          pv: storeLiveWasm.pv || [],
        },
      ];
    }

    // Check store evaluations
    const cached = storeEvaluationsByFen?.[baseFen] || storeEvaluationsByPly?.[storeCurrentPath.length];
    if (cached?.variations && cached.variations.length > 0) {
      return cached.variations.map((v: AnalysisVariation, idx: number) => {
        const lineMultipv = v.multipv || idx + 1;
        const lineDepth = v.depth || cached.depth || cached.evaluation?.depth || 12;
        const linePv = v.pv || [];
        return {
          multipv: lineMultipv,
          depth: lineDepth,
          score: {
            kind: v.score?.kind || 'cp',
            value: v.score?.value || 0,
            matedSide: v.score?.matedSide,
            depth: lineDepth,
            pv: linePv,
            multipv: lineMultipv,
          },
          pv: linePv,
        };
      });
    }

    if (cached?.evaluation) {
      return [
        {
          multipv: 1,
          depth: cached.evaluation.depth || cached.depth || 12,
          score: cached.evaluation,
          pv: cached.evaluation.pv || [],
        },
      ];
    }

    return [];
  }, [propLines, storeLiveWasm, storeEvaluationsByFen, storeEvaluationsByPly, baseFen, storeCurrentPath]);

  const isPreviewing = Boolean(storePreviewPath && storePreviewPath.length > 0);

  return (
    <div
      data-testid="lines-panel"
      role="region"
      aria-label="Engine Candidate Lines"
      className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-slate-200 shadow-md"
    >
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-xs uppercase tracking-wider font-bold text-slate-400">
          Engine Candidate Moves (MultiPV)
        </h3>
        {candidateLines.length > 0 && (
          <span className="text-[11px] text-slate-400">
            {candidateLines.length} line{candidateLines.length > 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* Preview banner with Back to game and Add as variation */}
      {isPreviewing && (
        <div
          data-testid="preview-banner"
          className="mb-3 bg-blue-950/80 border border-blue-600 rounded p-2 flex items-center justify-between text-xs"
        >
          <span className="text-blue-200 font-medium">
            Previewing line ({storePreviewPath?.length} move{storePreviewPath!.length > 1 ? 's' : ''})
          </span>
          <div className="flex gap-2">
            <button
              data-testid="back-to-game-btn"
              aria-label="Back to game"
              onClick={storeClearPreview}
              className="bg-slate-700 hover:bg-slate-600 text-white px-2.5 py-1 rounded font-semibold transition"
            >
              Back to game
            </button>
            <button
              data-testid="add-as-variation-btn"
              aria-label="Add as variation"
              onClick={storeAddPreviewAsVariation}
              className="bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1 rounded font-semibold transition"
            >
              Add as variation
            </button>
          </div>
        </div>
      )}

      {candidateLines.length === 0 ? (
        <div className="flex flex-col items-start gap-2 py-2">
          <div className="text-xs text-slate-300 italic">
            No engine candidate moves available for this position.
          </div>
          <button
            type="button"
            data-testid="lines-empty-start-btn"
            onClick={() => useChessStore.getState().startServerAnalysis()}
            className="btn-primary text-xs cursor-pointer px-3 py-1"
          >
            Start analysis
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {candidateLines.map(line => {
            const evalStr = formatEvalLabel(line.score);
            const first8Uci = line.pv.slice(0, 8);
            const sanMoves = pvToSan(baseFen, first8Uci);

            return (
              <div
                key={`line-${line.multipv}`}
                data-testid={`candidate-line-${line.multipv}`}
                className="bg-slate-800/80 border border-slate-750 rounded p-2 text-xs flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="bg-slate-700 text-slate-300 font-mono px-1.5 py-0.5 rounded text-[10px]">
                      #{line.multipv}
                    </span>
                    <span
                      data-testid={`line-eval-${line.multipv}`}
                      className="font-bold font-mono text-blue-400"
                    >
                      {evalStr}
                    </span>
                    <span
                      data-testid={`line-depth-${line.multipv}`}
                      className="text-slate-400 text-[11px]"
                    >
                      d{line.depth}
                    </span>
                  </div>
                </div>

                {/* Move sequence in SAN, each clickable for preview */}
                <div className="flex flex-wrap gap-1 items-center font-mono text-[12px] pt-0.5">
                  {sanMoves.map((san, mIdx) => (
                    <button
                      key={`m-${line.multipv}-${mIdx}`}
                      data-testid={`pv-move-${line.multipv}-${mIdx}`}
                      aria-label={`Preview move ${san}`}
                      onClick={() => storeSetPreview(line.pv.slice(0, mIdx + 1))}
                      className="px-1.5 py-0.5 rounded bg-slate-700/60 hover:bg-blue-600 hover:text-white text-slate-200 transition-colors"
                    >
                      {san}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});
LinesPanel.displayName = 'LinesPanel';
