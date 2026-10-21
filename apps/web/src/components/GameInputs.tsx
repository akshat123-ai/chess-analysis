import React, { useState, useRef, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { Upload, Copy, FileText } from 'lucide-react';
import { exportPgn, getNodeAtPath, ChessPosition } from '@chess/core';

const OPERA_PGN = `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

const EVERGREEN_PGN = `[Event "Berlin"]
[Site "Berlin GER"]
[Date "1852.??.??"]
[White "Adolf Anderssen"]
[Black "Jean Dufresne"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`;

const KASPAROV_TOPALOV_PGN = `[Event "Hoogovens Group A"]
[Site "Wijk aan Zee NED"]
[Date "1999.01.20"]
[Round "4"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[Result "1-0"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`;

const BYRNE_FISCHER_PGN = `[Event "Third Rosenwald Trophy"]
[Site "New York, NY USA"]
[Date "1956.10.17"]
[Round "8"]
[White "Donald Byrne"]
[Black "Robert James Fischer"]
[Result "0-1"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`;

const CurrentFenDisplay: React.FC = React.memo(() => {
  const currentFen = useChessStore(s => {
    if (s.previewFen) return s.previewFen;
    try {
      const node = getNodeAtPath(s.tree, s.currentPath);
      return node.fenAfter || node.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    } catch {
      return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }
  });

  const copyToClipboard = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
  };

  return (
    <div className="flex flex-col bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-md p-2 gap-1.5">
      <div className="flex items-center gap-1.5">
        <input
          data-testid="fen-display"
          type="text"
          readOnly
          aria-label="Current position FEN"
          value={currentFen}
          title={currentFen}
          className="flex-1 text-xs font-mono outline-none text-[var(--text-primary)] bg-transparent min-w-0"
        />
        <button
          type="button"
          data-testid="copy-fen"
          onClick={() => copyToClipboard(currentFen)}
          className="px-2 py-1 bg-[var(--surface-2)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0 rounded border border-[var(--surface-border)] text-xs flex items-center gap-1 cursor-pointer"
          title="Copy FEN"
        >
          <Copy size={13} aria-hidden="true" />
          <span>Copy</span>
        </button>
      </div>
      <div className="text-[11px] font-mono text-[var(--text-muted)] break-all select-all leading-tight">
        {currentFen}
      </div>
    </div>
  );
});
CurrentFenDisplay.displayName = 'CurrentFenDisplay';

export const GameInputs: React.FC = React.memo(() => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedGameInputs = ((window.__renderedGameInputs || 0) + 1);
  }

  const tree = useChessStore(s => s.tree);
  const loadFen = useChessStore(s => s.loadFen);
  const loadPgn = useChessStore(s => s.loadPgn);
  const error = useChessStore(s => s.error);
  const clearError = useChessStore(s => s.clearError);

  const [fenInput, setFenInput] = useState('');
  const [fenError, setFenError] = useState<string | null>(null);
  const [pgnInput, setPgnInput] = useState('');
  const [pgnError, setPgnError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentPgn = useMemo(() => exportPgn(tree), [tree]);

  const handleLoadFen = () => {
    setFenError(null);
    clearError();
    const trimmed = fenInput.trim();
    if (!trimmed) {
      const msg = 'Please enter a valid FEN string';
      setFenError(msg);
      useChessStore.setState({ error: msg });
      return;
    }
    try {
      ChessPosition.fromFen(trimmed);
      loadFen(trimmed);
      setFenError(null);
      clearError();
    } catch (err: unknown) {
      const e = err as Error;
      const msg = e?.message || 'Invalid FEN string';
      setFenError(msg);
      useChessStore.setState({ error: msg });
    }
  };

  const handleLoadPgn = () => {
    setPgnError(null);
    clearError();
    const trimmed = pgnInput.trim();
    if (!trimmed) {
      const msg = 'Please enter or paste PGN text';
      setPgnError(msg);
      useChessStore.setState({ error: msg });
      return;
    }
    try {
      loadPgn(trimmed);
      setPgnError(null);
    } catch (err: unknown) {
      const e = err as Error;
      const msg = e?.message || 'Invalid PGN format';
      setPgnError(msg);
      useChessStore.setState({ error: msg });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('File is larger than 5MB limit.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      const gameCount = (content.match(/\[Event /g) || []).length;
      if (gameCount > 500) {
        alert('File contains more than 500 games. Please upload a smaller file.');
        return;
      }
      try {
        loadPgn(content);
      } catch {
        // Handled by store
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('File is larger than 5MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      const gameCount = (content.match(/\[Event /g) || []).length;
      if (gameCount > 500) {
        alert('File contains more than 500 games. Please upload a smaller file.');
        return;
      }
      loadPgn(content);
    };
    reader.readAsText(file);
  };

  const copyToClipboard = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
  };

  return (
    <div 
      className="bg-[var(--surface-1)] text-[var(--text-primary)] rounded-xl shadow-md border border-[var(--surface-border)] p-3 sm:p-5 w-full flex flex-col gap-4"
      onDragOver={e => e.preventDefault()}
      onDrop={handleDrop}
    >
      {/* Current State Copy Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[var(--surface-2)] p-3 rounded-lg border border-[var(--surface-border)]">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Current FEN</label>
          <CurrentFenDisplay />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Current PGN</label>
          <div className="flex flex-col bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-md p-2 gap-1.5">
            <div className="flex items-center gap-1.5">
              <input 
                type="text" 
                readOnly 
                aria-label="Current position PGN text" 
                value={currentPgn.replace(/\n/g, ' ')} 
                title={currentPgn}
                className="flex-1 text-xs font-mono outline-none text-[var(--text-primary)] bg-transparent min-w-0" 
              />
              <button 
                type="button"
                data-testid="copy-pgn" 
                onClick={() => copyToClipboard(currentPgn)} 
                className="px-2 py-1 bg-[var(--surface-2)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0 rounded border border-[var(--surface-border)] text-xs flex items-center gap-1 cursor-pointer" 
                title="Copy PGN"
              >
                <Copy size={13} aria-hidden="true" />
                <span>Copy</span>
              </button>
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] truncate select-all leading-tight">
              {currentPgn.replace(/\n/g, ' ')}
            </div>
          </div>
        </div>
      </div>

      {/* Load FEN Section */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-[var(--text-secondary)]">Load FEN</label>
        <div className="flex gap-2">
          <input 
            data-testid="fen-input"
            aria-label="Load FEN input"
            type="text"
            className="flex-1 p-2 bg-[var(--surface-2)] border border-[var(--surface-border)] text-[var(--text-primary)] rounded-md focus:ring-2 focus:ring-[var(--accent)] outline-none transition font-mono text-xs"
            placeholder="rnbqkbnr/pppppppp/8..."
            value={fenInput}
            onChange={(e) => {
              setFenInput(e.target.value);
              if (fenError) setFenError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleLoadFen();
            }}
          />
          <button 
            type="button"
            data-testid="load-fen-btn"
            className="btn-primary px-3 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            onClick={handleLoadFen}
          >
            <Upload size={14} aria-hidden="true" />
            <span>Load</span>
          </button>
        </div>
        {fenError && (
          <div className="text-xs text-red-600 dark:text-red-400 font-medium">
            <span data-testid="fen-error-msg">{fenError}</span>
          </div>
        )}
      </div>

      {/* Load PGN Section */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-[var(--text-secondary)] flex justify-between items-center">
          <span>Load PGN (Paste or Drag & Drop)</span>
          <label className="cursor-pointer text-[var(--accent)] hover:underline text-xs flex items-center gap-1 font-normal">
            <FileText size={14} aria-hidden="true" /> Browse File
            <input type="file" accept=".pgn,.txt" aria-label="Upload PGN file" className="sr-only" ref={fileInputRef} onChange={handleFileUpload} />
          </label>
        </label>
        <textarea 
          data-testid="pgn-input"
          aria-label="PGN text area"
          className="w-full h-24 p-2 bg-[var(--surface-2)] border border-[var(--surface-border)] text-[var(--text-primary)] rounded-md focus:ring-2 focus:ring-[var(--accent)] outline-none transition resize-none font-mono text-xs"
          placeholder={'[Event "?"]\n\n1. e4 e5 2. Nf3 Nc6...'}
          value={pgnInput}
          onChange={(e) => {
            setPgnInput(e.target.value);
            if (pgnError) setPgnError(null);
          }}
        />
        {pgnError && (
          <div className="text-xs text-red-600 dark:text-red-400 font-medium">
            <span data-testid="pgn-error-msg">{pgnError}</span>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full min-w-0 mt-0.5">
          <button 
            type="button"
            data-testid="load-pgn-btn"
            className="btn-secondary px-3.5 py-1.5 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            onClick={handleLoadPgn}
          >
            <Upload size={14} aria-hidden="true" />
            <span>Import PGN</span>
          </button>

          <div className="w-full sm:w-auto min-w-0 max-w-full overflow-hidden flex-1">
            <select
              data-testid="picker-preset-select"
              aria-label="Select a sample historical game"
              className="p-1.5 border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-primary)] rounded-md focus:ring-2 focus:ring-[var(--accent)] outline-none text-xs w-full max-w-full truncate cursor-pointer hover:bg-[var(--surface-hover)] transition"
              defaultValue=""
              onChange={e => {
                const val = e.target.value;
                if (!val) return;
                setPgnInput(val);
                loadPgn(val);
              }}
            >
              <option value="" disabled>Choose a sample historical game...</option>
              <option value={OPERA_PGN}>Opera Game (1858) — Morphy vs Duke Karl / Isouard (1-0)</option>
              <option value={EVERGREEN_PGN}>Evergreen Game (1852) — Anderssen vs Dufresne (1-0)</option>
              <option value={KASPAROV_TOPALOV_PGN}>Kasparov vs Topalov (1999) — "Kasparov's Immortal" (1-0)</option>
              <option value={BYRNE_FISCHER_PGN}>Byrne vs Fischer (1956) — "Game of the Century" (0-1)</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
});
GameInputs.displayName = 'GameInputs';
