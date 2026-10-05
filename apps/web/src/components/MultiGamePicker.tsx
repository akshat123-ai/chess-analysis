import React from 'react';
import { useChessStore } from '../store/chessStore';

export const MultiGamePicker: React.FC = () => {
  const trees = useChessStore(s => s.trees);
  const activeTreeIndex = useChessStore(s => s.activeTreeIndex);
  const selectGame = useChessStore(s => s.selectGame);

  if (trees.length <= 1) return null;

  return (
    <div className="bg-white p-4 rounded-xl shadow border border-slate-200 w-full mb-4">
      <label className="font-semibold text-slate-700 mr-4">Loaded {trees.length} games. Select Game:</label>
      <select 
        data-testid="game-picker"
        value={activeTreeIndex}
        onChange={e => selectGame(parseInt(e.target.value))}
        className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none w-full mt-2"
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
