import { test, expect } from 'vitest';
import { buildGameTree } from '../src/pgn.js';
import { ChessPosition } from '../src/position.js';

test('threefold repetition is detected at third occurrence, not second', () => {
  // Start -> Nf3 -> Nf6 -> Ng1 -> Ng8 (Start pos 2nd time) -> Nf3 -> Nf6 -> Ng1 -> Ng8 (Start pos 3rd time)
  const pgn = '1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8';
  const tree = buildGameTree(pgn);
  
  let current = tree.root;
  expect(current.terminalState).toBe('none'); // Start 1st
  
  current = current.children[0]; // Nf3
  current = current.children[0]; // Nf6
  current = current.children[0]; // Ng1
  current = current.children[0]; // Ng8
  expect(current.terminalState).toBe('none'); // Start 2nd (move 2... Ng8)
  
  current = current.children[0]; // Nf3
  current = current.children[0]; // Nf6
  current = current.children[0]; // Ng1
  current = current.children[0]; // Ng8
  expect(current.terminalState).toBe('draw-repetition'); // Start 3rd (move 4... Ng8)
});

test('threefold repetition is detected via different move orders', () => {
  // 1st: e4 e5
  // 2nd time: e4 e5 (via Ke2 Ke7 Ke1 Ke8)
  // 3rd time: e4 e5 (via Ke2 Ke7 Ke1 Ke8 again)
  const pgn = '1. e4 e5 2. Ke2 Ke7 3. Ke1 Ke8 4. Ke2 Ke7 5. Ke1 Ke8';
  const tree = buildGameTree(pgn);
  
  let current = tree.root;
  // e4 e5
  current = current.children[0];
  current = current.children[0];
  expect(current.terminalState).toBe('none'); // 1st
  
  // 2. Ke2 Ke7 3. Ke1 Ke8
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  expect(current.terminalState).toBe('none'); // 2nd
  
  // 4. Ke2 Ke7 5. Ke1 Ke8
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  current = current.children[0];
  expect(current.terminalState).toBe('draw-repetition'); // 3rd
});
