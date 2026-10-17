import React, { useState, useEffect, useRef, memo, useCallback, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { getNodeAtPath, ChessPosition, CLASS_SYMBOLS, LegalTarget } from '@chess/core';
import { PromotionDialog } from './PromotionDialog';
import { MoveArrowsOverlay, MoveArrowsLegend } from './MoveArrows';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

interface SquareProps {
  square: string;
  piece: { type: string; color: 'w' | 'b' } | undefined;
  isLight: boolean;
  isSelected: boolean;
  isLastMove: boolean;
  isKingInCheck: boolean;
  targetInfo?: LegalTarget | null;
  isDragged: boolean;
  isHovered: boolean;
  tabIndex: number;
  rankText: string | null;
  fileText: string | null;
  classBadge?: { class: string; symbol: string; provisional?: boolean } | null;
  onPointerDown: (e: React.PointerEvent, sq: string) => void;
  onPointerUp: (e: React.PointerEvent, sq: string) => void;
  onPointerEnter: (sq: string) => void;
  onKeyDown: (e: React.KeyboardEvent, sq: string) => void;
  onTargetClick: (sq: string) => void;
}

const Square = memo(
  ({
    square,
    piece,
    isLight,
    isSelected,
    isLastMove,
    isKingInCheck,
    targetInfo,
    isDragged,
    isHovered,
    tabIndex,
    rankText,
    fileText,
    classBadge,
    onPointerDown,
    onPointerUp,
    onPointerEnter,
    onKeyDown,
    onTargetClick,
  }: SquareProps) => {
    if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
      window.__renderedSquares = (window.__renderedSquares || 0) + 1;
    }

    const isLegalTarget = !!targetInfo;
    const isCapture = !!targetInfo?.isCapture;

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
        onClick={() => {
          if (isLegalTarget) {
            onTargetClick(square);
          }
        }}
        className={`chess-square ${isLight ? 'chess-square-light' : 'chess-square-dark'} ${
          isSelected ? 'chess-square-selected' : ''
        } ${isLastMove ? (isLight ? 'chess-square-last-move-light' : 'chess-square-last-move-dark') : ''} ${
          isKingInCheck ? 'chess-king-check' : ''
        } ${isHovered ? 'chess-square-hovered' : ''}`}
      >
        {isLegalTarget && (
          isCapture ? (
            <div
              data-testid="target-ring"
              data-target-square={square}
              data-indicator-type="ring"
              aria-hidden="true"
              className="chess-target-ring"
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                onTargetClick(square);
              }}
            />
          ) : (
            <div
              data-testid="target-dot"
              data-target-square={square}
              data-indicator-type="dot"
              aria-hidden="true"
              className="chess-target-dot"
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                onTargetClick(square);
              }}
            />
          )
        )}
        {piece && (
          <img
            data-testid={`piece-${piece.color}${piece.type}`}
            src={`/pieces/${piece.color}${piece.type.toUpperCase()}.svg`}
            alt={`${piece.color}${piece.type}`}
            draggable={false}
            className={`chess-piece chess-piece-animated ${
              isDragged ? 'opacity-40' : 'opacity-100'
            } ${isKingInCheck ? 'drop-shadow-[0_0_8px_rgba(255,0,0,0.8)]' : 'drop-shadow-md'}`}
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
        {rankText && (
          <span
            className={`chess-coord chess-coord-rank ${
              isLight ? 'text-[#739552]' : 'text-[#ebecd0]'
            }`}
          >
            {rankText}
          </span>
        )}
        {fileText && (
          <span
            className={`chess-coord chess-coord-file ${
              isLight ? 'text-[#739552]' : 'text-[#ebecd0]'
            }`}
          >
            {fileText}
          </span>
        )}
      </div>
    );
  },
  (prev, next) => {
    return (
      prev.square === next.square &&
      prev.isLight === next.isLight &&
      prev.isSelected === next.isSelected &&
      prev.isLastMove === next.isLastMove &&
      prev.isKingInCheck === next.isKingInCheck &&
      prev.targetInfo === next.targetInfo &&
      prev.isDragged === next.isDragged &&
      prev.isHovered === next.isHovered &&
      prev.tabIndex === next.tabIndex &&
      prev.rankText === next.rankText &&
      prev.fileText === next.fileText &&
      prev.piece?.type === next.piece?.type &&
      prev.piece?.color === next.piece?.color &&
      prev.classBadge?.class === next.classBadge?.class &&
      prev.classBadge?.provisional === next.classBadge?.provisional
    );
  }
);

export const ChessBoard: React.FC = () => {
  const tree = useChessStore((s) => s.tree);
  const currentPath = useChessStore((s) => s.currentPath);
  const makeMove = useChessStore((s) => s.makeMove);
  const positionCounts = useChessStore((s) => s.positionCounts);
  const previewFen = useChessStore((s) => s.previewFen);
  const previewPath = useChessStore((s) => s.previewPath);
  const flipped = useChessStore((s) => s.flipped);
  const toggleFlipped = useChessStore((s) => s.toggleFlipped);
  const showBestMoveArrow = useChessStore((s) => s.showBestMoveArrow);
  const showPlayedMoveArrow = useChessStore((s) => s.showPlayedMoveArrow);
  const setShowBestMoveArrow = useChessStore((s) => s.setShowBestMoveArrow);
  const setShowPlayedMoveArrow = useChessStore((s) => s.setShowPlayedMoveArrow);
  const evaluationsByFen = useChessStore((s) => s.evaluationsByFen);
  const evaluationsByPly = useChessStore((s) => s.evaluationsByPly);
  const liveWasm = useChessStore((s) => s.liveWasm);
  const classifications = useChessStore((s) => s.classification);
  const resigned = useChessStore((s) => s.resigned);
  const undoMove = useChessStore((s) => s.undoMove);
  const redoMove = useChessStore((s) => s.redoMove);
  const newGame = useChessStore((s) => s.newGame);
  const resign = useChessStore((s) => s.resign);

  const node = useMemo(() => getNodeAtPath(tree, currentPath), [tree, currentPath]);
  const currentFen =
    previewFen || node.fenAfter || node.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const position = useMemo(() => ChessPosition.fromFen(currentFen), [currentFen]);
  const board = useMemo(() => position.board(), [position]);

  const currentEval = evaluationsByFen?.[currentFen] || evaluationsByPly?.[currentPath.length];
  const currentClassification = classifications?.find((c) => c.ply === currentPath.length) || null;
  const bestMoveUci =
    liveWasm?.isRunning && liveWasm.pv?.[0]
      ? liveWasm.pv[0]
      : currentEval?.evaluation?.pv?.[0] || currentEval?.variations?.[0]?.pv?.[0] || null;

  const playedMoveUci =
    previewPath && previewPath.length > 0
      ? previewPath[previewPath.length - 1]
      : node.children?.[0]?.uci || null;

  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const selectedSquareRef = useRef<string | null>(null);
  const wasSelectedBeforeDown = useRef<boolean>(false);
  const [focusedSquare, setFocusedSquare] = useState<string>('e2');
  const [promotionPending, setPromotionPending] = useState<{ from: string; to: string } | null>(null);
  const promotionPendingRef = useRef(promotionPending);
  promotionPendingRef.current = promotionPending;

  useEffect(() => {
    setSelectedSquareSync(null);
    setDragSquareSync(null);
    setPromotionPending(null);
  }, [currentFen]);

  const isEngineThinking = useChessStore((state) => state.playMode.active && state.playMode.isThinking);

  const [dragSquare, setDragSquare] = useState<string | null>(null);
  const dragSquareRef = useRef<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredSquare, setHoveredSquare] = useState<string | null>(null);
  const hoveredSquareRef = useRef<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const positionRef = useRef(position);
  positionRef.current = position;
  const makeMoveRef = useRef(makeMove);
  makeMoveRef.current = makeMove;

  const setSelectedSquareSync = (v: string | null) => {
    selectedSquareRef.current = v;
    setSelectedSquare(v);
  };
  const setDragSquareSync = (v: string | null) => {
    dragSquareRef.current = v;
    setDragSquare(v);
  };

  const isCheck = position.isCheck();
  const { terminal, claimableDraw } = position.getTerminalState(positionCounts);

  // Legal targets computed via @chess/core helper
  const legalTargetsList: LegalTarget[] = useMemo(() => {
    if (!selectedSquare) return [];
    return position.legalTargets(selectedSquare);
  }, [position, selectedSquare]);

  const legalTargetsMap = useMemo(() => {
    const map = new Map<string, LegalTarget>();
    for (const t of legalTargetsList) {
      map.set(t.to, t);
    }
    return map;
  }, [legalTargetsList]);

  // Screen reader live announcement
  const selectionAnnouncement = useMemo(() => {
    if (!selectedSquare) return '';
    const p = position.pieceAt(selectedSquare);
    if (!p) return '';
    const PIECE_NAMES: Record<string, string> = {
      p: 'pawn',
      n: 'knight',
      b: 'bishop',
      r: 'rook',
      q: 'queen',
      k: 'king',
    };
    const name = PIECE_NAMES[p.type.toLowerCase()] || 'piece';
    const count = legalTargetsList.length;
    const targetsStr = legalTargetsList.map((t) => t.to).join(', ');
    if (count === 0) {
      return `${selectedSquare} ${name} selected, 0 moves`;
    }
    return `${selectedSquare} ${name} selected, ${count} ${count === 1 ? 'move' : 'moves'}: ${targetsStr}`;
  }, [selectedSquare, position, legalTargetsList]);

  const executeMove = useCallback((uci: string) => {
    makeMoveRef.current(uci);
    setSelectedSquareSync(null);
    setPromotionPending(null);
  }, []);

  const attemptMove = useCallback(
    (from: string, to: string) => {
      const pos = positionRef.current;
      const piece = pos.pieceAt(from);
      if (!piece) return;

      if (
        piece.type === 'p' &&
        ((piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1'))
      ) {
        setPromotionPending({ from, to });
        return;
      }

      executeMove(`${from}${to}`);
    },
    [executeMove]
  );

  const handleTargetClick = useCallback(
    (toSquare: string) => {
      if (isEngineThinking) return;
      if (selectedSquareRef.current) {
        attemptMove(selectedSquareRef.current, toSquare);
      }
    },
    [attemptMove, isEngineThinking]
  );

  const handleSquareDown = useCallback((e: React.PointerEvent, square: string) => {
    if (isEngineThinking || promotionPendingRef.current) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pos = positionRef.current;
    const piece = pos.pieceAt(square);
    wasSelectedBeforeDown.current = selectedSquareRef.current === square;

    if (piece && piece.color === pos.turn()) {
      setDragSquareSync(square);
      setSelectedSquareSync(square);
      setDragPos({ x: e.clientX, y: e.clientY });
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Ignore in tests
      }
    } else {
      // Clicked empty or opponent square
      setDragSquareSync(null);
    }
  }, []);

  const handleSquareMove = useCallback((e: React.PointerEvent) => {
    if (dragSquareRef.current) {
      setDragPos({ x: e.clientX, y: e.clientY });
      if (boardRef.current) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const sq = el?.closest('[data-testid^="square-"]')?.getAttribute('data-testid')?.replace('square-', '');
        if (sq) {
          hoveredSquareRef.current = sq;
          setHoveredSquare(sq);
        }
      }
    }
  }, []);

  const handleSquareEnter = useCallback((square: string) => {
    if (dragSquareRef.current) {
      hoveredSquareRef.current = square;
      setHoveredSquare(square);
    }
  }, []);

  const handleSquareUp = useCallback(
    (e: React.PointerEvent, square: string) => {
      if (isEngineThinking || promotionPendingRef.current) return;
      const currentDrag = dragSquareRef.current;
      const currentSelected = selectedSquareRef.current;
      const releaseSquare = currentDrag && hoveredSquareRef.current ? hoveredSquareRef.current : square;

      if (!currentDrag) {
        // Plain click release
        if (currentSelected && square !== currentSelected) {
          // If square is a legal target, make the move
          const targets = positionRef.current.legalTargets(currentSelected);
          if (targets.some((t) => t.to === square)) {
            attemptMove(currentSelected, square);
          } else {
            // Clicked non-target: if own piece, switch selection; if empty/opponent, attempt move (triggers error banner)
            const p = positionRef.current.pieceAt(square);
            if (p && p.color === positionRef.current.turn()) {
              setSelectedSquareSync(square);
            } else {
              attemptMove(currentSelected, square);
              setSelectedSquareSync(null);
            }
          }
        } else if (wasSelectedBeforeDown.current && square === currentSelected) {
          // Clicked same piece again -> deselect
          setSelectedSquareSync(null);
        }
        return;
      }

      // Drag release
      if (releaseSquare !== currentDrag) {
        const targets = positionRef.current.legalTargets(currentDrag);
        if (targets.some((t) => t.to === releaseSquare)) {
          attemptMove(currentDrag, releaseSquare);
        } else {
          // Illegal drop: snap back without changing FEN
          setSelectedSquareSync(null);
        }
      } else if (wasSelectedBeforeDown.current) {
        // Clicked and released on same selected square -> deselect
        setSelectedSquareSync(null);
      }

      hoveredSquareRef.current = null;
      setHoveredSquare(null);
      setDragSquareSync(null);
      setDragPos(null);
    },
    [attemptMove]
  );

  const handleSquareKeyDown = useCallback(
    (e: React.KeyboardEvent, square: string) => {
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
        if (!selectedSquareRef.current) {
          return; // Let global handler navigate plies
        }
        e.preventDefault();
        fIdx = flipped ? Math.max(0, fIdx - 1) : Math.min(7, fIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        if (!selectedSquareRef.current) {
          return; // Let global handler navigate plies
        }
        e.preventDefault();
        fIdx = flipped ? Math.min(7, fIdx + 1) : Math.max(0, fIdx - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (isEngineThinking) return;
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
    },
    [flipped, attemptMove]
  );

  // Global keyboard shortcuts for game feel (undo/redo/flip)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is inside an input, textarea, or contentEditable
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undoMove();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redoMove();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFlipped();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [undoMove, redoMove, toggleFlipped]);

  const ranks = flipped ? [...RANKS].reverse() : RANKS;
  const files = flipped ? [...FILES].reverse() : FILES;

  let lastMoveFrom = '';
  let lastMoveTo = '';
  const lastMoveUci = previewPath && previewPath.length > 0 ? previewPath[previewPath.length - 1] : node.uci;
  if (lastMoveUci && lastMoveUci.length >= 4) {
    lastMoveFrom = lastMoveUci.substring(0, 2);
    lastMoveTo = lastMoveUci.substring(2, 4);
  }

  const canUndo = currentPath.length > 0;
  const canRedo = (node.children?.length ?? 0) > 0;

  return (
    <div className="chess-board-wrapper">
      {/* Screen reader live announcement region */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-testid="board-live-announcer"
      >
        {selectionAnnouncement}
      </div>

      {/* Player strip / Game status & Game-Feel controls */}
      <div className="flex justify-between items-center w-full max-w-2xl px-1 py-1 text-xs sm:text-sm text-slate-600 font-medium flex-wrap gap-2">
        <div className="flex flex-col min-w-0">
          {(terminal !== 'none' || resigned) && (
            <span data-testid="game-over" className="text-red-600 font-bold uppercase tracking-wider text-xs sm:text-sm">
              {resigned
                ? `${resigned === 'w' ? 'White' : 'Black'} Resigned — ${resigned === 'w' ? 'Black' : 'White'} wins`
                : terminal === 'checkmate'
                ? `Checkmate — ${position.turn() === 'w' ? 'Black' : 'White'} wins`
                : terminal === 'stalemate'
                ? 'Stalemate — Draw'
                : terminal === 'insufficient'
                ? 'Draw (Insufficient Material)'
                : terminal === 'fivefold-repetition'
                ? 'Draw (5-fold Repetition)'
                : 'Draw (75-move rule)'}
            </span>
          )}
          {claimableDraw && terminal === 'none' && !resigned && (
            <span data-testid="claimable-draw" className="text-amber-600 font-semibold text-xs">
              Draw can be claimed ({claimableDraw === 'threefold' ? 'threefold repetition' : '50-move rule'})
            </span>
          )}
          {!terminal && !resigned && !claimableDraw && (
            <span className="text-slate-500 font-medium text-xs">
              {position.turn() === 'w' ? 'White to move' : 'Black to move'}
              {isCheck ? ' (Check!)' : ''}
            </span>
          )}
        </div>

        {/* Action buttons: Game feel + Arrow toggles */}
        <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
          <button
            data-testid="flip-board"
            onClick={toggleFlipped}
            className="text-slate-500 hover:text-slate-800 transition-colors flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded hover:bg-slate-200"
            title="Flip Board (F)"
            aria-label="Flip Board"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Flip
          </button>
          <button
            data-testid="undo-move-btn"
            tabIndex={-1}
            onClick={undoMove}
            disabled={!canUndo}
            title="Undo Move (Ctrl+Z)"
            aria-label="Undo move"
            className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-200 hover:bg-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            Undo
          </button>
          <button
            data-testid="redo-move-btn"
            tabIndex={-1}
            onClick={redoMove}
            disabled={!canRedo}
            title="Redo Move (Ctrl+Y)"
            aria-label="Redo move"
            className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-200 hover:bg-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            Redo
          </button>
          <button
            data-testid="new-game-btn"
            tabIndex={-1}
            onClick={newGame}
            title="New Game from start position"
            aria-label="New Game"
            className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-200 hover:bg-slate-300 transition"
          >
            New Game
          </button>
          <button
            data-testid="resign-btn"
            tabIndex={-1}
            onClick={resign}
            disabled={terminal !== 'none' || !!resigned}
            title="Resign game"
            aria-label="Resign"
            className="px-2 py-0.5 text-xs font-semibold rounded bg-red-100 text-red-700 hover:bg-red-200 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            Resign
          </button>

          <MoveArrowsLegend
            fen={currentFen}
            bestMoveUci={bestMoveUci}
            playedMoveUci={playedMoveUci}
            showBest={showBestMoveArrow}
            showPlayed={showPlayedMoveArrow}
            onToggleBest={() => setShowBestMoveArrow(!showBestMoveArrow)}
            onTogglePlayed={() => setShowPlayedMoveArrow(!showPlayedMoveArrow)}
          />
        </div>
      </div>

      {/* The 8x8 Chessboard */}
      <div
        ref={boardRef}
        role="region"
        aria-label="Chess Board"
        className="chess-board-aspect rounded-md overflow-hidden shadow-2xl border-4 border-slate-700"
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
            const classBadge =
              isDestOfLastMove && currentClassification
                ? {
                    class: currentClassification.class,
                    symbol: CLASS_SYMBOLS[currentClassification.class] || '',
                    provisional: currentClassification.provisional,
                  }
                : null;

            const targetInfo = legalTargetsMap.get(square) || null;

            return (
              <Square
                key={square}
                square={square}
                piece={piece || undefined}
                isLight={isLight}
                isSelected={selectedSquare === square}
                isLastMove={isLastMove}
                isKingInCheck={isCheck && piece?.type === 'k' && piece?.color === position.turn()}
                targetInfo={targetInfo}
                isDragged={dragSquare === square}
                isHovered={hoveredSquare === square}
                tabIndex={square === focusedSquare ? 0 : -1}
                rankText={fIdx === 0 ? rank : null}
                fileText={rIdx === 7 ? file : null}
                classBadge={classBadge}
                onPointerDown={handleSquareDown}
                onPointerUp={handleSquareUp}
                onPointerEnter={handleSquareEnter}
                onKeyDown={handleSquareKeyDown}
                onTargetClick={handleTargetClick}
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
            data-testid="dragged-piece"
            className="chess-dragged-piece"
            style={{
              left: dragPos.x,
              top: dragPos.y,
            }}
          >
            {(() => {
              const p = position.pieceAt(dragSquare);
              if (!p) return null;
              return (
                <img
                  src={`/pieces/${p.color}${p.type.toUpperCase()}.svg`}
                  alt="dragged"
                  className="w-full h-full drop-shadow-2xl scale-125 pointer-events-none"
                />
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
