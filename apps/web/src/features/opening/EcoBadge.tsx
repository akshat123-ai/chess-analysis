'use client';

import React, { useEffect, useMemo } from 'react';
import { useChessStore } from '../../store/chessStore';
import type { GameTree, PlyNode } from '@chess/core';

/**
 * Extract mainline UCI moves from the game tree (full game mainline for opening detection)
 * The opening is determined by the game's mainline, not the current navigation position.
 */
function getMainlineUciMoves(tree: GameTree): string[] {
  const uciMoves: string[] = [];
  let node = tree.root;

  // Follow the mainline (always first child) to get the full game's move sequence
  while (node.children && node.children.length > 0) {
    const child = node.children[0];
    if (child.uci) {
      uciMoves.push(child.uci);
    }
    node = child;
  }

  return uciMoves;
}

export interface EcoBadgeProps {
  /** Optional custom className */
  className?: string;
  /** Maximum width before truncation (default 180px) */
  maxWidth?: number;
}

/**
 * Extract the FENs for the current navigation position.
 *
 * Opening detection follows the line actually being viewed:
 * - While stepping through a loaded game the badge reflects the position under
 *   review, so navigating to 1.e4 e5 shows "Open Game" and 1.e4 e5 2.Nf3 d6
 *   shows "Philidor Defense".
 * - At the start position (ply 0) there is no position to classify yet, so we
 *   fall back to the game mainline. This keeps the opening of a freshly loaded
 *   game visible before the user presses Next.
 *
 * FENs come straight from the tree nodes; the ECO book is keyed by FEN, so this
 * avoids replaying every move from the start position on each navigation step.
 */
function getFensForPath(tree: GameTree, path: number[]): string[] {
  const fens: string[] = [];
  const pushNode = (node: PlyNode) => {
    const fen = node.fenAfter || node.fenBefore;
    if (fen) fens.push(fen);
  };

  if (path.length === 0) {
    let node: PlyNode = tree.root;
    while (node.children && node.children.length > 0) {
      node = node.children[0];
      pushNode(node);
    }
    return fens;
  }

  let node: PlyNode | null = tree.root;
  for (const idx of path) {
    if (!node?.children || node.children.length <= idx) break;
    node = node.children[idx];
    pushNode(node);
  }
  return fens;
}

export const EcoBadge = React.memo<EcoBadgeProps>(({
  className = '',
  maxWidth = 180,
}) => {
  const tree = useChessStore((s) => s.tree);
  const currentPath = useChessStore((s) => s.currentPath);
  const ecoCode = useChessStore((s) => s.ecoCode);
  const ecoName = useChessStore((s) => s.ecoName);
  const ecoLoading = useChessStore((s) => s.ecoLoading);
  const detectECO = useChessStore((s) => s.detectECO);

  // Extract FENs along the path under review (falls back to mainline at ply 0)
  const pathKey = currentPath.join(',');
  const fens = useMemo(
    () => getFensForPath(tree, pathKey === '' ? [] : pathKey.split(',').map(Number)),
    // pathKey is the stable scalar form of currentPath; tree identity covers rebuilds
    [tree, pathKey]
  );

  // Detect opening when the FEN sequence changes
  useEffect(() => {
    detectECO(fens);
  }, [detectECO, fens]);

  const fullTitle = ecoCode ? `${ecoCode} — ${ecoName}` : '';

  // Always render a container to stay mounted and receive store updates
  return (
    <div
      data-testid="eco-badge"
      className={`inline-flex h-5 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--surface-border)] bg-[var(--surface-2)] px-2 ${className}`}
      style={{ maxWidth: `${maxWidth}px` }}
      title={fullTitle}
      aria-label={ecoCode ? `Opening: ${fullTitle}` : 'Opening detection'}
    >
      {/* Skeleton while loading */}
      {ecoLoading && (
        <>
          <div data-testid="eco-badge-skeleton" className="h-2.5 w-7 rounded-[var(--radius-xs)] bg-[var(--surface-3)] animate-pulse" />
          <div className="h-2.5 w-14 rounded-[var(--radius-xs)] bg-[var(--surface-3)] animate-pulse" />
        </>
      )}

      {/* Badge when opening detected */}
      {ecoCode && (
        <>
          <span data-testid="eco-badge-code" className="shrink-0 whitespace-nowrap font-mono text-[11px] font-bold leading-none text-[var(--primary)]">
            {ecoCode}
          </span>
          <span data-testid="eco-badge-name" className="min-w-0 truncate text-[11px] leading-none text-[var(--text-secondary)]">
            {ecoName}
          </span>
        </>
      )}

      {/* Empty placeholder when no opening found (keeps component mounted) */}
      {!ecoLoading && !ecoCode && (
        <span className="sr-only">No opening detected</span>
      )}
    </div>
  );
});