'use client';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useChessStore } from '../store/chessStore';
import { Download, Upload, AlertCircle, Clock, Play, FileText } from 'lucide-react';
import { getApiBaseUrl } from '../utils/apiUrl';

export interface GameSummaryItem {
  id: string;
  white: string;
  black: string;
  result: string;
  date: string;
  timeControl: string;
  sourceUrl: string;
  parseStatus: 'valid' | 'unsupported variant' | 'unparseable';
  errorCode?: string;
  errorMessage?: string;
  pgn: string;
}

export interface ImportTabProps {
  onSwitchToInputs?: () => void;
  onGameLoaded?: () => void;
}

export const ERROR_CODE_MESSAGES: Record<string, string> = {
  USER_NOT_FOUND: 'User was not found on this platform. Please check the username spelling.',
  GAME_NOT_FOUND: 'Game was not found. Please verify the game ID or URL.',
  UPSTREAM_RATE_LIMITED: 'Rate limit exceeded by the platform.',
  UPSTREAM_UNAVAILABLE: 'Platform service is currently unavailable. Please use the manual PGN fallback below.',
  UPSTREAM_BAD_RESPONSE: 'Platform returned an unexpected response. Please use the manual PGN fallback below.',
  IMPORT_TOO_LARGE: 'Game payload exceeded maximum size limit.',
  IMPORT_TIMEOUT: 'Request timed out while contacting platform. Please try requesting fewer games.',
  INVALID_USERNAME: 'Username format is invalid for this platform.',
  INVALID_GAME_ID: 'Game ID or URL format is invalid.',
  INVALID_REQUEST: 'Invalid request parameters.',
};

export const ImportTab: React.FC<ImportTabProps> = React.memo(({ onSwitchToInputs, onGameLoaded }) => {
  const loadPgn = useChessStore(s => s.loadPgn);
  const startServerAnalysis = useChessStore(s => s.startServerAnalysis);

  const [platform, setPlatform] = useState<'lichess' | 'chesscom'>('lichess');
  const [username, setUsername] = useState('');
  const [maxGames, setMaxGames] = useState('10');
  const [perfType, setPerfType] = useState('all');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [archives, setArchives] = useState<Array<{ year: number; month: number }>>([]);
  const [isLoadingArchives, setIsLoadingArchives] = useState(false);

  const [games, setGames] = useState<GameSummaryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rateLimitSeconds, setRateLimitSeconds] = useState<number | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rate limit countdown effect
  useEffect(() => {
    if (rateLimitSeconds === null) return;
    if (rateLimitSeconds <= 0) {
      setRateLimitSeconds(null);
      return;
    }
    timerRef.current = setTimeout(() => {
      setRateLimitSeconds(prev => (prev !== null && prev > 0 ? prev - 1 : null));
    }, 1000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [rateLimitSeconds]);

  // Fetch Chess.com archives when switching or changing username
  const fetchArchives = useCallback(async (userToFetch: string) => {
    const trimmed = userToFetch.trim();
    if (!trimmed || platform !== 'chesscom') return;
    setIsLoadingArchives(true);
    try {
      const serverUrl = getApiBaseUrl();
      const res = await fetch(`${serverUrl}/api/import/chesscom/${encodeURIComponent(trimmed)}/archives`);
      if (res.ok) {
        const data = await res.json();
        if (data.archives && Array.isArray(data.archives)) {
          setArchives(data.archives);
          if (data.archives.length > 0) {
            setYear(String(data.archives[0].year));
            setMonth(String(data.archives[0].month));
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingArchives(false);
    }
  }, [platform]);

  const handleFetchGames = async () => {
    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setErrorMessage('Please enter a username.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setGames([]);

    try {
      const serverUrl = getApiBaseUrl();
      let endpoint = '';

      if (platform === 'lichess') {
        const params = new URLSearchParams();
        if (maxGames) params.set('max', maxGames);
        if (perfType && perfType !== 'all') params.set('perfType', perfType);
        endpoint = `${serverUrl}/api/import/lichess/${encodeURIComponent(trimmedUser)}/games?${params.toString()}`;
      } else {
        const params = new URLSearchParams();
        if (year) params.set('year', year);
        if (month) params.set('month', month);
        if (maxGames) params.set('max', maxGames);
        endpoint = `${serverUrl}/api/import/chesscom/${encodeURIComponent(trimmedUser)}/games?${params.toString()}`;
      }

      const res = await fetch(endpoint);
      const data = await res.json();

      if (res.status === 429) {
        const retryAfter = data.retryAfter || parseInt(res.headers?.get?.('Retry-After') || '60', 10);
        setRateLimitSeconds(retryAfter);
        setErrorMessage(
          `Rate limited by upstream platform. Please wait ${retryAfter}s before retrying.`
        );
        return;
      }

      if (!res.ok) {
        const errCode = data.error || 'UPSTREAM_BAD_RESPONSE';
        const friendly = ERROR_CODE_MESSAGES[errCode] || data.message || 'Failed to import games.';
        setErrorMessage(friendly);
        return;
      }

      setGames(data.games || []);
      if ((data.games || []).length === 0) {
        setErrorMessage('No games found for this query.');
      }
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(`Network error: ${error?.message || 'Could not reach server'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadGame = (game: GameSummaryItem) => {
    if (game.parseStatus !== 'valid') return;
    loadPgn(game.pgn);
    if (onGameLoaded) onGameLoaded();
  };

  const handleAnalyzeGame = async (game: GameSummaryItem) => {
    if (game.parseStatus !== 'valid') return;
    loadPgn(game.pgn);
    if (onGameLoaded) onGameLoaded();
    await startServerAnalysis();
  };

  const handleFallbackFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      if (!content) return;
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const serverUrl = getApiBaseUrl();
        const res = await fetch(`${serverUrl}/api/import/pgn`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pgn: content }),
        });
        const data = await res.json();
        if (res.ok && data.games) {
          setGames(data.games);
        } else {
          setErrorMessage(data.message || 'Failed to parse uploaded PGN.');
        }
      } catch (err: unknown) {
        const error = err as Error;
        setErrorMessage(`Upload error: ${error?.message || String(err)}`);
      } finally {
        setIsLoading(false);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="flex flex-col gap-4 text-[var(--text-primary)] w-full min-w-0 max-w-full">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
          <Download size={18} className="text-blue-500 dark:text-blue-400" /> Import Games from Lichess / Chess.com
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          Search and import public match history directly into the analysis board.
        </p>
      </div>

      {/* Query Form */}
      <div className="bg-[var(--surface-2)] p-3 sm:p-4 rounded-xl border border-[var(--surface-border)] flex flex-col gap-3 w-full min-w-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full min-w-0">
          <div className="flex flex-col gap-1 min-w-0">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Platform</label>
            <select
              data-testid="import-platform-select"
              aria-label="Select chess platform"
              value={platform}
              onChange={e => {
                const nextPlat = e.target.value as 'lichess' | 'chesscom';
                setPlatform(nextPlat);
                setGames([]);
                setErrorMessage(null);
                if (nextPlat === 'chesscom' && username) {
                  fetchArchives(username);
                }
              }}
              className="p-2 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded text-xs text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-blue-500 w-full min-w-0"
            >
              <option value="lichess">Lichess</option>
              <option value="chesscom">Chess.com</option>
            </select>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Username</label>
            <input
              data-testid="import-username-input"
              aria-label="Enter platform username"
              type="text"
              placeholder={platform === 'lichess' ? 'e.g. thibault' : 'e.g. erik'}
              value={username}
              onChange={e => setUsername(e.target.value)}
              onBlur={() => {
                if (platform === 'chesscom') fetchArchives(username);
              }}
              className="p-2 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded text-xs text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-blue-500 w-full min-w-0"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full min-w-0">
          <div className="flex flex-col gap-1 min-w-0">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Max Games</label>
            <input
              data-testid="import-max-games"
              aria-label="Maximum games to import"
              type="number"
              min="1"
              max="200"
              value={maxGames}
              onChange={e => setMaxGames(e.target.value)}
              className="p-2 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded text-xs text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-blue-500 w-full min-w-0"
            />
          </div>

          {platform === 'lichess' ? (
            <div className="flex flex-col gap-1 min-w-0 sm:col-span-2">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Speed / Variant</label>
              <select
                data-testid="import-perftype-select"
                aria-label="Filter by performance type"
                value={perfType}
                onChange={e => setPerfType(e.target.value)}
                className="p-2 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded text-xs text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-blue-500 w-full min-w-0"
              >
                <option value="all">All Speeds</option>
                <option value="blitz">Blitz</option>
                <option value="rapid">Rapid</option>
                <option value="classical">Classical</option>
                <option value="bullet">Bullet</option>
                <option value="correspondence">Correspondence</option>
              </select>
            </div>
          ) : (
            <div className="flex flex-col gap-1 min-w-0 sm:col-span-2">
              <label className="text-xs font-semibold text-[var(--text-secondary)] flex justify-between">
                <span>Month Archive</span>
                {isLoadingArchives && <span className="text-[var(--text-muted)]">Loading...</span>}
              </label>
              {archives.length > 0 ? (
                <select
                  data-testid="import-month-select"
                  aria-label="Select archive month"
                  value={`${year}-${month}`}
                  onChange={e => {
                    const [y, m] = e.target.value.split('-');
                    setYear(y);
                    setMonth(m);
                  }}
                  className="p-2 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded text-xs text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-blue-500 w-full min-w-0"
                >
                  {archives.map((a, i) => (
                    <option key={i} value={`${a.year}-${a.month}`}>
                      {a.year} - {String(a.month).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="YYYY"
                    value={year}
                    onChange={e => setYear(e.target.value)}
                    className="p-2 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded text-xs text-[var(--text-primary)] w-1/2 min-w-0"
                    aria-label="Year"
                  />
                  <input
                    type="number"
                    placeholder="MM"
                    min="1"
                    max="12"
                    value={month}
                    onChange={e => setMonth(e.target.value)}
                    className="p-2 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded text-xs text-[var(--text-primary)] w-1/2 min-w-0"
                    aria-label="Month"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <button
          data-testid="fetch-games-btn"
          aria-label="Fetch games from platform"
          disabled={isLoading || rateLimitSeconds !== null}
          onClick={handleFetchGames}
          className="mt-1 btn-primary text-xs font-semibold py-2 px-4 rounded flex items-center justify-center gap-2 shadow-xs cursor-pointer"
        >
          {isLoading ? (
            <span data-testid="import-loading" aria-label="Import in progress">Fetching games...</span>
          ) : (
            <>
              <Download size={14} /> Fetch Games
            </>
          )}
        </button>
      </div>

      {/* Rate limit countdown banner */}
      {rateLimitSeconds !== null && (
        <div
          data-testid="rate-limit-banner"
          role="alert"
          aria-live="polite"
          className="bg-amber-100 dark:bg-[#2e1d08] border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-[#fef08a] p-3 rounded-lg text-xs flex items-center gap-2"
        >
          <Clock size={16} className="text-amber-700 dark:text-amber-400 shrink-0" />
          <span>
            Rate limited by upstream platform. Cooldown active:{' '}
            <strong data-testid="rate-limit-countdown" className="text-amber-800 dark:text-[#fef9c3] font-mono text-sm">
              {rateLimitSeconds}s
            </strong>
          </span>
        </div>
      )}

      {/* Error state */}
      {errorMessage && rateLimitSeconds === null && (
        <div
          data-testid="import-error-banner"
          role="alert"
          className="bg-red-100 dark:bg-[#2a1315] border border-red-300 dark:border-red-700 text-red-900 dark:text-[#fecaca] p-3 rounded-lg text-xs flex items-center gap-2"
        >
          <AlertCircle size={16} className="text-red-700 dark:text-red-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Results Table */}
      {games.length > 0 && (
        <div className="flex flex-col gap-2 w-full min-w-0 max-w-full">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              Found {games.length} game{games.length === 1 ? '' : 's'}:
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Imported games list"
            className="overflow-x-auto border border-[var(--surface-border)] rounded-lg w-full max-w-full outline-none focus:ring-1 focus:ring-blue-500"
          >
            <table className="w-full text-left text-xs border-collapse bg-[var(--surface-1)]">
              <thead>
                <tr className="bg-[var(--surface-2)] text-[var(--text-secondary)] border-b border-[var(--surface-border)]">
                  <th className="p-2 whitespace-nowrap">White</th>
                  <th className="p-2 whitespace-nowrap">Black</th>
                  <th className="p-2 whitespace-nowrap">Res</th>
                  <th className="p-2 whitespace-nowrap">Date</th>
                  <th className="p-2 whitespace-nowrap">Time</th>
                  <th className="p-2 whitespace-nowrap">Status</th>
                  <th className="p-2 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--surface-border)] bg-[var(--surface-1)]">
                {games.map((g, idx) => {
                  const isValid = g.parseStatus === 'valid';
                  const isUnsupported = g.parseStatus === 'unsupported variant';
                  const isUnparseable = g.parseStatus === 'unparseable';

                  return (
                    <tr key={idx} className="hover:bg-[var(--surface-2)] transition">
                      <td className="p-2 max-w-[120px] truncate font-medium text-[var(--text-primary)]" title={g.white}>
                        {g.white}
                      </td>
                      <td className="p-2 max-w-[120px] truncate font-medium text-[var(--text-primary)]" title={g.black}>
                        {g.black}
                      </td>
                      <td className="p-2 font-mono whitespace-nowrap text-[var(--text-secondary)]">{g.result}</td>
                      <td className="p-2 text-[var(--text-secondary)] whitespace-nowrap">{g.date}</td>
                      <td className="p-2 text-[var(--text-secondary)] whitespace-nowrap">{g.timeControl}</td>
                      <td className="p-2 whitespace-nowrap">
                        {isValid && (
                          <span
                            data-testid="badge-valid"
                            className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold px-1.5 py-0.5 rounded"
                          >
                            Valid
                          </span>
                        )}
                        {isUnsupported && (
                          <span
                            data-testid="badge-unsupported"
                            className="bg-purple-500/20 text-purple-600 dark:text-purple-300 border border-purple-500/30 text-[10px] font-semibold px-1.5 py-0.5 rounded"
                            title={g.errorMessage || 'Unsupported variant'}
                          >
                            Unsupported Variant
                          </span>
                        )}
                        {isUnparseable && (
                          <span
                            data-testid="badge-unparseable"
                            className="bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/30 text-[10px] font-semibold px-1.5 py-0.5 rounded"
                            title={g.errorMessage || 'Unparseable game'}
                          >
                            Unparseable ({g.errorCode || 'ERR'})
                          </span>
                        )}
                      </td>
                      <td className="p-2 text-right whitespace-nowrap">
                        {isValid ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              data-testid={`load-game-${g.id}`}
                              aria-label={`Load game ${g.id}`}
                              onClick={() => handleLoadGame(g)}
                              className="btn-secondary text-[11px] px-2 py-1"
                            >
                              Load
                            </button>
                            <button
                              data-testid={`analyze-game-${g.id}`}
                              aria-label={`Analyze game ${g.id}`}
                              onClick={() => handleAnalyzeGame(g)}
                              className="bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition"
                            >
                              <Play size={10} /> Analyze
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)] italic">Not loadable</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Always-visible Fallback Panel */}
      <div
        data-testid="import-fallback-panel"
        className="mt-2 p-3 sm:p-4 bg-[var(--surface-2)] border border-[var(--surface-border)] rounded-xl flex flex-col gap-2.5 w-full min-w-0"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs sm:text-sm font-bold text-amber-500 dark:text-amber-300 flex items-center gap-1.5">
            <Upload size={16} /> Manual PGN Fallback (Always Available)
          </h3>
          <span className="text-[10px] bg-[var(--surface-3)] text-[var(--text-secondary)] px-2 py-0.5 rounded">No Rate Limits</span>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          If automatic API import is rate-limited or fails, you can download your PGN directly from the platform:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[var(--text-secondary)]">
          <div className="p-2 bg-[var(--surface-1)] rounded border border-[var(--surface-border)] flex flex-col gap-1">
            <strong className="text-[var(--text-primary)]">Lichess Download Steps:</strong>
            <ol className="list-decimal list-inside space-y-0.5 text-[var(--text-muted)]">
              <li>Open lichess.org/@/{username || 'your-username'}</li>
              <li>Click "Export games" on profile</li>
              <li>Upload or paste the downloaded file below</li>
            </ol>
          </div>
          <div className="p-2 bg-[var(--surface-1)] rounded border border-[var(--surface-border)] flex flex-col gap-1">
            <strong className="text-[var(--text-primary)]">Chess.com Download Steps:</strong>
            <ol className="list-decimal list-inside space-y-0.5 text-[var(--text-muted)]">
              <li>Open chess.com/games/archive</li>
              <li>Select desired month or games</li>
              <li>Click "Download" to save the .pgn file</li>
            </ol>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <label className="cursor-pointer btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5">
            <FileText size={14} /> Upload Downloaded PGN
            <input
              data-testid="fallback-file-input"
              type="file"
              accept=".pgn,.txt"
              className="hidden"
              ref={fileInputRef}
              onChange={handleFallbackFileUpload}
            />
          </label>

          {onSwitchToInputs && (
            <button
              data-testid="fallback-switch-inputs-btn"
              aria-label="Switch to Game Inputs tab"
              onClick={onSwitchToInputs}
              className="text-xs text-blue-400 hover:text-blue-300 underline py-1 px-2"
            >
              Go to Text Paste Input &rarr;
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
