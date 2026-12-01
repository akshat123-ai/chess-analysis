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

// ─────────────────────────────────────────────────────────────────────────────
// Phase 05: Pure tree-mutation helpers
// ─────────────────────────────────────────────────────────────────────────────

import {
  promoteToMainline,
  promoteUp,
  deleteVariation,
  truncateFromNode,
} from '../src/tree-utils.js';

/**
 * Test tree built from: 1. e4 e5 (1... c5) (1... d6) 2. Nf3
 *
 * Structure:
 *   root
 *     [0] e4
 *       [0] e5  (mainline)
 *         [0] Nf3
 *       [1] c5  (variation)
 *       [2] d6  (variation)
 */
function makeTestTree() {
  const pgn = '1. e4 e5 (1... c5) (1... d6) 2. Nf3';
  return buildGameTree(pgn);
}

// ── promoteToMainline ──────────────────────────────────────────────────────

test('promoteToMainline: promotes a non-mainline variation to first child', () => {
  const tree = makeTestTree();
  const before = JSON.stringify(tree);

  const result = promoteToMainline(tree, [0, 1]); // promote c5 to mainline under e4

  // c5 should now be the first child of e4
  const e4 = getNodeAtPath(result, [0]);
  expect(e4.children[0].san).toBe('c5');
  // Original mainline (e5) should now be second
  expect(e4.children[1].san).toBe('e5');
  // d6 stays last
  expect(e4.children[2].san).toBe('d6');

  // Purity: original tree unchanged
  expect(JSON.stringify(tree)).toBe(before);
});

test('promoteToMainline: returns new object when node is already mainline', () => {
  const tree = makeTestTree();
  const before = JSON.stringify(tree);

  // e5 is already children[0] of e4, so path [0, 0] is already mainline
  const result = promoteToMainline(tree, [0, 0]);

  // Structure should be unchanged
  expect(getNodeAtPath(result, [0, 0]).san).toBe('e5');
  // But result is a new object
  expect(result).not.toBe(tree);
  // Original tree unchanged
  expect(JSON.stringify(tree)).toBe(before);
});

test('promoteToMainline: throws when path is empty (root)', () => {
  const tree = makeTestTree();
  expect(() => promoteToMainline(tree, [])).toThrow('Cannot promote root');
});

// ── promoteUp ──────────────────────────────────────────────────────────────

test('promoteUp: re-parents a node to be a sibling of its parent', () => {
  const tree = makeTestTree();
  const before = JSON.stringify(tree);

  // c5 is at path [0, 1] (child of e4 at index 1)
  // promoteUp should make c5 a child of root (sibling of e4)
  const result = promoteUp(tree, [0, 1]);

  // root should now have e4 and c5 as children
  expect(result.root.children).toHaveLength(2);
  expect(result.root.children[0].san).toBe('e4');
  expect(result.root.children[1].san).toBe('c5');

  // c5's subtree should be preserved (no children in this case)
  const c5 = result.root.children[1];
  expect(c5.children).toHaveLength(0);

  // e4 should no longer have c5
  const e4 = result.root.children[0];
  expect(e4.children.map((c: { san: string }) => c.san)).not.toContain('c5');
  // e4 should still have e5 and d6
  expect(e4.children).toHaveLength(2);

  // Purity: original tree unchanged
  expect(JSON.stringify(tree)).toBe(before);
});

test('promoteUp: throws when path has fewer than 2 elements', () => {
  const tree = makeTestTree();
  expect(() => promoteUp(tree, [0])).toThrow('at least 2 elements');
  expect(() => promoteUp(tree, [])).toThrow('at least 2 elements');
});

// ── deleteVariation ─────────────────────────────────────────────────────────

test('deleteVariation: removes a non-mainline variation and its subtree', () => {
  const tree = makeTestTree();
  const before = JSON.stringify(tree);

  // Delete c5 (at path [0, 1]) from e4's children
  const result = deleteVariation(tree, [0, 1]);

  // e4 should now have only e5 and d6
  const e4 = getNodeAtPath(result, [0]);
  expect(e4.children).toHaveLength(2);
  expect(e4.children[0].san).toBe('e5');
  expect(e4.children[1].san).toBe('d6');

  // Purity: original tree unchanged
  expect(JSON.stringify(tree)).toBe(before);
});

test('deleteVariation: throws when trying to delete the mainline', () => {
  const tree = makeTestTree();
  // e5 is at path [0, 0] — it's the mainline (index 0)
  expect(() => deleteVariation(tree, [0, 0])).toThrow('Cannot delete the mainline');
});

test('deleteVariation: throws when path is empty (root)', () => {
  const tree = makeTestTree();
  expect(() => deleteVariation(tree, [])).toThrow('Cannot delete root');
});

// ── truncateFromNode ───────────────────────────────────────────────────────

test('truncateFromNode: removes all descendants, keeps the node itself', () => {
  const tree = makeTestTree();
  const before = JSON.stringify(tree);

  // Truncate e5 (at path [0, 0]) — it has Nf3 as a child
  const result = truncateFromNode(tree, [0, 0]);

  const e5 = getNodeAtPath(result, [0, 0]);
  expect(e5.children).toHaveLength(0);
  // e5 itself is preserved
  expect(e5.san).toBe('e5');
  expect(e5.uci).toBe('e7e5');

  // Purity: original tree unchanged
  expect(JSON.stringify(tree)).toBe(before);
});

test('truncateFromNode: throws when path is empty (root)', () => {
  const tree = makeTestTree();
  expect(() => truncateFromNode(tree, [])).toThrow('Cannot truncate root');
});
