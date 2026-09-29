import React, { useState, useEffect, useRef, memo } from 'react';
import { useChessStore } from '../store/chessStore';
import { getNodeAtPath, ChessPosition } from '@chess/core';
import { PromotionDialog } from './PromotionDialog';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

interface SquareProps {
  square: string;
  piece: { type: string, color: 'w'|'b' } | undefined;
  isLight: boolean;
  isSelected: boolean;
  isLastMove: boolean;
  isKingInCheck: boolean;
  isLegalTarget: boolean;
  isDragged: boolean;
  rankText: string | null;
  fileText: string | null;
  onPointerDown: (e: React.PointerEvent, sq: string) => void;
  onPointerUp: (e: React.PointerEvent, sq: string) => void;
}

const Square = memo(({ square, piece, isLight, isSelected, isLastMove, isKingInCheck, isLegalTarget, isDragged, rankText, fileText, onPointerDown, onPointerUp }: SquareProps) => {
  let bgClass = isLight ? 'bg-[#ebecd0]' : 'bg-[#739552]';
  if (isLastMove) bgClass = isLight ? 'bg-[#f5f682]' : 'bg-[#b9ca43]';
  if (isSelected) bgClass = 'bg-[#f5f682]';
  if (isKingInCheck) bgClass = 'bg-[#ff6961]';

  return (
    <div
      data-testid={`square-${square}`}
      aria-label={`${square} ${piece ? piece.color + piece.type : 'empty'}`}
      onPointerDown={(e) => onPointerDown(e, square)}
      onPointerUp={(e) => onPointerUp(e, square)}
      style={{ aspectRatio: '1 / 1' }}
      className={`relative flex items-center justify-center ${bgClass}`}
    >
      {isLegalTarget && (
        <div className={`pointer-events-none absolute rounded-full bg-black/20 ${piece ? 'w-full h-full ring-4 ring-inset ring-black/20 bg-transparent' : 'w-[30%] h-[30%]'}`} />
      )}
      {piece && (
        <img
          data-testid={`piece-${piece.color}${piece.type}`}
          src={`/pieces/${piece.color}${piece.type.toUpperCase()}.svg`}
          alt={`${piece.color}${piece.type}`}
          draggable={false}
          className={`pointer-events-none w-[90%] h-[90%] transition-transform ${isDragged ? 'opacity-50' : 'opacity-100'} ${isKingInCheck ? 'drop-shadow-[0_0_8px_rgba(255,0,0,0.8)]' : 'drop-shadow-md'}`}
        />
      )}
      {rankText && <span className={`absolute top-0.5 left-1 text-[10px] sm:text-xs font-bold ${isLight ? 'text-[#739552]' : 'text-[#ebecd0]'}`}>{rankText}</span>}
      {fileText && <span className={`absolute bottom-0.5 right-1 text-[10px] sm:text-xs font-bold ${isLight ? 'text-[#739552]' : 'text-[#ebecd0]'}`}>{fileText}</span>}
    </div>
  );
});

export const ChessBoard: React.FC = () => {
  const { tree, currentPath, makeMove } = useChessStore();
  const node = getNodeAtPath(tree, currentPath);
  
  const position = ChessPosition.fromFen(node.fenAfter);
  const board = position.board();
  
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [promotionPending, setPromotionPending] = useState<{from: string, to: string} | null>(null);
  
  const [dragSquare, setDragSquare] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{x: number, y: number} | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const isCheck = position.isCheck();
  const { terminal, claimableDraw } = position.getTerminalState();
  const legalMoves = position.legalMoves();
  
  const handleSquareDown = (e: React.PointerEvent, square: string) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const piece = position.pieceAt(square);
    if (piece && piece.color === position.turn()) {
      setDragSquare(square);
      setSelectedSquare(square);
      setDragPos({ x: e.clientX, y: e.clientY });
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch (err) {
        // Ignore in tests
      }
    }
  };

  const handleSquareMove = (e: React.PointerEvent) => {
    if (dragSquare) {
      setDragPos({ x: e.clientX, y: e.clientY });
    }
  };

  const handleSquareUp = (e: React.PointerEvent, square: string) => {
    if (!dragSquare) {
      if (selectedSquare) {
        attemptMove(selectedSquare, square);
      }
      return;
    }

    if (square !== dragSquare) {
      // This was a distinct click on a different square, pointer was not captured
      attemptMove(dragSquare, square);
    } else if (boardRef.current) {
      // Pointer was captured, calculate target from coordinates
      const rect = boardRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      let fileIdx = Math.floor((x / rect.width) * 8);
      let rankIdx = Math.floor((y / rect.height) * 8);
      
      if (flipped) {
        fileIdx = 7 - fileIdx;
        rankIdx = 7 - rankIdx;
      }

      if (fileIdx >= 0 && fileIdx < 8 && rankIdx >= 0 && rankIdx < 8) {
        const targetSquare = `${FILES[fileIdx]}${RANKS[rankIdx]}`;
        if (targetSquare !== dragSquare) {
          attemptMove(dragSquare, targetSquare);
        } else {
          setSelectedSquare(dragSquare);
        }
      }
    }
    setDragSquare(null);
    setDragPos(null);
  };

  const attemptMove = (from: string, to: string) => {
    const piece = position.pieceAt(from);
    console.log(`attemptMove from ${from} to ${to}, piece:`, piece);
    if (!piece) return;
    
    if (piece.type === 'p' && ((piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1'))) {
      console.log('Setting promotion pending!');
      setPromotionPending({ from, to });
      return;
    }
    
    executeMove(`${from}${to}`);
  };

  const executeMove = (uci: string) => {
    makeMove(uci);
    setSelectedSquare(null);
    setPromotionPending(null);
  };

  const ranks = flipped ? [...RANKS].reverse() : RANKS;
  const files = flipped ? [...FILES].reverse() : FILES;

  let lastMoveFrom = '';
  let lastMoveTo = '';
  if (node.uci && node.uci.length >= 4) {
    lastMoveFrom = node.uci.substring(0, 2);
    lastMoveTo = node.uci.substring(2, 4);
  }

  const selectedLegalTargets = new Set<string>();
  if (selectedSquare) {
    const verboseMoves = (position as any).chess.moves({ verbose: true });
    for (const m of verboseMoves) {
      if (m.from === selectedSquare) {
        selectedLegalTargets.add(m.to);
      }
    }
  }

  return (
    <div className="flex flex-col gap-4 items-center w-full">
      <div className="flex justify-between w-full max-w-2xl px-2 text-sm text-slate-500 font-medium">
        <div className="flex flex-col">
          {terminal !== 'none' && (
            <span className="text-red-500 font-bold uppercase tracking-wider">
              {terminal === 'checkmate' ? 'Checkmate' : 
               terminal === 'stalemate' ? 'Stalemate' : 
               terminal === 'insufficient' ? 'Draw (Insufficient Material)' :
               terminal === 'fivefold-repetition' ? 'Draw (5-fold Repetition)' :
               'Draw (75-move rule)'}
            </span>
          )}
          {claimableDraw && terminal === 'none' && (
            <span className="text-amber-500 font-semibold">
              Draw can be claimed ({claimableDraw === 'threefold' ? 'threefold repetition' : '50-move rule'})
            </span>
          )}
        </div>
        <button 
          data-testid="flip-board"
          onClick={() => setFlipped(!flipped)}
          className="text-slate-400 hover:text-slate-800 transition-colors flex items-center gap-1"
          title="Flip Board"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          Flip
        </button>
      </div>

      <div 
        ref={boardRef}
        className="relative w-full max-w-2xl aspect-square grid grid-cols-8 grid-rows-8 rounded-md overflow-hidden shadow-2xl border-4 border-slate-700 select-none touch-none"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gridTemplateRows: 'repeat(8, minmax(0, 1fr))' }}
        onPointerMove={handleSquareMove}
        data-testid="chess-board"
      >
        {ranks.map((rank, rIdx) => 
          files.map((file, fIdx) => {
            const square = `${file}${rank}`;
            const logicalRIdx = flipped ? 7 - rIdx : rIdx;
            const logicalFIdx = flipped ? 7 - fIdx : fIdx;
            const isLight = (logicalRIdx + logicalFIdx) % 2 === 0;
            
            const piece = board[RANKS.indexOf(rank)][FILES.indexOf(file)];
            
            return (
              <Square
                key={square}
                square={square}
                piece={piece ? { type: piece.type, color: piece.color } : undefined}
                isLight={isLight}
                isSelected={selectedSquare === square}
                isLastMove={lastMoveFrom === square || lastMoveTo === square}
                isKingInCheck={isCheck && piece?.type === 'k' && piece?.color === position.turn()}
                isLegalTarget={selectedLegalTargets.has(square)}
                isDragged={dragSquare === square}
                rankText={fIdx === 0 ? rank : null}
                fileText={rIdx === 7 ? file : null}
                onPointerDown={handleSquareDown}
                onPointerUp={handleSquareUp}
              />
            );
          })
        )}

        {promotionPending && (
          <PromotionDialog 
            color={position.turn()} 
            fileIndex={flipped ? 7 - FILES.indexOf(promotionPending.to[0]) : FILES.indexOf(promotionPending.to[0])}
            onSelect={(pieceStr) => executeMove(`${promotionPending.from}${promotionPending.to}${pieceStr}`)}
            onCancel={() => setPromotionPending(null)}
          />
        )}

        {dragSquare && dragPos && (
          <div 
            className="fixed pointer-events-none z-50 w-[12.5%] max-w-[5rem] aspect-square flex items-center justify-center"
            style={{
              left: dragPos.x,
              top: dragPos.y,
              transform: 'translate(-50%, -50%)'
            }}
          >
            {(() => {
              const p = position.pieceAt(dragSquare);
              if (!p) return null;
              return <img src={`/pieces/${p.color}${p.type.toUpperCase()}.svg`} alt="dragged" className="w-[90%] h-[90%] drop-shadow-2xl scale-125" />;
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
