import { test, expect } from 'vitest';
import { ChessError, InvalidFenError, InvalidPgnError, IllegalMoveError, UnsupportedVariantError } from '../src/errors.js';

test('Error classes have stable codes', () => {
  const e1 = new InvalidFenError('msg');
  expect(e1.code).toBe('INVALID_FEN');
  expect(e1 instanceof ChessError).toBe(true);

  const e2 = new InvalidPgnError('msg');
  expect(e2.code).toBe('INVALID_PGN');
  expect(e2 instanceof ChessError).toBe(true);

  const e3 = new IllegalMoveError('msg');
  expect(e3.code).toBe('ILLEGAL_MOVE');
  expect(e3 instanceof ChessError).toBe(true);

  const e4 = new UnsupportedVariantError('msg');
  expect(e4.code).toBe('UNSUPPORTED_VARIANT');
  expect(e4 instanceof ChessError).toBe(true);
});
