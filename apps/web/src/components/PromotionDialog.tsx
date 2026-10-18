import React, { useEffect, useRef } from 'react';
import { useChessStore } from '../store/chessStore';

interface PromotionDialogProps {
  color: 'w' | 'b';
  onSelect: (piece: string) => void;
  onCancel: () => void;
  fileIndex: number;
}

const PIECE_NAMES: Record<string, string> = {
  q: 'Queen',
  r: 'Rook',
  b: 'Bishop',
  n: 'Knight',
};

export const PromotionDialog: React.FC<PromotionDialogProps> = ({ color, onSelect, onCancel, fileIndex }) => {
  const pieces = ['q', 'r', 'b', 'n'];
  const firstButtonRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const pieceSet = useChessStore((s) => s.pieceSet);

  useEffect(() => {
    openerRef.current = document.activeElement as HTMLElement;
    firstButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
        openerRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onCancel]);

  const handleContainerKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      const buttons = containerRef.current?.querySelectorAll<HTMLButtonElement>('button');
      if (!buttons) return;
      const idx = Array.from(buttons).indexOf(document.activeElement as HTMLButtonElement);
      const nextIdx = (idx + 1) % buttons.length;
      buttons[nextIdx]?.focus();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const buttons = containerRef.current?.querySelectorAll<HTMLButtonElement>('button');
      if (!buttons) return;
      const idx = Array.from(buttons).indexOf(document.activeElement as HTMLButtonElement);
      const prevIdx = (idx - 1 + buttons.length) % buttons.length;
      buttons[prevIdx]?.focus();
    }
  };

  return (
    <div
      role="dialog"
      data-testid="promotion-dialog"
      aria-label="Choose promotion piece"
      aria-modal="true"
      className="absolute inset-0 z-50 flex items-center justify-center"
      onClick={onCancel}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-xs" />
      <div
        ref={containerRef}
        onKeyDown={handleContainerKeyDown}
        className="absolute flex flex-col bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-xl shadow-2xl p-1 overflow-hidden"
        style={{
          zIndex: 1001,
          left: `${(fileIndex / 8) * 100}%`,
          top: color === 'w' ? '0' : 'auto',
          bottom: color === 'b' ? '0' : 'auto',
          width: '12.5%',
          height: '50%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {pieces.map((p, idx) => {
          const pieceCode = `${color}${p.toUpperCase()}`;
          const pieceSrc = pieceSet === 'merida' ? `/pieces/merida/${pieceCode}.svg` : `/pieces/${pieceCode}.svg`;
          return (
            <button
              key={p}
              ref={idx === 0 ? firstButtonRef : undefined}
              data-testid={`promotion-${p}`}
              aria-label={`Promote to ${PIECE_NAMES[p]}`}
              onClick={() => onSelect(p)}
              className="flex-1 hover:bg-[var(--surface-hover)] focus:bg-[var(--accent-subtle)] focus:ring-2 focus:ring-[var(--accent)] w-full flex items-center justify-center transition-colors outline-none rounded-sm"
            >
              <img src={pieceSrc} alt={PIECE_NAMES[p]} className="w-full h-full p-1 pointer-events-none drop-shadow-sm" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
