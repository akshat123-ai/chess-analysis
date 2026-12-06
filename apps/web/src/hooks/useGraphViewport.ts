import { useRef, useState, useCallback, useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * useGraphViewport — Phase 8 pan/zoom state + coordinate transforms (D-01..D-05, D-13).
 *
 * Architectural keystone (D-05, NFR1-03): the live transform lives in refs
 * (`scaleRef`, `translateXRef`) and is written straight to the DOM as a CSS
 * transform on the transform-tracked `<g>`. React state (`scale`,
 * `translateX`) is committed ONLY on gesture end via `commitTransform` —
 * never per pointer move. This protects the 17 ms ply-step render budget.
 *
 * Coordinate spaces:
 * - "data" coordinates are SVG viewBox units (the space `getX`/`getY` emit).
 * - `screenToData` / `dataToScreen` take/return viewBox-unit x values and use
 *   the live refs, so hit testing stays accurate mid-gesture.
 */

export const VIEWPORT_MIN_SCALE = 0.5;
export const VIEWPORT_MAX_SCALE = 4;
export const VIEWPORT_ZOOM_STEP = 1.25;

/** D-13: adjacent critical markers closer than this in screen space hide their glyph labels. */
export const DECLUTTER_SCREEN_PX = 14;

/** D-04: auto-pan keeps the active-ply marker at least this far from the plot edge. */
export const AUTOPAN_MARGIN_PX = 16;

/** Committed viewport state (React state mirror of the live refs). */
export interface ViewportState {
  scale: number;
  translateX: number;
}

/**
 * Minimal shape `declutterMarkers` needs. Markers must be sorted ascending by
 * `dataX` (adjacency is measured in screen space after projection).
 */
export interface GraphMarker {
  /** Data-space x (SVG viewBox units). */
  dataX: number;
}

/** A marker enriched with decluttering output. */
export type DeclutteredMarker<T extends GraphMarker = GraphMarker> = T & {
  /** Projected screen x (viewBox units, after the live transform). */
  screenX: number;
  /** Render the glyph label when true. Dots are NEVER hidden (D-13). */
  showLabel: boolean;
};

export interface UseGraphViewportReturn {
  /** Attach to the inner transform-tracked `<g>`. */
  transformRef: RefObject<SVGGElement | null>;
  /** Committed scale (React state — render derivatives only, not live gestures). */
  scale: number;
  /** Committed translateX (React state). */
  translateX: number;
  /**
   * Updates live refs + the DOM `style.transform` atomically (D-05).
   * Clamps scale to 0.5x–4x (D-02) and translateX to graph bounds (D-03).
   */
  applyTransform: (scale: number, translateX: number) => void;
  /** Reads live refs into React state — call on gesture end only. */
  commitTransform: () => void;
  /** viewBox-screen x → data x, using live refs (gesture-accurate hit testing). */
  screenToData: (screenX: number) => number;
  /** data x → viewBox-screen x, using live refs. */
  dataToScreen: (dataX: number) => number;
  /** Live scale (ref) — for gesture math without triggering renders. */
  getScale: () => number;
  /** Live translateX (ref) — for gesture math without triggering renders. */
  getTranslateX: () => number;
  /** D-02: zoom in 1.25x anchored at plot center, clamped. */
  zoomIn: () => void;
  /** D-02: zoom out 1/1.25x anchored at plot center, clamped. */
  zoomOut: () => void;
  /** D-02: return to the fitted 1x baseline + pan origin. */
  resetZoom: () => void;
  /** D-04: minimal auto-pan so `dataX` stays visible with a 16px margin. */
  panToDataX: (dataX: number) => void;
  /** D-13: project markers to screen space; hide glyph labels < 14px apart. */
  declutterMarkers: <T extends GraphMarker>(markers: T[]) => DeclutteredMarker<T>[];
  /** D-03: true when the view can actually be panned at the live scale. */
  isPannable: () => boolean;
}

/**
 * @param plotWidth    Plot-area width in viewBox units.
 * @param viewWidth    Full SVG viewBox width.
 * @param paddingX     Horizontal padding between viewBox edge and the curve.
 * @param initialFittedScale D-01 baseline: 1x = whole game fitted, no auto-zoom.
 */
export function useGraphViewport(
  plotWidth: number,
  viewWidth: number,
  paddingX: number,
  initialFittedScale: number,
): UseGraphViewportReturn {
  const transformRef = useRef<SVGGElement | null>(null);

  // Live gesture values — updated directly, no React re-render (D-05).
  const scaleRef = useRef(initialFittedScale);
  const translateXRef = useRef(0);

  // Committed React state — for render derivatives (zoom readout, cursor class,
  // decluttering during render).
  const [committedScale, setCommittedScale] = useState(initialFittedScale);
  const [committedTranslateX, setCommittedTranslateX] = useState(0);

  const clampScale = useCallback(
    (scale: number) => Math.max(VIEWPORT_MIN_SCALE, Math.min(VIEWPORT_MAX_SCALE, scale)),
    [],
  );

  /**
   * D-03: clamp panning to graph bounds — the curve can never be panned
   * off-screen. When the curve fits at the current scale, pan is a no-op.
   * The curve spans data x ∈ [paddingX, viewWidth - paddingX]; after
   * `translateX(tx) scale(s)` (origin at viewBox y, x-origin at 0) its screen
   * span is `[paddingX*s + tx, (viewWidth - paddingX)*s + tx]`, which must stay
   * within `[paddingX, viewWidth - paddingX]`.
   */
  const clampTranslateX = useCallback(
    (tx: number, scale: number) => {
      if (scale <= 1) return 0;
      const maxTx = paddingX * (1 - scale);
      const minTx = (viewWidth - paddingX) * (1 - scale);
      return Math.min(maxTx, Math.max(minTx, tx));
    },
    [paddingX, viewWidth],
  );

  const applyTransform = useCallback(
    (scale: number, tx: number) => {
      const clampedScale = clampScale(scale);
      const clampedTx = clampTranslateX(tx, clampedScale);
      scaleRef.current = clampedScale;
      translateXRef.current = clampedTx;
      if (transformRef.current) {
        // D-05: synchronous DOM write — NO React state update during the gesture.
        transformRef.current.style.transform = `translateX(${clampedTx}px) scale(${clampedScale})`;
      }
    },
    [clampScale, clampTranslateX],
  );

  const commitTransform = useCallback(() => {
    setCommittedScale(scaleRef.current);
    setCommittedTranslateX(translateXRef.current);
  }, []);

  const screenToData = useCallback((screenX: number) => {
    return (screenX - translateXRef.current) / scaleRef.current;
  }, []);

  const dataToScreen = useCallback((dataX: number) => {
    return dataX * scaleRef.current + translateXRef.current;
  }, []);

  const getScale = useCallback(() => scaleRef.current, []);
  const getTranslateX = useCallback(() => translateXRef.current, []);

  /** D-02 button behavior: zoom step anchored at plot center. */
  const zoomAtCenter = useCallback(
    (factor: number) => {
      const nextScale = clampScale(scaleRef.current * factor);
      const anchorDataX = (viewWidth / 2 - translateXRef.current) / scaleRef.current;
      applyTransform(nextScale, viewWidth / 2 - anchorDataX * nextScale);
      commitTransform();
    },
    [applyTransform, commitTransform, clampScale, viewWidth],
  );

  const zoomIn = useCallback(() => zoomAtCenter(VIEWPORT_ZOOM_STEP), [zoomAtCenter]);
  const zoomOut = useCallback(() => zoomAtCenter(1 / VIEWPORT_ZOOM_STEP), [zoomAtCenter]);

  const resetZoom = useCallback(() => {
    // tx=0 is always the fitted-baseline pan origin (clampTranslateX maps scale 1 → 0).
    applyTransform(initialFittedScale, 0);
    commitTransform();
  }, [applyTransform, commitTransform, initialFittedScale]);

  const panToDataX = useCallback(
    (dataX: number) => {
      // D-04: minimal auto-pan. If the marker is already visible with the
      // AUTOPAN_MARGIN_PX margin, do nothing; otherwise shift just enough.
      const tx = translateXRef.current;
      const xScreen = dataX * scaleRef.current + tx;
      if (xScreen >= AUTOPAN_MARGIN_PX && xScreen <= viewWidth - AUTOPAN_MARGIN_PX) return;
      const targetTx =
        xScreen < AUTOPAN_MARGIN_PX
          ? tx + (AUTOPAN_MARGIN_PX - xScreen)
          : tx - (xScreen - (viewWidth - AUTOPAN_MARGIN_PX));
      applyTransform(scaleRef.current, targetTx);
      commitTransform();
    },
    [applyTransform, commitTransform, viewWidth],
  );

  const declutterMarkers = useCallback(
    <T extends GraphMarker>(markers: T[]): DeclutteredMarker<T>[] => {
      // D-13: project to screen space via the live refs; hide glyph labels
      // (never dots) when adjacent markers are < DECLUTTER_SCREEN_PX apart.
      const projected = markers.map((m) => ({
        ...m,
        screenX: m.dataX * scaleRef.current + translateXRef.current,
      }));
      return projected.map((m, i, arr) => {
        const prev = arr[i - 1];
        const next = arr[i + 1];
        const tooClose =
          (prev && Math.abs(m.screenX - prev.screenX) < DECLUTTER_SCREEN_PX) ||
          (next && Math.abs(next.screenX - m.screenX) < DECLUTTER_SCREEN_PX);
        return { ...m, showLabel: !tooClose };
      });
    },
    [],
  );

  const isPannable = useCallback(
    () => scaleRef.current > 1 || plotWidth * scaleRef.current > viewWidth - paddingX * 2,
    [plotWidth, viewWidth, paddingX],
  );

  // RESEARCH Pitfall 1: keep refs (and the DOM style) in sync with committed
  // state on mount and after every commit — otherwise the next unrelated
  // render can reintroduce stale committed values ("transform drift").
  useEffect(() => {
    scaleRef.current = committedScale;
    translateXRef.current = committedTranslateX;
    if (transformRef.current) {
      transformRef.current.style.transform = `translateX(${committedTranslateX}px) scale(${committedScale})`;
    }
  }, [committedScale, committedTranslateX]);

  return {
    transformRef,
    scale: committedScale,
    translateX: committedTranslateX,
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
  };
}
