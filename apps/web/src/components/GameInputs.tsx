import React, { useState, useRef, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { Download, Upload, Copy, FileText } from 'lucide-react';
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
    <div className="flex bg-white border border-slate-200 rounded overflow-hidden">
      <input
        data-testid="fen-display"
        type="text"
        readOnly
        aria-label="Current position FEN"
        value={currentFen}
        className="flex-1 p-2 text-xs font-mono outline-none text-slate-600 bg-transparent"
      />
      <button
        data-testid="copy-fen"
        onClick={() => copyToClipboard(currentFen)}
        className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
        title="Copy FEN"
      >
        <Copy size={16} />
      </button>
    </div>
  );
});
CurrentFenDisplay.displayName = 'CurrentFenDisplay';

export const GameInputs: React.FC = React.memo(() => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedGameInputs = ((window.__renderedGameInputs || 0) + 1);
  }
  // Split selectors: tree changes only on load/move
  const tree = useChessStore(s => s.tree);
  const loadFen = useChessStore(s => s.loadFen);
  const loadPgn = useChessStore(s => s.loadPgn);
  const error = useChessStore(s => s.error);
  const clearError = useChessStore(s => s.clearError);

  const [fenInput, setFenInput] = useState('');
  const [pgnInput, setPgnInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Memoize PGN export – only recompute when tree reference changes (not on path navigation)
  const currentPgn = useMemo(() => exportPgn(tree), [tree]);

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
    navigator.clipboard.writeText(text);
  };

  return (
    <div 
      className="bg-white rounded-xl shadow-lg border border-slate-200 p-4 sm:p-6 w-full flex flex-col gap-6"
      onDragOver={e => e.preventDefault()}
      onDrop={handleDrop}
    >
      {error && (
        <div data-testid="inputs-error-banner" className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded" role="alert">
          <p className="font-bold">Error</p>
          <p>{error}</p>
          <button onClick={clearError} className="text-sm underline mt-2">Dismiss</button>
        </div>
      )}
      
      {/* Current State Copy Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-100">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-slate-600">Current FEN</label>
          <CurrentFenDisplay />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-slate-600">Current PGN</label>
          <div className="flex bg-white border border-slate-200 rounded overflow-hidden">
            <input type="text" readOnly aria-label="Current position PGN text" value={currentPgn.replace(/\n/g, ' ')} className="flex-1 p-2 text-xs font-mono outline-none text-slate-600 bg-transparent truncate" />
            <button data-testid="copy-pgn" onClick={() => copyToClipboard(currentPgn)} className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 transition" title="Copy PGN"><Copy size={16} /></button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="font-semibold text-slate-700">Load FEN</label>
        <div className="flex gap-2">
          <input 
            data-testid="fen-input"
            aria-label="Load FEN input"
            type="text"
            className="flex-1 p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition font-mono text-sm"
            placeholder="rnbqkbnr/pppppppp/8..."
            value={fenInput}
            onChange={(e) => setFenInput(e.target.value)}
          />
          <button 
            data-testid="load-fen-btn"
            className="bg-blue-600 text-white px-4 py-2 rounded font-semibold hover:bg-blue-700 transition shadow flex items-center gap-2 whitespace-nowrap"
            onClick={() => loadFen(fenInput)}
          >
            <Upload size={18} /> Load
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="font-semibold text-slate-700 flex justify-between items-center">
          <span>Load PGN (Paste or Drag & Drop)</span>
          <label className="cursor-pointer text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1 font-normal">
            <FileText size={16} /> Browse File
            <input type="file" accept=".pgn,.txt" aria-label="Upload PGN file" className="sr-only" ref={fileInputRef} onChange={handleFileUpload} />
          </label>
        </label>
        <textarea 
          data-testid="pgn-input"
          aria-label="PGN text area"
          className="w-full h-32 p-3 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition resize-none font-mono text-sm"
          placeholder={'[Event "?"]\n\n1. e4 e5 2. Nf3 Nc6...'}
          value={pgnInput}
          onChange={(e) => setPgnInput(e.target.value)}
        />
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full min-w-0">
          <button 
            data-testid="load-pgn-btn"
            className="bg-slate-800 text-white px-4 py-2 rounded font-semibold hover:bg-slate-900 transition shadow flex items-center justify-center gap-2 whitespace-nowrap"
            onClick={() => loadPgn(pgnInput)}
          >
            <Upload size={18} /> Import PGN
          </button>

          <div className="w-full sm:w-auto min-w-0 max-w-full overflow-hidden">
            <select
              data-testid="picker-preset-select"
              aria-label="Select a sample historical game"
              className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-xs text-slate-700 bg-white w-full max-w-full truncate"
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
