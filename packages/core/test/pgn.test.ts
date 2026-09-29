import { test, expect } from 'vitest';
import { parsePgn, exportPgn } from '../src/pgn.js';
import { InvalidPgnError } from '../src/errors.js';

test('parse single valid PGN', () => {
  const pgn = `[Event "FIDE World Cup 2017"]
[Result "1/2-1/2"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 {[%clk 0:10:00]} 1/2-1/2`;

  const trees = parsePgn(pgn);
  expect(trees).toHaveLength(1);
  const tree = trees[0];
  expect(tree.headers.Event).toBe('FIDE World Cup 2017');
  expect(tree.headers.Result).toBe('1/2-1/2');
  
  const rootChildren = tree.root.children;
  expect(rootChildren).toHaveLength(1);
  expect(rootChildren[0].san).toBe('e4');
  
  const exported = exportPgn(tree);
  expect(exported).toContain('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 {[%clk 0:10:00]} 1/2-1/2');
});

test('parse PGN with variations', () => {
  const pgn = `1. e4 e5 (1... c5 2. Nf3) 2. Nf3`;
  const tree = parsePgn(pgn)[0];
  const e4 = tree.root.children[0];
  expect(e4.children).toHaveLength(2);
  expect(e4.children[0].san).toBe('e5');
  expect(e4.children[1].san).toBe('c5');
});

test('parse invalid PGN move', () => {
  const pgn = `1. e4 e5 2. Nf3 Ke7 3. Ke2`; // Ke7 is illegal because it exposes king to Nf3? Wait, Nf3 doesn't attack e7. Ke7 is legal!
  // Let's use a genuinely illegal move
  const invalidPgn = `1. e4 e5 2. Nf3 Ra6`; 
  expect(() => parsePgn(invalidPgn)).toThrowError(
    /Game 1, ply 4 \(2\.\.\. Ra6\): illegal move "Ra6" in position rnbqkbnr\/pppp1ppp\/8\/4p3\/4P3\/5N2\/PPPP1PPP\/RNBQKB1R b KQkq - 1 2/
  );
});

test('unsupported variant', () => {
  const pgn = `[Variant "Crazyhouse"]\n1. e4 e5`;
  expect(() => parsePgn(pgn)).toThrow('Variant not supported');
});
