import { Chess, Square as ChessSquare } from 'chess.js';
import { validateFen } from './fen';
import { LegalTarget } from './types/index';

/**
 * Returns pseudo-legal targets for the piece at fromSquare, regardless of side to move.
 * No check/pin validity: final legality is decided by legalTargets() on the
 * post-engine position (D-08/D-10).
 * 
 * This is needed because chess.js moves() only generates for the side to move.
 * During premove (engine's turn), the user's pieces have no legal moves via chess.js.
 */
export function premoveTargets(fen: string, fromSquare: string): LegalTarget[] {
  validateFen(fen);
  const chess = new Chess(fen);
  const piece = chess.get(fromSquare as ChessSquare);
  if (!piece) return [];

  const board = chess.board();
  const rights = fen.split(' ')[2]; // castling rights, e.g. "KQkq"
  const color = piece.color;
  const targets: LegalTarget[] = [];

  // Helper: check if square is on board
  const onBoard = (file: number, rank: number): boolean => file >= 0 && file < 8 && rank >= 0 && rank < 8;

  // Helper: get piece at square (file, rank) where 0,0 = a8
  const getPieceAt = (file: number, rank: number) => {
    if (!onBoard(file, rank)) return null;
    // board[rank][file] where rank 0 = 8th rank (a8)
    return board[rank][file];
  };

  // Convert algebraic square to file/rank indices (a1 = file 0, rank 7)
  const squareToCoords = (sq: string): { file: number; rank: number } => {
    const file = sq.charCodeAt(0) - 'a'.charCodeAt(0);
    const rank = 8 - parseInt(sq[1], 10);
    return { file, rank };
  };

  const { file: fromFile, rank: fromRank } = squareToCoords(fromSquare);
  const isWhite = color === 'w';
  const pawnDirection = isWhite ? -1 : 1; // White moves "up" (decreasing rank index), black moves "down"
  const startRank = isWhite ? 6 : 1; // White pawns start at rank 2 (index 6), black at rank 7 (index 1)
  const promotionRank = isWhite ? 0 : 7; // White promotes at rank 8 (index 0), black at rank 1 (index 7)

  switch (piece.type) {
    case 'n': { // Knight - 8 L-shapes
      const knightMoves = [
        [1, 2], [2, 1], [2, -1], [1, -2],
        [-1, -2], [-2, -1], [-2, 1], [-1, 2]
      ];
      for (const [df, dr] of knightMoves) {
        const file = fromFile + df;
        const rank = fromRank + dr;
        if (!onBoard(file, rank)) continue;
        const targetPiece = getPieceAt(file, rank);
        if (targetPiece && targetPiece.color === color) continue; // Friendly piece blocks
        const toSquare = String.fromCharCode('a'.charCodeAt(0) + file) + (8 - rank);
        targets.push({
          to: toSquare,
          isCapture: !!targetPiece,
          isEnPassant: false,
          promotion: false,
        });
      }
      break;
    }

    case 'r':
    case 'b':
    case 'q': { // Rook, Bishop, Queen - rays
      const directions: number[][] = [];
      if (piece.type === 'r' || piece.type === 'q') {
        directions.push([1, 0], [-1, 0], [0, 1], [0, -1]); // Orthogonal
      }
      if (piece.type === 'b' || piece.type === 'q') {
        directions.push([1, 1], [1, -1], [-1, 1], [-1, -1]); // Diagonal
      }

      for (const [df, dr] of directions) {
        let file = fromFile + df;
        let rank = fromRank + dr;
        while (onBoard(file, rank)) {
          const targetPiece = getPieceAt(file, rank);
          if (targetPiece && targetPiece.color === color) {
            break; // Friendly piece blocks
          }
          const toSquare = String.fromCharCode('a'.charCodeAt(0) + file) + (8 - rank);
          targets.push({
            to: toSquare,
            isCapture: !!targetPiece,
            isEnPassant: false,
            promotion: false,
          });
          if (targetPiece) break; // Enemy piece captures and stops
          file += df;
          rank += dr;
        }
      }
      break;
    }

    case 'k': { // King - 8 one-step moves
      const kingMoves = [
        [1, 0], [1, 1], [0, 1], [-1, 1],
        [-1, 0], [-1, -1], [0, -1], [1, -1]
      ];
      for (const [df, dr] of kingMoves) {
        const file = fromFile + df;
        const rank = fromRank + dr;
        if (!onBoard(file, rank)) continue;
        const targetPiece = getPieceAt(file, rank);
        if (targetPiece && targetPiece.color === color) continue; // Friendly piece blocks
        const toSquare = String.fromCharCode('a'.charCodeAt(0) + file) + (8 - rank);
        targets.push({
          to: toSquare,
          isCapture: !!targetPiece,
          isEnPassant: false,
          promotion: false,
        });
      }

      // Castling: king on home square + rights + rook on home + path clear
      const homeRank = isWhite ? 7 : 0; // rank index for home rank (1 for white, 8 for black)
      const homeFile = 4; // e-file
      if (fromRank === homeRank && fromFile === homeFile) {
        // Kingside castling
        const kingsideRight = isWhite ? 'K' : 'k';
        if (rights.includes(kingsideRight)) {
          const rookFile = 7; // h-file
          const rookPiece = getPieceAt(rookFile, homeRank);
          if (rookPiece && rookPiece.type === 'r' && rookPiece.color === color) {
            // Check path clear (f1,g1 for white; f8,g8 for black)
            const pathClear = !getPieceAt(5, homeRank) && !getPieceAt(6, homeRank);
            if (pathClear) {
              const toFile = 6; // g-file
              const toSquare = String.fromCharCode('a'.charCodeAt(0) + toFile) + (8 - homeRank);
              targets.push({
                to: toSquare,
                isCapture: false,
                isEnPassant: false,
                castling: isWhite ? 'K' : 'k',
                promotion: false,
              });
            }
          }
        }

        // Queenside castling
        const queensideRight = isWhite ? 'Q' : 'q';
        if (rights.includes(queensideRight)) {
          const rookFile = 0; // a-file
          const rookPiece = getPieceAt(rookFile, homeRank);
          if (rookPiece && rookPiece.type === 'r' && rookPiece.color === color) {
            // Check path clear (b1,c1,d1 for white; b8,c8,d8 for black)
            const pathClear = !getPieceAt(1, homeRank) && !getPieceAt(2, homeRank) && !getPieceAt(3, homeRank);
            if (pathClear) {
              const toFile = 2; // c-file
              const toSquare = String.fromCharCode('a'.charCodeAt(0) + toFile) + (8 - homeRank);
              targets.push({
                to: toSquare,
                isCapture: false,
                isEnPassant: false,
                castling: isWhite ? 'Q' : 'q',
                promotion: false,
              });
            }
          }
        }
      }
      break;
    }

    case 'p': { // Pawn
      // Forward 1
      let file = fromFile;
      let rank = fromRank + pawnDirection;
      if (onBoard(file, rank)) {
        const targetPiece = getPieceAt(file, rank);
        if (!targetPiece) { // Only if empty
          const toSquare = String.fromCharCode('a'.charCodeAt(0) + file) + (8 - rank);
          targets.push({
            to: toSquare,
            isCapture: false,
            isEnPassant: false,
            promotion: rank === promotionRank,
          });

          // Forward 2 from start rank (both squares must be empty)
          if (fromRank === startRank) {
            const rank2 = fromRank + 2 * pawnDirection;
            if (onBoard(file, rank2) && !getPieceAt(file, rank2)) {
              const toSquare2 = String.fromCharCode('a'.charCodeAt(0) + file) + (8 - rank2);
              targets.push({
                to: toSquare2,
                isCapture: false,
                isEnPassant: false,
                promotion: false,
              });
            }
          }
        }
      }

      // Diagonals: allowed when target is empty (anticipated capture) or enemy
      for (const df of [-1, 1]) {
        file = fromFile + df;
        rank = fromRank + pawnDirection;
        if (onBoard(file, rank)) {
          const targetPiece = getPieceAt(file, rank);
          if (!targetPiece || targetPiece.color !== color) { // Empty or enemy (not friendly)
            const toSquare = String.fromCharCode('a'.charCodeAt(0) + file) + (8 - rank);
            targets.push({
              to: toSquare,
              isCapture: !!targetPiece,
              isEnPassant: false, // Anticipated EP: ep square not in FEN yet
              promotion: rank === promotionRank,
            });
          }
        }
      }
      break;
    }
  }

  return targets;
}