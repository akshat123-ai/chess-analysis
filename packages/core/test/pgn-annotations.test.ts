import { test, expect } from 'vitest';
import { buildGameTree } from '../src/pgn.js';
import {
  exportPgnWithAnnotations,
  parsePgnAnnotations,
  AnnotationsByFen,
  normalizeFenKey,
} from '../src/pgn.js';
import { Arrow, SquareHighlight } from '../src/game-analysis-store.js';

// ─────────────────────────────────────────────────────────────────────────────
// Phase 05: PGN Annotation Serialization + Round-trip
// ─────────────────────────────────────────────────────────────────────────────

// Test tree: 1. e4 e5 2. Nf3 Nc6
const TEST_PGN = '1. e4 e5 2. Nf3 Nc6';
const testTree = buildGameTree(TEST_PGN);

function makeAnnotations(fenKey: string, arrows: Arrow[] = [], highlights: SquareHighlight[] = []): AnnotationsByFen {
  return { [fenKey]: { arrows, highlights } };
}

// ── exportPgnWithAnnotations ─────────────────────────────────────────────────

test('exportPgnWithAnnotations: includes [%cal] and [%csl] tags in move comments', () => {
  const e4Node = testTree.root.children[0];
  const fenKey = normalizeFenKey(e4Node.fenAfter);

  const annotations: AnnotationsByFen = makeAnnotations(fenKey, [
    { id: 'a1', from: 'g1', to: 'f3', color: '--success' },
  ], [
    { id: 'h1', square: 'e4', color: '--danger' },
  ]);

  const pgn = exportPgnWithAnnotations(testTree, annotations);

  expect(pgn).toContain('{[%cal Gg1f3] [%csl Re4]}');
  expect(pgn).toContain('1. e4');
});

test('exportPgnWithAnnotations: color letter mapping (G=success, Y=warning, R=danger, B=accent)', () => {
  const e4Node = testTree.root.children[0];
  const fenKey = normalizeFenKey(e4Node.fenAfter);

  const annotations: AnnotationsByFen = makeAnnotations(fenKey, [
    { id: 'a1', from: 'g1', to: 'f3', color: '--success' },
    { id: 'a2', from: 'e2', to: 'e4', color: '--warning' },
    { id: 'a3', from: 'd2', to: 'd4', color: '--danger' },
    { id: 'a4', from: 'c1', to: 'f4', color: '--accent' },
  ]);

  const pgn = exportPgnWithAnnotations(testTree, annotations);

  expect(pgn).toContain('[%cal Gg1f3,Ye2e4,Rd2d4,Bc1f4]');
});

test('exportPgnWithAnnotations: root-position annotations as pre-move comment', () => {
  const rootFenKey = normalizeFenKey(testTree.root.fenBefore);

  const annotations: AnnotationsByFen = makeAnnotations(rootFenKey, [
    { id: 'a1', from: 'e2', to: 'e4', color: '--accent' },
  ]);

  const pgn = exportPgnWithAnnotations(testTree, annotations);

  // Root annotation should appear before the first move
  expect(pgn).toMatch(/\{\[%cal Be2e4\]\}\s*1\./);
});

test('exportPgnWithAnnotations: preserves existing node comments', () => {
  const treeWithComment = buildGameTree('1. e4 {Good move} e5 2. Nf3 Nc6');
  const e4Node = treeWithComment.root.children[0];
  const fenKey = normalizeFenKey(e4Node.fenAfter);

  const annotations: AnnotationsByFen = makeAnnotations(fenKey, [
    { id: 'a1', from: 'g1', to: 'f3', color: '--success' },
  ]);

  const pgn = exportPgnWithAnnotations(treeWithComment, annotations);

  // Should contain both the annotation tag and the original comment
  expect(pgn).toContain('{[%cal Gg1f3] Good move}');
});

test('exportPgnWithAnnotations: does not include engine arrows/Show Threat (not in annotationsByFen)', () => {
  const e4Node = testTree.root.children[0];
  const fenKey = normalizeFenKey(e4Node.fenAfter);

  const annotations: AnnotationsByFen = makeAnnotations(fenKey, [
    { id: 'a1', from: 'g1', to: 'f3', color: '--success' },
  ]);

  const pgn = exportPgnWithAnnotations(testTree, annotations);

  expect(pgn).toContain('[%cal Gg1f3]');
});

// ── parsePgnAnnotations ──────────────────────────────────────────────────────

test('parsePgnAnnotations: extracts [%cal] and [%csl] tags from comments', () => {
  const pgn = '1. e4 {[%cal Gg1f3] [%csl Re4]} e5 2. Nf3 Nc6';
  const { trees, annotationsByFen } = parsePgnAnnotations(pgn);

  const e4Node = trees[0].root.children[0];
  const fenKey = normalizeFenKey(e4Node.fenAfter);

  expect(annotationsByFen[fenKey]).toBeDefined();
  expect(annotationsByFen[fenKey].arrows).toHaveLength(1);
  expect(annotationsByFen[fenKey].arrows[0]).toEqual({
    id: expect.any(String),
    from: 'g1',
    to: 'f3',
    color: '--success',
  });
  expect(annotationsByFen[fenKey].highlights).toHaveLength(1);
  expect(annotationsByFen[fenKey].highlights[0]).toEqual({
    id: expect.any(String),
    square: 'e4',
    color: '--danger',
  });
});

test('parsePgnAnnotations: preserves human comment text after stripping tags', () => {
  const pgn = '1. e4 {[%cal Gg1f3] Good opening move} e5 2. Nf3 Nc6';
  const { trees, annotationsByFen } = parsePgnAnnotations(pgn);

  const e4Node = trees[0].root.children[0];
  // The tag should be stripped; human text preserved
  expect(e4Node.comment).toBe('Good opening move');
  // The arrow should be in the annotations map
  const fenKey = normalizeFenKey(e4Node.fenAfter);
  expect(annotationsByFen[fenKey].arrows).toHaveLength(1);
  expect(annotationsByFen[fenKey].arrows[0].from).toBe('g1');
});

test('parsePgnAnnotations: round-trip preserves annotations', () => {
  const e4Node = testTree.root.children[0];
  const fenKey = normalizeFenKey(e4Node.fenAfter);

  const originalAnnotations: AnnotationsByFen = makeAnnotations(fenKey, [
    { id: 'a1', from: 'g1', to: 'f3', color: '--success' },
    { id: 'a2', from: 'e2', to: 'e4', color: '--warning' },
  ], [
    { id: 'h1', square: 'e4', color: '--danger' },
    { id: 'h2', square: 'd5', color: '--accent' },
  ]);

  const pgn = exportPgnWithAnnotations(testTree, originalAnnotations);
  const { annotationsByFen } = parsePgnAnnotations(pgn);

  // Round-trip: same arrows (from/to/color)
  const arrows = annotationsByFen[fenKey].arrows;
  expect(arrows).toHaveLength(2);
  expect(arrows.find((a) => a.from === 'g1' && a.to === 'f3' && a.color === '--success')).toBeDefined();
  expect(arrows.find((a) => a.from === 'e2' && a.to === 'e4' && a.color === '--warning')).toBeDefined();

  // Round-trip: same highlights (square/color)
  const highlights = annotationsByFen[fenKey].highlights;
  expect(highlights).toHaveLength(2);
  expect(highlights.find((h) => h.square === 'e4' && h.color === '--danger')).toBeDefined();
  expect(highlights.find((h) => h.square === 'd5' && h.color === '--accent')).toBeDefined();
});

test('parsePgnAnnotations: handles PGN with no annotation tags', () => {
  const pgn = '1. e4 e5 2. Nf3 Nc6';
  const { trees, annotationsByFen } = parsePgnAnnotations(pgn);

  expect(trees).toHaveLength(1);
  expect(annotationsByFen).toEqual({});
});

test('parsePgnAnnotations: root-position annotations from pre-move comment', () => {
  const pgn = '{[%cal Be2e4]} 1. e4 e5 2. Nf3 Nc6';
  const { trees, annotationsByFen } = parsePgnAnnotations(pgn);

  const rootFenKey = normalizeFenKey(trees[0].root.fenBefore);
  expect(annotationsByFen[rootFenKey]).toBeDefined();
  expect(annotationsByFen[rootFenKey].arrows).toHaveLength(1);
  expect(annotationsByFen[rootFenKey].arrows[0]).toEqual({
    id: expect.any(String),
    from: 'e2',
    to: 'e4',
    color: '--accent',
  });
});

test('normalizeFenKey: normalizes to 4-field FEN', () => {
  const fen1 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const fen2 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 2';
  expect(normalizeFenKey(fen1)).toBe(normalizeFenKey(fen2));
  expect(normalizeFenKey(fen1)).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
});

test('parsePgnAnnotations: handles multiple arrows in single [%cal] tag', () => {
  const pgn = '1. e4 {[%cal Gg1f3,Ye2e4]} e5 2. Nf3 Nc6';
  const { trees, annotationsByFen } = parsePgnAnnotations(pgn);

  const e4Node = trees[0].root.children[0];
  const fenKey = normalizeFenKey(e4Node.fenAfter);

  expect(annotationsByFen[fenKey].arrows).toHaveLength(2);
  expect(annotationsByFen[fenKey].arrows).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ from: 'g1', to: 'f3', color: '--success' }),
      expect.objectContaining({ from: 'e2', to: 'e4', color: '--warning' }),
    ]),
  );
});

test('parsePgnAnnotations: handles multiple highlights in single [%csl] tag', () => {
  const pgn = '1. e4 {[%csl Re4,Bd5]} e5 2. Nf3 Nc6';
  const { trees, annotationsByFen } = parsePgnAnnotations(pgn);

  const e4Node = trees[0].root.children[0];
  const fenKey = normalizeFenKey(e4Node.fenAfter);

  expect(annotationsByFen[fenKey].highlights).toHaveLength(2);
  expect(annotationsByFen[fenKey].highlights).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ square: 'e4', color: '--danger' }),
      expect.objectContaining({ square: 'd5', color: '--accent' }),
    ]),
  );
});
