import { GameTree, PlyNode } from './gametree.js';

/**
 * Returns the node at the specified path of child indices.
 * An empty path [] returns the root node.
 */
export function getNodeAtPath(tree: GameTree, path: number[]): PlyNode {
  let current = tree.root;
  for (const index of path) {
    if (index < 0 || index >= current.children.length) {
      throw new Error(`Invalid path: index ${index} out of bounds at current node`);
    }
    current = current.children[index];
  }
  return current;
}

/**
 * Helper to step forward in the mainline (child 0).
 * Returns the path to the next node.
 */
export function nextMainline(tree: GameTree, currentPath: number[]): number[] {
  const node = getNodeAtPath(tree, currentPath);
  if (node.children.length === 0) return currentPath; // Cannot advance
  return [...currentPath, 0];
}

/**
 * Helper to step back one ply.
 */
export function previousPly(currentPath: number[]): number[] {
  if (currentPath.length === 0) return []; // Already at root
  return currentPath.slice(0, -1);
}

import { ChessPosition } from './position.js';
import { IllegalMoveError } from './errors.js';

/**
 * Computes the FEN repetition counts along a specific path in the tree.
 * This is used to accurately determine threefold repetition without re-parsing the entire PGN.
 */
export function positionCountsForPath(tree: GameTree, path: number[]): Map<string, number> {
  const counts = new Map<string, number>();
  
  const startNormalized = ChessPosition.normalizeFenForRepetition(tree.root.fenAfter);
  counts.set(startNormalized, 1);

  let current = tree.root;
  for (const index of path) {
    if (index < 0 || index >= current.children.length) break;
    current = current.children[index];
    const normalized = ChessPosition.normalizeFenForRepetition(current.fenAfter);
    counts.set(normalized, (counts.get(normalized) || 0) + 1);
  }
  return counts;
}

/**
 * Adds a move to a node's children immutably.
 * Returns the new array of children and the index of the newly added (or existing) move.
 */
export function addMove(
  node: PlyNode,
  sanOrUci: string,
  pathCounts?: Map<string, number>,
  validate: boolean = true
): { newChildren: PlyNode[], childIndex: number } {
  const position = ChessPosition.fromFen(node.fenAfter);
  const moveRes = position.applyMove(sanOrUci);
  const resultSan = moveRes.san;
  
  // Check if it already exists
  const existingIndex = node.children.findIndex(c => c.san === resultSan || c.uci === moveRes.uci);
  if (existingIndex !== -1) {
    return { newChildren: node.children, childIndex: existingIndex };
  }

  // Otherwise create it
  const fenAfter = moveRes.position.fenStr;
  const newCounts = pathCounts ? new Map(pathCounts) : new Map<string, number>();
  if (pathCounts) {
    const normalized = ChessPosition.normalizeFenForRepetition(fenAfter);
    newCounts.set(normalized, (newCounts.get(normalized) || 0) + 1);
  }

  const ts = moveRes.position.getTerminalState(newCounts.size > 0 ? newCounts : undefined);

  const childNode: PlyNode = {
    san: resultSan,
    uci: moveRes.uci,
    fenBefore: node.fenAfter,
    fenAfter: fenAfter,
    moveNumber: node.color === 'b' ? node.moveNumber + 1 : node.moveNumber,
    color: node.color === 'w' ? 'b' : 'w',
    isTerminal: ts.terminal !== 'none',
    terminalState: ts.terminal,
    claimableDraw: ts.claimableDraw,
    children: []
  };

  return {
    newChildren: [...node.children, childNode],
    childIndex: node.children.length
  };
}
