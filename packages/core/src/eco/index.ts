import { Chess } from 'chess.js';
import { normalizeFen as normalizeFenKey } from '../fen';

export interface OpeningInfo {
  eco: string;
  name: string;
  moves: string[];
}

let treePromise: Promise<{ ecoTree: EcoNode }> | null = null;
let fenMapCache: Map<string, OpeningInfo & { ply: number }> | null = null;
// Deepest ply represented in the opening book. Positions beyond this ply cannot
// match, so callers can stop scanning a long game early.
let maxOpeningPly = 0;

interface EcoNode {
  openings?: { eco: string; name: string; ply: number }[];
  children?: Record<string, EcoNode>;
}

async function getTree(): Promise<EcoNode> {
  if (!treePromise) {
    treePromise = import('./eco').then((m) => {
      // Build FEN map upon loading ecoTree
      fenMapCache = new Map();
      maxOpeningPly = 0;
      const chess = new Chess();

      function traverse(node: EcoNode, movesSoFar: string[]): void {
        const currentFen = normalizeFenKey(chess.fen());

        if (node.openings && node.openings.length > 0) {
          const opening = node.openings[0];
          if (opening.ply > maxOpeningPly) maxOpeningPly = opening.ply;
          // If not already in map or this has fewer plies, store it
          if (!fenMapCache!.has(currentFen) || opening.ply < fenMapCache!.get(currentFen)!.ply) {
            fenMapCache!.set(currentFen, {
              eco: opening.eco,
              name: opening.name,
              moves: [...movesSoFar],
              ply: opening.ply,
            });
          }
        }

        if (node.children) {
          for (const [uci, child] of Object.entries(node.children)) {
            const moveResult = chess.move(uci);
            if (moveResult) {
              traverse(child, [...movesSoFar, uci]);
              chess.undo();
            }
          }
        }
      }

      traverse(m.ecoTree, []);
      return m;
    });
  }
  await treePromise;
  return (await treePromise).ecoTree;
}

/**
 * Get opening information for a given FEN position.
 * Returns the most specific opening (fewest plies) that matches the position,
 * with tie-break by lexicographic ECO code.
 * Returns null if no opening matches.
 */
export async function getOpening(fen: string): Promise<(OpeningInfo & { ply: number }) | null> {
  await getTree();

  let normFen: string;
  try {
    normFen = normalizeFenKey(fen);
  } catch {
    return null;
  }

  // Use chess.js to replay from startpos to the given FEN, collecting UCI moves
  const chess = new Chess();
  const targetFen = chess.fen();

  // If the input FEN is the start position, return null (no opening yet)
  if (normFen === normalizeFenKey(targetFen)) {
    return null;
  }

  return fenMapCache!.get(normFen) || null;
}

/**
 * Detect the opening of a game by walking through the mainline FENs.
 * Returns the deepest (latest ply) matched opening, or null if none.
 */
export async function detectGameOpening(fens: string[]): Promise<(OpeningInfo & { ply: number }) | null> {
  await getTree();

  let best: (OpeningInfo & { ply: number }) | null = null;
  // Only the opening book's depth can produce a match; scanning the rest of a
  // long game just normalizes thousands of FENs on every navigation step.
  const limit = Math.min(fens.length, maxOpeningPly);

  for (let i = 0; i < limit; i++) {
    const opening = await getOpening(fens[i]);
    if (opening && (!best || i + 1 > best.ply)) {
      best = { ...opening, ply: i + 1 };
    }
  }

  return best;
}

// Re-export the generated tree for advanced use
export { ecoTree } from './eco';
export type { EcoNode } from './eco';