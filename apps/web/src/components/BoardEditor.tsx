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
    <div
      role="dialog"
      aria-label="Board Editor"
      aria-modal="true"
      className="w-full max-w-[800px] max-h-[92vh] overflow-y-auto flex flex-col gap-2.5 items-center bg-[var(--surface-1)] text-[var(--text-primary)] py-3 px-4 sm:px-5 rounded-xl shadow-2xl border border-[var(--surface-border)]"
    >
      <div className="w-full flex items-center justify-between border-b border-[var(--surface-border)] pb-2">
        <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] m-0">Board Editor</h2>
        <span className="text-xs text-[var(--text-muted)]">Set custom FEN / layout</span>
      </div>

      {error && (
        <div className="text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-950/40 border border-red-300 dark:border-red-900/60 p-2 rounded-lg w-full text-center text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-4 sm:gap-6 items-center md:items-start w-full justify-center">
        {/* Board */}
        <div className="w-full max-w-[min(320px,40vh)] aspect-square grid grid-cols-8 grid-rows-8 border-2 border-[var(--surface-border)] rounded-md overflow-hidden shadow-md">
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
                  className={`flex items-center justify-center cursor-pointer transition-opacity ${
                    isLight ? 'bg-[var(--board-light)]' : 'bg-[var(--board-dark)]'
                  } hover:opacity-85`}
                >
                  {piece && (
                    <img
                      src={`/pieces/${piece === piece.toUpperCase() ? 'w' : 'b'}${piece.toUpperCase()}.svg`}
                      alt={piece}
                      className="w-[88%] h-[88%] drop-shadow-sm pointer-events-none"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-3.5 w-full md:w-64 text-xs">
          <div className="flex flex-col gap-1.5">
            <span className="font-semibold text-[var(--text-secondary)]">Piece Palette</span>
            <div className="grid grid-cols-6 gap-1 bg-[var(--surface-2)] p-1.5 rounded-lg border border-[var(--surface-border)]">
              {PIECES.map((p) => (
                <button
                  key={p}
                  onClick={() => setSelectedPiece(p)}
                  className={`aspect-square p-1 rounded-md transition flex items-center justify-center ${
                    selectedPiece === p
                      ? 'bg-[var(--accent)] text-white ring-2 ring-[var(--accent)] shadow-sm'
                      : 'hover:bg-[var(--surface-hover)]'
                  }`}
                  title={`Place ${p === p.toUpperCase() ? 'White' : 'Black'} ${p.toUpperCase()}`}
                >
                  <img
                    src={`/pieces/${p === p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}.svg`}
                    alt={p}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                </button>
              ))}
              <button
                onClick={() => setSelectedPiece('trash')}
                className={`aspect-square flex items-center justify-center font-bold text-red-500 rounded-md transition ${
                  selectedPiece === 'trash'
                    ? 'bg-red-500/20 ring-2 ring-red-500 text-red-400'
                    : 'hover:bg-red-500/10'
                }`}
                title="Remove piece"
              >
                ✖
              </button>
            </div>
            <button
              onClick={clearBoard}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold hover:underline text-left mt-0.5 cursor-pointer"
            >
              Clear Board
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-semibold text-[var(--text-secondary)]" htmlFor="board-editor-turn">
              Side to Move
            </label>
            <select
              id="board-editor-turn"
              aria-label="Side to Move"
              value={turn}
              onChange={(e) => setTurn(e.target.value as 'w' | 'b')}
              className="px-2.5 py-1.5 border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-primary)] rounded-md outline-none text-xs cursor-pointer focus:ring-2 focus:ring-[var(--accent)]"
            >
              <option value="w">White</option>
              <option value="b">Black</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <span className="font-semibold text-[var(--text-secondary)]">Castling Rights</span>
            <div className="grid grid-cols-2 gap-2 text-xs text-[var(--text-primary)]">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="White kingside castling"
                  checked={castling.K}
                  onChange={(e) => setCastling({ ...castling, K: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>White O-O</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="White queenside castling"
                  checked={castling.Q}
                  onChange={(e) => setCastling({ ...castling, Q: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>White O-O-O</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="Black kingside castling"
                  checked={castling.k}
                  onChange={(e) => setCastling({ ...castling, k: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>Black O-O</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="Black queenside castling"
                  checked={castling.q}
                  onChange={(e) => setCastling({ ...castling, q: e.target.checked })}
                  className="accent-[var(--accent)]"
                />
                <span>Black O-O-O</span>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="font-semibold text-[var(--text-secondary)]" htmlFor="board-editor-ep">
              En Passant Target
            </label>
            <input
              id="board-editor-ep"
              aria-label="En Passant Target"
              type="text"
              value={ep}
              onChange={(e) => setEp(e.target.value)}
              className="px-2.5 py-1.5 border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-primary)] rounded-md outline-none text-xs focus:ring-2 focus:ring-[var(--accent)]"
              placeholder="e.g. e3 or -"
            />
          </div>
        </div>
      </div>

      <div className="w-full flex gap-3 justify-end mt-2 pt-2.5 border-t border-[var(--surface-border)]">
        <button
          onClick={() => {
            onClose();
            prevFocusRef.current?.focus();
          }}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--surface-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition cursor-pointer"
        >
          Cancel
        </button>
        <button
          onClick={handleLoad}
          className="px-5 py-2 text-xs font-bold rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white shadow-md transition cursor-pointer"
        >
          Load Position
        </button>
      </div>
    </div>
  );
};
