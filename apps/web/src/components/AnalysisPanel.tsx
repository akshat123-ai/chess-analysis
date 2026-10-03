import React, { useState } from 'react';
import { useChessStore } from '../store/chessStore';
import { getPositionsFromTree } from '@chess/core';

export const AnalysisPanel: React.FC = () => {
  const { tree } = useChessStore();
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);

  const startAnalysis = async () => {
    if (!tree) return;
    
    const positions = getPositionsFromTree(tree);

    setAnalyzing(true);
    setError(null);
    setProgress({ current: 0, total: 0 });

    try {
      const res = await fetch('/api/analyze/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positions, depth: 10 }),
      });

      if (!res.body) throw new Error('No readable stream');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || ''; // Keep the incomplete part in the buffer

        for (const block of lines) {
          const lines = block.split('\n');
          const eventLine = lines.find(l => l.startsWith('event: '));
          const dataLine = lines.find(l => l.startsWith('data: '));

          if (eventLine && dataLine) {
            const event = eventLine.replace('event: ', '');
            const data = JSON.parse(dataLine.replace('data: ', ''));

            if (event === 'start') {
              setProgress(prev => ({ ...prev, total: data.total }));
            } else if (event === 'result') {
              setProgress(prev => ({ ...prev, current: prev.current + 1 }));
              // Could also store the result in global store here
            } else if (event === 'error') {
              setError(data);
              setAnalyzing(false);
              return;
            } else if (event === 'done') {
              setAnalyzing(false);
            }
          }
        }
      }
    } catch (err: any) {
      setError(err.message);
      setAnalyzing(false);
    }
  };

  return (
    <div className="bg-white p-4 rounded-xl shadow border border-slate-200 mt-4 flex flex-col gap-4">
      <h3 className="font-bold text-slate-800 text-lg">Batch Analysis</h3>
      
      <div className="flex items-center gap-4">
        <button
          onClick={startAnalysis}
          disabled={analyzing || !tree}
          className="bg-green-600 text-white px-4 py-2 rounded font-semibold hover:bg-green-700 disabled:opacity-50 transition"
        >
          {analyzing ? 'Analyzing...' : 'Start Full Analysis'}
        </button>
        
        {analyzing && progress.total > 0 && (
          <span className="text-slate-700 font-medium">
            Analyzed {progress.current} / {progress.total} positions
          </span>
        )}
      </div>

      {error && <div className="text-red-600 font-medium">Error: {error}</div>}
    </div>
  );
};
