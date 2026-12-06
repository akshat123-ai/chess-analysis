'use client';
import React, { useLayoutEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import { Evaluation } from '@chess/core';

/**
 * EvalGraphTooltip — Phase 8 portal tooltip (D-10, R7-01).
 *
 * Renders via `ReactDOM.createPortal` to `document.body` with `position: fixed`
 * so it escapes the graph card's `overflow` and is never clipped at the card
 * edges. Position is anchor-relative with collision flips (right → left →
 * above → below) and an 8px minimum viewport margin.
 *
 * Tracer slice (Plan 08-01): rows 1–2 only — move identity, eval + win%.
 * Conditional rows 3–5 (classification badge, best move, coach summary) land
 * in Plan 08-03.
 *
 * No entry/exit animation (UI-SPEC §8.3): an opacity transition would push
 * perceived appearance past the 100 ms budget (R7-03).
 */

export interface EvalGraphTooltipData {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  evalWhite: Evaluation | { kind: 'cp' | 'mate'; value: number; matedSide?: 'w' | 'b' } | null;
  winPercent: number | null;
}

export interface EvalGraphTooltipProps {
  data: EvalGraphTooltipData | null;
  /** Screen (client) x of the anchor (cursor or point position). */
  anchorX: number;
  /** Screen (client) y of the anchor. */
  anchorY: number;
  isVisible: boolean;
  /** Formats the eval (cp/mate) — from `@chess/core` in the host graph. */
  formatEvalLabel: (evalWhite: Evaluation | null) => string;
}

/**
 * Estimated tooltip footprint used for collision flipping (UI-SPEC §8.3).
 * Width is hard-capped by max-w-[280px]; height estimates the full five-row
 * anatomy so the flip math stays valid when rows 3–5 are added.
 */
const TOOLTIP_MAX_W = 280;
const TOOLTIP_EST_H = 220;
const VIEWPORT_MARGIN = 8;
const ANCHOR_OFFSET = 8;

interface TooltipPosition {
  x: number;
  y: number;
  flip: 'right' | 'left' | 'above' | 'below';
}

function computePosition(anchorX: number, anchorY: number): TooltipPosition {
  // Default: above-right of the anchor (UI-SPEC §8.3 hover anchoring).
  let x = anchorX + ANCHOR_OFFSET;
  let y = anchorY - ANCHOR_OFFSET;
  let flip: TooltipPosition['flip'] = 'right';

  // Flip order: right → left → above → below (never clipped).
  if (x + TOOLTIP_MAX_W > window.innerWidth - VIEWPORT_MARGIN) {
    x = anchorX - TOOLTIP_MAX_W - ANCHOR_OFFSET;
    flip = 'left';
  }
  if (x < VIEWPORT_MARGIN) {
    x = VIEWPORT_MARGIN;
  }
  if (y < VIEWPORT_MARGIN) {
    y = Math.min(anchorY + ANCHOR_OFFSET + 20, window.innerHeight - TOOLTIP_EST_H - VIEWPORT_MARGIN);
    flip = 'below';
  }
  if (y + TOOLTIP_EST_H > window.innerHeight - VIEWPORT_MARGIN) {
    y = Math.max(anchorY - TOOLTIP_EST_H - ANCHOR_OFFSET, VIEWPORT_MARGIN);
    flip = 'above';
  }
  return { x, y, flip };
}

export function EvalGraphTooltip({
  data,
  anchorX,
  anchorY,
  isVisible,
  formatEvalLabel,
}: EvalGraphTooltipProps) {
  const [position, setPosition] = useState<TooltipPosition | null>(null);

  // useLayoutEffect: position resolves before the browser paints, so the
  // tooltip appears at the flipped location on first mount (<100 ms, R7-03).
  useLayoutEffect(() => {
    if (isVisible && data) {
      setPosition(computePosition(anchorX, anchorY));
    }
  }, [anchorX, anchorY, isVisible, data]);

  if (!isVisible || !data) return null;
  if (typeof document === 'undefined' || !position) return null;

  const evalLabel =
    data.evalWhite !== null && data.evalWhite !== undefined
      ? formatEvalLabel(data.evalWhite as Evaluation)
      : '-';

  return ReactDOM.createPortal(
    <div
      id="eval-graph-tooltip"
      role="tooltip"
      aria-live="polite"
      data-testid="graph-tooltip"
      style={{ left: position.x, top: position.y }}
      className="fixed z-[var(--z-dropdown)] pointer-events-none bg-[var(--surface-2)] border border-[var(--surface-border)] border-l-[3px] border-l-[var(--accent)] rounded-[var(--radius-md)] px-3 py-2 shadow-lg text-xs text-[var(--text-primary)] max-w-[280px] min-w-[160px] font-mono"
    >
      {/* Row 1: move identity — "12. Nf3"; ply 0 renders "Start" */}
      <div className="flex items-baseline gap-1.5">
        <span className="text-[12px] font-normal font-mono text-[var(--text-muted)]">
          {data.ply === 0 ? 'Start' : `${data.moveNumber}${data.color === 'w' ? '.' : '...'}`}
        </span>
        <span className="text-[14px] font-bold font-mono text-[var(--text-primary)]">{data.san}</span>
      </div>

      {/* Row 2: eval + win% — "+0.35 · 62% win chance"; win% "—" when absent */}
      <div className="mt-2 flex items-center gap-1.5">
        <span data-testid="graph-tooltip-eval" className="text-[12px] font-bold font-mono text-[var(--primary)]">
          {evalLabel}
        </span>
        <span className="text-[var(--text-muted)]">·</span>
        <span
          data-testid="graph-tooltip-winpct"
          className="text-[12px] font-normal font-mono text-[var(--text-secondary)]"
        >
          {data.winPercent !== null && data.winPercent !== undefined
            ? `${Math.round(data.winPercent)}% win chance`
            : '—'}
        </span>
      </div>
    </div>,
    document.body,
  );
}

EvalGraphTooltip.displayName = 'EvalGraphTooltip';
