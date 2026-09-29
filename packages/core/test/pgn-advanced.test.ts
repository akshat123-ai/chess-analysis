import { test, expect } from 'vitest';
import { parsePgn, buildGameTree } from '../src/pgn.js';
import { InvalidPgnError } from '../src/errors.js';

test('Windows line endings, BOM, whitespace, 0-0 castling', () => {
  const pgn = '\uFEFF[Event "Test"]\r\n\r\n1. e4 e5 \r\n 2. Nf3 Nc6 \r\n 3. Bb5 a6 \r\n 4. O-O Nf6 5. O-O-O \r\n\r\n'; // O-O-O is illegal here but parser might accept the shape if we didn't strictly validate move. Let's make it a legal O-O
  const validPgn = '\uFEFF[Event "Test"]\r\n\r\n1. e4 e5 \r\n 2. Nf3 Nc6 \r\n 3. Bb5 a6 \r\n 4. O-O Nf6 \r\n\r\n';
  const trees = parsePgn(validPgn);
  expect(trees).toHaveLength(1);
  expect(trees[0].headers.Event).toBe('Test');
  
  // Navigate to 4. O-O
  let current = trees[0].root;
  current = current.children[0]; // e4
  current = current.children[0]; // e5
  current = current.children[0]; // Nf3
  current = current.children[0]; // Nc6
  current = current.children[0]; // Bb5
  current = current.children[0]; // a6
  current = current.children[0]; // O-O
  expect(current.san).toBe('O-O');
});

test('Multi-game PGN', () => {
  const pgn = `
[Event "Game 1"]
1. e4 e5

[Event "Game 2"]
1. d4 d5
  `;
  const trees = parsePgn(pgn);
  expect(trees).toHaveLength(2);
  expect(trees[0].headers.Event).toBe('Game 1');
  expect(trees[1].headers.Event).toBe('Game 2');
});

test('NAGs and Variations', () => {
  const pgn = `1. e4 $1 e5 (1... c5 $2 2. Nf3) 2. Nf3`;
  const tree = buildGameTree(pgn);
  const e4 = tree.root.children[0];
  expect(e4.nags).toEqual([1]);
  expect(e4.children[1].san).toBe('c5');
  expect(e4.children[1].nags).toEqual([2]);
});

test('[%eval] and [%clk] extraction', () => {
  const pgn = `1. e4 {[%eval 0.35] [%clk 0:10:00]} e5 {[%clk 0:09:50]}`;
  const tree = buildGameTree(pgn);
  const e4 = tree.root.children[0];
  const e5 = e4.children[0];
  
  expect(e4.clock).toBe('0:10:00');
  expect(e4.comment).toBe('[%eval 0.35]'); // Depending on mliebelt parser, it might leave eval in comment or put it in evalDiag
  
  expect(e5.clock).toBe('0:09:50');
});

test('SetUp and FEN', () => {
  const pgn = `[SetUp "1"]\n[FEN "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"]\n1... e5`;
  const tree = buildGameTree(pgn);
  expect(tree.root.fenBefore).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  expect(tree.root.children[0].san).toBe('e5');
});

test('Illegal move error formatting', () => {
  const pgn = `1. e4 e5 2. Nf3 Ra6`;
  try {
    buildGameTree(pgn);
    expect.fail('Should have thrown InvalidPgnError');
  } catch (e: any) {
    expect(e).toBeInstanceOf(InvalidPgnError);
    expect(e.message).toContain('Game 1');
    expect(e.message).toContain('ply 4'); // 2... Ra6 is ply 4
    expect(e.message).toContain('(2... Ra6)');
    expect(e.message).toContain('illegal move "Ra6"');
    expect(e.message).toContain('in position'); // should contain FEN
  }
});
