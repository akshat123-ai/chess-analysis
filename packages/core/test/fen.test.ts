import { test, expect } from 'vitest';
import { parseFen, validateFen, toFen, normalizeFen } from '../src/fen.js';
import { InvalidFenError } from '../src/errors.js';

test('valid fen parsing', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  expect(validateFen(fen)).toBeUndefined();
  expect(parseFen(fen)).toEqual({
    position: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR',
    activeColor: 'w',
    castling: 'KQkq',
    enPassant: '-',
    halfMove: 0,
    fullMove: 1
  });
  expect(normalizeFen(fen)).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
});

test('invalid fens', () => {
  const invalids = [
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', // missing fields
    'rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', // bad row sum
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR x KQkq - 0 1', // bad color
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w X - 0 1', // bad castling
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq z9 0 1', // bad ep
    '4k3/8/8/8/8/8/8/4K3 w KQkq - x 1', // bad halfmove
    '4k3/8/8/8/8/8/8/4K3 w KQkq - 0 x', // bad fullmove
    '4k3/8/8/8/8/8/8/4K w KQkq - 0 1', // missing king
    'p7/8/8/8/8/8/8/4K2k w - - 0 1', // pawn on 8th rank
    '8/8/8/8/8/8/8/P3K2k w - - 0 1', // pawn on 1st rank
  ];

  for (const fen of invalids) {
    expect(() => validateFen(fen)).toThrow(InvalidFenError);
  }
});
