import React, { useState, useRef, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { Download, Upload, Copy, FileText } from 'lucide-react';
import { exportPgn, getNodeAtPath, ChessPosition } from '@chess/core';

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
  if (typeof window !== 'undefined') {
    (window as any).__renderedGameInputs = ((window as any).__renderedGameInputs || 0) + 1;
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
      } catch (err: any) {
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
      className="bg-white rounded-xl shadow-lg border border-slate-200 p-6 w-full flex flex-col gap-6"
      onDragOver={e => e.preventDefault()}
      onDrop={handleDrop}
    >
      {error && (
        <div data-testid="error-banner" className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded" role="alert">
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
            <input type="text" readOnly value={currentPgn.replace(/\n/g, ' ')} className="flex-1 p-2 text-xs font-mono outline-none text-slate-600 bg-transparent truncate" />
            <button data-testid="copy-pgn" onClick={() => copyToClipboard(currentPgn)} className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 transition" title="Copy PGN"><Copy size={16} /></button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="font-semibold text-slate-700">Load FEN</label>
        <div className="flex gap-2">
          <input 
            data-testid="fen-input"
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
            <input type="file" accept=".pgn,.txt" className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
          </label>
        </label>
        <textarea 
          data-testid="pgn-input"
          className="w-full h-32 p-3 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none transition resize-none font-mono text-sm"
          placeholder={'[Event "?"]\n\n1. e4 e5 2. Nf3 Nc6...'}
          value={pgnInput}
          onChange={(e) => setPgnInput(e.target.value)}
        />
        <button 
          data-testid="load-pgn-btn"
          className="bg-slate-800 text-white px-4 py-2 rounded font-semibold hover:bg-slate-900 transition shadow self-start flex items-center gap-2"
          onClick={() => loadPgn(pgnInput)}
        >
          <Upload size={18} /> Import PGN
        </button>
      </div>
    </div>
  );
});
GameInputs.displayName = 'GameInputs';
