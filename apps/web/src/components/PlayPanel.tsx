'use client';

import React, { useState } from 'react';
import { useChessStore } from '../store/chessStore';

interface PlayPanelProps {
  onAnalyzeGame?: () => void;
}

export const PlayPanel: React.FC<PlayPanelProps> = ({ onAnalyzeGame }) => {
  const playMode = useChessStore((state) => state.playMode);
  const startPlayGame = useChessStore((state) => state.startPlayGame);
  const stopPlayGame = useChessStore((state) => state.stopPlayGame);
  const undoPlayMovePair = useChessStore((state) => state.undoPlayMovePair);
  const resign = useChessStore((state) => state.resign);

  const [colorChoice, setColorChoice] = useState<'w' | 'b' | 'random'>('w');
  const [strength, setStrength] = useState<number>(1500);
  const [movetime, setMovetime] = useState<number>(0.5);

  const handleStart = () => {
    startPlayGame({
      userColor: colorChoice,
      strength,
      movetime,
    });
  };

  const handleResign = () => {
    if (confirm('Are you sure you want to resign against Stockfish?')) {
      resign();
    }
  };

  return (
    <div
      data-testid="play-panel"
      className="flex flex-col gap-3 p-3 bg-white rounded-lg border border-slate-200 shadow-sm text-xs text-slate-800"
    >
      <div className="flex items-center justify-between border-b pb-2">
        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
          <span className="text-base">♟</span> Play vs Stockfish
        </h2>
        {playMode.active && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-800">
            Active Game ({playMode.userColor === 'w' ? 'White' : 'Black'})
          </span>
        )}
      </div>

      {/* Engine Thinking Indicator */}
      {playMode.isThinking && (
        <div
          data-testid="engine-thinking"
          className="flex items-center gap-2 p-2 bg-blue-50 border border-blue-200 rounded text-blue-700 font-medium animate-pulse"
        >
          <div className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-ping" />
          <span>Stockfish is thinking...</span>
        </div>
      )}

      {/* Game Result Banner */}
      {playMode.gameResult && (
        <div
          data-testid="play-game-result"
          className="p-2.5 bg-amber-50 border border-amber-300 rounded font-bold text-amber-900 text-center text-xs"
        >
          Game Over: {playMode.gameResult}
        </div>
      )}

      {/* Config Form */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <label htmlFor="play-color-select" className="font-semibold text-slate-700">
            Play As:
          </label>
          <select
            id="play-color-select"
            data-testid="play-color-select"
            aria-label="Choose your colour"
            value={colorChoice}
            disabled={playMode.active && !playMode.gameResult}
            onChange={(e) => setColorChoice(e.target.value as 'w' | 'b' | 'random')}
            className="p-1 border border-slate-300 rounded text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="w">White</option>
            <option value="b">Black</option>
            <option value="random">Random</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label htmlFor="play-strength-input" className="font-semibold text-slate-700">
              Strength (Elo):
            </label>
            <span className="font-mono font-bold text-blue-600">{strength}</span>
          </div>
          <input
            id="play-strength-input"
            data-testid="play-strength-input"
            aria-label="Engine strength Elo (1320 to 3190)"
            type="range"
            min={1320}
            max={3190}
            step={10}
            value={strength}
            disabled={playMode.active && !playMode.gameResult}
            onChange={(e) => setStrength(parseInt(e.target.value, 10))}
            className="w-full accent-blue-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-600 font-medium">
            <span>1320 (Beginner)</span>
            <span>2200 (Master)</span>
            <span>3190 (Max)</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label htmlFor="play-movetime-input" className="font-semibold text-slate-700">
            Time per move (s):
          </label>
          <input
            id="play-movetime-input"
            data-testid="play-movetime-input"
            aria-label="Time per move in seconds"
            type="number"
            min={0.2}
            max={3.0}
            step={0.1}
            value={movetime}
            disabled={playMode.active && !playMode.gameResult}
            onChange={(e) => setMovetime(parseFloat(e.target.value) || 0.5)}
            className="p-1 w-20 border border-slate-300 rounded text-xs text-right font-mono focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-2 pt-1 border-t">
        {!playMode.active || playMode.gameResult ? (
          <button
            type="button"
            data-testid="start-play-btn"
            aria-label="Start new game against Stockfish"
            onClick={handleStart}
            className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded shadow transition focus:ring-2 focus:ring-blue-500 outline-none text-xs"
          >
            {playMode.gameResult ? 'Start New Game' : 'Start Game'}
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              data-testid="undo-pair-btn"
              aria-label="Undo move pair"
              onClick={undoPlayMovePair}
              disabled={playMode.isThinking}
              className="flex-1 py-1 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded border border-slate-300 transition text-xs disabled:opacity-50"
            >
              Undo Move Pair
            </button>
            <button
              type="button"
              data-testid="resign-play-btn"
              aria-label="Resign game against Stockfish"
              onClick={handleResign}
              disabled={playMode.isThinking}
              className="py-1 px-3 bg-red-50 hover:bg-red-100 text-red-700 font-semibold rounded border border-red-200 transition text-xs disabled:opacity-50"
            >
              Resign
            </button>
            <button
              type="button"
              data-testid="stop-play-btn"
              aria-label="Leave play mode"
              onClick={stopPlayGame}
              className="py-1 px-2 bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium rounded border border-slate-200 transition text-xs"
            >
              Exit
            </button>
          </div>
        )}

        {/* Analyze This Game Button */}
        {(playMode.active || playMode.gameResult) && (
          <button
            type="button"
            data-testid="analyze-game-btn"
            aria-label="Analyze this game"
            onClick={onAnalyzeGame}
            className="w-full py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded shadow transition focus:ring-2 focus:ring-indigo-500 outline-none text-xs"
          >
            Analyze this game
          </button>
        )}
      </div>
    </div>
  );
};
