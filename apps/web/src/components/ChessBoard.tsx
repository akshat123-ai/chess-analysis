import React, { useState, useEffect, useLayoutEffect, useRef, memo, useCallback, useMemo } from 'react';
import { useChessStore } from '../store/chessStore';
import { findPositionEvaluation, isMainlinePath, sameFen } from '../store/positionEval';
import { getNodeAtPath, ChessPosition, CLASS_SYMBOLS, LegalTarget, PlyNode, calculateMaterial, premoveTargets } from '@chess/core';
import { PromotionDialog } from './PromotionDialog';
import { EvalBar } from './EvalBar';
import { MoveArrowsOverlay, MoveArrowsLegend } from './MoveArrows';
import { AnnotationLayer } from '../features/annotations/AnnotationLayer';
import { AnnotationControls } from '../features/annotations/AnnotationLayer';
import { audioEngine } from '../features/audio/AudioEngine';
import { RotateCcw, Undo2, Redo2, PlusCircle, Flag, User, Bot } from 'lucide-react';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

// Animation token to track active animations and clean up transforms
let animationToken = 0;

// useLayoutEffect avoids a one-frame flash of the piece at its destination
// before the animation rewinds it to the source square.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface SquareProps {
  square: string;
  piece: { type: string; color: 'w' | 'b' } | undefined;
  pieceSet: 'cburnett' | 'merida' | 'spatial' | 'chessnut';
  isLight: boolean;
  isSelected: boolean;
  isLastMove: boolean;
  isLastMoveFrom?: boolean;
  isLastMoveTo?: boolean;
  isKingInCheck: boolean;
  lastMoveFrom?: string;
  lastMoveTo?: string;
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
  // Premove ghost piece (Phase 9)
  isPremoveOrigin?: boolean;
  isPremoveTarget?: boolean;
  premoveGhostPiece?: { type: string; color: 'w' | 'b' } | undefined;
  // Premove interaction gate — must be in the memo comparator so the Square
  // re-renders (and picks up the fresh handler closures) when the engine
  // starts/stops thinking or the position enters check.
  premoveGated: boolean;
  premoveBase: boolean;
}

const Square = memo(
  ({
    square,
    piece,
    pieceSet,
    isLight,
    isSelected,
    isLastMove,
    isLastMoveFrom,
    isLastMoveTo,
    isKingInCheck,
    targetInfo,
    isDragged,
    isHovered,
    tabIndex,
    rankText,
    fileText,
    classBadge,
    lastMoveFrom,
    lastMoveTo,
    flipped: propFlipped,
    onPointerDown,
    onPointerUp,
    onPointerEnter,
    onKeyDown,
    onTargetClick,
    isPremoveOrigin,
    isPremoveTarget,
    premoveGhostPiece,
    premoveGated,
    premoveBase,
  }: SquareProps & { flipped?: boolean }) => {
    if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
      window.__renderedSquares = (window.__renderedSquares || 0) + 1;
    }

    const isLegalTarget = !!targetInfo;
    const isCapture = !!targetInfo?.isCapture;

    const pieceSrc = piece
      ? `/pieces/${pieceSet === 'cburnett' ? '' : pieceSet + '/'}${piece.color}${piece.type.toUpperCase()}.svg`
      : '';

    // Animation ref for Web Animations API
    const pieceRef = useRef<HTMLImageElement>(null);
    const animationTokenRef = useRef(0);

    // Determine if this is a moved piece at destination
    const isMovedPiece = piece && lastMoveFrom && lastMoveTo && square === lastMoveTo;

    // Piece animation using Web Animations API (handles flipped board correctly)
    useIsomorphicLayoutEffect(() => {
      const img = pieceRef.current;
      const canAnimate =
        isMovedPiece &&
        img &&
        typeof img.animate === 'function' &&
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!canAnimate) {
        return;
      }

      animationTokenRef.current = ++animationToken;
      const token = animationTokenRef.current;

      const fromFile = FILES.indexOf(lastMoveFrom[0]);
      const fromRank = RANKS.indexOf(lastMoveFrom[1]);
      const toFile = FILES.indexOf(lastMoveTo[0]);
      const toRank = RANKS.indexOf(lastMoveTo[1]);

      // Adjust for flipped board: swap direction when flipped to maintain visual consistency
      const adjustedFromRow = propFlipped ? 7 - fromRank : fromRank;
      const adjustedToRow = propFlipped ? 7 - toRank : toRank;

      // Calculate animation: from source to destination.
      // Transform percentages are relative to the piece box, which is 92% of a
      // square, so one square ≈ 108.7% of the piece.
      const SQUARE_PCT = 100 / 0.92;
      const startX = (fromFile - toFile) * SQUARE_PCT;
      const startY = (adjustedFromRow - adjustedToRow) * SQUARE_PCT;

      const animation = img.animate(
        [
          { transform: `translate(${startX}%, ${startY}%)` },
          { transform: 'translate(0, 0)' }
        ],
        {
          duration: 200,
          easing: 'ease-out',
          fill: 'forwards'
        }
      );

      animation.onfinish = () => {
        if (animationTokenRef.current === token) {
          if (img) {
            img.style.transform = ''; // Clear transform cleanly
          }
        }
      };

      return () => {
        animation.cancel();
      };
    }, [isMovedPiece, lastMoveFrom, lastMoveTo, propFlipped]);

    return (
      <div
        data-sq={square}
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
        } ${isLastMove ? 'chess-square-last-move' : ''} ${
          isLastMoveFrom ? 'chess-square-last-move-from' : ''
        } ${isLastMoveTo ? 'chess-square-last-move-to' : ''} ${
          isPremoveOrigin ? 'chess-square-premove-origin' : ''
        } ${isPremoveTarget ? 'chess-square-premove-to' : ''} ${
          isKingInCheck ? 'chess-king-check' : ''
        } ${isHovered ? 'chess-square-hover' : ''}`}
      >
        {isLegalTarget &&
          (isCapture ? (
            <div
              data-testid="target-ring"
              data-target-square={square}
              data-indicator-type="ring"
              aria-hidden="true"
              className="chess-target-ring"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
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
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onTargetClick(square);
              }}
            />
          ))}

        {piece && (
          <img
            ref={pieceRef}
            data-testid={`piece-${piece.color}${piece.type}`}
            src={pieceSrc}
            alt={`${piece.color}${piece.type}`}
            draggable={false}
            className={`chess-piece chess-piece-animated ${
              isDragged ? 'opacity-30' : 'opacity-100'
            }`}
          />
        )}

        {/* Premove ghost piece at destination (Phase 9) */}
        {isPremoveTarget && premoveGhostPiece && (
          <img
            data-testid="premove-ghost"
            src={`/pieces/${pieceSet === 'cburnett' ? '' : pieceSet + '/'}${premoveGhostPiece.color}${premoveGhostPiece.type.toUpperCase()}.svg`}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="chess-piece chess-premove-ghost"
          />
        )}

        {classBadge && (
          <div
            data-testid={`class-badge-${square}`}
            aria-label={`${classBadge.class}${classBadge.provisional ? ' (provisional)' : ''}`}
            className="absolute top-0.5 right-0.5 z-25 text-[var(--font-xs)] font-bold px-[var(--space-2)] py-[var(--space-1)] rounded-[var(--radius-full)] select-none pointer-events-none animate-fade-in"
            style={{
              background: 'var(--surface-0)',
              border: '2px solid var(--accent)',
              color: 'var(--text-primary)',
              fontSize: 'var(--font-xs)',
              borderRadius: 'var(--radius-full)',
              padding: 'var(--space-1) var(--space-2)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            {classBadge.symbol}
          </div>
        )}

        {rankText && <span className="chess-coord-rank">{rankText}</span>}
        {fileText && <span className="chess-coord-file">{fileText}</span>}
      </div>
    );
  },
  (prev, next) => {
    return (
      prev.square === next.square &&
      prev.pieceSet === next.pieceSet &&
      prev.isLight === next.isLight &&
      prev.isSelected === next.isSelected &&
      prev.isLastMove === next.isLastMove &&
      prev.isLastMoveFrom === next.isLastMoveFrom &&
      prev.isLastMoveTo === next.isLastMoveTo &&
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
      prev.classBadge?.provisional === next.classBadge?.provisional &&
      prev.flipped === next.flipped &&
      prev.isPremoveOrigin === next.isPremoveOrigin &&
      prev.isPremoveTarget === next.isPremoveTarget &&
      prev.premoveGhostPiece?.type === next.premoveGhostPiece?.type &&
      prev.premoveGhostPiece?.color === next.premoveGhostPiece?.color &&
      prev.premoveGated === next.premoveGated &&
      prev.premoveBase === next.premoveBase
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
  const showThreat = useChessStore((s) => s.showThreat.showThreat);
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
  const pieceSet = useChessStore((s) => s.pieceSet);
  const playMode = useChessStore((s) => s.playMode) ?? { active: false, userColor: 'w' as const, strength: 1500, movetime: 0.5, isThinking: false, gameResult: null, premove: null, premoveNotice: null };
  const setPremove = useChessStore((s) => s.setPremove);
  const clearPremove = useChessStore((s) => s.clearPremove);
  const setPremoveNotice = useChessStore((s) => s.setPremoveNotice);

  const node = useMemo(() => getNodeAtPath(tree, currentPath), [tree, currentPath]);
  const currentFen =
    previewFen || node.fenAfter || node.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const position = useMemo(() => ChessPosition.fromFen(currentFen), [currentFen]);
  const board = useMemo(() => position.board(), [position]);

  // Premove gate predicates (Phase 9, P13-02/P13-04). The premove window is when
  // play mode is active and the engine is thinking its reply — it is therefore NOT
  // the user's turn. D-11 disables queueing while the side to move is in check.
  const premoveBase =
    playMode.active &&
    !playMode.gameResult &&
    playMode.isThinking &&
    position.turn() !== playMode.userColor;
  const premoveGated = premoveBase && !position.isCheck();

  const pieceNameMap: Record<string, string> = {
    p: 'pawn',
    n: 'knight',
    b: 'bishop',
    r: 'rook',
    q: 'queen',
    k: 'king',
  };

  // `evaluationsByPly` is only valid on the mainline; branching positions
  // resolve strictly by FEN so a same-ply variation can't leak an unrelated PV.
  const currentEval = findPositionEvaluation(
    evaluationsByFen,
    evaluationsByPly,
    currentFen,
    currentPath.length,
    isMainlinePath(currentPath)
  );
  const lastMoveUci =
    previewPath && previewPath.length > 0
      ? previewPath[previewPath.length - 1]
      : node.uci || null;
  // For classification badge, prefer the move that led to the current position's parent
  // (i.e., the last move by the player whose turn it is now). This matches the test
  // expectation where at path [0,0] (after black's move), we show white's move classification.
  const parentPath = currentPath.length > 0 ? currentPath.slice(0, -1) : [];
  const parentNode = useMemo(() => getNodeAtPath(tree, parentPath), [tree, parentPath]);
  const parentMoveUci = parentNode?.uci || null;
  const classificationUci = parentMoveUci || lastMoveUci;
  const currentClassification =
    classificationUci && classifications
      ? classifications.find((c) => c.playedUci === classificationUci) || null
      : null;
  // Destination square of the classified move (for badge placement)
  const classificationToSquare = classificationUci && classificationUci.length >= 4
    ? classificationUci.substring(2, 4)
    : null;
  const bestMoveUci =
    liveWasm?.isRunning && liveWasm.pv?.[0] && sameFen(liveWasm.fen, currentFen)
      ? liveWasm.pv[0]
      : currentEval?.evaluation?.pv?.[0] || currentEval?.variations?.[0]?.pv?.[0] || null;

  const playedMoveUci =
    previewPath && previewPath.length > 0
      ? previewPath[previewPath.length - 1]
      : node.children?.[0]?.uci || null;

  // Threat move: second move in PV from position-scoped evaluation (evaluationsByFen)
  // Only show when PV has at least 2 moves and there's a position-scoped eval
  const threatMoveUci = currentEval?.evaluation?.pv?.[1] || currentEval?.variations?.[0]?.pv?.[1] || null;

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

  const [dragSquare, setDragSquare] = useState<string | null>(null);
  const dragSquareRef = useRef<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredSquare, setHoveredSquare] = useState<string | null>(null);
  const hoveredSquareRef = useRef<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [selectionAnnouncement, setSelectionAnnouncement] = useState<string>('');

  const positionRef = useRef(position);
  positionRef.current = position;

  const setSelectedSquareSync = (sq: string | null) => {
    selectedSquareRef.current = sq;
    setSelectedSquare(sq);
  };

  const setDragSquareSync = (sq: string | null) => {
    dragSquareRef.current = sq;
    setDragSquare(sq);
  };

  const setHoveredSquareSync = (sq: string | null) => {
    hoveredSquareRef.current = sq;
    setHoveredSquare(sq);
  };

  const legalTargetsMap = useMemo(() => {
    const map = new Map<string, LegalTarget>();
    if (!selectedSquare) return map;
    // During the premove window the side to move is the engine, so
    // position.legalTargets(selectedSquare) (side-to-move generation) yields
    // nothing for the user's pieces. Use the pseudo-legal premoveTargets helper
    // instead (D-10). premoveTargets is a STATIC top-level import from
    // '@chess/core' — never an `await import()` inside a useMemo callback.
    let targets: LegalTarget[];
    if (premoveGated) {
      targets = premoveTargets(currentFen, selectedSquare);
    } else {
      targets = position.legalTargets(selectedSquare);
    }
    for (const t of targets) {
      map.set(t.to, t);
    }
    return map;
  }, [position, selectedSquare, premoveGated, currentFen]);

  // Targets for a given origin square, branching to the pseudo-legal premove
  // geometry during the premove window (D-10). Mirrors legalTargetsMap so the
  // handlers and the rendered dots stay consistent.
  const getTargetsFor = (fromSq: string): LegalTarget[] => {
    if (premoveGated) return premoveTargets(currentFen, fromSq);
    return position.legalTargets(fromSq);
  };

  const executeMove = useCallback(
    (uciOrSan: string) => {
      // Get position BEFORE move to check for capture
      const posBefore = positionRef.current;
      const toSquare = uciOrSan.slice(2, 4); // UCI format: e2e4 -> e4
      const isCapture = !!posBefore.pieceAt(toSquare);
      
      setSelectedSquareSync(null);
      setDragSquareSync(null);
      setPromotionPending(null);
      try {
        makeMove(uciOrSan);
        
        // After move, get the NEW position from store to check for check/checkmate
        const state = useChessStore.getState();
        const newNode = getNodeAtPath(state.tree, state.currentPath);
        const newFen = newNode.fenAfter || newNode.fenBefore || posBefore.fenStr;
        const newPos = ChessPosition.fromFen(newFen);
        
        const isCheck = newPos.isCheck();
        const isCheckmate = newPos.isCheckmate();
        
        if (isCheckmate) {
          audioEngine.playSound('win');
        } else if (isCheck) {
          audioEngine.playSound('check');
        } else if (isCapture) {
          audioEngine.playSound('capture');
        } else {
          audioEngine.playSound('move');
        }
      } catch (err) {
        console.error('Failed to make move:', err);
      }
    },
    [makeMove]
  );

  const isPawnPromotion = (from: string, to: string): boolean => {
    const pos = positionRef.current;
    const p = pos.pieceAt(from);
    if (!p || p.type !== 'p') return false;
    const destRank = to[1];
    return (p.color === 'w' && destRank === '8') || (p.color === 'b' && destRank === '1');
  };

  // Premove queue/cancel helpers (Phase 9, P13-01/03). These mutate the store and
  // clear local gesture state only — the "Premove queued: ..." / notice ARIA text
  // is derived reactively by the board-live-announcer (premoveStatusAnnouncement).
  // Pawn promotions auto-queen (D-05); no PromotionDialog is opened for premoves.
  const queuePremove = (fromSq: string, targetSq: string) => {
    const promo = isPawnPromotion(fromSq, targetSq) ? 'q' : undefined;
    setPremove({ from: fromSq, to: targetSq, promotion: promo });
    setSelectedSquareSync(null);
    setDragSquareSync(null);
    setDragPos(null);
    setHoveredSquareSync(null);
  };

  const cancelPremove = () => {
    clearPremove();
    setSelectedSquareSync(null);
    setDragSquareSync(null);
    setDragPos(null);
  };

  const handleSquareSelectionOrMove = (targetSq: string) => {
    const pos = positionRef.current;
    const fromSq = selectedSquareRef.current;

    // Premove window (keyboard queueing path, P13-02/NFR2-02): selecting the
    // user's own pieces uses userColor (NOT pos.turn(), the engine's color while
    // thinking — the UI-SPEC critical trap). Enter/Space on a pseudo-legal target
    // queues the premove; on a non-target it clears it.
    if (premoveGated) {
      if (!fromSq) {
        const piece = pos.pieceAt(targetSq);
        if (piece && piece.color === playMode.userColor) {
          setSelectedSquareSync(targetSq);
          setFocusedSquare(targetSq);
        }
        return;
      }
      if (fromSq === targetSq) {
        setSelectedSquareSync(null);
        return;
      }
      const premoveTargetList = getTargetsFor(fromSq);
      if (premoveTargetList.some((t: LegalTarget) => t.to === targetSq)) {
        queuePremove(fromSq, targetSq);
      } else {
        // Click an empty/opponent square while queued → clear (D-06)
        if (playMode.premove !== null) cancelPremove();
        setSelectedSquareSync(null);
      }
      return;
    }

    if (!fromSq) {
      const piece = pos.pieceAt(targetSq);
      if (piece && piece.color === pos.turn()) {
        setSelectedSquareSync(targetSq);
        setFocusedSquare(targetSq);
      }
      return;
    }

    if (fromSq === targetSq) {
      setSelectedSquareSync(null);
      return;
    }

    const targets = pos.legalTargets(fromSq);
    if (targets.some((t: LegalTarget) => t.to === targetSq)) {
      if (isPawnPromotion(fromSq, targetSq)) {
        setPromotionPending({ from: fromSq, to: targetSq });
      } else {
        executeMove(`${fromSq}${targetSq}`);
      }
      return;
    }

    const clickedPiece = pos.pieceAt(targetSq);
    if (clickedPiece && clickedPiece.color === pos.turn()) {
      setSelectedSquareSync(targetSq);
      setFocusedSquare(targetSq);
    } else {
      setSelectedSquareSync(null);
    }
  };

  const handleTargetClick = (targetSq: string) => {
    const fromSq = selectedSquareRef.current;
    if (!fromSq) return;
    // Premove window: clicking a pseudo-legal target (the rendered dot/ring)
    // queues the premove instead of executing it (D-05).
    if (premoveGated) {
      const targets = getTargetsFor(fromSq);
      if (targets.some((t: LegalTarget) => t.to === targetSq)) {
        queuePremove(fromSq, targetSq);
      }
      return;
    }
    if (isPawnPromotion(fromSq, targetSq)) {
      setPromotionPending({ from: fromSq, to: targetSq });
    } else {
      executeMove(`${fromSq}${targetSq}`);
    }
  };

  const getSquareFromCoords = (clientX: number, clientY: number): string | null => {
    if (!boardRef.current) return null;
    const rect = boardRef.current.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null;
    }
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    const squareWidth = rect.width / 8;
    const squareHeight = rect.height / 8;

    let col = Math.floor(relX / squareWidth);
    let row = Math.floor(relY / squareHeight);
    col = Math.max(0, Math.min(7, col));
    row = Math.max(0, Math.min(7, row));

    const file = flipped ? FILES[7 - col] : FILES[col];
    const rank = flipped ? RANKS[7 - row] : RANKS[row];
    return `${file}${rank}`;
  };

  // State for right-click annotation drag
  const [annotationDragStart, setAnnotationDragStart] = useState<{ square: string; clientX: number; clientY: number } | null>(null);
  const annotationDragStartRef = useRef<{ square: string; clientX: number; clientY: number } | null>(null);
  annotationDragStartRef.current = annotationDragStart;

  const addArrow = useChessStore((s) => s.addArrow);
  const addHighlight = useChessStore((s) => s.addHighlight);
  const activeColor = useChessStore((s) => s.annotations.activeColor);

  const handleSquareDown = (e: React.PointerEvent, sq: string) => {
    if (promotionPendingRef.current) return;

    // Right-click while a premove is queued → cancel it and consume the gesture
    // so NO annotation is drawn from this pointer-down (D-06). Placed BEFORE the
    // annotation block so annotationDragStart is never set for this gesture;
    // annotations resume on the next right-click.
    if (e.button === 2 && premoveBase && playMode.premove !== null) {
      e.preventDefault();
      e.stopPropagation();
      cancelPremove();
      return;
    }

    // Right-click (button 2) for annotations (existing behavior, unchanged)
    if (e.button === 2 && e.pointerType === 'mouse') {
      e.preventDefault(); // Prevent context menu
      setAnnotationDragStart({ square: sq, clientX: e.clientX, clientY: e.clientY });
      return;
    }

    // Left-click during the premove window: select the user's OWN pieces to queue
    // (D-05). For empty/opponent squares, defer to pointerUp/click to determine
    // if it's a target (queue premove) or non-target (clear premove).
    // The gate uses userColor (NOT pos.turn(), the engine's color while thinking).
    if (e.button === 0 && premoveGated) {
      const pos = positionRef.current;
      const piece = pos.pieceAt(sq);
      if (piece && piece.color === playMode.userColor) {
        // Selecting a new piece clears any existing premove implicitly
        if (playMode.premove !== null) cancelPremove();
        setDragSquareSync(sq);
        setDragPos({ x: e.clientX, y: e.clientY });
        setSelectedSquareSync(sq);
        setFocusedSquare(sq);
        try {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          /* pointer capture is best-effort */
        }
      } else {
        // Empty/opponent square: don't cancel here; let pointerUp/click handle it
        // based on whether the square is a pseudo-legal target for the selected piece.
        setDragSquareSync(null);
      }
      return;
    }

    // Left-click while in check → queue attempt rejected with a check-blocked
    // notice (D-11). premoveBase && !premoveGated means the user is in check.
    if (e.button === 0 && premoveBase && !premoveGated) {
      setPremoveNotice('check-blocked');
      return;
    }

    // Normal piece interaction (left-click, button 0)
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    wasSelectedBeforeDown.current = selectedSquareRef.current === sq;
    const pos = positionRef.current;
    const piece = pos.pieceAt(sq);
    const isCurrentPlayerPiece = piece && piece.color === pos.turn();

    if (isCurrentPlayerPiece) {
      setDragSquareSync(sq);
      setDragPos({ x: e.clientX, y: e.clientY });
      setSelectedSquareSync(sq);
      setFocusedSquare(sq);
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch (err) {
        void err;
      }
    } else {
      setDragSquareSync(null);
    }
  };

  const handleSquareMove = (e: React.PointerEvent) => {
    if (dragSquareRef.current) {
      setDragPos({ x: e.clientX, y: e.clientY });
      const hoverSq = getSquareFromCoords(e.clientX, e.clientY);
      setHoveredSquareSync(hoverSq);
    }
  };

  const handleSquareUp = (e: React.PointerEvent, sq: string) => {
    if (promotionPendingRef.current) return;

    // Handle right-click release for annotations
    if (e.button === 2 && annotationDragStartRef.current) {
      const start = annotationDragStartRef.current;
      const dx = e.clientX - start.clientX;
      const dy = e.clientY - start.clientY;
      const distance = Math.hypot(dx, dy);

      // Threshold: if drag distance < 10px, treat as click (highlight), else as drag (arrow)
      if (distance < 10) {
        // Shift+right-click -> filled square; plain right-click -> ring
        const shape = e.shiftKey ? 'square' : 'ring';
        addHighlight({ square: start.square, color: activeColor, shape });
      } else {
        // Right-click drag -> draw arrow
        const endSquare = getSquareFromCoords(e.clientX, e.clientY);
        if (endSquare && endSquare !== start.square) {
          addArrow({ from: start.square, to: endSquare, color: activeColor });
        }
      }
      setAnnotationDragStart(null);
      // D-06: right-click on a plain square cancels a queued premove.
      // Prefer the live store state; fall back to the in-scope playMode prop when
      // useChessStore is mocked without .getState (e.g. annotations.test.tsx).
      const queuedPremove = useChessStore.getState?.()?.playMode?.premove ?? playMode.premove;
      if (queuedPremove !== null) cancelPremove();
      return;
    }

    const currentDrag = dragSquareRef.current;
    const currentSelected = selectedSquareRef.current;
    const releaseSquare = currentDrag && hoveredSquareRef.current ? hoveredSquareRef.current : sq;
    const pos = positionRef.current;

    try {
      if ((e.target as HTMLElement).hasPointerCapture(e.pointerId)) {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    // Premove window (D-05/D-06): a release/click on a pseudo-legal target
    // queues the premove; a release on a non-target clears it.
    // But if releaseSquare === premoveFrom, that's just the click that selected
    // the piece — don't clear selection, let it stay selected for the next click.
    if (premoveGated) {
      const premoveFrom = currentDrag || currentSelected;
      if (premoveFrom) {
        const targets = getTargetsFor(premoveFrom);
        if (releaseSquare === premoveFrom) {
          // Click on the piece itself — keep it selected (don't clear)
        } else if (targets.some((t: LegalTarget) => t.to === releaseSquare)) {
          queuePremove(premoveFrom, releaseSquare);
        } else {
          // Click on a non-target square while a premove is queued → clear it
          if (playMode.premove !== null) cancelPremove();
          setSelectedSquareSync(null);
        }
      }
      setHoveredSquareSync(null);
      setDragSquareSync(null);
      setDragPos(null);
      return;
    }

    if (!currentDrag) {
      if (currentSelected && sq !== currentSelected) {
        const targets = pos.legalTargets(currentSelected);
        if (targets.some((t: LegalTarget) => t.to === sq)) {
          if (isPawnPromotion(currentSelected, sq)) {
            setPromotionPending({ from: currentSelected, to: sq });
          } else {
            executeMove(`${currentSelected}${sq}`);
          }
        } else {
          const p = pos.pieceAt(sq);
          if (p && p.color === pos.turn()) {
            setSelectedSquareSync(sq);
            setFocusedSquare(sq);
          } else {
            executeMove(`${currentSelected}${sq}`);
            setSelectedSquareSync(null);
          }
        }
      } else if (wasSelectedBeforeDown.current && sq === currentSelected) {
        setSelectedSquareSync(null);
      }
      return;
    }

    // Drag release
    if (releaseSquare !== currentDrag) {
      const targets = pos.legalTargets(currentDrag);
      if (targets.some((t: LegalTarget) => t.to === releaseSquare)) {
        if (isPawnPromotion(currentDrag, releaseSquare)) {
          setPromotionPending({ from: currentDrag, to: releaseSquare });
        } else {
          executeMove(`${currentDrag}${releaseSquare}`);
        }
      } else {
        setSelectedSquareSync(null);
      }
    } else if (wasSelectedBeforeDown.current) {
      setSelectedSquareSync(null);
    }

    setHoveredSquareSync(null);
    setDragSquareSync(null);
    setDragPos(null);
  };

  const handleSquareEnter = (sq: string) => {
    if (dragSquareRef.current) {
      setHoveredSquareSync(sq);
    }
  };

  const handleSquareKeyDown = (e: React.KeyboardEvent, sq: string) => {
    const file = sq[0];
    const rank = sq[1];
    let fIdx = FILES.indexOf(file);
    let rIdx = RANKS.indexOf(rank);

    const step = flipped ? -1 : 1;

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        rIdx = Math.max(0, Math.min(7, rIdx - step));
        break;
      case 'ArrowDown':
        e.preventDefault();
        rIdx = Math.max(0, Math.min(7, rIdx + step));
        break;
      case 'ArrowLeft':
        if (!selectedSquareRef.current) {
          return;
        }
        e.preventDefault();
        fIdx = Math.max(0, Math.min(7, fIdx - step));
        break;
      case 'ArrowRight':
        if (!selectedSquareRef.current) {
          return;
        }
        e.preventDefault();
        fIdx = Math.max(0, Math.min(7, fIdx + step));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        handleSquareSelectionOrMove(sq);
        return;
      case 'Escape':
        e.preventDefault();
        // Escape cancels a queued premove FIRST (takes priority over clearing
        // the selection) — the "Premove cancelled" ARIA comes from the
        // board-live-announcer (D-06, P13-03).
        if (playMode.premove !== null) {
          cancelPremove();
        }
        setSelectedSquareSync(null);
        return;
      default:
        return;
    }

    const nextSq = `${FILES[fIdx]}${RANKS[rIdx]}`;
    setFocusedSquare(nextSq);
    const targetEl = boardRef.current?.querySelector<HTMLElement>(`[data-testid="square-${nextSq}"]`);
    targetEl?.focus();
  };

  const ranks = flipped ? [...RANKS].reverse() : RANKS;
  const files = flipped ? [...FILES].reverse() : FILES;

  const terminalState = position.getTerminalState(positionCounts);
  const terminal = terminalState.terminal;
  const isCheck = position.isCheck();
  const claimableDraw = terminalState.claimableDraw;

  // Compute selection announcement from state (updated by handlers)
  const computedAnnouncement = useMemo(() => {
    if (selectedSquare) {
      const p = position.pieceAt(selectedSquare);
      const pieceName = p ? pieceNameMap[p.type.toLowerCase()] || p.type : 'piece';
      const targets = Array.from(legalTargetsMap.keys());
      if (targets.length > 0) {
        return `${selectedSquare} ${pieceName} selected, ${targets.length} move${targets.length === 1 ? '' : 's'}: ${targets.join(', ')}`;
      } else {
        return `${selectedSquare} ${pieceName} selected, 0 moves`;
      }
    }
    return '';
  }, [selectedSquare, position, legalTargetsMap, pieceNameMap]);

  // Sync announcement state
  useEffect(() => {
    setSelectionAnnouncement(computedAnnouncement);
  }, [computedAnnouncement]);

  let lastMoveFrom = '';
  let lastMoveTo = '';
  if (lastMoveUci && lastMoveUci.length >= 4) {
    lastMoveFrom = lastMoveUci.substring(0, 2);
    lastMoveTo = lastMoveUci.substring(2, 4);
  }

  const canUndo = currentPath.length > 0;
  const canRedo = (node.children?.length ?? 0) > 0 || ((((node as PlyNode & { _undoneChildren?: PlyNode[] })._undoneChildren?.length) ?? 0) > 0);

  // Player names & material calculations for player strips
  const whiteHeaderName = tree?.headers?.White && tree.headers.White.trim() !== '' && tree.headers.White !== '?' ? tree.headers.White.trim() : null;
  const blackHeaderName = tree?.headers?.Black && tree.headers.Black.trim() !== '' && tree.headers.Black !== '?' ? tree.headers.Black.trim() : null;

  const whiteName = playMode?.active
    ? (playMode.userColor === 'w' ? 'You' : 'Stockfish')
    : (whiteHeaderName || 'White');
  const blackName = playMode?.active
    ? (playMode.userColor === 'b' ? 'You' : 'Stockfish')
    : (blackHeaderName || 'Black');

  const topColor = flipped ? 'White' : 'Black';
  const bottomColor = flipped ? 'Black' : 'White';
  const topName = flipped ? whiteName : blackName;
  const bottomName = flipped ? blackName : whiteName;

  const material = useMemo(() => calculateMaterial(currentFen), [currentFen]);
  const isTopTurn = flipped ? position.turn() === 'w' : position.turn() === 'b';
  const isBottomTurn = flipped ? position.turn() === 'b' : position.turn() === 'w';

  // Captured pieces: top strip shows pieces captured BY the top player FROM the bottom player
  // Normal (flipped=false): top=Black → shows White pieces captured by Black (blackCaptured)
  // Flipped (flipped=true): top=White → shows Black pieces captured by White (whiteCaptured)
  const topCaptured = flipped ? material.whiteCaptured : material.blackCaptured;
  const bottomCaptured = flipped ? material.blackCaptured : material.whiteCaptured;

  // Material diff: top strip shows top player's advantage
  const topDiff = flipped ? material.whiteDiff : material.blackDiff;
  const bottomDiff = flipped ? material.blackDiff : material.whiteDiff;

  // SVG piece colors for captured pieces: show opponent's pieces
  // Normal: top=Black captured White pieces → 'w'; bottom=White captured Black pieces → 'b'
  const topPieceColor = flipped ? 'b' : 'w';
  const bottomPieceColor = flipped ? 'w' : 'b';

  // Captured premove (single slot) — ghost/highlights render whenever a premove
  // is queued and clear atomically with the store.
  const premove = playMode.premove;

  // Board-live-announcer premove status (Phase 9, P13-02/03/05). Derived
  // reactively from the store so it announces the queued premove ("Premove
  // queued: {pieceName} {from} to {to}") and all five notice kinds with the
  // UI-SPEC ARIA-only strings.
  const premoveStatusAnnouncement = useMemo(() => {
    const premoveNotice = playMode.premoveNotice;
    if (premove && !premoveNotice) {
      const piece = position.pieceAt(premove.from);
      const pieceType = piece?.type.toLowerCase();
      const pieceName = pieceType ? pieceNameMap[pieceType] : 'piece';
      return `Premove queued: ${pieceName} ${premove.from} to ${premove.to}`;
    }
    if (premoveNotice) {
      const ARIA: Record<string, string> = {
        executed: 'Premove executed',
        cancelled: 'Premove cancelled',
        illegal: 'Queued premove was illegal and cancelled',
        'check-discarded': 'Queued premove discarded — you are in check',
        'check-blocked': 'Premove unavailable — you are in check',
      };
      return ARIA[premoveNotice] ?? '';
    }
    return '';
  }, [premove, playMode.premoveNotice, position, pieceNameMap]);

  return (
    <div className="board-container-area flex flex-col items-center justify-center w-full h-full min-h-0">
      <div className="chess-board-wrapper flex flex-col items-stretch w-fit max-w-full">
        {/* Screen reader live announcement region */}
        <div
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
          data-testid="board-live-announcer"
        >
          {[premoveStatusAnnouncement, selectionAnnouncement].filter(Boolean).join(' ')}
        </div>

        {/* Top Player Strip (Order 1) */}
        <div
          data-testid="player-strip-top"
          className="order-1 player-strip flex items-center justify-between w-full h-8 min-h-[32px] max-h-[32px] px-2 py-0.5 select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-5 h-5 rounded-full bg-[var(--surface-3)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
              {playMode?.active ? (
                topName === 'Stockfish' ? <Bot size={13} aria-hidden="true" /> : <User size={13} aria-hidden="true" />
              ) : (
                <User size={13} aria-hidden="true" />
              )}
            </div>
            <span
              data-testid="player-name-top"
              className="font-semibold text-xs text-[var(--text-primary)] truncate max-w-[150px] sm:max-w-[200px]"
              title={topName}
            >
              {topName}
            </span>
            {playMode?.active && (
              <span className="text-[10px] bg-[var(--surface-2)] text-[var(--text-muted)] px-1.5 py-0.5 rounded font-mono shrink-0">
                Elo {playMode.strength}
              </span>
            )}
            {isTopTurn && (
              <span
                data-testid="turn-indicator-top"
                role="status"
                aria-label={`${topName} to move`}
                className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                title={`${topName} to move`}
              />
            )}
          </div>
          <div data-testid="player-captured-top" className="flex items-center gap-1 shrink-0">
            <div className="flex items-center -space-x-1">
              {topCaptured.map((p, i) => (
                <img
                  key={i}
                  src={`/pieces/${pieceSet === 'cburnett' ? '' : pieceSet + '/'}${topPieceColor}${p.toUpperCase()}.svg`}
                  alt=""
                  aria-hidden="true"
                  className="w-4 h-4 object-contain drop-shadow-xs"
                />
              ))}
            </div>
            {topDiff > 0 && (
              <span data-testid="material-diff-top" className="text-[10px] font-bold text-[var(--text-secondary)] font-mono ml-1 px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--surface-border)]">
                +{topDiff}
              </span>
            )}
          </div>
        </div>

        {/* Toolbar in DOM (Order 4 visually so Tab goes toggle-editor -> flip-board -> square-e2) */}
        <div
          data-testid="board-toolbar"
          className="order-4 board-toolbar flex flex-wrap items-center justify-between w-full min-h-[36px] mt-1 px-1.5 py-1 gap-y-1 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg shadow-sm"
        >
          <div className="flex items-center gap-0.5 sm:gap-1">
            <button
              data-testid="flip-board"
              onClick={toggleFlipped}
              className="inline-flex h-7 min-w-[36px] items-center justify-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[var(--font-xs)] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 transition-all outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
              title="Flip Board (F)"
              aria-label="Flip Board"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span className="hidden md:inline">Flip</span>
            </button>
            <button
              data-testid="undo-move-btn"
              tabIndex={-1}
              onClick={undoMove}
              disabled={!canUndo}
              title="Undo Move (Ctrl+Z)"
              aria-label="Undo move"
              className="inline-flex h-7 min-w-[36px] items-center justify-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[var(--font-xs)] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
            >
              <Undo2 size={15} aria-hidden="true" />
              <span className="hidden md:inline">Undo</span>
            </button>
            <button
              data-testid="redo-move-btn"
              tabIndex={-1}
              onClick={redoMove}
              disabled={!canRedo}
              title="Redo Move (Ctrl+Y)"
              aria-label="Redo move"
              className="inline-flex h-7 min-w-[36px] items-center justify-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[var(--font-xs)] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
            >
              <Redo2 size={15} aria-hidden="true" />
              <span className="hidden md:inline">Redo</span>
            </button>
            <div className="w-px h-5 bg-[var(--surface-border)] mx-0.5" aria-hidden="true" />
            <button
              data-testid="new-game-btn"
              tabIndex={-1}
              onClick={newGame}
              title="New Game from start position"
              aria-label="New Game"
              className="inline-flex h-7 min-w-[36px] items-center justify-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[var(--font-xs)] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 transition-all outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
            >
              <PlusCircle size={15} aria-hidden="true" />
              <span className="hidden md:inline">New</span>
            </button>
            <button
              data-testid="resign-btn"
              tabIndex={-1}
              onClick={resign}
              disabled={terminal !== 'none' || !!resigned}
              title="Resign game"
              aria-label="Resign"
              className="inline-flex h-7 min-w-[36px] items-center justify-center gap-1 rounded-[var(--radius-sm)] px-1.5 text-[var(--font-xs)] font-semibold text-[var(--text-danger)] hover:bg-[var(--danger-subtle)] hover:text-[var(--danger)] disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-all outline-none focus:ring-2 focus:ring-[var(--accent)] cursor-pointer"
            >
              <Flag size={15} aria-hidden="true" />
              <span className="hidden md:inline">Resign</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <MoveArrowsLegend
              fen={currentFen}
              bestMoveUci={bestMoveUci}
              playedMoveUci={playedMoveUci}
              threatMoveUci={threatMoveUci}
              showBest={showBestMoveArrow}
              showPlayed={showPlayedMoveArrow}
              showThreat={showThreat}
              onToggleBest={() => setShowBestMoveArrow(!showBestMoveArrow)}
              onTogglePlayed={() => setShowPlayedMoveArrow(!showPlayedMoveArrow)}
              onToggleThreat={() => useChessStore.getState().toggleShowThreat()}
            />
            <AnnotationControls />
          </div>
        </div>

        {/* Board row: EvalBar + ChessBoard (Order 2) */}
        <div className="order-2 chess-board-row flex items-stretch gap-2 my-1 w-full">
          <EvalBar />
          <div
            ref={boardRef}
            role="region"
            aria-label="Chess Board"
            className="chess-board-aspect rounded-md overflow-hidden shadow-2xl border-2 border-[var(--surface-border)]"
            onPointerMove={handleSquareMove}
            data-testid="chessboard"
          >
            <MoveArrowsOverlay
              fen={currentFen}
              bestMoveUci={bestMoveUci}
              playedMoveUci={playedMoveUci}
              threatMoveUci={threatMoveUci}
              flipped={flipped}
              showBest={showBestMoveArrow}
              showPlayed={showPlayedMoveArrow}
              showThreat={showThreat}
            />
            <AnnotationLayer flipped={flipped} />
            {ranks.map((rank, rIdx) =>
              files.map((file, fIdx) => {
                const square = `${file}${rank}`;
                const logicalRIdx = flipped ? 7 - rIdx : rIdx;
                const logicalFIdx = flipped ? 7 - fIdx : fIdx;
                const isLight = (logicalRIdx + logicalFIdx) % 2 === 0;

                const piece = board[RANKS.indexOf(rank)][FILES.indexOf(file)];

                const isLastMove = lastMoveFrom === square || lastMoveTo === square;
                const isDestOfLastMove = square === lastMoveTo;
                const isDestOfClassifiedMove = square === classificationToSquare;
                const classBadge =
                  isDestOfClassifiedMove && currentClassification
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
                    pieceSet={pieceSet}
                    isLight={isLight}
                    isSelected={selectedSquare === square}
                    isLastMove={isLastMove}
                    isLastMoveFrom={lastMoveFrom === square}
                    isLastMoveTo={lastMoveTo === square}
                    lastMoveFrom={lastMoveFrom}
                    lastMoveTo={lastMoveTo}
                    isKingInCheck={isCheck && piece?.type === 'k' && piece?.color === position.turn()}
                    targetInfo={targetInfo}
                    isDragged={dragSquare === square}
                    isHovered={hoveredSquare === square}
                    tabIndex={square === focusedSquare ? 0 : -1}
                    rankText={fIdx === 0 ? rank : null}
                    fileText={rIdx === 7 ? file : null}
                    classBadge={classBadge}
                    flipped={flipped}
                    onPointerDown={handleSquareDown}
                    onPointerUp={handleSquareUp}
                    onPointerEnter={handleSquareEnter}
                    onKeyDown={handleSquareKeyDown}
                    onTargetClick={handleTargetClick}
                    // Premove props (Phase 9). Ghost + highlights render whenever
                    // a premove is queued (premove !== null) and clear atomically
                    // with the store — no isThinking gate.
                    isPremoveOrigin={premove?.from === square}
                    isPremoveTarget={premove?.to === square}
                    premoveGhostPiece={premove?.to === square
                      ? { color: playMode.userColor, type: position.pieceAt(premove.from)?.type.toLowerCase() || 'p' }
                      : undefined}
                    premoveGated={premoveGated}
                    premoveBase={premoveBase}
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
                  const dragSrc = `/pieces/${pieceSet === 'cburnett' ? '' : pieceSet + '/'}${p.color}${p.type.toUpperCase()}.svg`;
                  return (
                    <img
                      src={dragSrc}
                      alt="dragged"
                      className="w-full h-full pointer-events-none"
                    />
                  );
                })()}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Player Strip & Game Status (Order 3) */}
        <div
          data-testid="player-strip-bottom"
          className="order-3 player-strip flex items-center justify-between w-full h-8 min-h-[32px] max-h-[32px] px-2 py-0.5 select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-5 h-5 rounded-full bg-[var(--surface-3)] flex items-center justify-center text-[var(--text-secondary)] shrink-0">
              {playMode?.active ? (
                bottomName === 'Stockfish' ? <Bot size={13} aria-hidden="true" /> : <User size={13} aria-hidden="true" />
              ) : (
                <User size={13} aria-hidden="true" />
              )}
            </div>
            <span
              data-testid="player-name-bottom"
              className="font-semibold text-xs text-[var(--text-primary)] truncate max-w-[150px] sm:max-w-[200px]"
              title={bottomName}
            >
              {bottomName}
            </span>
            {playMode?.active && (
              <span className="text-[10px] bg-[var(--surface-2)] text-[var(--text-muted)] px-1.5 py-0.5 rounded font-mono shrink-0">
                Elo 1500
              </span>
            )}
            {isBottomTurn && (
              <span
                data-testid="turn-indicator-bottom"
                role="status"
                aria-label={`${bottomName} to move`}
                className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                title={`${bottomName} to move`}
              />
            )}

            {(terminal !== 'none' || resigned) && (
              <span data-testid="game-over" className="text-red-500 font-bold uppercase tracking-wider text-xs ml-2 truncate">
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
              <span data-testid="claimable-draw" className="text-amber-500 font-semibold text-xs ml-2 truncate">
                Draw can be claimed ({claimableDraw === 'threefold' ? 'threefold repetition' : '50-move rule'})
              </span>
            )}
          </div>

          <div data-testid="player-captured-bottom" className="flex items-center gap-1 shrink-0">
            <div className="flex items-center -space-x-1">
              {bottomCaptured.map((p, i) => (
                <img
                  key={i}
                  src={`/pieces/${pieceSet === 'cburnett' ? '' : pieceSet + '/'}${bottomPieceColor}${p.toUpperCase()}.svg`}
                  alt=""
                  aria-hidden="true"
                  className="w-4 h-4 object-contain drop-shadow-xs"
                />
              ))}
            </div>
            {bottomDiff > 0 && (
              <span data-testid="material-diff-bottom" className="text-[10px] font-bold text-[var(--text-secondary)] font-mono ml-1 px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--surface-border)]">
                +{bottomDiff}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
