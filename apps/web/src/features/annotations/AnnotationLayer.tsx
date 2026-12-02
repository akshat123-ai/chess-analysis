import React from 'react';
import { useChessStore } from '../../store/chessStore';
import { getNodeAtPath, ChessPosition } from '@chess/core';
import { normalizeFenKey } from '@chess/core';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function getSquareCenter(sq: string, flipped: boolean): { x: number; y: number } | null {
  if (!sq || sq.length < 2) return null;
  const file = sq[0].toLowerCase();
  const rank = sq[1];
  const fileIdx = FILES.indexOf(file);
  const rankIdx = RANKS.indexOf(rank);
  if (fileIdx === -1 || rankIdx === -1) return null;

  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;

  return {
    x: (col + 0.5) * 100,
    y: (row + 0.5) * 100,
  };
}

interface ArrowMarkerProps {
  color: string;
  markerId: string;
}

function ArrowMarker({ color, markerId }: ArrowMarkerProps) {
  return (
    <marker
      id={markerId}
      markerWidth="6"
      markerHeight="6"
      refX="3.5"
      refY="3"
      orient="auto"
    >
      <path d="M 0 0 L 6 3 L 0 6 z" fill={color} />
    </marker>
  );
}

function renderArrow(
  from: { x: number; y: number },
  to: { x: number; y: number },
  color: string,
  markerId: string,
  testId: string,
  fromSq: string,
  toSq: string
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return null;

  // Shorten end point so arrowhead doesn't overshoot
  const shorten = 28;
  const endX = to.x - (dx / len) * shorten;
  const endY = to.y - (dy / len) * shorten;

  return (
    <g key={testId} data-testid={testId} data-from={fromSq} data-to={toSq}>
      <line
        x1={from.x}
        y1={from.y}
        x2={endX}
        y2={endY}
        stroke={color}
        strokeWidth="14"
        strokeLinecap="round"
        markerEnd={`url(#${markerId})`}
        opacity="0.85"
      />
      <circle cx={from.x} cy={from.y} r="12" fill={color} opacity="0.85" />
    </g>
  );
}

function renderHighlight(
  center: { x: number; y: number },
  color: string,
  testId: string,
  square: string,
  shape?: 'ring' | 'square'
) {
  if (shape === 'square') {
    // Filled square: inset 6 units, rx=6, fill at 0.35, stroke 3 at 0.9
    const inset = 6;
    const size = 88; // 100 - 2*inset (square is 100x100 in board coordinates)
    return (
      <g key={testId} data-testid={testId} data-square={square} data-shape="square">
        <rect
          x={center.x - size / 2}
          y={center.y - size / 2}
          width={size}
          height={size}
          rx="6"
          fill={color}
          opacity="0.35"
          stroke={color}
          strokeWidth="3"
          strokeOpacity="0.9"
        />
      </g>
    );
  }
  // Ring (default): double circle
  return (
    <g key={testId} data-testid={testId} data-square={square} data-shape="ring">
      <circle
        cx={center.x}
        cy={center.y}
        r="28"
        fill={color}
        opacity="0.35"
        stroke={color}
        strokeWidth="2"
      />
      <circle
        cx={center.x}
        cy={center.y}
        r="14"
        fill={color}
        opacity="0.55"
      />
    </g>
  );
}

/**
 * AnnotationLayer renders user-drawn arrows and square highlights.
 * Uses theme token colors (CSS custom properties) for consistency.
 * Per Phase 05: reads per-FEN annotations for the current position.
 */
export const AnnotationLayer: React.FC<{
  flipped?: boolean;
}> = ({ flipped = false }) => {
  const { tree, currentPath, annotations } = useChessStore();

  // Compute current FEN key for per-FEN annotation lookup
  const node = getNodeAtPath(tree, currentPath);
  const currentFen = node?.fenAfter || node?.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const fenKey = normalizeFenKey(currentFen);
  const posAnnotations = annotations.annotationsByFen[fenKey] || { arrows: [], highlights: [] };

  // Get computed style values for CSS custom properties
  const resolveColor = (colorVar: string): string => {
    const fallbackMap: Record<string, string> = {
      '--accent': '#2563eb',
      '--success': '#22c55e',
      '--warning': '#f59e0b',
      '--danger': '#ef4444',
      '--board-dot': 'rgba(15, 23, 42, 0.76)',
      '--board-ring': 'rgba(15, 23, 42, 0.78)',
    };
    if (typeof window !== 'undefined') {
      const computed = getComputedStyle(document.documentElement).getPropertyValue(colorVar).trim();
      if (computed) return computed;
    }
    return fallbackMap[colorVar] || fallbackMap['--accent'];
  };

  // Group arrows by color for efficient marker defs
  const arrowsByColor = posAnnotations.arrows.reduce((acc: Record<string, typeof posAnnotations.arrows>, arrow) => {
    const color = resolveColor(arrow.color);
    if (!acc[color]) acc[color] = [];
    acc[color].push(arrow);
    return acc;
  }, {});

  // Group highlights by color
  const highlightsByColor = posAnnotations.highlights.reduce((acc: Record<string, typeof posAnnotations.highlights>, highlight) => {
    const color = resolveColor(highlight.color);
    if (!acc[color]) acc[color] = [];
    acc[color].push(highlight);
    return acc;
  }, {});

  const markerIds = Object.keys(arrowsByColor).map((_, i) => `arrowhead-annotation-${i}`);
  const markerIdMap = Object.fromEntries(
    Object.keys(arrowsByColor).map((color, i) => [color, markerIds[i]])
  );

  return (
    <svg
      viewBox="0 0 800 800"
      className="absolute inset-0 w-full h-full pointer-events-none z-20"
      data-testid="annotation-layer-svg"
    >
      <defs>
        {Object.entries(arrowsByColor).map(([color, _arrows], i) => (
          <ArrowMarker key={markerIds[i]} color={color} markerId={markerIds[i]} />
        ))}
      </defs>

      {/* Render Arrows */}
      {Object.entries(arrowsByColor).map(([color, arrows], colorIdx) => (
        <g key={`arrows-${colorIdx}`}>
          {arrows.map((arrow) => {
            const from = getSquareCenter(arrow.from, flipped);
            const to = getSquareCenter(arrow.to, flipped);
            if (!from || !to) return null;
            return renderArrow(
              from,
              to,
              color,
              markerIdMap[color],
              `annotation-arrow-${arrow.id}`,
              arrow.from,
              arrow.to
            );
          })}
        </g>
      ))}

      {/* Render Highlights */}
      {Object.entries(highlightsByColor).map(([color, highlights], colorIdx) => (
        <g key={`highlights-${colorIdx}`}>
          {highlights.map((highlight) => {
            const center = getSquareCenter(highlight.square, flipped);
            if (!center) return null;
            return renderHighlight(
              center,
              color,
              `annotation-highlight-${highlight.id}`,
              highlight.square,
              highlight.shape
            );
          })}
        </g>
      ))}
    </svg>
  );
};

/**
 * AnnotationControls provides UI for managing annotations:
 * - Color picker for active annotation color
 * - Clear all button with confirmation
 * - Display of current annotation counts
 */
export const AnnotationControls: React.FC = () => {
  const { annotations, tree, currentPath } = useChessStore();
  const setActiveColor = useChessStore((s) => s.setActiveColor);
  const clearAllAnnotations = useChessStore((s) => s.clearAllAnnotations);
  const normalizeFenKey = (fen: string) => fen.trim().split(/\s+/).slice(0, 4).join(' ');

  // Compute current FEN key for per-FEN annotation counts
  const node = getNodeAtPath(tree, currentPath);
  const currentFen = node?.fenAfter || node?.fenBefore || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const fenKey = normalizeFenKey(currentFen);
  const posAnnotations = annotations.annotationsByFen[fenKey] || { arrows: [], highlights: [] };

  const annotationColors = [
    { name: 'Blue', var: '--accent' },
    { name: 'Green', var: '--success' },
    { name: 'Amber', var: '--warning' },
    { name: 'Red', var: '--danger' },
  ];

  const handleClearAll = () => {
    if (window.confirm('Clear all annotations on this position? This cannot be undone.')) {
      clearAllAnnotations(fenKey);
    }
  };

  return (
    <div
      data-testid="annotation-controls"
      className="flex items-center gap-1.5"
      role="group"
      aria-label="Annotation Controls"
    >
      <div className="flex items-center gap-0.5" role="radiogroup" aria-label="Annotation color">
        {annotationColors.map(({ name, var: colorVar }, idx) => (
          <button
            key={colorVar}
            type="button"
            role="radio"
            aria-checked={annotations.activeColor === colorVar}
            aria-label={name}
            onClick={() => setActiveColor(colorVar)}
            tabIndex={-1}
            className={`w-5 h-5 rounded border-2 transition-all ${
              annotations.activeColor === colorVar
                ? 'border-[var(--text-primary)] scale-110 shadow-md'
                : 'border-transparent hover:border-[var(--surface-border)]'
            }`}
            style={{
              backgroundColor: `var(${colorVar})`,
            }}
            data-testid={`annotation-color-${name.toLowerCase()}`}
          />
        ))}
      </div>

      <div className="w-px h-5 bg-[var(--surface-border)] mx-1" aria-hidden="true" />

      <span
        className="hidden sm:inline text-[var(--font-xs)] font-mono text-[var(--text-muted)]"
        aria-label={`Arrows: ${posAnnotations.arrows.length} of ${annotations.maxArrows}, Highlights: ${posAnnotations.highlights.length}`}
      >
        {`↗${posAnnotations.arrows.length}/${annotations.maxArrows} ⬤${posAnnotations.highlights.length}`}
      </span>

      <button
        type="button"
        onClick={handleClearAll}
        tabIndex={-1}
        className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-subtle)] transition-colors"
        data-testid="clear-annotations-btn"
        aria-label="Clear all annotations for this position"
        title="Clear all annotations for this position"
      >
        <span className="text-[10px]" aria-hidden="true">✕</span>
        <span className="sr-only">Clear All</span>
      </button>
    </div>
  );
};