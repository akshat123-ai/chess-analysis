import { test, expect } from 'vitest';
import { buildGameTree } from '../src/pgn.js';
import { nextMainline, previousPly, getNodeAtPath } from '../src/tree-utils.js';
import { ChessPosition } from '../src/position.js';

test('Undo/Redo with ply indices (paths)', () => {
  const pgn = '1. e4 e5 (1... c5 2. Nf3) 2. Nf3';
  const tree = buildGameTree(pgn);
  
  const rootPath: number[] = [];
  const node0 = getNodeAtPath(tree, rootPath);
  expect(node0.san).toBe(''); // root

  const p1 = nextMainline(tree, rootPath);
  expect(p1).toEqual([0]);
  expect(getNodeAtPath(tree, p1).san).toBe('e4');

  const p2 = nextMainline(tree, p1);
  expect(p2).toEqual([0, 0]);
  expect(getNodeAtPath(tree, p2).san).toBe('e5');

  const p3 = previousPly(p2);
  expect(p3).toEqual([0]); // undo e5 back to e4

  // Take variation branch (redo alternative)
  const p2Var = [...p3, 1];
  expect(getNodeAtPath(tree, p2Var).san).toBe('c5');

  const p0 = previousPly(p1);
  expect(p0).toEqual([]);
});

import { positionCountsForPath, addMove } from '../src/tree-utils.js';

test('positionCountsForPath calculates repetition correctly', () => {
  const pgn = '1. Nf3 Nf6 2. Ng1 Ng8';
  const tree = buildGameTree(pgn);
  
  const counts = positionCountsForPath(tree, [0, 0, 0, 0]);
  const startNormalized = ChessPosition.normalizeFenForRepetition(tree.root.fenAfter);
  expect(counts.get(startNormalized)).toBe(2);
});

test('addMove adds a move immutably', () => {
  const pgn = '1. e4 e5';
  const tree = buildGameTree(pgn);
  const e4 = tree.root.children[0];
  
  // existing move
  const existing = addMove(e4, 'e5');
  expect(existing.childIndex).toBe(0);
  expect(existing.newChildren).toBe(e4.children); // exact same reference
  
  // new move
  const newRes = addMove(e4, 'c5');
  expect(newRes.childIndex).toBe(1);
  expect(newRes.newChildren).not.toBe(e4.children);
  expect(newRes.newChildren).toHaveLength(2);
  expect(newRes.newChildren[1].san).toBe('c5');
});
