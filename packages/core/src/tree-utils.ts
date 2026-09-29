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
