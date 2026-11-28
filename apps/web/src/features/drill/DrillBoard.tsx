import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useChessStore } from '../../store/chessStore';
import { ChessPosition, LegalTarget, getNodeAtPath } from '@chess/core';
import { PromotionDialog } from '../../components/PromotionDialog';
import { MoveArrowsOverlay } from '../../components/MoveArrows';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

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
  targetInfo?: LegalTarget | null;
  isDragged: boolean;
  isHovered: boolean;
  tabIndex: number;
  rankText: string | null;
  fileText: string | null;
  onClick: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: (e: React.DragEvent) => void;
  onDragEnter: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  isHintSquare?: boolean;
  isPreview?: boolean;
}

const Square = React.memo<SquareProps>(({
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
  onClick,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onDragEnter,
  onDragLeave,
  isHintSquare,
  isPreview,
}) => {
  const baseStyles: React.CSSProperties = {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: isLight
      ? 'var(--square-light)'
      : 'var(--square-dark)',
    cursor: targetInfo ? 'pointer' : 'default',
    userSelect: 'none',
    transition: 'background-color 0.1s ease',
  };

  if (isHintSquare) {
    baseStyles.boxShadow = 'inset 0 0 0 3px var(--accent)';
  }

  if (isLastMove || isLastMoveFrom || isLastMoveTo) {
    baseStyles.backgroundColor = isLight
      ? 'var(--square-last-move-light)'
      : 'var(--square-last-move-dark)';
  }

  if (isSelected) {
    baseStyles.backgroundColor = isLight
      ? 'var(--square-selected-light)'
      : 'var(--square-selected-dark)';
  }

  if (isKingInCheck) {
    baseStyles.backgroundColor = isLight
      ? 'var(--square-check-light)'
      : 'var(--square-check-dark)';
  }

  if (targetInfo) {
    baseStyles.cursor = 'pointer';
  }

  return (
    <div
      data-square={square}
      data-testid={`chess-square-${square}`}
      style={baseStyles}
      tabIndex={tabIndex}
      onClick={onClick}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      role="button"
      aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ' empty'}`}
    >
      {piece && (
        <img
          src={`/pieces/${pieceSet}/${piece.color === 'w' ? 'w' : 'b'}${piece.type.toUpperCase()}.svg`}
          alt=""
          style={{ width: '85%', height: '85%', pointerEvents: 'none' }}
          draggable={false}
        />
      )}
      {rankText && <span style={{ position: 'absolute', bottom: 2, right: 4, fontSize: '10px', color: 'var(--text-tertiary)' }}>{rankText}</span>}
      {fileText && <span style={{ position: 'absolute', top: 2, left: 4, fontSize: '10px', color: 'var(--text-tertiary)' }}>{fileText}</span>}
      {isHintSquare && <div style={{ position: 'absolute', inset: 0, border: '3px solid var(--accent)', borderRadius: '2px', pointerEvents: 'none' }} />}
    </div>
  );
});

Square.displayName = 'Square';

export const DrillBoard = () => {
  const {
    drill,
    flipped,
    pieceSet,
    goToPath,
    makeMove,
    previewPath,
    previewFen,
    showBestMoveArrow,
    showPlayedMoveArrow,
  } = useChessStore();

  // Return null if drill is not active
  if (!drill.active) {
    return null;
  }

  const boardRef = useRef<HTMLDivElement>(null);
  const selectedSquare = useRef<string | null>(null);
  const draggedPiece = useRef<{ square: string; piece: { type: string; color: 'w' | 'b' } } | null>(null);
  const dragOverSquare = useRef<string | null>(null);
  const promotionPending = useRef<{ from: string; to: string } | null>(null);
  const [orientation, setOrientation] = useState(flipped ? 'black' : 'white');

  useEffect(() => {
    setOrientation(flipped ? 'black' : 'white');
  }, [flipped]);

  // Get current FEN from drill fenBefore
  const fen = useChessStore((state) => {
    return state.drill.fenBefore ||
      state.previewFen || (state.currentPath.length > 0
        ? (() => {
            const node = getNodeAtPath(state.tree, state.currentPath);
            return node.fenAfter || node.fenBefore;
          })()
        : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  });

  // Create position from FEN (memoized to prevent infinite re-renders)
  const position = useMemo(() => ChessPosition.fromFen(fen), [fen]);

  const getSquareCoords = useCallback((square: string) => {
    const file = square.charCodeAt(0) - 97;
    const rank = 8 - parseInt(square[1], 10);
    const orientedFile = orientation === 'white' ? file : 7 - file;
    const orientedRank = orientation === 'white' ? rank : 7 - rank;
    return { file: orientedFile, rank: orientedRank };
  }, [orientation]);

  const handleSquareClick = useCallback((square: string) => {
    if (!drill.active) return;
    if (drill.status === 'solved' || drill.status === 'failed') return;

    const pos = position;
    const legalTargetsFromSquare = pos.legalTargets(square);
    const piece = pos.pieceAt(square);

    if (selectedSquare.current === square) {
      selectedSquare.current = null;
      return;
    }

    if (selectedSquare.current) {
      const from = selectedSquare.current;
      const to = square;

      // Check if it's a legal move
      const move = pos.legalTargets(from).find(m => m.to === to);
      if (move) {
        // Check for promotion
        if (move.promotion) {
          promotionPending.current = { from, to };
          return;
        }

        const uci = from + to + (move.promotion ? move.promotion : '');
        drill.submitMove(uci);
        selectedSquare.current = null;
      } else {
        // Select new piece if it's the current player's piece
        if (piece && piece.color === pos.turn()) {
          selectedSquare.current = square;
        } else {
          selectedSquare.current = null;
        }
      }
    } else {
      // Select piece if it's the current player's piece
      if (piece && piece.color === pos.turn()) {
        selectedSquare.current = square;
      } else {
        selectedSquare.current = null;
      }
    }
  }, [drill, position]);

  const handleDragStart = useCallback((e: React.DragEvent, square: string) => {
    if (!drill.active) return;
    if (drill.status === 'solved' || drill.status === 'failed') return;

    const pos = position;
    const piece = pos.pieceAt(square);
    if (!piece || piece.color !== pos.turn()) return;

    draggedPiece.current = { square, piece };
    selectedSquare.current = square;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', square);
  }, [drill, position]);

  const handleDragOver = useCallback((e: React.DragEvent, square: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    dragOverSquare.current = square;
  }, []);

  const handleDragLeave = useCallback(() => {
    dragOverSquare.current = null;
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, square: string) => {
    e.preventDefault();
    if (!drill.active) return;
    if (drill.status === 'solved' || drill.status === 'failed') return;

    const from = e.dataTransfer.getData('text/plain') || draggedPiece.current?.square;
    if (!from) return;

    const pos = position;
    const move = pos.legalTargets(from).find(m => m.to === square);
    if (move) {
      if (move.promotion) {
        promotionPending.current = { from, to: square };
        return;
      }
      const uci = from + square + (move.promotion ? move.promotion : '');
      drill.submitMove(uci);
    }
    draggedPiece.current = null;
    dragOverSquare.current = null;
    selectedSquare.current = null;
  }, [drill, position]);

  const handleDragEnd = useCallback(() => {
    draggedPiece.current = null;
    dragOverSquare.current = null;
  }, []);

  // Determine king in check
  const isKingInCheck = position.isCheck();

  // Render squares
  const squares = FILES.flatMap(file =>
    RANKS.map(rank => {
      const square = file + rank;
      const fileIdx = file.charCodeAt(0) - 97;
      const rankIdx = 8 - parseInt(rank, 10);
      const orientedFile = orientation === 'white' ? fileIdx : 7 - fileIdx;
      const orientedRank = orientation === 'white' ? rankIdx : 7 - rankIdx;
      const isLight = (orientedFile + orientedRank) % 2 === 0;
      const piece = position.pieceAt(square);
      const isSelected = selectedSquare.current === square;
      const isDragged = draggedPiece.current?.square === square;
      const isHovered = dragOverSquare.current === square;
      const isHintSquare = drill.hintSquare === square;
      const isPreview = !!(previewPath && previewPath.length > 0);

      const targetInfo = position.legalTargets(selectedSquare.current || '').find(m => m.to === square);

      return (
        <Square
          key={square}
          square={square}
          piece={piece ? { type: piece.type, color: piece.color } : undefined}
          pieceSet={pieceSet}
          isLight={isLight}
          isSelected={isSelected}
          isLastMove={false}
          isKingInCheck={isKingInCheck && piece?.type === 'k' && piece.color === position.turn()}
          targetInfo={targetInfo || null}
          isDragged={isDragged}
          isHovered={isHovered}
          tabIndex={0}
          rankText={orientedFile === 0 ? rank : null}
          fileText={orientedRank === 7 ? file : null}
          onClick={() => handleSquareClick(square)}
          onDragStart={(e) => handleDragStart(e, square)}
          onDragOver={(e) => handleDragOver(e, square)}
          onDrop={(e) => handleDrop(e, square)}
          onDragEnd={handleDragEnd}
          onDragEnter={(e) => handleDragOver(e, square)}
          onDragLeave={handleDragLeave}
          isHintSquare={isHintSquare}
          isPreview={isPreview}
        />
      );
    })
  );

  return (
    <div
      data-testid="drill-board"
      className="drill-board"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(8, 1fr)',
        gridTemplateRows: 'repeat(8, 1fr)',
        width: '100%',
        aspectRatio: '1 / 1',
        maxWidth: '500px',
        maxHeight: '500px',
        border: '2px solid var(--border-color)',
        borderRadius: 'var(--radius-lg)',
        backgroundColor: 'var(--surface-1)',
        position: 'relative',
        userSelect: 'none',
      }}
      ref={boardRef}
      role="application"
      aria-label="Drill chess board"
    >
      {squares}
      {promotionPending.current && (
        <PromotionDialog
          color={position.turn()}
          fileIndex={FILES.indexOf(promotionPending.current.to[0])}
          onSelect={(pieceStr) => {
            const { from, to } = promotionPending.current!;
            const uci = from + to + pieceStr;
            drill.submitMove(uci);
            promotionPending.current = null;
          }}
          onCancel={() => {
            promotionPending.current = null;
          }}
        />
      )}
    </div>
  );
};

DrillBoard.displayName = 'DrillBoard';