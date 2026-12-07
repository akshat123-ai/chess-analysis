'use client';

import React, { useState, useEffect } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useChessStore, PremoveNoticeKind } from '../store/chessStore';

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

  // Auto-dismiss transient warning premove notices after 3 seconds (UI-SPEC: 3000ms).
  // The persistent "queued" banner and the ARIA-only kinds (executed/cancelled) never auto-dismiss here.
  useEffect(() => {
    if (playMode.premoveNotice && ['illegal', 'check-blocked', 'check-discarded'].includes(playMode.premoveNotice)) {
      const timer = setTimeout(() => {
        useChessStore.getState().setPremoveNotice(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [playMode.premoveNotice]);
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
      className="flex flex-col gap-3 p-3 bg-[var(--surface-1)] rounded-lg border border-[var(--surface-border)] shadow-sm text-xs text-[var(--text-primary)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--surface-border)] pb-2">
        <h2 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-1.5">
          <span className="text-base">♟</span> Play vs Stockfish
        </h2>
        {playMode.active && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
            Active Game ({playMode.userColor === 'w' ? 'White' : 'Black'})
          </span>
        )}
      </div>

      {/* Engine Thinking Indicator */}
      {playMode.isThinking && (
        <div
          data-testid="engine-thinking"
          className="flex items-center gap-2 p-2 bg-blue-500/10 border border-blue-500/30 rounded text-blue-600 dark:text-blue-400 font-medium animate-pulse"
        >
          <div className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping" />
          <span>Stockfish is thinking...</span>
        </div>
      )}

      {/* Game Result Banner */}
      {playMode.gameResult && (
        <div
          data-testid="play-game-result"
          className="p-2.5 bg-amber-500/15 border border-amber-500/30 rounded font-bold text-amber-700 dark:text-amber-300 text-center text-xs"
        >
          Game Over: {playMode.gameResult}
        </div>
      )}

      {/* Premove Notice Banner (token-pure, UI-SPEC copy — 09-03) */}
      {(() => {
        const { premove, premoveNotice } = playMode;
        if (!premove && !premoveNotice) return null;

        // Persistent "queued" notice (informational — accent left border + icon)
        if (premove && !premoveNotice) {
          return (
            <div
              data-testid="play-premove-notice"
              data-notice-kind="queued"
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 p-2 rounded-[var(--radius-sm)] bg-[var(--warning-subtle)] border border-[var(--surface-border)]"
              style={{ borderLeft: '3px solid var(--accent)' }}
            >
              <TriangleAlert size={14} aria-hidden="true" style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
              <p className="text-xs leading-[var(--lh-normal)]">
                <span className="font-semibold text-[var(--text-primary)]">Premove queued: {premove.from}–{premove.to} — plays automatically after Stockfish&apos;s reply.</span>{' '}
                <span className="text-[var(--text-secondary)]">Right-click or press Esc to cancel.</span>
              </p>
            </div>
          );
        }

        // Transient warning notices (warning left border + icon; UI-SPEC verbatim copy;
        // executed/cancelled are ARIA-only and never render a banner)
        const bannerCopy: Partial<Record<PremoveNoticeKind, string>> = {
          'illegal': "Premove not played — your queued premove was illegal after Stockfish's reply. The game continues; play your move.",
          'check-blocked': "Premove unavailable — you're in check. Premove is disabled until the check is resolved.",
          'check-discarded': "Premove not played — Stockfish's reply gave check; the queued premove was discarded.",
        };
        if (!premoveNotice || !bannerCopy[premoveNotice]) return null;

        return (
          <div
            data-testid="play-premove-notice"
            data-notice-kind={premoveNotice}
            role="status"
            aria-live="polite"
            className="flex items-start gap-2 p-2 rounded-[var(--radius-sm)] bg-[var(--warning-subtle)] border border-[var(--surface-border)]"
            style={{ borderLeft: '3px solid var(--warning)' }}
          >
            <TriangleAlert size={14} aria-hidden="true" style={{ color: 'var(--warning)', flexShrink: 0, marginTop: 2 }} />
            <p className="text-xs leading-[var(--lh-normal)]"><span className="font-semibold text-[var(--text-primary)]">{bannerCopy[premoveNotice]}</span></p>
          </div>
        );
      })()}

      {/* Config Form */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <label htmlFor="play-color-select" className="font-semibold text-[var(--text-secondary)]">
            Play As:
          </label>
          <select
            id="play-color-select"
            data-testid="play-color-select"
            aria-label="Choose your colour"
            value={colorChoice}
            disabled={playMode.active && !playMode.gameResult}
            onChange={(e) => setColorChoice(e.target.value as 'w' | 'b' | 'random')}
            className="p-1 bg-[var(--surface-2)] text-[var(--text-primary)] border border-[var(--surface-border)] rounded text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="w">White</option>
            <option value="b">Black</option>
            <option value="random">Random</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label htmlFor="play-strength-input" className="font-semibold text-[var(--text-secondary)]">
              Strength (Elo):
            </label>
            <span className="font-mono font-bold text-[var(--primary)]">{strength}</span>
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
          <div className="flex justify-between text-[10px] text-[var(--text-muted)] font-medium">
            <span>1320 (Beginner)</span>
            <span>2200 (Master)</span>
            <span>3190 (Max)</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label htmlFor="play-movetime-input" className="font-semibold text-[var(--text-secondary)]">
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
            className="p-1 w-20 bg-[var(--surface-2)] text-[var(--text-primary)] border border-[var(--surface-border)] rounded text-xs text-right font-mono focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-2 pt-1 border-t border-[var(--surface-border)]">
        {!playMode.active || playMode.gameResult ? (
          <button
            type="button"
            data-testid="start-play-btn"
            aria-label="Start new game against Stockfish"
            onClick={handleStart}
            className="btn-primary w-full py-1.5 px-3 text-xs"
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
              className="btn-secondary flex-1 py-1 px-2 text-xs disabled:opacity-50"
            >
              Undo Move Pair
            </button>
            <button
              type="button"
              data-testid="resign-play-btn"
              aria-label="Resign game against Stockfish"
              onClick={handleResign}
              disabled={playMode.isThinking}
              className="py-1 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-semibold rounded border border-rose-500/30 transition text-xs disabled:opacity-50"
            >
              Resign
            </button>
            <button
              type="button"
              data-testid="stop-play-btn"
              aria-label="Leave play mode"
              onClick={stopPlayGame}
              className="btn-secondary py-1 px-2 text-xs"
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
