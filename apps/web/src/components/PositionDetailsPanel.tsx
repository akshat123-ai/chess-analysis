import React, { useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { getPositionDetails, getNodeAtPath } from '@chess/core';

export interface PositionDetailsPanelProps {
  fen?: string;
  pgn?: string;
  isActive?: boolean;
}

const EMPTY_PATH: number[] = [];

export const PositionDetailsPanel = React.memo<PositionDetailsPanelProps>(({
  fen: propFen,
  pgn: propPgn,
  isActive = true,
}) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedPositionDetails = ((window.__renderedPositionDetails || 0) + 1);
  }
  const storeTree = useChessStore(s => s.tree);
  const storeCurrentPath = useChessStore(s => (isActive ? s.currentPath : EMPTY_PATH));
  const storePreviewFen = useChessStore(s => (isActive ? s.previewFen : null));
  const storePgn = useChessStore(s => s.pgn);

  const currentFen = useMemo(() => {
    if (!isActive) return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    if (propFen) return propFen;
    try {
      const node = getNodeAtPath(storeTree, storeCurrentPath);
      return (
        storePreviewFen ||
        node.fenAfter ||
        node.fenBefore ||
        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
      );
    } catch {
      return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }
  }, [isActive, propFen, storePreviewFen, storeTree, storeCurrentPath]);

  const pgn = propPgn !== undefined ? propPgn : storePgn;

  const details = useMemo(() => {
    if (!isActive) {
      return {
        sideToMove: 'White',
        moveNumber: 1,
        halfmoveClock: 0,
        castlingRights: 'KQkq',
        enPassantSquare: 'None',
        claimableDraw: null,
        gameResult: null,
        materialBalance: { white: 39, black: 39, diff: 0 },
      };
    }
    return getPositionDetails(currentFen);
  }, [isActive, currentFen]);

  const materialDiffText =
    details.materialBalance.diff > 0
      ? `+${details.materialBalance.diff} (White)`
      : details.materialBalance.diff < 0
      ? `${details.materialBalance.diff} (Black)`
      : 'Equal';

  return (
    <div
      data-testid="position-details-panel"
      role="region"
      aria-label="Position details panel"
      className="bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg p-4 text-[var(--text-primary)] shadow-md flex flex-col gap-4"
    >
      <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] border-b border-[var(--surface-border)] pb-2">
        Position Details & Metadata
      </h2>

      {/* Grid of Chess Details */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] flex flex-col">
          <span className="text-[var(--text-secondary)] font-medium">Side to Move</span>
          <span data-testid="pos-details-turn" className="font-bold text-[var(--text-primary)] text-sm">
            {details.sideToMove}
          </span>
        </div>

        <div className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] flex flex-col">
          <span className="text-[var(--text-secondary)] font-medium">Move Number</span>
          <span data-testid="pos-details-move-num" className="font-bold text-[var(--text-primary)] text-sm">
            {details.moveNumber}
          </span>
        </div>

        <div className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] flex flex-col">
          <span className="text-[var(--text-secondary)] font-medium">Halfmove Clock</span>
          <span data-testid="pos-details-halfmove" className="font-bold text-[var(--text-primary)] text-sm font-mono">
            {details.halfmoveClock}
          </span>
        </div>

        <div className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] flex flex-col">
          <span className="text-[var(--text-secondary)] font-medium">Castling Rights</span>
          <span data-testid="pos-details-castling" className="font-bold text-[var(--text-primary)] text-sm font-mono">
            {details.castlingRights}
          </span>
        </div>

        <div className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] flex flex-col">
          <span className="text-[var(--text-secondary)] font-medium">En Passant Square</span>
          <span data-testid="pos-details-ep" className="font-bold text-[var(--text-primary)] text-sm font-mono">
            {details.enPassantSquare}
          </span>
        </div>

        <div className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] flex flex-col">
          <span className="text-[var(--text-secondary)] font-medium">Claimable Draw</span>
          <span
            data-testid="pos-details-claimable-draw"
            className={`font-bold text-sm ${details.claimableDraw ? 'text-amber-500 dark:text-amber-400' : 'text-[var(--text-primary)]'}`}
          >
            {details.claimableDraw || 'None'}
          </span>
        </div>

        <div className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] flex flex-col col-span-2">
          <span className="text-[var(--text-secondary)] font-medium">Game Result</span>
          <span
            data-testid="pos-details-result"
            className={`font-bold text-sm ${details.gameResult ? 'text-blue-500 dark:text-blue-300' : 'text-[var(--text-primary)]'}`}
          >
            {details.gameResult || 'In progress'}
          </span>
        </div>
      </div>

      {/* Material Balance */}
      <div className="bg-[var(--surface-2)] p-3 rounded border border-[var(--surface-border)] text-xs flex justify-between items-center">
        <span className="font-semibold text-[var(--text-secondary)]">Material Balance:</span>
        <div data-testid="pos-details-material" className="flex items-center gap-3 font-mono">
          <span className="text-[var(--text-secondary)]">
            W: <strong className="text-[var(--text-primary)]">{details.materialBalance.white}</strong>
          </span>
          <span className="text-[var(--text-secondary)]">
            B: <strong className="text-[var(--text-primary)]">{details.materialBalance.black}</strong>
          </span>
          <span
            className={`font-bold px-2 py-0.5 rounded text-[11px] ${
              details.materialBalance.diff > 0
                ? 'bg-blue-600/20 text-blue-500 dark:text-blue-300'
                : details.materialBalance.diff < 0
                ? 'bg-purple-600/20 text-purple-500 dark:text-purple-300'
                : 'bg-[var(--surface-3)] text-[var(--text-secondary)]'
            }`}
          >
            {materialDiffText}
          </span>
        </div>
      </div>

      {/* FEN Panel */}
      <div className="flex flex-col gap-1 text-xs">
        <div className="flex justify-between items-center">
          <span className="font-bold text-[var(--text-secondary)]">Current FEN</span>
          <button
            data-testid="copy-fen-btn"
            aria-label="Copy current FEN to clipboard"
            onClick={() => {
              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                navigator.clipboard.writeText(currentFen);
              }
            }}
            className="text-[11px] text-[var(--primary)] hover:underline font-medium"
          >
            Copy FEN
          </button>
        </div>
        <div
          data-testid="pos-details-fen"
          className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] font-mono text-[11px] text-[var(--text-primary)] break-all select-all"
        >
          {currentFen}
        </div>
      </div>

      {/* PGN Panel */}
      {pgn && (
        <div className="flex flex-col gap-1 text-xs">
          <span className="font-bold text-[var(--text-secondary)]">PGN</span>
          <div
            data-testid="pos-details-pgn"
            className="bg-[var(--surface-2)] p-2 rounded border border-[var(--surface-border)] font-mono text-[11px] text-[var(--text-secondary)] max-h-24 overflow-y-auto break-words select-all"
          >
            {pgn}
          </div>
        </div>
      )}
    </div>
  );
});
PositionDetailsPanel.displayName = 'PositionDetailsPanel';
