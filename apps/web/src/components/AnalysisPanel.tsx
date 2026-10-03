import React, { useState, useEffect, useRef } from 'react';
import { useChessStore } from '../store/chessStore';
import { getPositionsFromTree } from '@chess/core';

export const AnalysisPanel: React.FC = () => {
  const { tree } = useChessStore();
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  
  const eventSourceRef = useRef<EventSource | null>(null);

  const startAnalysis = async () => {
    if (!tree) return;
    
    const positions = getPositionsFromTree(tree);

    setAnalyzing(true);
    setError(null);
    setProgress({ current: 0, total: 0 });

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const res = await fetch(`${apiUrl}/api/analyze-game`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ positions, depth: 10 }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }
      
      const data = await res.json();
      setJobId(data.jobId);
      
      const es = new EventSource(`${apiUrl}/api/jobs/${data.jobId}/events`);
      eventSourceRef.current = es;
      
      es.addEventListener('start', (e: any) => {
        const d = JSON.parse(e.data);
        setProgress({ current: 0, total: d.total });
      });
      
      es.addEventListener('progress', (e: any) => {
        const d = JSON.parse(e.data);
        setProgress({ current: d.current, total: d.total });
        // NOTE: In a real app we'd dispatch this to global state
      });
      
      es.addEventListener('complete', () => {
        setAnalyzing(false);
        setJobId(null);
        es.close();
      });
      
      es.addEventListener('error', (e: any) => {
        const d = JSON.parse(e.data);
        setError(d.message);
        setAnalyzing(false);
        setJobId(null);
        es.close();
      });
      
      es.addEventListener('cancelled', () => {
        setAnalyzing(false);
        setJobId(null);
        es.close();
      });

    } catch (err: any) {
      setError(err.message);
      setAnalyzing(false);
    }
  };
  
  const stopAnalysis = async () => {
    if (jobId) {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      try {
        await fetch(`${apiUrl}/api/jobs/${jobId}`, {
          method: 'DELETE'
        });
      } catch (e) {
        console.error('Failed to cancel job', e);
      }
    }
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setAnalyzing(false);
    setJobId(null);
  };

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  return (
    <div className="bg-slate-800 p-4 rounded-lg shadow-xl border border-slate-700">
      <h2 className="text-xl font-bold text-white mb-4">Analysis</h2>
      
      {error && (
        <div className="bg-red-900 text-red-100 p-3 rounded mb-4 text-sm">
          {error}
          {error.includes('SERVER_BUSY') && (
            <div className="mt-2 text-yellow-200">
              Fallback notice: Server is currently busy. Please try again later.
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-4">
        <button
          onClick={startAnalysis}
          disabled={analyzing || !tree}
          className="bg-green-600 text-white px-4 py-2 rounded font-semibold hover:bg-green-700 disabled:opacity-50 transition"
        >
          {analyzing ? 'Analyzing...' : 'Start Full Analysis'}
        </button>
        {analyzing && (
          <button
            onClick={stopAnalysis}
            className="bg-red-600 text-white px-4 py-2 rounded font-semibold hover:bg-red-700 transition"
          >
            Cancel
          </button>
        )}
      </div>
      
      {analyzing && progress.total > 0 && (
        <div className="mt-4">
          <div className="flex justify-between text-sm text-slate-400 mb-1">
            <span>Analyzing positions...</span>
            <span>{progress.current} / {progress.total}</span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-2">
            <div 
              className="bg-green-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
