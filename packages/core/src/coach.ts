import { ChessPosition } from './position';
import { MoveClassification } from './classification/types';
import { AnalysisVariation } from './types';

export type CoachCategory = 'blunder' | 'inaccuracy' | 'missed-book' | 'tactical-motif';

export interface CoachOutput {
  category: CoachCategory;
  text: string;
  refutation?: string;
  motif?: string;
}

export interface CoachParams {
  move: string;                    // UCI of played move
  classification: MoveClassification;
  position: ChessPosition;
  variations: AnalysisVariation[]; // from analysis result
  ecoCode?: string;                // from detectGameOpening
}

/**
 * Deterministic rule-based coach advice.
 * Returns null for Best/Excellent/Good moves (no advice needed).
 * 
 * PLANNER NOTE 1: With multipv=1 (Quick profile), variations.length === 1.
 * The evalDisagreement rule in rules.ts L272 requires `ctx.beforeContext.lines.length >= 2`
 * which is false when multipv=1. Coach must handle gracefully:
 * - evalDisagreement is simply not available with single-line analysis
 * - Coach rules that depend on refutation from variations[0] still work
 * - Tactical motif detection uses position analysis, not multi-line comparison
 */
export function getCoachAdvice(params: CoachParams): CoachOutput | null {
  const { move, classification, position, variations, ecoCode } = params;

  // No advice for good moves
  if (['Best', 'Excellent', 'Good'].includes(classification.class)) {
    return null;
  }

  const bestVariation = variations[0];
  const bestMove = bestVariation?.pv[0];
  const bestUci = classification.bestUci ?? bestMove;

  // Loss from the mover's perspective.
  // cpLoss is the centipawn loss; winPctLoss is the win-percentage loss (0..100).
  const cpLoss = Math.abs(classification.cpLoss ?? 0);
  const winPctLoss = classification.winPctLoss ?? 0;

  // 1. BLUNDER: large eval swing or large win% drop
  // Uses > 300cp OR > 30 win-pct loss (from CONTEXT.md)
  if (cpLoss > 300 || winPctLoss > 30) {
    return {
      category: 'blunder',
      text: `Blunder — ${bestUci ? `best was ${bestUci}` : 'loses significant advantage'}`,
      refutation: bestUci ? `Engine suggests ${bestUci}` : undefined,
    };
  }

  // 2. INACCURACY: moderate eval swing or win% drop
  // Uses > 50cp OR > 10 win-pct loss (from CONTEXT.md)
  if (cpLoss > 50 || winPctLoss > 10) {
    return {
      category: 'inaccuracy',
      text: `Inaccuracy — ${bestUci ? `better: ${bestUci}` : 'smaller advantage'}`,
      refutation: bestUci ? `Consider ${bestUci}` : undefined,
    };
  }

  // 3. MISSED BOOK: ECO code exists AND played move not in best line (opening phase only)
  // Opening phase = first ~15 moves (ply < 30)
  // Parse fullmove number from FEN (6th field, 1-indexed)
  const fenParts = position.fenStr.split(' ');
  const fullmoveNumber = parseInt(fenParts[5] || '1', 10);
  const ply = fullmoveNumber * 2 + (position.turn() === 'b' ? 1 : 0);
  if (ecoCode && ply < 30 && bestMove && move !== bestMove) {
    return {
      category: 'missed-book',
      text: `Missed book move — theory suggests ${bestMove}`,
      refutation: bestMove ? `Book move: ${bestMove}` : undefined,
    };
  }

  // 4. TACTICAL MOTIF: Only for Mistake classification where no other rule applied
  // (Blunder/Inaccuracy already handled above, Missed Book is opening-specific)
  if (classification.class === 'Mistake') {
    const motif = detectTacticalMotif(position, move);
    if (motif) {
      return {
        category: 'tactical-motif',
        text: `Tactical motif: ${motif}`,
        motif,
      };
    }
  }

  // Default fallback for Mistake without tactical motif, or Blunder/Inaccuracy below threshold
  return {
    category: classification.class === 'Blunder' ? 'blunder' : 'inaccuracy',
    text: classification.class === 'Blunder' ? 'Blunder — large advantage lost' : 'Inaccuracy — suboptimal move',
    refutation: bestUci ? `Better: ${bestUci}` : undefined,
  };
}

/**
 * Simple tactical motif detection on the critical position.
 * Checks for fork, pin, skewer patterns after the played move.
 * 
 * This is a basic pattern detector - not exhaustive but covers common cases.
 */
function detectTacticalMotif(position: ChessPosition, move: string): string | null {
  try {
    // Apply the move to get the position after
    const { position: afterPos } = position.applyMove(move);
    const fen = afterPos.fenStr;
    const moverColor = position.turn(); // the player who just moved
    const opponentColor = moverColor === 'w' ? 'b' : 'w';

    // Look for pieces that are attacked in the resulting position
    // Simple pattern: if the opponent has multiple pieces attacked by one piece -> fork
    // If a piece is pinned to king -> pin
    // If a high-value piece is behind a lower-value piece on same line -> skewer

    const board = parseBoard(fen);
    const kingSquare = findKing(board, opponentColor);
    
    if (!kingSquare) return null;

    // Check for forks: one attacker threatening multiple targets
    const fork = detectFork(board, moverColor, opponentColor);
    if (fork) return `fork on ${fork}`;

    // Check for pins: piece pinned to king
    const pin = detectPin(board, moverColor, opponentColor, kingSquare);
    if (pin) return `pin on ${pin}`;

    // Check for skewers: high-value piece behind lower-value on same line
    const skewer = detectSkewer(board, moverColor, opponentColor, kingSquare);
    if (skewer) return `skewer on ${skewer}`;

    return null;
  } catch {
    return null;
  }
}

function parseBoard(fen: string): Record<string, string> {
  const board: Record<string, string> = {};
  const boardPart = fen.split(' ')[0];
  let rank = 8;
  let file = 0;

  for (const ch of boardPart) {
    if (ch === '/') {
      rank--;
      file = 0;
    } else if (ch >= '1' && ch <= '8') {
      file += parseInt(ch, 10);
    } else {
      const square = String.fromCharCode(97 + file) + rank;
      board[square] = ch;
      file++;
    }
  }
  return board;
}

function findKing(board: Record<string, string>, color: 'w' | 'b'): string | null {
  const kingChar = color === 'w' ? 'K' : 'k';
  for (const [square, piece] of Object.entries(board)) {
    if (piece === kingChar) return square;
  }
  return null;
}

function detectFork(board: Record<string, string>, attackerColor: 'w' | 'b', defenderColor: 'w' | 'b'): string | null {
  // A fork: one attacker piece attacks 2+ enemy pieces
  const attackerPieces = attackerColor === 'w' ? ['P', 'N', 'B', 'R', 'Q'] : ['p', 'n', 'b', 'r', 'q'];
  const defenderPieces = defenderColor === 'w' ? ['P', 'N', 'B', 'R', 'Q', 'K'] : ['p', 'n', 'b', 'r', 'q', 'k'];

  for (const [square, piece] of Object.entries(board)) {
    if (!attackerPieces.includes(piece)) continue;

    const targets = getAttackedSquares(board, square, piece, attackerColor)
      .filter(s => defenderPieces.includes(board[s] ?? ''));

    if (targets.length >= 2) {
      return targets[0]; // return first target square as reference
    }
  }
  return null;
}

function detectPin(board: Record<string, string>, attackerColor: 'w' | 'b', defenderColor: 'w' | 'b', kingSquare: string): string | null {
  // A pin: attacker piece attacks a defender piece that shields the king
  const attackerPieces = attackerColor === 'w' ? ['B', 'R', 'Q'] : ['b', 'r', 'q'];
  const defenderPieces = defenderColor === 'w' ? ['P', 'N', 'B', 'R', 'Q'] : ['p', 'n', 'b', 'r', 'q'];

  const kingFile = kingSquare.charCodeAt(0) - 97;
  const kingRank = parseInt(kingSquare[1], 10);

  for (const [square, piece] of Object.entries(board)) {
    if (!attackerPieces.includes(piece)) continue;

    const attacks = getAttackedSquares(board, square, piece, attackerColor);
    for (const targetSquare of attacks) {
      const targetPiece = board[targetSquare];
      if (!defenderPieces.includes(targetPiece)) continue;

      // Check if target piece is on same line as king
      const targetFile = targetSquare.charCodeAt(0) - 97;
      const targetRank = parseInt(targetSquare[1], 10);

      const sameFile = targetFile === kingFile;
      const sameRank = targetRank === kingRank;
      const sameDiag = Math.abs(targetFile - kingFile) === Math.abs(targetRank - kingRank);

      if (sameFile || sameRank || sameDiag) {
        // Verify the line between target and king is clear (only the target piece)
        if (isLineClear(board, targetSquare, kingSquare)) {
          return targetSquare;
        }
      }
    }
  }
  return null;
}

function detectSkewer(board: Record<string, string>, attackerColor: 'w' | 'b', defenderColor: 'w' | 'b', kingSquare: string): string | null {
  // A skewer: high-value piece behind lower-value piece on same line
  // Similar to pin but reversed - the more valuable piece is behind
  const attackerPieces = attackerColor === 'w' ? ['B', 'R', 'Q'] : ['b', 'r', 'q'];
  const pieceValues: Record<string, number> = { p: 1, P: 1, n: 3, N: 3, b: 3, B: 3, r: 5, R: 5, q: 9, Q: 9, k: 0, K: 0 };

  for (const [square, piece] of Object.entries(board)) {
    if (!attackerPieces.includes(piece)) continue;

    const attacks = getAttackedSquares(board, square, piece, attackerColor);
    for (const targetSquare of attacks) {
      const targetPiece = board[targetSquare];
      const targetValue = pieceValues[targetPiece?.toLowerCase() ?? ''] ?? 0;

      // Look beyond target for higher-value piece
      const direction = getDirection(square, targetSquare);
      if (!direction) continue;

      let beyondFile = targetSquare.charCodeAt(0) - 97 + direction.file;
      let beyondRank = parseInt(targetSquare[1], 10) + direction.rank;

      while (beyondFile >= 0 && beyondFile <= 7 && beyondRank >= 1 && beyondRank <= 8) {
        const beyondSquare = String.fromCharCode(97 + beyondFile) + beyondRank;
        const beyondPiece = board[beyondSquare];
        if (beyondPiece) {
          const beyondValue = pieceValues[beyondPiece.toLowerCase()] ?? 0;
          if (beyondValue > targetValue) {
            return targetSquare;
          }
          break; // blocked
        }
        beyondFile += direction.file;
        beyondRank += direction.rank;
      }
    }
  }
  return null;
}

function getAttackedSquares(board: Record<string, string>, fromSquare: string, piece: string, color: 'w' | 'b'): string[] {
  const file = fromSquare.charCodeAt(0) - 97;
  const rank = parseInt(fromSquare[1], 10);
  const isWhite = color === 'w';
  const lower = piece.toLowerCase();
  const targets: string[] = [];

  const add = (f: number, r: number) => {
    if (f >= 0 && f <= 7 && r >= 1 && r <= 8) {
      targets.push(String.fromCharCode(97 + f) + r);
    }
  };

  if (lower === 'p') {
    // Pawn attacks
    const dir = isWhite ? 1 : -1;
    add(file - 1, rank + dir);
    add(file + 1, rank + dir);
  } else if (lower === 'n') {
    // Knight
    const moves = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [df, dr] of moves) add(file + df, rank + dr);
  } else if (lower === 'b' || lower === 'q') {
    // Bishop diagonals
    for (const [df, dr] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
      let f = file + df, r = rank + dr;
      while (f >= 0 && f <= 7 && r >= 1 && r <= 8) {
        add(f, r);
        if (board[String.fromCharCode(97 + f) + r]) break;
        f += df; r += dr;
      }
    }
  }
  if (lower === 'r' || lower === 'q') {
    // Rook orthogonals
    for (const [df, dr] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      let f = file + df, r = rank + dr;
      while (f >= 0 && f <= 7 && r >= 1 && r <= 8) {
        add(f, r);
        if (board[String.fromCharCode(97 + f) + r]) break;
        f += df; r += dr;
      }
    }
  }
  if (lower === 'k') {
    // King
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        add(file + df, rank + dr);
      }
    }
  }

  return targets;
}

function isLineClear(board: Record<string, string>, from: string, to: string): boolean {
  const fromFile = from.charCodeAt(0) - 97;
  const fromRank = parseInt(from[1], 10);
  const toFile = to.charCodeAt(0) - 97;
  const toRank = parseInt(to[1], 10);

  const df = Math.sign(toFile - fromFile);
  const dr = Math.sign(toRank - fromRank);

  let f = fromFile + df;
  let r = fromRank + dr;

  while (f !== toFile || r !== toRank) {
    const square = String.fromCharCode(97 + f) + r;
    if (board[square]) return false;
    f += df; r += dr;
  }
  return true;
}

function getDirection(from: string, to: string): { file: number; rank: number } | null {
  const fromFile = from.charCodeAt(0) - 97;
  const fromRank = parseInt(from[1], 10);
  const toFile = to.charCodeAt(0) - 97;
  const toRank = parseInt(to[1], 10);

  const df = Math.sign(toFile - fromFile);
  const dr = Math.sign(toRank - fromRank);

  if (df === 0 && dr === 0) return null;
  return { file: df, rank: dr };
}