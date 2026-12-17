import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Plus, Minus, RotateCcw } from 'lucide-react';
import { useChessStore, centralAnnouncer, graphNavAnnouncement } from '../store/chessStore';
import { findPositionEvaluation } from '../store/positionEval';
import { useGraphViewport } from '../hooks/useGraphViewport';
import {
  EvalGraphTooltip,
  EvalGraphTooltipData,
} from './EvalGraphTooltip';
import {
  formatEvalLabel,
  getEvalWinPercent,
  MoveClassification,
  Evaluation,
  getCoachAdvice,
  ChessPosition,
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

// SVG dimensions (viewBox units — the "data" coordinate space of useGraphViewport).
const VIEW_WIDTH = 600;
const VIEW_HEIGHT = 120;
// paddingX leaves room for the axis label ("50%") drawn left of the plot area.
const PADDING_X = 32;
const PADDING_TOP = 12;
const PADDING_BOTTOM = 20;
const PLOT_WIDTH = VIEW_WIDTH - PADDING_X * 2;
const PLOT_HEIGHT = VIEW_HEIGHT - PADDING_TOP - PADDING_BOTTOM;
const MID_Y = PADDING_TOP + PLOT_HEIGHT / 2;

// Click-vs-drag thresholds (RESEARCH Pitfall 3).
const CLICK_DISTANCE_PX = 4;
const CLICK_DURATION_MS = 200;
// Wheel-zoom commit throttle (D-05: commit on gesture end / throttled, never per event).
const WHEEL_COMMIT_DELAY_MS = 150;

// --- Pinch zoom pure helpers (exported for unit testing) -----------------------
/**
 * Compute scale factor from two fingers' distance change.
 * startDistance > 0 guarded; zero start distance returns 1 (no zoom).
 */
export function pinchScaleFactor(startDistance: number, currentDistance: number): number {
  return startDistance > 0 ? currentDistance / startDistance : 1;
}

/**
 * Target scale from start scale and distance ratio. Does NOT clamp —
 * the 0.5x-4x clamp (D-02) is applied inside useGraphViewport.applyTransform.
 */
export function pinchTargetScale(startScale: number, startDistance: number, currentDistance: number): number {
  return startScale * pinchScaleFactor(startDistance, currentDistance);
}

/**
 * TranslateX that keeps the data point under the pinch midpoint stationary.
 * Same anchor math as the wheel handler (RESEARCH Pitfall 4).
 */
export function pinchTranslateX(midVbX: number, anchorDataX: number, targetScale: number): number {
  return midVbX - anchorDataX * targetScale;
}

/**
 * Compute the uniform scale and horizontal offset for an SVG with
 * preserveAspectRatio="xMidYMid meet" (the default).
 *
 * When the SVG element's actual dimensions don't match the viewBox aspect
 * ratio (5:1 = 600:120), the browser applies uniform scaling and centers
 * the content, creating letterboxing on the left/right or top/bottom.
 *
 * @param rect — SVG element's DOMRect from getBoundingClientRect()
 * @returns { uniformScale, offsetX, offsetY } where:
 *   uniformScale = Math.min(rect.width / VIEW_WIDTH, rect.height / VIEW_HEIGHT)
 *   offsetX = (rect.width - VIEW_WIDTH * uniformScale) / 2   (horizontal letterbox)
 *   offsetY = (rect.height - VIEW_HEIGHT * uniformScale) / 2 (vertical letterbox)
 *
 * In JSDOM / test environments where rect.height may be 0, we fall back to
 * uniformScale=1, offsetX=0, offsetY=0 so the math still works (tests mock
 * 600x120 rects which naturally give scale=1, offset=0).
 */
function getSvgContentMetrics(rect: DOMRect): { uniformScale: number; offsetX: number; offsetY: number } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { uniformScale: 1, offsetX: 0, offsetY: 0 };
  }
  const uniformScale = Math.min(rect.width / VIEW_WIDTH, rect.height / VIEW_HEIGHT);
  const offsetX = (rect.width - VIEW_WIDTH * uniformScale) / 2;
  const offsetY = (rect.height - VIEW_HEIGHT * uniformScale) / 2;
  return { uniformScale, offsetX, offsetY };
}

/**
 * Convert client X coordinate to viewBox X coordinate, accounting for
 * xMidYMid meet letterboxing.
 */
function clientToVbX(clientX: number, rect: DOMRect): number {
  const { uniformScale, offsetX } = getSvgContentMetrics(rect);
  if (uniformScale <= 0) return 0;
  return (clientX - rect.left - offsetX) / uniformScale;
}

/**
 * Convert viewBox X coordinate to client X coordinate, accounting for
 * xMidYMid meet letterboxing.
 */
function vbXToClientX(vbX: number, rect: DOMRect): number {
  const { uniformScale, offsetX } = getSvgContentMetrics(rect);
  return rect.left + offsetX + vbX * uniformScale;
}

/** Shared class string for the zoom-cluster buttons (UI-SPEC §8.2). */
const ZOOM_BUTTON_CLASS =
  'w-6 h-6 flex items-center justify-center rounded-[var(--radius-xs)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:[box-shadow:var(--focus-ring)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]';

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
  const playModeActive = useChessStore(s => s.playMode.active);
  const reviewMode = useChessStore(s => s.reviewMode);
  const setReviewMode = useChessStore(s => s.setReviewMode);

  const currentPly = propCurrentPly !== undefined ? propCurrentPly : storeCurrentPly;

  // Extract mainline points if dataPoints not provided as props
  // (moved before navigateToPly so the callback can read moveNumber/SAN)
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

  // D-06/D-07/D-08: Mode-aware click navigation.
  // Analysis: goToPath + MoveList scroll (D-06)
  // Review: goToPath + currentPly + pause autoPlay (D-07)
  // Play: disabled, no-op (D-08)
  const navigateToPly = useCallback(
    (ply: number) => {
      if (playModeActive) return; // D-08: Play mode — no-op
      if (propOnSelectPly) {
        propOnSelectPly(ply);
        return;
      }
      // Analysis mode or Review mode: always goToPath
      storeGoToPath(Array(ply).fill(0));
      // Review mode: update currentPly and pause autoPlay (D-07)
      if (reviewMode.active) {
        setReviewMode({ currentPly: ply });
        if (reviewMode.autoPlay.active) {
          setReviewMode({ autoPlay: { ...reviewMode.autoPlay, active: false } });
        }
      }
      if (ply > 0) {
        // D-06: scroll the MoveList so the move stays visible.
        // MoveList move spans use data-testid="move-{path}" with the mainline
        // path [0,0,...,0] of length `ply`.
        const testId = `move-${Array(ply).fill('0').join('-')}`;
        document.querySelector(`[data-testid="${testId}"]`)?.scrollIntoView({ block: 'nearest' });
      }
      // Phase 10 D-14: user-initiated graph navigation → polite queue
      // (suppressed while review auto-play is active; auto-pan is transform-only)
      const point = points.find(p => p.ply === ply);
      if (point && point.san && point.moveNumber > 0) {
        const announcement = graphNavAnnouncement(
          point.moveNumber,
          point.san,
          { reviewAutoPlayActive: reviewMode.autoPlay.active }
        );
        if (announcement) centralAnnouncer.emit('graph-nav', announcement);
      }
    },
    [playModeActive, reviewMode.active, reviewMode.autoPlay.active, propOnSelectPly, storeGoToPath, setReviewMode, points]
  );

  const totalPoints = points.length;
  const maxPly = Math.max(1, totalPoints - 1);

  const getX = useCallback((index: number) => PADDING_X + (index / maxPly) * PLOT_WIDTH, [maxPly]);

  const getY = useCallback((winPct: number) => {
    // 100% win rate is top (PADDING_TOP), 0% is bottom (PADDING_TOP + PLOT_HEIGHT)
    const clamped = Math.max(0, Math.min(100, winPct));
    return PADDING_TOP + PLOT_HEIGHT - (clamped / 100) * PLOT_HEIGHT;
  }, []);

  const idxFromDataX = useCallback(
    (dataX: number) => {
      const idx = Math.round(((dataX - PADDING_X) / PLOT_WIDTH) * maxPly);
      return Math.max(0, Math.min(maxPly, idx));
    },
    [maxPly]
  );

  // D-01: 1x = whole game fitted; no auto-zoom on load.
  const viewport = useGraphViewport(PLOT_WIDTH, VIEW_WIDTH, PADDING_X, 1);
  const {
    transformRef,
    scale,
    translateX,
    applyTransform,
    commitTransform,
    screenToData,
    dataToScreen,
    getScale,
    getTranslateX,
    zoomIn,
    zoomOut,
    resetZoom,
    panToDataX,
    declutterMarkers,
    isPannable,
  } = viewport;

  const [hovered, setHovered] = useState<{ idx: number; ax: number; ay: number } | null>(null);
  const hoveredRef = useRef<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // --- Pinch zoom refs (R6-02) -----------------------------------------------
  // Track all active pointers by pointerId -> { clientX, clientY }
  const activePointers = useRef(new Map<number, { x: number; y: number }>());
  // Captured start state for the pinch gesture (active only while 2 pointers down)
  const pinch = useRef<{ startDistance: number; startScale: number; anchorDataX: number } | null>(null);

  const setHoveredFromIndex = useCallback(
    (idx: number | null, anchorX?: number, anchorY?: number) => {
      if (idx === null) {
        hoveredRef.current = null;
        setHovered(null);
        return;
      }
      // NFR1-03: only setState when the hovered point actually changes — a
      // pointer move inside the same point re-anchors without re-rendering.
      if (hoveredRef.current === idx && anchorX === undefined) return;
      hoveredRef.current = idx;
      setHovered({ idx, ax: anchorX ?? 0, ay: anchorY ?? 0 });
    },
    []
  );

  // Point's screen (client) anchor through the live transform — used for
  // marker/point hover and keyboard focus so the tooltip tracks the point.
  const pointScreenAnchor = useCallback(
    (idx: number): { ax: number; ay: number } => {
      const svg = svgRef.current;
      const p = points[idx];
      if (!svg || !p) return { ax: 0, ay: 0 };
      const rect = svg.getBoundingClientRect();
      const s = getScale();
      const dataY = p.winPercent !== null && p.winPercent !== undefined ? getY(p.winPercent) : MID_Y;
      // Transform origin is (0, MID_Y): y scales about the 50% line.
      const vbY = MID_Y + (dataY - MID_Y) * s;
      const { uniformScale, offsetY } = getSvgContentMetrics(rect);
      return {
        // dataToScreen(getX(idx)) is live-transformed viewBox X; map it back
        // to client space through the shared xMidYMid meet helper.
        ax: vbXToClientX(dataToScreen(getX(idx)), rect),
        ay: rect.top + offsetY + vbY * uniformScale,
      };
    },
    [points, getScale, dataToScreen, getY, getX]
  );

  // --- Drag pan (D-01/R6-01) -------------------------------------------------
  // Pointer capture on the outer SVG; the live tx is applied through
  // applyTransform (ref + DOM write — no re-render per move, D-05).
  const dragState = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    startTx: number;
    scale: number;
    downTime: number;
    moved: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Track this pointer
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture?.(e.pointerId);

    // If we now have 2 pointers, start a pinch gesture
    if (activePointers.current.size === 2) {
      // Cancel any single-pointer drag
      dragState.current = null;
      setIsDragging(false);
      setHoveredFromIndex(null);

      const pointers = Array.from(activePointers.current.values());
      const a = pointers[0];
      const b = pointers[1];
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();

      const startDistance = Math.hypot(b.x - a.x, b.y - a.y);
      const midVbX = clientToVbX((a.x + b.x) / 2, rect);
      pinch.current = {
        startDistance,
        startScale: getScale(),
        anchorDataX: screenToData(midVbX),
      };
      return;
    }

    // Single pointer: initialize drag as before
    if (activePointers.current.size === 1) {
      dragState.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        startTx: getTranslateX(),
        scale: getScale(),
        downTime: performance.now(),
        moved: false,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragState.current;
    const svg = svgRef.current;
    if (!svg) return;

    // Update active pointer position
    if (activePointers.current.has(e.pointerId)) {
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Pinch gesture: two pointers down with pinch state
    if (activePointers.current.size >= 2 && pinch.current) {
      const pointers = Array.from(activePointers.current.values());
      const a = pointers[0];
      const b = pointers[1];
      const rect = svg.getBoundingClientRect();

      const curDistance = Math.hypot(b.x - a.x, b.y - a.y);
      const midVbX = clientToVbX((a.x + b.x) / 2, rect);
      const targetScale = pinchTargetScale(pinch.current.startScale, pinch.current.startDistance, curDistance);
      applyTransform(targetScale, pinchTranslateX(midVbX, pinch.current.anchorDataX, targetScale));
      return; // No hover, no pan while pinching.
    }

    // Single-pointer drag (existing behavior unchanged)
    if (drag && e.pointerId === drag.pointerId) {
      const rect = svg.getBoundingClientRect();
      // Screen px -> viewBox units divide by the xMidYMid meet uniform scale.
      // (Clamp floor is tiny: at 462x70 the scale is ~0.583, clamping to 1
      // would slow panning by ~42%.)
      const scaleFloor = Math.max(0.001, getSvgContentMetrics(rect).uniformScale);
      drag.lastX = e.clientX;
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.moved && dist > CLICK_DISTANCE_PX) {
        drag.moved = true;
        setIsDragging(true);
        setHoveredFromIndex(null);
      }
      if (drag.moved) {
        // Pan with the pointer: content moves opposite to translate.
        applyTransform(drag.scale, drag.startTx - (drag.startX - e.clientX) / scaleFloor);
      }
      return; // No hover updates mid-drag.
    }

    // Hover (D-09): nearest point via live refs; state only changes when the
    // hovered index changes, never per pointer-move event (NFR1-03).
    // Hover works even in play mode (D-08 disables navigation only).
    if (points.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const vbX = clientToVbX(e.clientX, rect);
    const idx = idxFromDataX(screenToData(vbX));
    if (hoveredRef.current !== idx) {
      const anchor = pointScreenAnchor(idx);
      setHoveredFromIndex(idx, anchor.ax, anchor.ay);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasPinch = activePointers.current.size >= 2;

    // Remove the pointer from tracking
    activePointers.current.delete(e.pointerId);

    // If this was a pinch gesture ending
    if (wasPinch) {
      if (activePointers.current.size < 2 && pinch.current) {
        commitTransform();
        pinch.current = null;
      }
      // If exactly one pointer remains, hand off to single-pointer drag
      if (activePointers.current.size === 1) {
        const remaining = Array.from(activePointers.current.values())[0];
        dragState.current = {
          pointerId: Array.from(activePointers.current.keys())[0],
          startX: remaining.x,
          startY: remaining.y,
          lastX: remaining.x,
          startTx: getTranslateX(),
          scale: getScale(),
          downTime: performance.now(),
          moved: true, // Prevent click misfire
        };
      }
      return;
    }

    // Single-pointer drag end (existing behavior unchanged)
    const drag = dragState.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    dragState.current = null;
    setIsDragging(false);
    commitTransform();
    // RESEARCH Pitfall 3: only a short press without movement is a click.
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    const duration = performance.now() - drag.downTime;
    if (drag.moved || dist >= CLICK_DISTANCE_PX || duration >= CLICK_DURATION_MS) return;
    if (playModeActive) return; // D-08
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const vbX = clientToVbX(e.clientX, rect);
    const idx = idxFromDataX(screenToData(vbX));
    if (idx < points.length) {
      setFocusedIndex(idx);
      navigateToPly(points[idx].ply);
    }
  };

  const handlePointerLeave = () => {
    setHoveredFromIndex(null);
  };

  // --- Wheel zoom (R6-02, D-02): anchored at the cursor, clamped 0.5x–4x -----
  // Native listener with passive:false so preventDefault stops page scroll.
  // Commits are throttled (D-05), never per wheel event.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let commitTimer: number | undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const vbX = clientToVbX(e.clientX, rect);
      const factor = Math.pow(1.25, -e.deltaY / 100);
      const nextScale = getScale() * factor;
      // Keep the data point under the cursor stationary (RESEARCH Pitfall 4).
      const anchorDataX = screenToData(vbX);
      applyTransform(nextScale, vbX - anchorDataX * nextScale);
      setHoveredFromIndex(null);
      if (commitTimer !== undefined) window.clearTimeout(commitTimer);
      commitTimer = window.setTimeout(() => commitTransform(), WHEEL_COMMIT_DELAY_MS);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      svg.removeEventListener('wheel', onWheel);
      if (commitTimer !== undefined) window.clearTimeout(commitTimer);
    };
  }, [applyTransform, commitTransform, screenToData, getScale, setHoveredFromIndex]);

  // --- Auto-pan on ply step (D-04) ------------------------------------------
  // Transform-only: panToDataX writes the live refs + DOM, then commits.
  // Triggers on currentPly (analysis) OR reviewMode.currentPly (review auto-play).
  useEffect(() => {
    if (scale > 1 && points.length > 1) {
      // Use reviewMode.currentPly when in Review mode, else currentPly
      const activePly = reviewMode.active ? reviewMode.currentPly : currentPly;
      panToDataX(getX(Math.min(activePly, maxPly)));
    }
  }, [scale, currentPly, reviewMode.active, reviewMode.currentPly, panToDataX, points.length, getX, maxPly]);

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
          `M ${first.x} ${MID_Y} L ${first.x} ${first.y}` +
          d.substring(d.indexOf(' L')) +
          ` L ${last.x} ${MID_Y} Z`;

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
  }, [points, getX, getY]);

  // Critical markers: Mistake / Blunder / Missed Win (existing behavior — keep).
  // They live in the transform-tracked layer (D-12) and are decluttered per D-13.
  const criticalMarkers = useMemo(() => {
    const list: { p: EvalGraphDataPoint; idx: number; dataX: number }[] = [];
    for (let idx = 0; idx < points.length; idx++) {
      const p = points[idx];
      if (!p.classification) continue;
      const cls = p.classification.class;
      if (cls !== 'Mistake' && cls !== 'Blunder' && cls !== 'Missed Win') continue;
      if (p.winPercent === null || p.winPercent === undefined) continue;
      list.push({ p, idx, dataX: getX(idx) });
    }
    return declutterMarkers(list);
  }, [points, getX, declutterMarkers]);

  // --- Keyboard (arrows + Enter preserved from the static graph; Escape
  // dismisses the tooltip, D-09) ----------------------------------------------
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setHoveredFromIndex(null);
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const current = focusedIndex !== null ? focusedIndex : currentPly;
      const nextIdx = Math.max(0, current - 1);
      setFocusedIndex(nextIdx);
      const anchor = pointScreenAnchor(nextIdx);
      setHoveredFromIndex(nextIdx, anchor.ax, anchor.ay);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      const current = focusedIndex !== null ? focusedIndex : currentPly;
      const nextIdx = Math.min(points.length - 1, current + 1);
      setFocusedIndex(nextIdx);
      const anchor = pointScreenAnchor(nextIdx);
      setHoveredFromIndex(nextIdx, anchor.ax, anchor.ay);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = focusedIndex !== null ? focusedIndex : currentPly;
      const clamped = Math.max(0, Math.min(points.length - 1, current));
      navigateToPly(points[clamped].ply);
      setFocusedIndex(null);
    }
  };

  const hasData = useMemo(() => {
    return points.some(p => p.winPercent !== null && p.winPercent !== undefined);
  }, [points]);

  const markerIndex = focusedIndex !== null && focusedIndex !== undefined ? focusedIndex : Math.min(currentPly, maxPly);
  const currentPlyX = getX(markerIndex);

  // Build tooltip data with conditional fields (classification, bestUci, coachAdvice)
  const tooltipPoint: EvalGraphTooltipData | null = useMemo(() => {
    if (!hovered) return null;
    const point = points[hovered.idx];
    if (!point) return null;

    const classification = point.classification ?? null;
    const bestUci = classification?.bestUci ?? '';
    const coachAdvice = classification
      ? getCoachAdvice({
          move: classification.playedUci, // Use the played UCI from classification
          classification,
          position: ChessPosition.fromFen(point.fen), // Build position from point's FEN for missed-book and tactical motif detection
          variations: [],
          ecoCode: undefined,
        })
      : null;

    return {
      ...point,
      classification,
      bestUci,
      coachAdvice,
    };
  }, [hovered, points]);

  const atHome = Math.abs(scale - 1) < 0.001 && Math.abs(translateX) < 0.001;

  // UI-SPEC §8.5 cursor states.
  const cursorClass = playModeActive
    ? 'cursor-not-allowed'
    : isDragging
      ? 'cursor-grabbing'
      : isPannable()
        ? 'cursor-grab'
        : 'cursor-default';

  return (
    <div
      data-testid="eval-graph"
      tabIndex={0}
      role="region"
      aria-label="Evaluation graph"
      onKeyDown={handleKeyDown}
      aria-disabled={playModeActive ? 'true' : undefined}
      className="eval-graph-card relative w-full h-[120px] min-h-[120px] max-h-[120px] bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg p-2 outline-none focus-visible:[box-shadow:var(--focus-ring)] shadow-sm select-none flex flex-col justify-between box-border"
    >
      <div className="eval-graph-header flex justify-between items-center gap-2 text-xs text-[var(--text-secondary)] mb-0.5 px-1 shrink-0 min-w-0">
        <span className="font-semibold text-[var(--text-primary)] whitespace-nowrap">White Win Chance</span>
        <div className="flex items-center justify-end gap-2 min-w-0">
          {/* Zoom cluster (UI-SPEC §8.2): +/−/Reset + readout. Hidden below 360px
              (the card collapses to a strip); readout hidden below 700px. */}
          <div
            role="group"
            aria-label="Zoom controls"
            className="hidden min-[360px]:inline-flex items-center gap-0.5 rounded-[var(--radius-sm)] border border-[var(--surface-border)] bg-[var(--surface-2)] px-1 py-0.5 shrink-0"
          >
            <button
              type="button"
              data-testid="graph-zoom-out"
              aria-label="Zoom out"
              aria-disabled={scale <= 0.5001 ? 'true' : undefined}
              disabled={scale <= 0.5001}
              onClick={zoomOut}
              className={ZOOM_BUTTON_CLASS}
            >
              <Minus size={14} aria-hidden />
            </button>
            <button
              type="button"
              data-testid="graph-zoom-in"
              aria-label="Zoom in"
              aria-disabled={scale >= 3.9999 ? 'true' : undefined}
              disabled={scale >= 3.9999}
              onClick={zoomIn}
              className={ZOOM_BUTTON_CLASS}
            >
              <Plus size={14} aria-hidden />
            </button>
            <button
              type="button"
              data-testid="graph-zoom-reset"
              aria-label="Reset zoom"
              aria-disabled={atHome ? 'true' : undefined}
              disabled={atHome}
              onClick={resetZoom}
              className={ZOOM_BUTTON_CLASS}
            >
              <RotateCcw size={14} aria-hidden />
            </button>
            <span
              data-testid="graph-zoom-level"
              aria-label="Zoom level"
              className="hidden min-[700px]:inline text-[11px] font-mono text-[var(--text-secondary)] tabular-nums w-[34px] text-center"
            >
              {Math.round(scale * 100)}%
            </span>
          </div>
          {headerAccessory}
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        data-testid="graph-plot"
        aria-disabled={playModeActive ? 'true' : undefined}
        className={`w-full h-[85px] touch-none flex-1 ${cursorClass}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
      >
        {/* Static chart chrome (UI-SPEC §8.4): frame, 50% baseline, axis label.
            They do NOT track the transform — the plot content scrolls under them. */}
        <rect
          x={PADDING_X}
          y={PADDING_TOP}
          width={PLOT_WIDTH}
          height={PLOT_HEIGHT}
          fill="none"
          stroke="var(--surface-border)"
          strokeWidth={1}
          rx={3}
          opacity={0.7}
        />
        <line
          x1={PADDING_X}
          y1={MID_Y}
          x2={VIEW_WIDTH - PADDING_X}
          y2={MID_Y}
          stroke="var(--text-muted)"
          strokeDasharray="4 4"
          strokeWidth={1.5}
        />
        <text
          x={PADDING_X - 5}
          y={MID_Y + 4}
          textAnchor="end"
          fontSize="11"
          fill="var(--text-secondary)"
          className="font-mono font-bold"
        >
          50%
        </text>

        {/* Transform-tracked layer (D-05/D-12): area, curve, markers, hit
            points, current-ply cursor. The CSS transform is written here by
            useGraphViewport (ref-updated during gestures, committed at end). */}
        <g
          ref={transformRef}
          data-testid="graph-viewport"
          style={{ transformOrigin: `0px ${MID_Y}px`, willChange: 'transform' }}
        >
          {areaD && <path d={areaD} fill="var(--graph-curve-area)" />}
          {pathD && (
            <path
              d={pathD}
              fill="none"
              stroke="var(--graph-curve)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Mistakes, Blunders and Missed Wins symbol markers (D-12/D-13) */}
          {criticalMarkers.map(({ p, idx, dataX, showLabel }) => {
            const cls = p.classification!.class;
            const cx = dataX;
            const cy = getY(p.winPercent!);
            const symbol = cls === 'Mistake' ? '?' : cls === 'Blunder' ? '⁇' : '✕';
            const markerFill =
              cls === 'Mistake'
                ? 'var(--class-mistake)'
                : cls === 'Blunder'
                  ? 'var(--class-blunder)'
                  : 'var(--class-missed-win)';
            const accessibleName = `Ply ${p.ply}: ${p.moveNumber}${p.color === 'w' ? '.' : '...'}${p.san} ${cls}`;
            const isFocused = focusedIndex === idx;

            return (
              <g
                key={`marker-${p.ply}`}
                data-testid={`graph-marker-ply-${p.ply}`}
                aria-label={accessibleName}
                aria-describedby="eval-graph-tooltip"
                className="cursor-pointer"
                onClick={e => {
                  e.stopPropagation();
                  navigateToPly(p.ply);
                }}
                onPointerDown={e => e.stopPropagation()}
                onMouseEnter={() => {
                  const anchor = pointScreenAnchor(idx);
                  setHoveredFromIndex(idx, anchor.ax, anchor.ay);
                }}
                onMouseLeave={() => setHoveredFromIndex(null)}
              >
                <title>{accessibleName}</title>
                <circle cx={cx} cy={cy} r={8} fill={markerFill} stroke="var(--graph-marker-ring)" strokeWidth={1.5} />
                {showLabel && (
                  <text
                    x={cx}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="bold"
                    fill="var(--accent-fg)"
                    className="select-none pointer-events-none"
                  >
                    {symbol}
                  </text>
                )}
                {/* Focus ring for keyboard navigation (UI-SPEC §8.5) */}
                {isFocused && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={10}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={2}
                    filter="drop-shadow(0 0 2px var(--accent))"
                  />
                )}
              </g>
            );
          })}

          {/* Hover and click hit points across the timeline for games up to 200 plies */}
          {points.length <= 200 &&
            points.map((p, idx) => {
              const isFocused = focusedIndex === idx;
              const anchor = pointScreenAnchor(idx);
              const handleKeyDown = (e: React.KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFocusedIndex(idx);
                  navigateToPly(p.ply);
                }
                if (e.key === 'ArrowRight' && idx < points.length - 1) {
                  e.preventDefault();
                  setFocusedIndex(idx + 1);
                }
                if (e.key === 'ArrowLeft' && idx > 0) {
                  e.preventDefault();
                  setFocusedIndex(idx - 1);
                }
              };
              return (
                <g
                  key={`hit-${idx}`}
                  data-testid={`graph-point-${p.ply}`}
                  className="cursor-pointer"
                  tabIndex={-1}
                  onClick={e => {
                    e.stopPropagation();
                    setFocusedIndex(idx);
                    navigateToPly(p.ply);
                  }}
                  onKeyDown={handleKeyDown}
                  onMouseEnter={() => setHoveredFromIndex(idx, anchor.ax, anchor.ay)}
                  onMouseLeave={() => setHoveredFromIndex(null)}
                >
                  <circle
                    cx={getX(idx)}
                    cy={p.winPercent !== null && p.winPercent !== undefined ? getY(p.winPercent) : MID_Y}
                    r={8}
                    fill="transparent"
                  />
                  {/* Focus ring for keyboard navigation (UI-SPEC §8.5) */}
                  {isFocused && (
                    <circle
                      cx={getX(idx)}
                      cy={p.winPercent !== null && p.winPercent !== undefined ? getY(p.winPercent) : MID_Y}
                      r={10}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={2}
                      filter="drop-shadow(0 0 2px var(--accent))"
                    />
                  )}
                </g>
              );
            })}

          {/* Current / Focused ply marker (transform-tracked, D-12) */}
          <g data-testid="current-ply-marker">
            <line
              x1={currentPlyX}
              y1={PADDING_TOP}
              x2={currentPlyX}
              y2={PADDING_TOP + PLOT_HEIGHT}
              stroke="var(--graph-cursor)"
              strokeWidth={2}
            />
            {points[markerIndex] && points[markerIndex].winPercent !== null && (
              <circle
                cx={currentPlyX}
                cy={getY(points[markerIndex].winPercent!)}
                r={4}
                fill="var(--graph-cursor)"
                stroke="var(--graph-marker-ring)"
                strokeWidth={1.5}
              />
            )}
          </g>
        </g>

        {!hasData && (
          <text
            x={VIEW_WIDTH / 2}
            y={MID_Y}
            dy="-0.7em"
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="12"
            fontWeight="600"
            className="pointer-events-none select-none"
          >
            Run analysis to see the evaluation curve
          </text>
        )}
      </svg>

      {/* Hover / focus tooltip — React Portal to document.body (D-10).
          Tracer slice: rows 1–2 only (move line, eval + win%); conditional
          rows 3–5 land in Plan 08-03. */}
      <EvalGraphTooltip
        data={tooltipPoint}
        anchorX={hovered?.ax ?? 0}
        anchorY={hovered?.ay ?? 0}
        isVisible={tooltipPoint !== null}
        formatEvalLabel={formatEvalLabel}
      />
    </div>
  );
});
EvalGraph.displayName = 'EvalGraph';
