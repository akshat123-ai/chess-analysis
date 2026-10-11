export {};

declare global {
  interface Window {
    __reactProfilerCommits?: Array<{
      id: string;
      phase: string;
      actualDuration: number;
      baseDuration: number;
      startTime: number;
      commitTime: number;
    }>;
    __renderedAnalysisPanel?: number;
    __renderedAnalysisTable?: number;
    __renderedSquares?: number;
    __renderedEvalBar?: number;
    __renderedEvalGraph?: number;
    __renderedGameInputs?: number;
    __renderedLinesPanel?: number;
    __renderedMoveSpans?: number;
    __renderedPositionDetails?: number;
    __renderedSummaryPanel?: number;
    __perf?: PerformanceEntryList | PerformanceEntry[];
    useChessStore?: unknown;
  }
}
