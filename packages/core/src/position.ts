import { Chess, Square as ChessSquare } from 'chess.js';
import { IllegalMoveError } from './errors';
import { validateFen } from './fen';
import { Board, Piece } from './types/index';

export type TerminalState = 'checkmate' | 'stalemate' | 'insufficient' | 'fivefold-repetition' | 'seventy-five-move' | 'none';
export type ClaimableDraw = 'threefold' | 'fifty-move' | null;

export class ChessPosition {
  #chess: Chess;
  public readonly fenStr: string;

  private constructor(chess: Chess) {
    this.#chess = chess;
    this.fenStr = chess.fen();
  }

  static fromStart(): ChessPosition {
    return new ChessPosition(new Chess());
  }

  static fromFen(fen: string): ChessPosition {
    validateFen(fen);
    return new ChessPosition(new Chess(fen));
  }

  legalMoves(): string[] {
    return this.#chess.moves();
  }

  legalMovesVerbose(): { from: string; to: string; promotion?: string; san: string }[] {
    return this.#chess.moves({ verbose: true }).map(m => ({
      from: m.from,
      to: m.to,
      promotion: m.promotion,
      san: m.san
    }));
  }

  legalMovesUci(): string[] {
    return this.#chess.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).sort();
  }

  normalizedFen(): string {
    const parts = this.fenStr.split(' ');
    if (parts[3] === '-') return this.fenStr;
    const hasLegalEp = this.#chess.moves({ verbose: true }).some(m => m.flags.includes('e'));
    if (!hasLegalEp) {
      parts[3] = '-';
      return parts.join(' ');
    }
    return this.fenStr;
  }

  board(): Board {
    return this.#chess.board() as unknown as Board;
  }

  pieceAt(square: string): Piece | undefined {
    const p = this.#chess.get(square as ChessSquare);
    return p ? { type: p.type as Piece['type'], color: p.color as Piece['color'] } : undefined;
  }

  applyMove(move: string | { from: string; to: string; promotion?: string }): { position: ChessPosition; san: string; uci: string } {
    const nextChess = new Chess(this.fenStr);
    
    let moveObj = move;
    if (typeof move === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) {
      moveObj = {
        from: move.substring(0, 2),
        to: move.substring(2, 4),
        promotion: move.length === 5 ? move[4] : undefined
      };
    }
    
    let moveResult;
    try {
      moveResult = nextChess.move(moveObj);
    } catch {
      throw new IllegalMoveError(`Illegal move: ${typeof move === 'string' ? move : JSON.stringify(move)}`);
    }

    if (!moveResult) {
      throw new IllegalMoveError(`Illegal move: ${typeof move === 'string' ? move : JSON.stringify(move)}`);
    }

    return {
      position: new ChessPosition(nextChess),
      san: moveResult.san,
      uci: moveResult.from + moveResult.to + (moveResult.promotion || '')
    };
  }

  fen(): string {
    return this.fenStr;
  }

  turn(): 'w' | 'b' {
    return this.#chess.turn();
  }

  isCheck(): boolean {
    return this.#chess.inCheck();
  }

  isCheckmate(): boolean {
    return this.#chess.isCheckmate();
  }

  isStalemate(): boolean {
    return this.#chess.isStalemate();
  }

  isInsufficientMaterial(): boolean {
    return this.#chess.isInsufficientMaterial();
  }

  isDraw(): boolean {
    return this.#chess.isDraw();
  }

  static normalizeFenForRepetition(fen: string): string {
    const parts = fen.split(' ');
    if (parts[3] === '-') return `${parts[0]} ${parts[1]} ${parts[2]} -`;
    const tempChess = new Chess(fen);
    const valid = tempChess.moves({ verbose: true }).some(m => m.flags.includes('e'));
    return `${parts[0]} ${parts[1]} ${parts[2]} ${valid ? parts[3] : '-'}`;
  }

  getTerminalState(positionCounts?: Map<string, number>): { terminal: TerminalState; claimableDraw: ClaimableDraw } {
    let terminal: TerminalState = 'none';
    let claimableDraw: ClaimableDraw = null;

    if (this.isCheckmate()) {
      terminal = 'checkmate';
    } else if (this.isStalemate()) {
      terminal = 'stalemate';
    } else if (this.isInsufficientMaterial()) {
      terminal = 'insufficient';
    } else {
      const halfMoves = parseInt(this.fenStr.split(' ')[4] || '0', 10);
      let count = 0;
      
      if (positionCounts) {
        const normalized = ChessPosition.normalizeFenForRepetition(this.fenStr);
        count = positionCounts.get(normalized) || 0;
      }

      if (count >= 5) {
        terminal = 'fivefold-repetition';
      } else if (halfMoves >= 150) {
        terminal = 'seventy-five-move';
      } else if (count >= 3) {
        claimableDraw = 'threefold';
      } else if (halfMoves >= 100) {
        claimableDraw = 'fifty-move';
      }
    }

    return { terminal, claimableDraw };
  }
}
