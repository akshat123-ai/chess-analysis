import { GameTree, PlyNode } from './gametree';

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

import { ChessPosition } from './position';
import { IllegalMoveError } from './errors';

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

// ─────────────────────────────────────────────────────────────────────────────
// Pure tree-mutation helpers (Phase 05 – D-05/D-06)
// All functions are immutable: the input tree and its nodes are never mutated.
// Each returns a new GameTree with the same headers and a new root subtree.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Immutably promotes the node at `path` to become the first child of its parent.
 * All other siblings keep their relative order.
 *
 * Per D-06: "Promote to mainline — the selected branch becomes the first child
 * at its current divergence; all other branches remain as variations in their
 * existing relative order."
 *
 * @param tree  - The game tree
 * @param path  - Path to the node to promote (must be non-empty)
 * @returns A new GameTree with the node promoted to mainline
 * @throws If path is empty (cannot promote root)
 */
export function promoteToMainline(tree: GameTree, path: number[]): GameTree {
  if (path.length === 0) throw new Error('Cannot promote root');

  const parentPath = path.slice(0, -1);
  const targetIdx = path[path.length - 1];
  const parent = getNodeAtPath(tree, parentPath);
  const target = parent.children[targetIdx];

  if (targetIdx === 0) {
    // Already the mainline — return a new object without structural change
    return { headers: tree.headers, root: tree.root };
  }

  // New children: target first, then all others in their original relative order
  const newChildren: PlyNode[] = [target, ...parent.children.filter((c) => c !== target)];

  function build(curr: PlyNode, idx: number): PlyNode {
    if (idx === parentPath.length) {
      return { ...curr, children: newChildren };
    }
    const childIdx = parentPath[idx];
    const clonedChildren = [...curr.children];
    clonedChildren[childIdx] = build(curr.children[childIdx], idx + 1);
    return { ...curr, children: clonedChildren };
  }

  const newRoot = build(tree.root, 0);
  return { headers: tree.headers, root: newRoot };
}

/**
 * Immutably re-parents the node at `path` to be a sibling of its parent
 * (one divergence shallower), carrying its whole subtree.
 * Other siblings of the parent stay in place.
 *
 * Per D-06: "Promote up one level — the selected branch is re-parented one
 * divergence shallower, becoming a sibling of its parent and carrying its
 * whole subtree; other siblings stay put."
 *
 * @param tree  - The game tree
 * @param path  - Path to the node to promote up (must have at least 2 elements)
 * @returns A new GameTree with the node re-parented one level up
 * @throws If path has fewer than 2 elements
 */
export function promoteUp(tree: GameTree, path: number[]): GameTree {
  if (path.length < 2) {
    throw new Error('Cannot promote up: path must have at least 2 elements');
  }

  const grandparentPath = path.slice(0, -2);
  const targetIdx = path[path.length - 1];
  const parentIdx = path[path.length - 2]; // index of parent in grandparent's children

  const grandparent = getNodeAtPath(tree, grandparentPath);
  const parent = getNodeAtPath(tree, [...grandparentPath, parentIdx]);
  const target = parent.children[targetIdx];

  // Remove target from parent's children
  const newParentChildren: PlyNode[] = parent.children.filter((_, i) => i !== targetIdx);

  // Insert target into grandparent's children immediately after the parent
  const newGrandparentChildren: PlyNode[] = [
    ...grandparent.children.slice(0, parentIdx + 1),
    target,
    ...grandparent.children.slice(parentIdx + 1),
  ];

  function build(curr: PlyNode, idx: number): PlyNode {
    if (idx === grandparentPath.length) {
      // At the grandparent level — build updated children
      const updatedChildren = newGrandparentChildren.map((child, childIdx) => {
        if (childIdx === parentIdx) {
          // This is the parent — replace its children (target removed)
          return { ...child, children: newParentChildren };
        }
        return child;
      });
      return { ...curr, children: updatedChildren };
    }
    const childIdx = grandparentPath[idx];
    const clonedChildren = [...curr.children];
    clonedChildren[childIdx] = build(curr.children[childIdx], idx + 1);
    return { ...curr, children: clonedChildren };
  }

  const newRoot = build(tree.root, 0);
  return { headers: tree.headers, root: newRoot };
}

/**
 * Immutably removes the node at `path` and its entire subtree from its
 * parent's children. Other siblings are preserved.
 *
 * Per D-06: "Delete variation — remove the selected branch node and its
 * subtree from its parent; other siblings are preserved."
 *
 * @param tree  - The game tree
 * @param path  - Path to the node to delete (must be non-empty and not the mainline)
 * @returns A new GameTree with the node and its subtree removed
 * @throws If path is empty (cannot delete root) or if the node is the mainline (index 0)
 */
export function deleteVariation(tree: GameTree, path: number[]): GameTree {
  if (path.length === 0) throw new Error('Cannot delete root');

  const targetIdx = path[path.length - 1];
  if (targetIdx === 0) {
    throw new Error('Cannot delete the mainline variation');
  }

  const parentPath = path.slice(0, -1);
  const parent = getNodeAtPath(tree, parentPath);

  const newChildren: PlyNode[] = parent.children.filter((_, i) => i !== targetIdx);

  function build(curr: PlyNode, idx: number): PlyNode {
    if (idx === parentPath.length) {
      return { ...curr, children: newChildren };
    }
    const childIdx = parentPath[idx];
    const clonedChildren = [...curr.children];
    clonedChildren[childIdx] = build(curr.children[childIdx], idx + 1);
    return { ...curr, children: clonedChildren };
  }

  const newRoot = build(tree.root, 0);
  return { headers: tree.headers, root: newRoot };
}

/**
 * Immutably removes all descendants of the node at `path`, keeping the node
 * itself. The node's children array is set to an empty array.
 *
 * Per D-06: "Truncate from node — keep the selected node, remove all of its
 * descendants."
 *
 * @param tree  - The game tree
 * @param path  - Path to the node to truncate (must be non-empty)
 * @returns A new GameTree with the node's children removed
 * @throws If path is empty (cannot truncate root)
 */
export function truncateFromNode(tree: GameTree, path: number[]): GameTree {
  if (path.length === 0) throw new Error('Cannot truncate root');

  function build(curr: PlyNode, idx: number): PlyNode {
    if (idx === path.length) {
      return { ...curr, children: [] };
    }
    const childIdx = path[idx];
    const clonedChildren = [...curr.children];
    clonedChildren[childIdx] = build(curr.children[childIdx], idx + 1);
    return { ...curr, children: clonedChildren };
  }

  const newRoot = build(tree.root, 0);
  return { headers: tree.headers, root: newRoot };
}
