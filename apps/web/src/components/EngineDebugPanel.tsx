import React, { useEffect, useState } from 'react';
import { ChessEngine, AnalysisResult } from '@chess/core';

export interface EngineDebugPanelProps {
  engine: ChessEngine;
  fen: string;
  depth?: number;
}

export function EngineDebugPanel({ engine, fen, depth = 10 }: EngineDebugPanelProps) {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let canceled = false;
    
    async function runAnalysis() {
      if (!fen) return;
      setLoading(true);
      setError(null);
      setResult(null);

      try {
        const res = await engine.analyze(fen, { depth });
        if (!canceled) {
          setResult(res);
          setLoading(false);
        }
      } catch (err: unknown) {
        if (!canceled) {
          const error = err as Error;
          setError(error?.message || 'Analysis failed');
          setLoading(false);
        }
      }
    }

    runAnalysis();

    return () => {
      canceled = true;
    };
  }, [engine, fen, depth]);

  return (
    <div className="engine-debug-panel p-4 border border-[var(--surface-border)] rounded-lg shadow-md bg-[var(--surface-1)] text-[var(--text-primary)]">
      <h3 className="font-bold mb-2">Engine Debug Panel</h3>
      {loading && <div data-testid="engine-loading">Analyzing...</div>}
      {error && <div data-testid="engine-error" className="text-red-500">Error: {error}</div>}
      {result && (
        <div data-testid="engine-result">
          <p>
            Evaluation:{' '}
            <span className="font-mono">
              {result.evaluation.kind === 'mate'
                ? `${result.evaluation.matedSide === 'w' ? '-' : '+'}M0`
                : result.evaluation.value}
            </span>
          </p>
          <p>
            Best Move: <span className="font-mono">{result.evaluation.pv[0] || 'none'}</span>
          </p>
          <p>
            Depth: <span className="font-mono">{result.evaluation.depth}</span>
          </p>
        </div>
      )}
    </div>
  );
}
