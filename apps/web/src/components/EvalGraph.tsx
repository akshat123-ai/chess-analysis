import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useChessStore } from '../store/chessStore';
import { findPositionEvaluation } from '../store/positionEval';
import {
  formatEvalLabel,
  getEvalWinPercent,
  MoveClassification,
  CLASS_SYMBOLS,
  Evaluation,
} from '@chess/core';

/**
 * Normalize a cached analysis result to a full Evaluation.
 * `variations[].score` only carries the bare score, so fill in the
 * depth/PV/multipv metadata the graph needs.
 */
function toEvaluation(cached: ReturnType<typeof findPositionEvaluation>): Evaluation | null {
  if (!cached) return null;
  if (cached.evaluation) return cached.evaluation;
  const variation = cached.variations?.[0];
  if (!variation) return null;
  return {
    kind: variation.score.kind,
    value: variation.score.value,
    matedSide: variation.score.matedSide,
    depth: variation.depth ?? cached.depth ?? 0,
    pv: variation.pv ?? [],
    multipv: variation.multipv ?? 1,
  };
}

export interface EvalGraphDataPoint {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  fen: string;
  evalWhite: Evaluation | { kind: 'cp' | 'mate'; value: number; matedSide?: 'w' | 'b' } | null;
  winPercent: number | null;
  classification?: MoveClassification | null;
}

export interface EvalGraphProps {
  dataPoints?: EvalGraphDataPoint[];
  currentPly?: number;
  onSelectPly?: (ply: number) => void;
  /** Rendered in the card header, right-aligned (e.g. the opening badge). */
  headerAccessory?: React.ReactNode;
}

interface StaticEvalSvgProps {
  paddingX: number;
  paddingTop: number;
  plotWidth: number;
  plotHeight: number;
  midY: number;
  viewWidth: number;
  areaD: string;
  pathD: string;
  points: EvalGraphDataPoint[];
  getX: (idx: number) => number;
  getY: (pct: number) => number;
  onSelect: (ply: number) => void;
  setHoveredIndex: (idx: number | null) => void;
  setFocusedIndex: (idx: number) => void;
}

const StaticEvalSvg = React.memo<StaticEvalSvgProps>(({
  paddingX,
  paddingTop,
  plotWidth,
  plotHeight,
  midY,
  viewWidth,
  areaD,
  pathD,
  points,
  getX,
  getY,
  onSelect,
  setHoveredIndex,
  setFocusedIndex,
}) => {
  const criticalMarkers = useMemo(() => {
    const list: { p: EvalGraphDataPoint; idx: number }[] = [];
    for (let idx = 0; idx < points.length; idx++) {
      const p = points[idx];
      if (!p.classification) continue;
      const cls = p.classification.class;
      if (cls !== 'Mistake' && cls !== 'Blunder' && cls !== 'Missed Win') continue;
      if (p.winPercent === null || p.winPercent === undefined) continue;
      list.push({ p, idx });
    }
    return list;
  }, [points]);

  return (
    <>
      {/* Faint chart frame around plot area (F6) */}
      <rect
        x={paddingX}
        y={paddingTop}
        width={plotWidth}
        height={plotHeight}
        fill="none"
        stroke="var(--surface-border)"
        strokeWidth={1}
        rx={3}
        opacity={0.7}
      />

      {/* Baseline 50% dashed line (contrast >= 3:1 in both themes) */}
      <line
        x1={paddingX}
        y1={midY}
        x2={viewWidth - paddingX}
        y2={midY}
        stroke="var(--text-muted)"
        strokeDasharray="4 4"
        strokeWidth={1.5}
      />

      {/* 50% label (contrast >= 3:1 in both themes) */}
      <text
        x={paddingX - 5}
        y={midY + 4}
        textAnchor="end"
        fontSize="11"
        fill="var(--text-secondary)"
        className="font-mono font-bold"
      >
        50%
      </text>

      {/* Area fill */}
      {areaD && <path d={areaD} fill="rgba(59, 130, 246, 0.15)" />}

      {/* Evaluation Line */}
      {pathD && (
        <path
          d={pathD}
          fill="none"
          stroke="#38bdf8"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Mistakes, Blunders and Missed Wins symbol markers */}
      {criticalMarkers.map(({ p, idx }) => {
        const cls = p.classification!.class;
        const cx = getX(idx);
        const cy = getY(p.winPercent!);
        const symbol = cls === 'Mistake' ? '?' : cls === 'Blunder' ? '⁇' : '✕';
        const badgeColor =
          cls === 'Mistake' ? '#f59e0b' : cls === 'Blunder' ? '#ef4444' : '#a855f7';
        const accessibleName = `Ply ${p.ply}: ${p.moveNumber}${p.color === 'w' ? '.' : '...'}${p.san} ${cls}`;

        return (
          <g
            key={`marker-${p.ply}`}
            data-testid={`graph-marker-ply-${p.ply}`}
            aria-label={accessibleName}
            className="cursor-pointer"
            onClick={e => {
              e.stopPropagation();
              onSelect(p.ply);
            }}
            onMouseEnter={() => setHoveredIndex(idx)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <title>{accessibleName}</title>
            <circle cx={cx} cy={cy} r={8} fill={badgeColor} stroke="#0f172a" strokeWidth={1.5} />
            <text
              x={cx}
              y={cy + 3.5}
              textAnchor="middle"
              fontSize="10"
              fontWeight="bold"
              fill="#ffffff"
              className="select-none pointer-events-none"
            >
              {symbol}
            </text>
          </g>
        );
      })}

      {/* Hover and click hit points across the timeline for games up to 200 plies */}
      {points.length <= 200 &&
        points.map((p, idx) => (
          <circle
            key={`hit-${idx}`}
            cx={getX(idx)}
            cy={p.winPercent !== null ? getY(p.winPercent) : midY}
            r={8}
            fill="transparent"
            data-testid={`graph-point-${p.ply}`}
            onClick={e => {
              e.stopPropagation();
              setFocusedIndex(idx);
              onSelect(p.ply);
            }}
            onPointerDown={e => {
              e.stopPropagation();
              setFocusedIndex(idx);
              onSelect(p.ply);
            }}
            onMouseEnter={() => setHoveredIndex(idx)}
            onMouseLeave={() => setHoveredIndex(null)}
            className="cursor-pointer"
          />
        ))}
    </>
  );
});
StaticEvalSvg.displayName = 'StaticEvalSvg';

export const EvalGraph = React.memo<EvalGraphProps>(({
  dataPoints: propDataPoints,
  currentPly: propCurrentPly,
  onSelectPly: propOnSelectPly,
  headerAccessory,
}) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    window.__renderedEvalGraph = ((window.__renderedEvalGraph || 0) + 1);
  }
  const storeTree = useChessStore(s => s.tree);
  const storeCurrentPly = useChessStore(s => s.currentPath.length);
  const storeGoToPath = useChessStore(s => s.goToPath);
  const storeEvaluationsByPly = useChessStore(s => s.evaluationsByPly);
  const storeEvaluationsByFen = useChessStore(s => s.evaluationsByFen);
  const storeClassifications = useChessStore(s => s.classification);

  const currentPly = propCurrentPly !== undefined ? propCurrentPly : storeCurrentPly;
  const onSelect = useCallback(
    (ply: number) => {
      if (propOnSelectPly) {
        propOnSelectPly(ply);
      } else {
        storeGoToPath(Array(ply).fill(0));
      }
    },
    [propOnSelectPly, storeGoToPath]
  );

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Extract mainline points if dataPoints not provided as props
  const points: EvalGraphDataPoint[] = useMemo(() => {
    if (propDataPoints) return propDataPoints;

    const res: EvalGraphDataPoint[] = [];
    const root = storeTree.root;
    if (!root) return res;

    // Start position (ply 0)
    const startFen = storeTree.headers?.FEN || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const eval0 = findPositionEvaluation(
      storeEvaluationsByFen,
      storeEvaluationsByPly,
      startFen,
      0,
      true
    );
    const topEval0 = toEvaluation(eval0);
    res.push({
      ply: 0,
      moveNumber: 0,
      color: 'w',
      san: 'Start',
      fen: startFen,
      evalWhite: topEval0,
      winPercent: topEval0 ? getEvalWinPercent(topEval0) : null,
      classification: null,
    });

    let current = root;
    let ply = 1;
    while (current.children && current.children.length > 0) {
      const child = current.children[0];
      const fen = child.fenAfter || '';
      const cached = findPositionEvaluation(
        storeEvaluationsByFen,
        storeEvaluationsByPly,
        fen,
        ply,
        true
      );
      const topEval = toEvaluation(cached);
      const winPct = topEval ? getEvalWinPercent(topEval) : null;
      const classification = storeClassifications?.find(c => c.ply === ply) || null;

      res.push({
        ply,
        moveNumber: child.moveNumber,
        color: child.color,
        san: child.san,
        fen,
        evalWhite: topEval,
        winPercent: winPct,
        classification,
      });

      current = child;
      ply++;
    }

    return res;
  }, [
    propDataPoints,
    storeTree,
    storeEvaluationsByPly,
    storeEvaluationsByFen,
    storeClassifications,
  ]);

  const totalPoints = points.length;
  const maxPly = Math.max(1, totalPoints - 1);

  // SVG Dimensions
  const viewWidth = 600;
  const viewHeight = 120;
  // paddingX leaves room for the axis label ("50%") drawn left of the plot area.
  const paddingX = 32;
  const paddingTop = 12;
  const paddingBottom = 20;
  const plotWidth = viewWidth - paddingX * 2;
  const plotHeight = viewHeight - paddingTop - paddingBottom;
  const midY = paddingTop + plotHeight / 2;

  const getX = useCallback(
    (index: number) => paddingX + (index / maxPly) * plotWidth,
    [maxPly, plotWidth]
  );

  const getY = useCallback(
    (winPct: number) => {
      // 100% win rate is top (paddingTop), 0% is bottom (paddingTop + plotHeight)
      const clamped = Math.max(0, Math.min(100, winPct));
      return paddingTop + plotHeight - (clamped / 100) * plotHeight;
    },
    [plotHeight]
  );

  // Generate SVG Path segments handling partial data (gaps for missing positions)
  // Window / sample points when total points exceed 200 to keep SVG rendering fast
  const { pathD, areaD } = useMemo(() => {
    let currentD = '';
    let currentArea = '';
    let currentSegment: { x: number; y: number }[] = [];

    const flushSegment = () => {
      if (currentSegment.length > 1) {
        const first = currentSegment[0];
        let d = `M ${first.x} ${first.y}`;
        for (let i = 1; i < currentSegment.length; i++) {
          d += ` L ${currentSegment[i].x} ${currentSegment[i].y}`;
        }
        currentD += (currentD ? ' ' : '') + d;

        // Area under curve relative to 50% midline
        const last = currentSegment[currentSegment.length - 1];
        currentArea +=
          (currentArea ? ' ' : '') +
          `M ${first.x} ${midY} L ${first.x} ${first.y}` +
          d.substring(d.indexOf(' L')) +
          ` L ${last.x} ${midY} Z`;

        currentSegment = [];
      } else if (currentSegment.length === 1) {
        currentSegment = [];
      }
    };

    const step = points.length > 200 ? Math.ceil(points.length / 200) : 1;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const isKeyPoint =
        i === 0 ||
        i === points.length - 1 ||
        Boolean(p.classification) ||
        i % step === 0;

      if (!isKeyPoint) continue;

      if (p.winPercent !== null && p.winPercent !== undefined) {
        const x = getX(i);
        const y = getY(p.winPercent);
        currentSegment.push({ x, y });
      } else {
        flushSegment();
      }
    }
    flushSegment();

    return { pathD: currentD, areaD: currentArea };
  }, [points, getX, getY, midY]);

  // Click & pointer interactions
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const relativeX = (clickX / rect.width) * viewWidth;
    const boundedX = Math.max(paddingX, Math.min(viewWidth - paddingX, relativeX));
    const ratio = (boundedX - paddingX) / plotWidth;
    const targetIdx = Math.round(ratio * maxPly);
    if (targetIdx >= 0 && targetIdx < points.length) {
      setFocusedIndex(null);
      onSelect(points[targetIdx].ply);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const current = focusedIndex !== null ? focusedIndex : currentPly;
      const nextIdx = Math.max(0, current - 1);
      setFocusedIndex(nextIdx);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      const current = focusedIndex !== null ? focusedIndex : currentPly;
      const nextIdx = Math.min(points.length - 1, current + 1);
      setFocusedIndex(nextIdx);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = focusedIndex !== null ? focusedIndex : currentPly;
      onSelect(points[current].ply);
      setFocusedIndex(null);
    }
  };

  const hasData = useMemo(() => {
    return points.some(p => p.winPercent !== null && p.winPercent !== undefined);
  }, [points]);

  const activeHoverPly = hoveredIndex !== null ? points[hoveredIndex] : null;
  const markerIndex = focusedIndex !== null && focusedIndex !== undefined ? focusedIndex : currentPly;
  const currentPlyX = getX(Math.min(markerIndex, maxPly));

  return (
    <div
      data-testid="eval-graph"
      tabIndex={0}
      role="region"
      aria-label="Evaluation graph"
      onKeyDown={handleKeyDown}
      className="eval-graph-card relative w-full h-[120px] min-h-[120px] max-h-[120px] bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg p-2 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm select-none flex flex-col justify-between box-border"
    >
      <div className="eval-graph-header flex justify-between items-center gap-2 text-xs text-[var(--text-secondary)] mb-0.5 px-1 shrink-0 min-w-0">
        <span className="font-semibold text-[var(--text-primary)] whitespace-nowrap">White Win Chance</span>
        {headerAccessory}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        className="w-full h-[85px] overflow-visible cursor-pointer flex-1"
        onPointerDown={handlePointerDown}
      >
        <StaticEvalSvg
          paddingX={paddingX}
          paddingTop={paddingTop}
          plotWidth={plotWidth}
          plotHeight={plotHeight}
          midY={midY}
          viewWidth={viewWidth}
          areaD={areaD}
          pathD={pathD}
          points={points}
          getX={getX}
          getY={getY}
          onSelect={onSelect}
          setHoveredIndex={setHoveredIndex}
          setFocusedIndex={setFocusedIndex}
        />

        {!hasData && (
          <text
            x={viewWidth / 2}
            y={midY}
            dy="-0.7em"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="13"
            fontWeight="600"
            className="pointer-events-none select-none"
          >
            Run analysis to see the evaluation curve
          </text>
        )}

        {/* Current / Focused ply marker */}
        <g data-testid="current-ply-marker">
            <line
              x1={currentPlyX}
              y1={paddingTop}
              x2={currentPlyX}
              y2={paddingTop + plotHeight}
              stroke="#facc15"
              strokeWidth={2}
            />
            {points[markerIndex] && points[markerIndex].winPercent !== null && (
              <circle
                cx={currentPlyX}
                cy={getY(points[markerIndex].winPercent!)}
                r={4}
                fill="#facc15"
                stroke="#0f172a"
                strokeWidth={1.5}
              />
            )}
          </g>
      </svg>

      {/* Hover Tooltip */}
      {activeHoverPly && (
        <div
          data-testid="graph-tooltip"
          role="tooltip"
          aria-label={`Move ${activeHoverPly.moveNumber} ${activeHoverPly.san} Evaluation`}
          className="absolute z-20 top-2 right-3 bg-[var(--surface-2)] border border-[var(--surface-border)] rounded px-2.5 py-1 text-xs text-[var(--text-primary)] shadow-lg pointer-events-none flex items-center gap-2"
        >
          <span className="font-bold text-[var(--text-primary)]">
            {activeHoverPly.ply === 0
              ? 'Start'
              : `${activeHoverPly.moveNumber}${activeHoverPly.color === 'w' ? '.' : '...'}${activeHoverPly.san}`}
          </span>
          <span className="text-[var(--primary)] font-mono">
            {formatEvalLabel(activeHoverPly.evalWhite as Evaluation)}
          </span>
          {activeHoverPly.classification && (
            <span className="text-amber-500 dark:text-amber-300 font-semibold flex items-center gap-0.5">
              {activeHoverPly.classification.class}{' '}
              {CLASS_SYMBOLS[activeHoverPly.classification.class] || ''}
            </span>
          )}
        </div>
      )}
    </div>
  );
});
EvalGraph.displayName = 'EvalGraph';
