'use client';

import React, { useEffect, useMemo } from 'react';
import { useChessStore } from '../../store/chessStore';
import type { GameTree } from '@chess/core';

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

export const EcoBadge = React.memo<EcoBadgeProps>(({
  className = '',
  maxWidth = 180,
}) => {
  const tree = useChessStore((s) => s.tree);
  const ecoCode = useChessStore((s) => s.ecoCode);
  const ecoName = useChessStore((s) => s.ecoName);
  const ecoLoading = useChessStore((s) => s.ecoLoading);
  const detectECO = useChessStore((s) => s.detectECO);

  // Extract UCI moves from tree (full mainline for opening detection)
  const uciMoves = useMemo(() => getMainlineUciMoves(tree), [tree]);

  // Detect opening when UCI moves change
  useEffect(() => {
    detectECO(uciMoves);
  }, [detectECO, uciMoves]);

  // Skeleton while loading
  if (ecoLoading) {
    return (
      <div
        data-testid="eco-badge-skeleton"
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded bg-surface border border-border/50 animate-pulse ${className}`}
        style={{ maxWidth: `${maxWidth}px` }}
        aria-live="polite"
      >
        <div className="w-8 h-4 rounded bg-muted" />
        <div className="w-16 h-4 rounded bg-muted" />
      </div>
    );
  }

  // No match → hide badge entirely
  if (!ecoCode) {
    return null;
  }

  const fullTitle = `${ecoCode} — ${ecoName}`;

  return (
    <div
      data-testid="eco-badge"
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded bg-surface border border-border/50 ${className}`}
      style={{ maxWidth: `${maxWidth}px` }}
      title={fullTitle}
      aria-label={`Opening: ${fullTitle}`}
    >
      <span
        className="font-mono text-xs font-semibold text-primary whitespace-nowrap"
        style={{ flexShrink: 0 }}
      >
        {ecoCode}
      </span>
      <span
        className="text-xs text-text-secondary truncate"
        style={{ maxWidth: `${maxWidth - 40}px` }}
      >
        {ecoName}
      </span>
    </div>
  );
});