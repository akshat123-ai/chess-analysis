import React, { useState, useEffect, useRef } from 'react';
import { useChessStore } from '../store/chessStore';
import { ChessPosition } from '@chess/core';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const PIECES = ['P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k'];

export const BoardEditor: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { loadFen } = useChessStore();
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    prevFocusRef.current = document.activeElement as HTMLElement;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        prevFocusRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);
  const [board, setBoard] = useState<Record<string, string>>({
    a8: 'r', b8: 'n', c8: 'b', d8: 'q', e8: 'k', f8: 'b', g8: 'n', h8: 'r',
    a7: 'p', b7: 'p', c7: 'p', d7: 'p', e7: 'p', f7: 'p', g7: 'p', h7: 'p',
    a2: 'P', b2: 'P', c2: 'P', d2: 'P', e2: 'P', f2: 'P', g2: 'P', h2: 'P',
    a1: 'R', b1: 'N', c1: 'B', d1: 'Q', e1: 'K', f1: 'B', g1: 'N', h1: 'R'
  });
  const [turn, setTurn] = useState<'w' | 'b'>('w');
  const [castling, setCastling] = useState({ K: true, Q: true, k: true, q: true });
  const [ep, setEp] = useState('-');
  const [selectedPiece, setSelectedPiece] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generateFen = () => {
    let fen = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const sq = `${FILES[f]}${RANKS[r]}`;
        const p = board[sq];
        if (p) {
          if (empty > 0) { fen += empty; empty = 0; }
          fen += p;
        } else {
          empty++;
        }
      }
      if (empty > 0) fen += empty;
      if (r < 7) fen += '/';
    }

    let c = '';
    if (castling.K) c += 'K';
    if (castling.Q) c += 'Q';
    if (castling.k) c += 'k';
    if (castling.q) c += 'q';
    if (c === '') c = '-';

    return `${fen} ${turn} ${c} ${ep} 0 1`;
  };

  const currentFen = generateFen();

  const handleSquareClick = (sq: string) => {
    setBoard(prev => {
      const next = { ...prev };
      if (selectedPiece === 'trash') {
        delete next[sq];
      } else if (selectedPiece) {
        next[sq] = selectedPiece;
      }
      return next;
    });
  };

  const clearBoard = () => {
    setBoard({});
    setCastling({ K: false, Q: false, k: false, q: false });
    setEp('-');
  };
  const handleLoad = () => {
    try {
      const fen = generateFen();
      ChessPosition.fromFen(fen); // validate
      loadFen(fen);
      onClose();
    } catch (e: unknown) {
      const err = e as Error;
      setError(err?.message || 'Invalid position');
    }
  };

  return (
    <div role="dialog" aria-label="Board Editor" aria-modal="true" className="w-full flex flex-col gap-4 items-center bg-white p-6 rounded-xl shadow-lg border border-slate-200">
      <h2 className="text-xl font-bold text-slate-800">Board Editor</h2>
      
      {error && <div className="text-red-600 bg-red-100 p-2 rounded w-full text-center text-sm font-semibold">{error}</div>}

      <div className="flex flex-col md:flex-row gap-8 items-start">
        {/* Board */}
        <div className="w-full max-w-[400px] aspect-square grid grid-cols-8 grid-rows-8 border-4 border-slate-700">
          {RANKS.map((rank, rIdx) => 
            FILES.map((file, fIdx) => {
              const square = `${file}${rank}`;
              const isLight = (rIdx + fIdx) % 2 === 0;
              const piece = board[square];
              return (
                <div
                  key={square}
                  data-testid={`editor-square-${square}`}
                  onClick={() => handleSquareClick(square)}
                  className={`flex items-center justify-center cursor-pointer ${isLight ? 'bg-[#ebecd0]' : 'bg-[#739552]'} hover:opacity-80`}
                >
                  {piece && (
                    <img
                      src={`/pieces/${piece === piece.toUpperCase() ? 'w' : 'b'}${piece.toUpperCase()}.svg`}
                      alt={piece}
                      className="w-[90%] h-[90%] drop-shadow-sm pointer-events-none"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-6 w-full md:w-64">
          <div className="flex flex-col gap-2">
            <span className="font-semibold text-slate-700">Piece Palette</span>
            <div className="grid grid-cols-6 gap-1 bg-slate-100 p-2 rounded">
              {PIECES.map(p => (
                <button
                  key={p}
                  onClick={() => setSelectedPiece(p)}
                  className={`aspect-square p-1 rounded ${selectedPiece === p ? 'bg-blue-300 ring-2 ring-blue-500' : 'hover:bg-slate-200'}`}
                >
                  <img src={`/pieces/${p === p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}.svg`} alt={p} />
                </button>
              ))}
              <button 
                onClick={() => setSelectedPiece('trash')}
                className={`aspect-square flex items-center justify-center text-red-700 rounded ${selectedPiece === 'trash' ? 'bg-red-200 ring-2 ring-red-500' : 'hover:bg-red-100'}`}
                title="Remove piece"
              >
                ✖
              </button>
            </div>
            <button onClick={clearBoard} className="text-sm text-blue-700 font-medium hover:underline text-left mt-1">Clear Board</button>
          </div>

          <div className="flex flex-col gap-2">
            <label className="font-semibold text-slate-700" htmlFor="board-editor-turn">Side to Move</label>
            <select id="board-editor-turn" aria-label="Side to Move" value={turn} onChange={e => setTurn(e.target.value as 'w'|'b')} className="p-2 border rounded">
              <option value="w">White</option>
              <option value="b">Black</option>
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-semibold text-slate-700">Castling Rights</span>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <label><input type="checkbox" aria-label="White kingside castling" checked={castling.K} onChange={e => setCastling({...castling, K: e.target.checked})} /> White O-O</label>
              <label><input type="checkbox" aria-label="White queenside castling" checked={castling.Q} onChange={e => setCastling({...castling, Q: e.target.checked})} /> White O-O-O</label>
              <label><input type="checkbox" aria-label="Black kingside castling" checked={castling.k} onChange={e => setCastling({...castling, k: e.target.checked})} /> Black O-O</label>
              <label><input type="checkbox" aria-label="Black queenside castling" checked={castling.q} onChange={e => setCastling({...castling, q: e.target.checked})} /> Black O-O-O</label>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="font-semibold text-slate-700" htmlFor="board-editor-ep">En Passant Target</label>
            <input id="board-editor-ep" aria-label="En Passant Target" type="text" value={ep} onChange={e => setEp(e.target.value)} className="p-2 border rounded" placeholder="e.g. e3 or -" />
          </div>
        </div>
      </div>

      <div className="w-full flex gap-4 justify-end mt-4 pt-4 border-t border-slate-200">
        <button onClick={() => { onClose(); prevFocusRef.current?.focus(); }} className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded font-medium">Cancel</button>
        <button onClick={handleLoad} className="px-6 py-2 bg-blue-600 text-white rounded font-bold hover:bg-blue-700 transition">Load Position</button>
      </div>
    </div>
  );
};
