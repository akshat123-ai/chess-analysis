'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useChessStore } from '../store/chessStore';
import { getApiBaseUrl } from '../utils/apiUrl';
import { normalizeFenKey, PlyNode, getNodeAtPath, ChessPosition } from '@chess/core';

export interface ExplorerMove {
  uci: string;
  san: string;
  white: number;
  draws: number;
  black: number;
  averageRating: number;
  opening?: {
    eco: string;
    name: string;
  };
}

export interface ExplorerResponse {
  white: number;
  draws: number;
  black: number;
  moves: ExplorerMove[];
  topGames?: Array<{
    white: string;
    black: string;
    result: string;
    year: number;
    eco: string;
  }>;
  recentGames?: Array<{
    white: string;
    black: string;
    result: string;
    date: string;
    eco: string;
  }>;
}

interface OpeningExplorerPanelProps {
  isActive?: boolean;
}

export const OpeningExplorerPanel: React.FC<OpeningExplorerPanelProps> = React.memo(({ isActive = false }) => {
  const { tree, currentPath, previewFen, playMode, goToPath, makeMove } = useChessStore();

  const [data, setData] = useState<ExplorerResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  // Database selector state - persisted in localStorage
  const [db, setDb] = useState<'masters' | 'lichess'>(() => {
    if (typeof window !== 'undefined') {
      return (JSON.parse(localStorage.getItem('chess.explorerPrefs') || '{}').db as 'masters' | 'lichess') || 'masters';
    }
    return 'masters';
  });

  // Speed filter state - persisted in localStorage (only for Lichess Online)
  const [speeds, setSpeeds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      return JSON.parse(localStorage.getItem('chess.explorerPrefs') || '{}').speeds || ['blitz', 'rapid', 'classical'];
    }
    return ['blitz', 'rapid', 'classical'];
  });

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Get current FEN from preview or current position
  const node = currentPath.length > 0 ? getNodeAtPath(tree, currentPath) : tree.root;
  const currentFen = previewFen || node?.fenAfter || node?.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // Persist preferences to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('chess.explorerPrefs', JSON.stringify({ db, speeds }));
    }
  }, [db, speeds]);

  // Fetch explorer data when panel becomes active
  const fetchExplorer = useCallback(async (fen: string) => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    setLoading(true);
    setError(null);
    setFallbackMode(false);

    const normalizedFen = normalizeFenKey(fen);
    const params = new URLSearchParams({ fen: normalizedFen, db, moves: '20', topGames: '4' });
    if (db === 'lichess' && speeds.length > 0) {
      params.set('speeds', speeds.join(','));
    }

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/explorer?${params}`, { signal: ac.signal });
      if (!res.ok) {
        if (res.status === 429) throw Object.assign(new Error('rate limited'), { statusCode: 429 });
        if (res.status === 401 || res.status === 403) throw Object.assign(new Error('auth failed'), { statusCode: res.status });
        throw Object.assign(new Error('upstream error'), { statusCode: res.status });
      }
      const json = await res.json();
      setData(json);
      setFallbackMode(false);
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return;
      setError('Explorer unavailable — using local ECO book');
      setFallbackMode(true);
      // Attempt local ECO fallback
      try {
        const { getOpening } = await import('@chess/core/eco');
        const opening = await getOpening(fen);
        if (opening) {
          setData(buildLocalFallback(opening, fen));
        }
      } catch {
        // getOpening can fail (invalid FEN, etc.) — silently continue with fallback banner only
      }
    } finally {
      setLoading(false);
    }
  }, [db, speeds]);

  // Build synthetic explorer response from local ECO book for fallback mode
  const buildLocalFallback = useCallback((opening: { eco: string; name: string; ply: number }, fen: string): ExplorerResponse => {
    let legalMoves: { uci: string; san: string }[] = [];
    try {
      const position = ChessPosition.fromFen(fen);
      legalMoves = position.legalMovesVerbose().map(m => ({
        uci: m.from + m.to + (m.promotion || ''),
        san: m.san,
      }));
    } catch {
      // Invalid FEN — return minimal response
    }
    const moves: ExplorerMove[] = legalMoves.map((m, i) => ({
      uci: m.uci,
      san: m.san,
      white: 1,
      draws: 1,
      black: 1,
      averageRating: 0,
      opening: { eco: opening.eco, name: opening.name },
    }));
    const total = moves.length;
    return {
      white: total,
      draws: total,
      black: total,
      moves,
    };
  }, []);

  // Debounced trigger: fetch when panel active and position settles (D-06: 350ms debounce + AbortController)
  useEffect(() => {
    if (!isActive) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchExplorer(currentFen);
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [isActive, currentFen, fetchExplorer]);

  // Cleanup on unmount: abort in-flight request and clear any pending debounce
  useEffect(() => () => {
    abortRef.current?.abort();
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const handleMoveClick = (uci: string) => {
    if (playMode.active) {
      makeMove(uci);
    } else {
      // Find child index matching the UCI
      const currentNode = getNodeAtPath(tree, currentPath);
      const childIndex = currentNode.children?.findIndex(child => child.uci === uci);
      if (childIndex !== undefined && childIndex >= 0) {
        goToPath([...currentPath, childIndex]);
      }
    }
  };

  const totalGames = (data?.white || 0) + (data?.draws || 0) + (data?.black || 0);

  return (
    <div data-testid="opening-explorer-panel" className="flex flex-col h-full p-4 bg-[var(--surface-1)] text-[var(--text-primary)]">
      {/* Database selector pills */}
      <div className="flex gap-1 mb-3" role="radiogroup" aria-label="Database" data-testid="explorer-db-group">
        {(['masters', 'lichess'] as const).map(d => (
          <button
            key={d}
            role="radio"
            aria-checked={db === d}
            onClick={() => setDb(d)}
            data-testid={`explorer-db-${d}`}
            className={`px-2 py-1 text-xs rounded-md transition ${
              db === d ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
            }`}
          >
            {d === 'masters' ? 'Masters' : 'Lichess Online'}
          </button>
        ))}
      </div>

      {/* Speed filter pills (only for Lichess Online) */}
      {db === 'lichess' && (
        <div className="flex flex-wrap gap-1 mb-3" role="group" aria-label="Speed filter" data-testid="explorer-speed-group">
          {(['bullet', 'blitz', 'rapid', 'classical'] as const).map(s => (
            <button
              key={s}
              aria-pressed={speeds.includes(s)}
              onClick={() => setSpeeds(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])}
              data-testid={`explorer-speed-${s}`}
              className={`px-2 py-1 text-xs rounded-md transition ${
                speeds.includes(s) ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      )}

      {/* Loading skeletons */}
      {loading && !data && (
        <div className="space-y-2 flex-1 overflow-auto" role="list" aria-label="Opening moves">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-8 bg-[var(--surface-2)] animate-pulse rounded" role="listitem" />
          ))}
        </div>
      )}

      {/* Moves table */}
      {data && data.moves.length > 0 && (
        <div className="space-y-1 flex-1 overflow-auto" role="list" aria-label="Opening moves">
          {data.moves.map((m, i) => {
            const moveTotal = m.white + m.draws + m.black;
            const whitePct = moveTotal > 0 ? (m.white / moveTotal) * 100 : 0;
            const drawPct = moveTotal > 0 ? (m.draws / moveTotal) * 100 : 0;
            const blackPct = moveTotal > 0 ? (m.black / moveTotal) * 100 : 0;

            return (
              <button
                key={`${m.uci}-${i}`}
                onClick={() => handleMoveClick(m.uci)}
                data-testid={`explorer-move-${i}`}
                className="w-full text-left p-2 rounded hover:bg-[var(--surface-hover)] transition flex items-center gap-2"
                role="listitem"
                aria-label={`${m.san}, White ${m.white}, Draw ${m.draws}, Black ${m.black}, Average rating ${m.averageRating}`}
              >
                <span className="font-mono text-sm w-10">{m.san}</span>
                <div className="flex-1 h-3 bg-[var(--surface-3)] rounded overflow-hidden flex" role="img" aria-label={`White ${m.white}, Draw ${m.draws}, Black ${m.black}`}>
                  <div className="bg-[var(--success)]" style={{ width: `${whitePct}%` }} />
                  <div className="bg-[var(--text-muted)]" style={{ width: `${drawPct}%` }} />
                  <div className="bg-[var(--danger)]" style={{ width: `${blackPct}%` }} />
                </div>
                <span className="text-xs text-[var(--text-muted)] w-16 text-right">{m.averageRating}</span>
                {m.opening?.eco && (
                  <span
                    className="px-1.5 py-0.5 text-xs bg-[var(--surface-2)] text-[var(--primary)] rounded border border-[var(--surface-border)] truncate max-w-[80px]"
                    title={m.opening.name}
                  >
                    {m.opening.eco}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Empty state: no data, or data with empty moves array */}
      {!loading && (!data || (data && data.moves.length === 0)) && !fallbackMode && (
        <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-muted)] text-sm gap-1">
          <span>No opening data available</span>
          <span className="text-xs">Try a different position or database</span>
        </div>
      )}

      {/* Fallback banner */}
      {fallbackMode && (
        <div className="mb-3 p-2 bg-[var(--surface-2)] border border-[var(--surface-border)] rounded-md text-xs">
          <span>{error ?? 'Explorer unavailable — using local ECO book'}</span>
          <button onClick={() => fetchExplorer(currentFen)} className="ml-2 px-2 py-0.5 text-xs bg-[var(--accent)] text-white rounded">
            Retry Connection
          </button>
        </div>
      )}

      {/* Attribution */}
      <a
        href="https://lichess.org/opening"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 text-xs text-[var(--text-muted)] underline-offset-2 hover:text-[var(--text-primary)] transition self-center"
      >
        Opening stats via Lichess Explorer
      </a>
    </div>
  );
});