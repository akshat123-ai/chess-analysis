import React, { useState, useEffect, useRef, memo, useCallback, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { getNodeAtPath, ChessPosition, CLASS_SYMBOLS } from '@chess/core';
import { PromotionDialog } from './PromotionDialog';
import { MoveArrowsOverlay, MoveArrowsLegend } from './MoveArrows';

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
  tabIndex: number;
  rankText: string | null;
  fileText: string | null;
  classBadge?: { class: string; symbol: string; provisional?: boolean } | null;
  onPointerDown: (e: React.PointerEvent, sq: string) => void;
  onPointerUp: (e: React.PointerEvent, sq: string) => void;
  onPointerEnter: (sq: string) => void;
  onKeyDown: (e: React.KeyboardEvent, sq: string) => void;
}

const Square = memo(({ square, piece, isLight, isSelected, isLastMove, isKingInCheck, isLegalTarget, isDragged, tabIndex, rankText, fileText, classBadge, onPointerDown, onPointerUp, onPointerEnter, onKeyDown }: SquareProps) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedSquares = ((window.__renderedSquares || 0) + 1);
  }
  let bgClass = isLight ? 'bg-[#ebecd0]' : 'bg-[#739552]';
  if (isLastMove) bgClass = isLight ? 'bg-[#f5f682]' : 'bg-[#b9ca43]';
  if (isSelected) bgClass = 'bg-[#f5f682]';
  if (isKingInCheck) bgClass = 'bg-[#ff6961]';

  return (
    <div
      data-testid={`square-${square}`}
      role="button"
      tabIndex={tabIndex}
      aria-label={`${square} ${piece ? piece.color + piece.type : 'empty'}`}
      onPointerDown={(e) => onPointerDown(e, square)}
      onPointerUp={(e) => onPointerUp(e, square)}
      onPointerEnter={() => onPointerEnter(square)}
      onKeyDown={(e) => onKeyDown(e, square)}
      style={{ aspectRatio: '1 / 1' }}
      className={`relative flex items-center justify-center outline-none ${bgClass}`}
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
      {classBadge && (
        <div
          data-testid="board-class-badge"
          aria-label={`${classBadge.class}${classBadge.provisional ? ' (provisional)' : ''}`}
          className={`absolute top-0.5 right-0.5 z-30 text-[10px] sm:text-xs font-black px-1 rounded shadow select-none pointer-events-none ${
            classBadge.provisional
              ? 'border border-dashed border-amber-400 bg-amber-500 text-white'
              : 'bg-slate-900/90 text-white'
          }`}
        >
          {classBadge.symbol}
        </div>
      )}
      {rankText && <span className={`absolute top-0.5 left-1 text-[10px] sm:text-xs font-bold ${isLight ? 'text-[#739552]' : 'text-[#ebecd0]'}`}>{rankText}</span>}
      {fileText && <span className={`absolute bottom-0.5 right-1 text-[10px] sm:text-xs font-bold ${isLight ? 'text-[#739552]' : 'text-[#ebecd0]'}`}>{fileText}</span>}
    </div>
  );
}, (prev, next) => {
  return (
    prev.square === next.square &&
    prev.isLight === next.isLight &&
    prev.isSelected === next.isSelected &&
    prev.isLastMove === next.isLastMove &&
    prev.isKingInCheck === next.isKingInCheck &&
    prev.isLegalTarget === next.isLegalTarget &&
    prev.isDragged === next.isDragged &&
    prev.tabIndex === next.tabIndex &&
    prev.rankText === next.rankText &&
    prev.fileText === next.fileText &&
    prev.piece?.type === next.piece?.type &&
    prev.piece?.color === next.piece?.color &&
    prev.classBadge?.class === next.classBadge?.class &&
    prev.classBadge?.provisional === next.classBadge?.provisional
  );
});

export const ChessBoard: React.FC = () => {
  const tree = useChessStore(s => s.tree);
  const currentPath = useChessStore(s => s.currentPath);
  const makeMove = useChessStore(s => s.makeMove);
  const positionCounts = useChessStore(s => s.positionCounts);
  const previewFen = useChessStore(s => s.previewFen);
  const previewPath = useChessStore(s => s.previewPath);
  const flipped = useChessStore(s => s.flipped);
  const toggleFlipped = useChessStore(s => s.toggleFlipped);
  const showBestMoveArrow = useChessStore(s => s.showBestMoveArrow);
  const showPlayedMoveArrow = useChessStore(s => s.showPlayedMoveArrow);
  const setShowBestMoveArrow = useChessStore(s => s.setShowBestMoveArrow);
  const setShowPlayedMoveArrow = useChessStore(s => s.setShowPlayedMoveArrow);
  const evaluationsByFen = useChessStore(s => s.evaluationsByFen);
  const evaluationsByPly = useChessStore(s => s.evaluationsByPly);
  const liveWasm = useChessStore(s => s.liveWasm);
  const classifications = useChessStore(s => s.classification);

  const node = useMemo(() => getNodeAtPath(tree, currentPath), [tree, currentPath]);
  const currentFen = previewFen || node.fenAfter || node.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const position = useMemo(() => ChessPosition.fromFen(currentFen), [currentFen]);
  const board = useMemo(() => position.board(), [position]);

  const currentEval = evaluationsByFen?.[currentFen] || evaluationsByPly?.[currentPath.length];
  const currentClassification = classifications?.find(c => c.ply === currentPath.length) || null;
  const bestMoveUci = liveWasm?.isRunning && liveWasm.pv?.[0]
    ? liveWasm.pv[0]
    : currentEval?.evaluation?.pv?.[0] || currentEval?.variations?.[0]?.pv?.[0] || null;

  const playedMoveUci = previewPath && previewPath.length > 0
    ? previewPath[previewPath.length - 1]
    : node.children?.[0]?.uci || null;
  
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const selectedSquareRef = useRef<string | null>(null);
  const [focusedSquare, setFocusedSquare] = useState<string>('e2');
  const [promotionPending, setPromotionPending] = useState<{from: string, to: string} | null>(null);
  
  const [dragSquare, setDragSquare] = useState<string | null>(null);
  const dragSquareRef = useRef<string | null>(null);
  const [dragPos, setDragPos] = useState<{x: number, y: number} | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const positionRef = useRef(position);
  positionRef.current = position;
  const makeMoveRef = useRef(makeMove);
  makeMoveRef.current = makeMove;

  // Helpers that keep refs in sync with state
  const setSelectedSquareSync = (v: string | null) => { selectedSquareRef.current = v; setSelectedSquare(v); };
  const setDragSquareSync = (v: string | null) => { dragSquareRef.current = v; setDragSquare(v); };
  // Tracks the square the pointer is currently over during a drag
  const hoveredSquareRef = useRef<string | null>(null);

  const isCheck = position.isCheck();
  const { terminal, claimableDraw } = position.getTerminalState(positionCounts);

  const executeMove = useCallback((uci: string) => {
    makeMoveRef.current(uci);
    setSelectedSquareSync(null);
    setPromotionPending(null);
  }, []);

  const attemptMove = useCallback((from: string, to: string) => {
    const pos = positionRef.current;
    const piece = pos.pieceAt(from);
    if (!piece) return;
    
    if (piece.type === 'p' && ((piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1'))) {
      setPromotionPending({ from, to });
      return;
    }
    
    executeMove(`${from}${to}`);
  }, [executeMove]);

  const handleSquareDown = useCallback((e: React.PointerEvent, square: string) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pos = positionRef.current;
    const piece = pos.pieceAt(square);
    if (piece && piece.color === pos.turn()) {
      setDragSquareSync(square);
      setSelectedSquareSync(square);
      setDragPos({ x: e.clientX, y: e.clientY });
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch (err) {
        // Ignore in tests
      }
    } else {
      // Clicked empty or opponent square — clear drag so release uses selected
      setDragSquareSync(null);
    }
  }, []);

  const handleSquareMove = useCallback((e: React.PointerEvent) => {
    if (dragSquareRef.current) {
      setDragPos({ x: e.clientX, y: e.clientY });
      // Track which square the pointer is over via data-testid on the element under cursor
      if (boardRef.current) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const sq = el?.closest('[data-testid^="square-"]')?.getAttribute('data-testid')?.replace('square-', '');
        if (sq) hoveredSquareRef.current = sq;
      }
    }
  }, []);

  const handleSquareEnter = useCallback((square: string) => {
    if (dragSquareRef.current) hoveredSquareRef.current = square;
  }, []);

  const handleSquareUp = useCallback((e: React.PointerEvent, square: string) => {
    const currentDrag = dragSquareRef.current;
    const currentSelected = selectedSquareRef.current;
    // Use the hovered square if pointer was captured (drag scenario)
    const releaseSquare = (currentDrag && hoveredSquareRef.current) ? hoveredSquareRef.current : square;

    if (!currentDrag) {
      // Plain click release — use selectedSquare from ref
      if (currentSelected && square !== currentSelected) {
        attemptMove(currentSelected, square);
      }
      return;
    }

    // A drag was initiated
    if (releaseSquare !== currentDrag) {
      attemptMove(currentDrag, releaseSquare);
    }
    // else: released on source square — keep selected (already set in pointerdown)
    hoveredSquareRef.current = null;
    setDragSquareSync(null);
    setDragPos(null);
  }, [attemptMove]);

  const handleSquareKeyDown = useCallback((e: React.KeyboardEvent, square: string) => {
    const file = square[0];
    const rank = square[1];
    let fIdx = FILES.indexOf(file);
    let rIdx = RANKS.indexOf(rank);

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      rIdx = flipped ? Math.min(7, rIdx + 1) : Math.max(0, rIdx - 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      rIdx = flipped ? Math.max(0, rIdx - 1) : Math.min(7, rIdx + 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      fIdx = flipped ? Math.max(0, fIdx - 1) : Math.min(7, fIdx + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      fIdx = flipped ? Math.min(7, fIdx + 1) : Math.max(0, fIdx - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const pos = positionRef.current;
      if (!selectedSquareRef.current) {
        const piece = pos.pieceAt(square);
        if (piece && piece.color === pos.turn()) {
          setSelectedSquareSync(square);
        }
      } else {
        if (selectedSquareRef.current === square) {
          setSelectedSquareSync(null);
        } else {
          attemptMove(selectedSquareRef.current, square);
        }
      }
      return;
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSelectedSquareSync(null);
      setPromotionPending(null);
      return;
    } else {
      return;
    }

    const nextSquare = `${FILES[fIdx]}${RANKS[rIdx]}`;
    setFocusedSquare(nextSquare);
    const nextEl = boardRef.current?.querySelector<HTMLElement>(`[data-testid="square-${nextSquare}"]`);
    nextEl?.focus();
  }, [flipped, attemptMove]);

  const ranks = flipped ? [...RANKS].reverse() : RANKS;
  const files = flipped ? [...FILES].reverse() : FILES;

  let lastMoveFrom = '';
  let lastMoveTo = '';
  const lastMoveUci = previewPath && previewPath.length > 0 ? previewPath[previewPath.length - 1] : node.uci;
  if (lastMoveUci && lastMoveUci.length >= 4) {
    lastMoveFrom = lastMoveUci.substring(0, 2);
    lastMoveTo = lastMoveUci.substring(2, 4);
  }

  const selectedLegalTargets = new Set<string>();
  if (selectedSquare) {
    const verboseMoves = position.legalMovesVerbose();
    for (const m of verboseMoves) {
      if (m.from === selectedSquare) {
        selectedLegalTargets.add(m.to);
      }
    }
  }

  return (
    <div className="flex flex-col gap-3 items-center w-full">
      <div className="flex justify-between items-center w-full max-w-2xl px-2 text-sm text-slate-500 font-medium">
        <div className="flex flex-col">
          {terminal !== 'none' && (
            <span data-testid="game-over" className="text-red-500 font-bold uppercase tracking-wider">
              {terminal === 'checkmate' ? 'Checkmate' : 
               terminal === 'stalemate' ? 'Stalemate' : 
               terminal === 'insufficient' ? 'Draw (Insufficient Material)' :
               terminal === 'fivefold-repetition' ? 'Draw (5-fold Repetition)' :
               'Draw (75-move rule)'}
            </span>
          )}
          {claimableDraw && terminal === 'none' && (
            <span data-testid="claimable-draw" className="text-amber-500 font-semibold">
              Draw can be claimed ({claimableDraw === 'threefold' ? 'threefold repetition' : '50-move rule'})
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-4">
          <MoveArrowsLegend
            fen={currentFen}
            bestMoveUci={bestMoveUci}
            playedMoveUci={playedMoveUci}
            showBest={showBestMoveArrow}
            showPlayed={showPlayedMoveArrow}
            onToggleBest={() => setShowBestMoveArrow(!showBestMoveArrow)}
            onTogglePlayed={() => setShowPlayedMoveArrow(!showPlayedMoveArrow)}
          />

          <button 
            data-testid="flip-board"
            onClick={toggleFlipped}
            className="text-slate-400 hover:text-slate-800 transition-colors flex items-center gap-1 text-xs sm:text-sm font-semibold px-2 py-1 rounded hover:bg-slate-200"
            title="Flip Board"
            aria-label="Flip Board"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            Flip
          </button>
        </div>
      </div>

      <div 
        ref={boardRef}
        role="region"
        aria-label="Chess Board"
        className="relative w-full max-w-2xl aspect-square grid grid-cols-8 grid-rows-8 rounded-md overflow-hidden shadow-2xl border-4 border-slate-700 select-none touch-none"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gridTemplateRows: 'repeat(8, minmax(0, 1fr))' }}
        onPointerMove={handleSquareMove}
        data-testid="chess-board"
      >
        <MoveArrowsOverlay
          fen={currentFen}
          bestMoveUci={bestMoveUci}
          playedMoveUci={playedMoveUci}
          flipped={flipped}
          showBest={showBestMoveArrow}
          showPlayed={showPlayedMoveArrow}
        />
        {ranks.map((rank, rIdx) => 
          files.map((file, fIdx) => {
            const square = `${file}${rank}`;
            const logicalRIdx = flipped ? 7 - rIdx : rIdx;
            const logicalFIdx = flipped ? 7 - fIdx : fIdx;
            const isLight = (logicalRIdx + logicalFIdx) % 2 === 0;
            
            const piece = board[RANKS.indexOf(rank)][FILES.indexOf(file)];
            
            const isLastMove = lastMoveFrom === square || lastMoveTo === square;
            const isDestOfLastMove = square === lastMoveTo;
            const classBadge = isDestOfLastMove && currentClassification
              ? {
                  class: currentClassification.class,
                  symbol: CLASS_SYMBOLS[currentClassification.class] || '',
                  provisional: currentClassification.provisional,
                }
              : null;
            
            return (
              <Square
                key={square}
                square={square}
                piece={piece || undefined}
                isLight={isLight}
                isSelected={selectedSquare === square}
                isLastMove={isLastMove}
                isKingInCheck={isCheck && piece?.type === 'k' && piece?.color === position.turn()}
                isLegalTarget={selectedLegalTargets.has(square)}
                isDragged={dragSquare === square}
                tabIndex={square === focusedSquare ? 0 : -1}
                rankText={fIdx === 0 ? rank : null}
                fileText={rIdx === 7 ? file : null}
                classBadge={classBadge}
                onPointerDown={handleSquareDown}
                onPointerUp={handleSquareUp}
                onPointerEnter={handleSquareEnter}
                onKeyDown={handleSquareKeyDown}
              />
            );
          })
        )}

        {promotionPending && (
          <PromotionDialog 
            color={position.turn()} 
            fileIndex={flipped ? 7 - FILES.indexOf(promotionPending.to[0]) : FILES.indexOf(promotionPending.to[0])}
            onSelect={(pieceStr) => executeMove(`${promotionPending.from}${promotionPending.to}${pieceStr}`)}
            onCancel={() => {
              const fromSq = promotionPending.from;
              setPromotionPending(null);
              setFocusedSquare(fromSq);
              const el = boardRef.current?.querySelector<HTMLElement>(`[data-testid="square-${fromSq}"]`);
              el?.focus();
            }}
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
