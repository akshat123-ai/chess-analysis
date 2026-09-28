export class ChessError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'ChessError';
  }
}

export class InvalidFenError extends ChessError {
  constructor(message: string) {
    super('INVALID_FEN', message);
  }
}

export class InvalidPgnError extends ChessError {
  constructor(message: string) {
    super('INVALID_PGN', message);
  }
}

export class IllegalMoveError extends ChessError {
  constructor(message: string) {
    super('ILLEGAL_MOVE', message);
  }
}

export class UnsupportedVariantError extends ChessError {
  constructor(message: string) {
    super('UNSUPPORTED_VARIANT', message);
  }
}
