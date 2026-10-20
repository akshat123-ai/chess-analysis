import React from 'react';
import { useChessStore } from '../store/chessStore';

export const MultiGamePicker: React.FC = () => {
  const trees = useChessStore(s => s.trees);
  const activeTreeIndex = useChessStore(s => s.activeTreeIndex);
  const selectGame = useChessStore(s => s.selectGame);

  if (trees.length <= 1) return null;

  return (
    <div className="bg-[var(--surface-1)] text-[var(--text-primary)] p-3 sm:p-4 rounded-xl shadow-md border border-[var(--surface-border)] w-full mb-3">
      <label className="text-xs font-semibold text-[var(--text-secondary)]">Loaded {trees.length} games. Select Game:</label>
      <select 
        data-testid="game-picker"
        value={activeTreeIndex}
        onChange={e => selectGame(parseInt(e.target.value))}
        className="p-2 border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-primary)] rounded-md focus:ring-2 focus:ring-[var(--accent)] outline-none text-xs w-full mt-1.5 cursor-pointer"
      >
        {trees.map((t, i) => {
          const white = t.headers.White || '?';
          const black = t.headers.Black || '?';
          const result = t.headers.Result || '*';
          const date = t.headers.Date || '?';
          return (
            <option key={i} value={i}>
              Game {i + 1}: {white} vs {black} ({result}) - {date}
            </option>
          );
        })}
      </select>
    </div>
  );
};
