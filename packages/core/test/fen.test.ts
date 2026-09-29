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

const invalids = [
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', // 1 missing fields
  'rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', // 2 bad row sum
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR x KQkq - 0 1', // 3 bad color
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w X - 0 1', // 4 bad castling
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq z9 0 1', // 5 bad ep
  '4k3/8/8/8/8/8/8/4K3 w KQkq - x 1', // 6 bad halfmove
  '4k3/8/8/8/8/8/8/4K3 w KQkq - 0 x', // 7 bad fullmove
  '4k3/8/8/8/8/8/8/4K w KQkq - 0 1', // 8 missing king (white)
  '4K3/8/8/8/8/8/8/4K w KQkq - 0 1', // 9 missing black king, extra white king
  '4k3/8/8/8/8/8/8/4k3 w KQkq - 0 1', // 10 missing white king, extra black king
  'p7/8/8/8/8/8/8/4K2k w - - 0 1', // 11 black pawn on 8th rank
  '8/8/8/8/8/8/8/P3K2k w - - 0 1', // 12 white pawn on 1st rank
  'P7/8/8/8/8/8/8/4K2k w - - 0 1', // 13 white pawn on 8th rank
  '8/8/8/8/8/8/8/p3K2k w - - 0 1', // 14 black pawn on 1st rank
  '4k3/8/8/8/8/8/8/4K3 w KQkq - 0', // 15 missing fullmove field
];

test.each(invalids)('invalid fen: %s', (fen) => {
  expect(() => validateFen(fen)).toThrow(InvalidFenError);
});
