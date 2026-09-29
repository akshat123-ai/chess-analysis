import { Chess } from 'chess.js';
import { IllegalMoveError } from './errors.js';
import { validateFen } from './fen.js';

export type TerminalState = 'checkmate' | 'stalemate' | 'draw-repetition' | 'draw-fifty' | 'draw-insufficient' | 'none';

export class ChessPosition {
  private readonly chess: Chess;
  public readonly fenStr: string;

  private constructor(chess: Chess) {
    this.chess = chess;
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
    return this.chess.moves();
  }

  applyMove(move: string | { from: string; to: string; promotion?: string }): { position: ChessPosition; san: string; uci: string } {
    const nextChess = new Chess(this.fenStr);
    
    let moveResult;
    try {
      moveResult = nextChess.move(move);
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
    return this.chess.turn();
  }

  isCheck(): boolean {
    return this.chess.inCheck();
  }

  isCheckmate(): boolean {
    return this.chess.isCheckmate();
  }

  isStalemate(): boolean {
    return this.chess.isStalemate();
  }

  isInsufficientMaterial(): boolean {
    return this.chess.isInsufficientMaterial();
  }

  isThreefoldRepetition(): boolean {
    return this.chess.isThreefoldRepetition();
  }

  isDraw(): boolean {
    return this.chess.isDraw();
  }

  // Backwards compatibility for existing tests
  get terminalState(): TerminalState {
    return this.getTerminalState();
  }

  getTerminalState(positionCounts?: Map<string, number>): TerminalState {
    if (this.isCheckmate()) return 'checkmate';
    if (this.isStalemate()) return 'stalemate';
    
    if (positionCounts) {
      const normalized = this.fenStr.split(' ').slice(0, 4).join(' ');
      const count = positionCounts.get(normalized) || 0;
      if (count >= 3) return 'draw-repetition';
    } else if (this.isThreefoldRepetition()) {
      return 'draw-repetition';
    }

    if (this.isInsufficientMaterial()) return 'draw-insufficient';
    if (this.isDraw()) return 'draw-fifty';
    return 'none';
  }
}
