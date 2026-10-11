import * as fs from 'fs';
import { parsePgn } from './pgn.js';
import type { PlyNode } from './gametree.js';

const pgnPath = process.argv[2];
if (!pgnPath) {
  console.error('Usage: node cli.js <path-to-pgn>');
  process.exit(1);
}

const pgnText = fs.readFileSync(pgnPath, 'utf8');
const trees = parsePgn(pgnText);

console.log(`Found ${trees.length} games.`);

function printTree(node: PlyNode, depth: number = 0) {
  const indent = '  '.repeat(depth);
  if (node.san) {
    console.log(`${indent}Ply ${node.moveNumber}${node.color === 'w' ? '.' : '...'} ${node.san} (UCI: ${node.uci}) -> ${node.fenAfter} [${node.terminalState}]`);
  } else {
    console.log(`${indent}Root -> ${node.fenAfter} [${node.terminalState}]`);
  }
  for (const child of node.children) {
    printTree(child, depth + 1);
  }
}

for (let i = 0; i < Math.min(trees.length, 3); i++) {
  console.log(`\n--- Game ${i + 1} ---`);
  printTree(trees[i].root);
}
