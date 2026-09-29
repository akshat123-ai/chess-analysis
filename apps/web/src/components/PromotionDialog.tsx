import React from 'react';

interface PromotionDialogProps {
  color: 'w' | 'b';
  onSelect: (piece: string) => void;
  onCancel: () => void;
  fileIndex: number;
}

export const PromotionDialog: React.FC<PromotionDialogProps> = ({ color, onSelect, onCancel, fileIndex }) => {
  const pieces = ['q', 'r', 'b', 'n'];
  
  return (
    <div className="absolute inset-0 z-50" onClick={onCancel}>
      <div className="absolute inset-0 bg-black/20" />
      <div 
        className="absolute flex flex-col bg-slate-200 rounded-xl shadow-2xl p-1 z-10 overflow-hidden border border-slate-300"
        style={{
          left: `${(fileIndex / 8) * 100}%`,
          top: color === 'w' ? '0' : 'auto',
          bottom: color === 'b' ? '0' : 'auto',
          width: '12.5%',
          height: '50%'
        }}
        onClick={e => e.stopPropagation()}
      >
        {pieces.map(p => (
          <button
            key={p}
            data-testid={`promotion-${p}`}
            onClick={() => onSelect(p)}
            className="flex-1 hover:bg-slate-400/50 w-full flex items-center justify-center transition-colors"
          >
            <img src={`/pieces/${color}${p.toUpperCase()}.svg`} alt={p} className="w-full h-full p-1" />
          </button>
        ))}
      </div>
    </div>
  );
};
