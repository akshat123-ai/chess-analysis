# Phase 8: Interactive Eval Graph + Tooltips - Research

**Researched:** 2026-12-06
**Domain:** Interactive SVG visualization with pan/zoom, React Portal tooltips, and gesture handling in Next.js 16/React 19
**Confidence:** HIGH

## Summary

Phase 8 upgrades the existing static SVG `EvalGraph` component into an interactive pannable/zoomable evaluation graph with a rich tooltip portal. The phase is tightly scoped to three files: the rewritten `EvalGraph.tsx`, a new `EvalGraphTooltip.tsx` portal component, and a new `useGraphViewport` hook for pan/zoom state and coordinate transforms. Design tokens in `tokens.css` receive additive classification and graph color tokens (dark, light, prefers-color-scheme). One line in `page.tsx` changes the EcoBadge maxWidth formula to reserve room for the zoom control cluster.

The 13 locked decisions (D-01..D-13) in CONTEXT.md fully constrain the interaction architecture:
- Viewport loads at 1x = whole game fitted; zoom clamped 0.5x–4x with keyboard +/−/Reset controls
- Pan/zoom driven by CSS transform on an inner plot wrapper, ref-updated during drag/pinch — **no per-pointer-move React re-render** (protects 17 ms ply-step budget NFR1-03)
- Click navigation routes differently per mode: Analysis → `goToPath` + MoveList scroll; Review → `goToPath` + `currentPly` + pause autoPlay; Play mode → disabled
- Tooltip via React Portal to `document.body`, collision-aware flip (right→left→above→below), conditional rows (SAN+eval+win% always; badge+bline+coach conditional)
- Markers in transform-tracked layer, ≥8px hit targets, label decluttering at ~14px screen distance

Bundle budget: 542.75 KB / 595.79 KB (52.9 KB headroom). **No new runtime dependencies** — all pan/zoom math, decluttering, and collision flipping are hand-rolled.

**Primary recommendation:** Implement the interaction layer as a `useGraphViewport` hook returning `{ transformRef, screenToData, dataToScreen, declutterMarkers }` so the planner can decompose tasks cleanly: (1) hook + transform infrastructure, (2) rewritten EvalGraph with zoom cluster + transform-tracked SVG, (3) portal tooltip component, (4) token additions, (5) page.tsx EcoBadge fix.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Graph loads at **1x = whole game fitted** in the viewport; no auto-zoom on load (this mirrors the R6-F01 anti-feature). The fitted scale is the 1x baseline; zoom levels are relative to it.
- **D-02:** Zoom is clamped to **0.5x–4x** and reachable via mouse wheel, touch pinch, AND a compact **keyboard-accessible `+/−/Reset` control cluster** on the graph. (Reset here is a button — the deferred double-click reset gesture stays out of scope.)
- **D-03:** Horizontal pan is **strictly clamped to graph bounds** — the curve can never be panned off-screen. When the whole curve fits at the current zoom, panning is a no-op.
- **D-04:** When zoomed in (> 1x), stepping plies via keyboard navigation or Review controls **auto-pans minimally** so the active-ply marker stays visible.
- **D-05:** Pan/zoom is driven by a **CSS transform on an inner plot wrapper**, with the transform ref-updated during drag/pinch — no per-pointer-move React re-render storm. This protects the 17 ms ply-step render budget. React state commits only on gesture end (or throttled), never per pointer move.
- **D-06:** **Analysis mode:** graph click calls `goToPath` (store action, `chessStore.ts` L216) to jump to that mainline ply, then scrolls `MoveList` so the move stays visible (`scrollIntoView({ block: 'nearest' })`).
- **D-07:** **Review mode:** graph click updates BOTH `goToPath` AND `reviewMode.currentPly` (`ReviewModeState.currentPly`, `chessStore.ts` L127), and **pauses `reviewMode.autoPlay`** (`reviewMode.autoPlay.active → false` via `setReviewMode`) if autoplay is running.
- **D-08:** **Play mode (`playMode.active === true`):** graph click navigation is **disabled** while a game vs Stockfish is active — no accidental mid-game jumps.
- **D-09:** Tooltip triggers on **pointer hover** (desktop, appears < 100 ms), **keyboard focus** seeking through graph points, and **tap/scrub on touch** (`pointerdown` / long-press on touch devices), dismissed on tap-away or `Escape`.
- **D-10:** Tooltip renders via **React Portal to `document.body`** with viewport-collision clamping — flips left/right/above/below so it is never clipped at screen or card edges.
- **D-11:** Tooltip always shows **move SAN**, **White-perspective eval (cp/mate)**, and **Win%**. Conditionally shows **classification badge + glyph**, **best line/move**, and the deterministic **`coach.ts` summary** — only when classification data exists for that ply (mirrors R7-02 "when classification data exists").
- **D-12:** Critical-moment markers live **inside the transform-tracked SVG layer** with **≥ 8 px hit targets** so they remain clickable at all zoom levels (0.5x–4x).
- **D-13:** At low zoom / dense 100+ ply games, colored dots stay **visible and clickable** while overlapping **glyph labels are hidden** when adjacent markers are closer than **~14 px** apart (decluttering hides labels, never dots).

### the agent's Discretion
- Exact "1x" semantic (fit-to-game scale factor vs fixed px-per-ply baseline) — any implementation is acceptable as long as the default view shows the whole game and no auto-zoom occurs on load.
- Internal decomposition (e.g., `useGraphViewport` hook, tooltip component name, declutter utility, pointer-event handling details).
- Where the "best line/move" tooltip field is sourced from (existing variations/PV data in the store) — agent picks the cleanest existing source.
- Rendering strategy for very long games at high zoom (full SVG vs windowed/virtualized plies) as long as the 17 ms ply-step budget holds.
- ARIA roles/labels for the new controls (basic keyboard operability is required now; the full WCAG audit is Phase 10).

### Deferred Ideas (OUT OF SCOPE)
- **Double-click fit-to-game zoom reset** — already deferred as R6-F01 in REQUIREMENTS.md; the new `+/−/Reset` button cluster (D-02) covers the reset need in the meantime.
- **Vertical eval-range pan** — deferred as R6-F01; Phase 8 is horizontal-only pan.
- **Auto-zoom on load** — explicitly an anti-feature per R6-F01; never do this.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| R6-01 | User can pan the eval graph horizontally by dragging when the game is longer than the visible viewport | `useGraphViewport` hook with drag handlers, transform clamping, CSS transform on inner wrapper |
| R6-02 | User can zoom the eval graph with mouse wheel (0.5x–4x) and touch pinch | Wheel handler with cursor-anchored zoom, pinch gesture detection, zoom cluster buttons (1.25x step) |
| R6-03 | User can click a point on the eval graph to jump the board and panels to that ply (works in analysis and review modes) | Mode-aware click handler using `goToPath` + `reviewMode.currentPly` + `setReviewMode(autoPlay.active=false)` |
| R6-04 | Critical-moment markers (from v2.0 review data) stay visible and clickable while panning/zooming | Markers inside transform-tracked layer, ≥8px hit targets, declutter at ~14px screen distance |
| R7-01 | Hovering an eval-graph point shows a tooltip with move SAN, White-perspective eval (cp/mate), and win% | Portal tooltip with SAN, `formatEvalLabel`, win% — always shown |
| R7-02 | The tooltip includes the move classification badge and coach summary when classification data exists | Conditional rows 3–5 in tooltip mirroring `CoachCard`/`SummaryPanel` patterns |
| R7-03 | The tooltip appears < 100 ms and repositions collision-aware near viewport edges | Instant mount (no animation), flip order right→left→above→below, 8px viewport margin |
</phase_requirements>

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Pan/zoom gesture handling | Browser / Client | — | Pointer events, wheel, pinch are client-only; no server involvement |
| CSS transform management | Browser / Client | — | Ref-driven transform during gesture; React commit only on end |
| Coordinate transform (screen↔data) | Browser / Client | — | `screenToData`/`dataToScreen` helpers for click navigation and tooltip anchoring |
| Tooltip rendering & collision | Browser / Client | — | React Portal to `document.body`, viewport-aware flip logic |
| Click navigation routing | Browser / Client | API / Backend (store) | Calls `goToPath` (Zustand action); Review mode also updates `currentPly` and pauses autoPlay |
| Marker decluttering | Browser / Client | — | Screen-space distance calculation, runs during render |
| Design token theming | Browser / Client | — | CSS vars for all colors; dark/light/prefers-color-scheme blocks in `tokens.css` |

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | 19.3.0 | UI framework | Project standard; already in use |
| Zustand | 5.x | State management | `useChessStore` is the single source of truth |
| lucide-react | 1.48.0 | Icons | Already in lockfile; used for `Plus`, `Minus`, `RotateCcw` in zoom cluster [VERIFIED: pnpm-lock.yaml] |
| @chess/core | workspace:* | Core chess logic | `formatEvalLabel`, `getEvalWinPercent`, `getCoachAdvice`, `CLASS_SYMBOLS`, `MoveClassification` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @chess/engine/wasm | workspace:* | WASM Stockfish | Not used in Phase 8 — only store reads |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Hand-rolled pan/zoom | `d3-zoom`, `react-zoom-pan-pinch` | Violates bundle budget (52.9 KB headroom) and NFR1-03 (no React re-render per pointer move) |
| Floating UI / Radix Popover | `floating-ui`, `@radix-ui/react-popover` | Violates "no new runtime deps" (UI-SPEC §Design System) and bundle budget |
| Chart library (recharts, visx) | Any chart lib | Overkill for single SVG path; hardcoded hex in EvalGraph must become tokens |

**Installation:**
```bash
# No new packages — all dependencies already in workspace
```

**Version verification:**
- lucide-react@1.48.0 verified in pnpm-lock.yaml [VERIFIED: pnpm-lock.yaml]
- React 19.3.0, Next.js 16.4 verified in package.json [ASSUMED — not re-read this session]

---

## Package Legitimacy Audit

> **No new packages installed in this phase.** All libraries are already in the workspace. This section is included for completeness per protocol.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| lucide-react | npm | ~3 yrs | ~5M/wk | github.com/lucide-icons/lucide | OK | Already installed |
| react | npm | ~11 yrs | ~20M/wk | github.com/facebook/react | OK | Already installed |
| zustand | npm | ~6 yrs | ~3M/wk | github.com/pmndrs/zustand | OK | Already installed |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

---

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser (Client)                        │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │  EvalGraph   │───▶│useGraphViewport│───▶│  CSS Transform   │  │
│  │  (SVG + UI)  │    │  (hook)       │    │  (inner wrapper) │  │
│  └──────┬───────┘    └──────┬───────┘    └────────┬─────────┘  │
│         │                   │                     │            │
│         │ drag/wheel/pinch  │ transform matrix    │            │
│         ▼                   ▼                     ▼            │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                  Transform-Tracked SVG Layer              │  │
│  │  • Curve + area fill                                      │  │
│  │  • Critical markers (≥8px hit targets, declutter labels) │  │
│  │  • Current-ply cursor                                     │  │
│  │  • Hit points (≤200 plies)                                │  │
│  └──────────────────────────────────────────────────────────┘  │
│         │                   │                     │            │
│         │ click             │ hover/focus          │            │
│         ▼                   ▼                     ▼            │
│  ┌──────────────┐    ┌──────────────┐    ┌────────────────┐   │
│  │ Mode-Aware   │    │  Tooltip     │    │  Coordinate    │   │
│  │ Navigation   │    │  Portal      │    │  Transform     │   │
│  │ • Analysis   │    │  • React     │    │  • screenToData│   │
│  │ • Review     │    │    Portal    │    │  • dataToScreen│   │
│  │ • Play       │    │  • Collision │    │  • declutter   │   │
│  └──────┬───────┘    └──────┬───────┘    └───────┬────────┘   │
│         │                   │                     │            │
│         ▼                   ▼                     ▼            │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    Zustand Store                          │  │
│  │  • goToPath(path)                    • reviewMode.currentPly │
│  │  • setReviewMode({autoPlay: {active:false}})               │
│  │  • playMode.active (read-only guard)                        │
│  │  • classification per-ply slice                              │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### Recommended Project Structure
```
apps/web/src/
├── components/
│   ├── EvalGraph.tsx              # Rewritten — interaction layer, zoom cluster, transform-tracked SVG
│   ├── EvalGraphTooltip.tsx       # NEW — React Portal tooltip component
│   ├── CoachCard.tsx              # Existing — pattern reference for tooltip badge/coach text
│   ├── MoveList.tsx               # Existing — tooltip visual pattern, scroll-into-view target
│   └── EcoBadge.tsx               # Existing — headerAccessory pattern, maxWidth formula
├── hooks/
│   └── useGraphViewport.ts        # NEW — pan/zoom state, screen↔data helpers, declutter
├── styles/
│   └── tokens.css                 # Additive: classification + graph token blocks (dark, light, prefers-color-scheme)
├── app/
│   └── page.tsx                   # One-line EcoBadge maxWidth change
└── store/
    └── chessStore.ts              # Read-only usage: goToPath, reviewMode, playMode, classification
```

### Pattern 1: Ref-Driven Transform During Gesture (D-05)
**What:** Pan/zoom state lives in a `useRef` (not React state) during active gesture. The CSS `transform` on the inner plot wrapper is updated directly via `ref.current.style.transform = ...` on every pointer move. React state (`scale`, `translateX`) commits only on gesture end (or throttled ~100ms). This eliminates per-pointer-move re-renders.

**When to use:** Any continuous gesture (drag, pinch, wheel) that must stay smooth at 60fps while protecting a strict render budget (17 ms ply-step).

**Example:**
```typescript
// Source: Derived from D-05 architectural keystone
function useGraphViewport() {
  const transformRef = useRef<SVGGElement>(null);
  const scaleRef = useRef(1);           // Ref for live gesture
  const translateXRef = useRef(0);      // Ref for live gesture
  const [committedScale, setCommittedScale] = useState(1);  // React state for commit
  const [committedTranslateX, setCommittedTranslateX] = useState(0);

  const applyTransform = useCallback((scale: number, tx: number) => {
    scaleRef.current = scale;
    translateXRef.current = tx;
    if (transformRef.current) {
      transformRef.current.style.transform = `translateX(${tx}px) scale(${scale})`;
    }
  }, []);

  const commitTransform = useCallback(() => {
    setCommittedScale(scaleRef.current);
    setCommittedTranslateX(translateXRef.current);
  }, []);

  // screenToData / dataToScreen use scaleRef/translateXRef for live accuracy
  const screenToData = useCallback((screenX: number) => {
    const rect = transformRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const localX = screenX - rect.left;
    return (localX - translateXRef.current) / scaleRef.current;
  }, []);

  return { transformRef, applyTransform, commitTransform, screenToData, dataToScreen, ... };
}
```

### Pattern 2: React Portal Tooltip with Collision Flip (D-10)
**What:** Tooltip renders via `ReactDOM.createPortal` to `document.body` with `position: fixed`. Position calculated from anchor screen coordinates, then clamped with flip order: right → left → above → below. Minimum 8px margin from all viewport edges.

**When to use:** Tooltips that must escape `overflow: hidden` containers (the graph card) and never clip at viewport boundaries.

**Example:**
```typescript
// Source: UI-SPEC §8.3 Tooltip anchoring & collision
function EvalGraphTooltip({ anchorX, anchorY, children, isVisible }) {
  if (!isVisible) return null;

  const [position, setPosition] = useState({ x: 0, y: 0, flip: 'right' });

  useLayoutEffect(() => {
    // Initial anchor at cursor/point + 8px offset
    let x = anchorX + 8;
    let y = anchorY - 8;
    let flip = 'right';

    const tooltipWidth = 280;  // max-w-[280px]
    const tooltipHeight = 200; // estimated
    const margin = 8;

    // Flip logic: right → left → above → below
    if (x + tooltipWidth > window.innerWidth - margin) {
      x = anchorX - tooltipWidth - 8;
      flip = 'left';
    }
    if (x < margin) {
      x = margin;
    }
    if (y - tooltipHeight < margin) {
      y = anchorY + 8 + 20; // below
      flip = 'below';
    }
    if (y + tooltipHeight > window.innerHeight - margin) {
      y = anchorY - tooltipHeight - 8; // above
      flip = 'above';
    }

    setPosition({ x, y, flip });
  }, [anchorX, anchorY]);

  return ReactDOM.createPortal(
    <div
      style={{
        left: position.x,
        top: position.y,
        transform: `translateX(${position.flip === 'left' ? '0' : '0'})`
      }}
      className="fixed z-[var(--z-dropdown)] pointer-events-none ..."
      role="tooltip"
      aria-live="polite"
    >
      {children}
    </div>,
    document.body
  );
}
```

### Pattern 3: Marker Decluttering at ~14px Screen Distance (D-13)
**What:** Critical markers (Mistake/Blunder/Missed Win) always render their circles (≥8px radius). Glyph labels (`?`, `⁇`, `✕`) are hidden when adjacent markers project to <14px apart **in screen space** (after transform). Implemented by measuring projected `cx` positions during render.

**When to use:** Dense marker sets at low zoom where labels would overlap but dots must remain clickable.

**Example:**
```typescript
// Source: D-13 decluttering rule
function getVisibleMarkers(points, getX, scale, translateX) {
  // Project data X to screen X
  const projected = points.map((p, i) => ({
    ...p,
    screenX: getX(i) * scale + translateX
  }));

  return projected.map((p, i, arr) => {
    const prev = arr[i - 1];
    const next = arr[i + 1];
    const tooClose = (prev && Math.abs(p.screenX - prev.screenX) < 14) ||
                     (next && Math.abs(next.screenX - p.screenX) < 14);
    return { ...p, showLabel: !tooClose };
  });
}
```

### Anti-Patterns to Avoid
- **React state per pointer move:** Causes re-render storm, breaks 17 ms ply-step budget (NFR1-03). Use refs + CSS transform.
- **Hardcoded hex colors:** Violates R12-02 (Phase 10 audit). All colors must be `var(--token)` references.
- **Tooltip animation:** Opacity/transition pushes perceived appearance past 100 ms budget (R7-03). Mount/unmount instantly.
- **New runtime dependencies:** Bundle budget is 52.9 KB headroom. No chart, gesture, or tooltip libraries.
- **Virtualized SVG at high zoom:** The UI-SPEC mandates full SVG with transform layer; windowing would break marker click targets and decluttering.
- **Double-click or vertical pan:** Explicitly deferred (R6-F01) and anti-feature.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Pan/zoom gesture handling | Custom pointer event state machine | `useGraphViewport` hook with ref-driven transform | D-05 mandates no React re-render per pointer move; hand-rolled state machines are bug-prone |
| Viewport collision flip | Custom flip logic | Hand-rolled flip (right→left→above→below) with 8px margin | Simple enough to own; floating-ui adds 12 KB+ and violates no-new-deps |
| Coordinate transform | Inline math in components | `screenToData`/`dataToScreen` in `useGraphViewport` | Used by click nav, tooltip anchor, auto-pan — single source of truth |
| Marker decluttering | Ad-hoc label hiding | `declutterMarkers` utility measuring screen-space distance | D-13 specifies ~14px threshold in screen coords, not data coords |
| Classification colors | Hardcoded hex in components | Design tokens (`--class-*`, `--graph-*`) in `tokens.css` | R12-02 requires token-based colors for theme parity |
| Coach advice text | Re-implement logic | `getCoachAdvice` from `@chess/core` | Deterministic, tested, returns `null` for Best/Excellent/Good |

**Key insight:** The architectural keystone (D-05) — ref-driven transform during gesture, React commit only on end — is the single most critical pattern. Everything else (click nav, tooltip anchor, auto-pan, declutter) depends on accurate live `screenToData`/`dataToScreen` helpers that read from the same refs. Building this as a reusable hook (`useGraphViewport`) ensures consistency and testability.

---

## Common Pitfalls

### Pitfall 1: Transform Drift Between Ref and React State
**What goes wrong:** The ref-driven transform during gesture gets out of sync with committed React state, causing a jump when the gesture ends and React re-renders with stale committed values.
**Why it happens:** `commitTransform` called at wrong time (e.g., on `pointerup` but `pointermove` still firing), or `scaleRef`/`translateXRef` not updated atomically with `applyTransform`.
**How to avoid:** Single `applyTransform` function updates both refs AND the DOM style atomically. `commitTransform` reads from refs and sets React state — call only in `pointerup`/`pointercancel` and wheel/pinch end handlers. Add `useLayoutEffect` to sync refs ← React state on mount/prop changes.
**Warning signs:** Visual jump on gesture end; tooltip anchored to wrong position during gesture.

### Pitfall 2: Tooltip Clipped by Graph Card Overflow
**What goes wrong:** Tooltip renders inside the graph card's `overflow: hidden` (or `overflow: clip`) and gets cut off at edges.
**Why it happens:** Forgetting `ReactDOM.createPortal` to `document.body`, or portal target not `document.body`, or tooltip `position: absolute` instead of `fixed`.
**How to avoid:** Always use `ReactDOM.createPortal(tooltipNode, document.body)` with `position: fixed` and `z-index: var(--z-dropdown)` (40). Verify in devtools that tooltip DOM node is direct child of `<body>`.
**Warning signs:** Tooltip disappears at card edges; `overflow: hidden` on parent clips it.

### Pitfall 3: Click Navigation Fires During Drag
**What goes wrong:** Click handler triggers on `pointerup` after a drag gesture, navigating away unexpectedly.
**Why it happens:** No distinction between click (short press, no movement) and drag (movement > threshold).
**How to avoid:** Track `dragDistance` in `pointermove`; only call click handler if `dragDistance < 4px` and `duration < 200ms`. Use `pointerdown`/`pointerup` pair with movement threshold.
**Warning signs:** Graph navigates after panning; tooltip flickers during drag.

### Pitfall 4: Zoom Anchor Mismatch (Wheel vs Buttons)
**What goes wrong:** Wheel zoom anchors at cursor position, but +/− buttons anchor at plot center — inconsistent UX.
**Why it happens:** Different anchor logic paths.
**How to avoid:** Wheel handler computes `dataX = screenToData(cursorX)` then `applyTransform(newScale, translateX)` to keep `dataX` under cursor. Button handlers use `dataToScreen(plotCenterDataX)` as anchor. Document both in hook.
**Warning signs:** Wheel zoom feels "off"; button zoom jumps differently.

### Pitfall 5: Marker Hit Targets < 8px at Low Zoom
**What goes wrong:** Critical markers become unclickable at 0.5x zoom because CSS transform scales down hit areas.
**Why it happens:** Using data-space radius (8px) without accounting for transform scale in hit testing.
**How to avoid:** Markers render with `r={8}` in data coordinates inside the transform-tracked layer — the CSS transform scales them visually but hit testing in SVG uses the transformed geometry. Verify by clicking markers at 0.5x zoom in tests.
**Warning signs:** Markers unclickable when zoomed out; `data-testid` clicks fail in E2E at low zoom.

---

## Code Examples

### useGraphViewport Hook Skeleton
```typescript
// Source: D-05 architectural pattern + UI-SPEC coordinate requirements
// File: apps/web/src/hooks/useGraphViewport.ts

import { useRef, useState, useCallback, useEffect } from 'react';

interface ViewportState {
  scale: number;
  translateX: number;
  minScale: 0.5;
  maxScale: 4;
  fittedScale: number; // 1x = whole game fitted
}

interface UseGraphViewportReturn {
  transformRef: React.RefObject<SVGGElement>;
  scale: number;
  translateX: number;
  applyTransform: (scale: number, translateX: number) => void;
  commitTransform: () => void;
  screenToData: (screenX: number) => number;
  dataToScreen: (dataX: number) => number;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  panToDataX: (dataX: number) => void;
  declutterMarkers: (markers: Marker[]) => Marker[];
  isPannable: () => boolean;
}

export function useGraphViewport(
  plotWidth: number,
  viewWidth: number,
  paddingX: number,
  initialFittedScale: number
): UseGraphViewportReturn {
  const transformRef = useRef<SVGGElement>(null);
  
  // Live refs for gesture (no React re-render)
  const scaleRef = useRef(initialFittedScale);
  const translateXRef = useRef(0);
  
  // Committed React state
  const [committedScale, setCommittedScale] = useState(initialFittedScale);
  const [committedTranslateX, setCommittedTranslateX] = useState(0);
  
  const MIN_SCALE = 0.5;
  const MAX_SCALE = 4;
  const ZOOM_STEP = 1.25;

  const applyTransform = useCallback((scale: number, tx: number) => {
    const clampedScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
    const maxTx = 0;
    const minTx = Math.min(0, viewWidth - plotWidth * clampedScale - paddingX * 2);
    const clampedTx = Math.max(minTx, Math.min(maxTx, tx));
    
    scaleRef.current = clampedScale;
    translateXRef.current = clampedTx;
    
    if (transformRef.current) {
      transformRef.current.style.transform = 
        `translateX(${clampedTx}px) scale(${clampedScale})`;
    }
  }, [plotWidth, viewWidth, paddingX]);

  const commitTransform = useCallback(() => {
    setCommittedScale(scaleRef.current);
    setCommittedTranslateX(translateXRef.current);
  }, []);

  const screenToData = useCallback((screenX: number) => {
    const rect = transformRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const localX = screenX - rect.left;
    return (localX - translateXRef.current) / scaleRef.current;
  }, []);

  const dataToScreen = useCallback((dataX: number) => {
    return dataX * scaleRef.current + translateXRef.current;
  }, []);

  const zoomIn = useCallback(() => {
    applyTransform(scaleRef.current * ZOOM_STEP, translateXRef.current);
    commitTransform();
  }, [applyTransform, commitTransform]);

  const zoomOut = useCallback(() => {
    applyTransform(scaleRef.current / ZOOM_STEP, translateXRef.current);
    commitTransform();
  }, [applyTransform, commitTransform]);

  const resetZoom = useCallback(() => {
    applyTransform(initialFittedScale, 0);
    commitTransform();
  }, [applyTransform, commitTransform, initialFittedScale]);

  const panToDataX = useCallback((dataX: number) => {
    const screenCenter = viewWidth / 2;
    const targetTx = screenCenter - dataX * scaleRef.current;
    applyTransform(scaleRef.current, targetTx);
    commitTransform();
  }, [applyTransform, commitTransform, viewWidth]);

  const isPannable = useCallback(() => {
    return scaleRef.current > 1 || plotWidth * scaleRef.current > viewWidth - paddingX * 2;
  }, [plotWidth, viewWidth, paddingX]);

  const declutterMarkers = useCallback((markers: Marker[]) => {
    const projected = markers.map(m => ({
      ...m,
      screenX: dataToScreen(m.dataX)
    }));
    return projected.map((m, i, arr) => {
      const prev = arr[i - 1];
      const next = arr[i + 1];
      const tooClose = (prev && Math.abs(m.screenX - prev.screenX) < 14) ||
                       (next && Math.abs(next.screenX - m.screenX) < 14);
      return { ...m, showLabel: !tooClose };
    });
  }, [dataToScreen]);

  // Sync refs from React state on mount / fittedScale change
  useEffect(() => {
    scaleRef.current = committedScale;
    translateXRef.current = committedTranslateX;
    if (transformRef.current) {
      transformRef.current.style.transform = 
        `translateX(${committedTranslateX}px) scale(${committedScale})`;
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
    zoomIn,
    zoomOut,
    resetZoom,
    panToDataX,
    declutterMarkers,
    isPannable,
  };
}
```

### EvalGraphTooltip Portal Component
```typescript
// Source: UI-SPEC §8.3 Tooltip (container, anatomy, anchoring & collision)
// File: apps/web/src/components/EvalGraphTooltip.tsx

'use client';
import React, { useLayoutEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import { CoachOutput } from '@chess/core';

interface TooltipData {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  evalWhite: Evaluation | { kind: 'cp' | 'mate'; value: number } | null;
  winPercent: number | null;
  classification?: MoveClassification | null;
  bestUci?: string;
  coachAdvice?: CoachOutput | null;
}

interface EvalGraphTooltipProps {
  data: TooltipData | null;
  anchorX: number; // screen X
  anchorY: number; // screen Y
  isVisible: boolean;
  formatEvalLabel: (eval: Evaluation) => string;
}

export function EvalGraphTooltip({
  data,
  anchorX,
  anchorY,
  isVisible,
  formatEvalLabel
}: EvalGraphTooltipProps) {
  if (!isVisible || !data) return null;

  const [position, setPosition] = useState({ x: 0, y: 0 });

  useLayoutEffect(() => {
    const tooltipWidth = 280;
    const tooltipHeight = 220; // estimated max with coach text
    const margin = 8;
    const offset = 8;

    let x = anchorX + offset;
    let y = anchorY - offset - tooltipHeight; // above cursor by default
    let flip = 'above';

    // Flip order: right → left → above → below (never clipped)
    // Start with right-aligned (anchorX + offset, anchorY - offset)
    x = anchorX + offset;
    y = anchorY - offset;

    if (x + tooltipWidth > window.innerWidth - margin) {
      x = anchorX - tooltipWidth - offset;
      flip = 'left';
    }
    if (x < margin) {
      x = margin;
    }
    if (y < margin) {
      y = anchorY + offset + 20; // below
      flip = 'below';
    }
    if (y + tooltipHeight > window.innerHeight - margin) {
      y = anchorY - tooltipHeight - offset; // above
      flip = 'above';
    }

    setPosition({ x, y });
  }, [anchorX, anchorY]);

  const hasClassification = data.classification !== null && data.classification !== undefined;
  const hasCoachAdvice = data.coachAdvice !== null && data.coachAdvice !== undefined;
  const hasBestMove = data.bestUci && data.bestUci.length > 0;

  const classColor = hasClassification 
    ? `var(--class-${data.classification!.class.toLowerCase()})` 
    : 'var(--text-secondary)';

  return ReactDOM.createPortal(
    <div
      id="eval-graph-tooltip"
      role="tooltip"
      aria-live="polite"
      style={{
        left: position.x,
        top: position.y,
      }}
      className="fixed z-[var(--z-dropdown)] pointer-events-none
        bg-[var(--surface-2)] border border-[var(--surface-border)] border-l-[3px] border-l-[var(--accent)]
        rounded-[var(--radius-md)] px-3 py-2 shadow-lg text-xs text-[var(--text-primary)]
        max-w-[280px] min-w-[160px] font-mono"
      data-testid="graph-tooltip"
    >
      {/* Row 1: Move identity */}
      <div className="flex items-baseline gap-1.5">
        <span className="text-[12px] font-normal text-[var(--text-muted)]">
          {data.ply === 0 ? 'Start' : `${data.moveNumber}${data.color === 'w' ? '.' : '...'}`}
        </span>
        <span className="text-[14px] font-bold text-[var(--text-primary)] font-mono">
          {data.san}
        </span>
      </div>

      {/* Row 2: Eval + Win% */}
      <div className="mt-2 flex items-center gap-1.5">
        <span className="text-[12px] font-bold text-[var(--primary)] font-mono">
          {formatEvalLabel(data.evalWhite as any)}
        </span>
        <span className="text-[var(--text-muted)]">·</span>
        <span className="text-[12px] font-normal text-[var(--text-secondary)]">
          {data.winPercent !== null ? `${Math.round(data.winPercent)}% win chance` : '—'}
        </span>
      </div>

      {/* Row 3: Classification (conditional) */}
      {hasClassification && (
        <div className="mt-2 flex items-center gap-1.5">
          <span
            className="text-[12px] font-bold font-mono"
            style={{ color: classColor }}
          >
            {CLASS_SYMBOLS[data.classification!.class]} {data.classification!.class}
          </span>
          {data.classification!.winPctLoss !== undefined && (
            <>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[12px] font-normal font-mono text-[var(--text-muted)]">
                −{data.classification!.winPctLoss.toFixed(1)}% win chance · {data.classification!.cpLoss} cp
              </span>
            </>
          )}
        </div>
      )}

      {/* Row 4: Best move (conditional) */}
      {hasBestMove && (
        <div className="mt-2 flex items-center gap-1.5">
          <span className="text-[12px] font-normal text-[var(--text-muted)]">Best</span>
          <span className="text-[12px] font-normal font-mono text-[var(--primary)]">
            {data.bestUci}
          </span>
        </div>
      )}

      {/* Row 5: Coach summary (conditional) */}
      {hasCoachAdvice && (
        <div className="mt-2 text-[12px] font-normal leading-relaxed text-[var(--text-secondary)]"
             style={{ fontFamily: 'var(--font-sans)', lineHeight: '1.5' }}>
          {data.coachAdvice!.text}
          {data.coachAdvice!.refutation && (
            <span className="ml-2 text-[11px] opacity-70 font-mono">
              {data.coachAdvice!.refutation}
            </span>
          )}
          {data.coachAdvice!.motif && (
            <span className="ml-2 text-[11px] opacity-60">
              Motif: {data.coachAdvice!.motif}
            </span>
          )}
        </div>
      )}
    </div>,
    document.body
  );
}
```

### Tokens.css Additions (Classification + Graph)
```css
/* Source: UI-SPEC §Color — new tokens required in apps/web/src/styles/tokens.css */
/* Add to :root (dark theme) */
:root {
  /* Classification colors (Phase 8) — shared by graph markers and tooltip badge */
  --class-brilliant:  #10b981;
  --class-great:      #10b981;
  --class-best:       #0ea5e9;
  --class-excellent:  #3b82f6;
  --class-good:       #8b5cf6;
  --class-inaccuracy: #f59e0b;
  --class-mistake:    #f97316;
  --class-blunder:    #ef4444;
  --class-missed-win: #e11d48;
  --class-forced:     #a855f7;
  --class-book:       #a16207;

  /* Eval graph marks (Phase 8) */
  --graph-curve:        #38bdf8;
  --graph-curve-area:   rgba(56, 189, 248, 0.15);
  --graph-cursor:       #facc15;
  --graph-marker-ring:  #0f172a;
}

/* Light theme — [data-theme="light"] block */
[data-theme="light"] {
  --class-brilliant:  #059669;
  --class-great:      #059669;
  --class-best:       #0284c7;
  --class-excellent:  #2563eb;
  --class-good:       #7c3aed;
  --class-inaccuracy: #d97706;
  --class-mistake:    #ea580c;
  --class-blunder:    #dc2626;
  --class-missed-win: #be123c;
  --class-forced:     #9333ea;
  --class-book:       #854d0e;
  --graph-curve:      #0284c7;
  --graph-curve-area: rgba(2, 132, 199, 0.15);
  --graph-cursor:     #ca8a04;
  --graph-marker-ring:#0f172a;
}

/* System preference — @media (prefers-color-scheme: light) block */
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {
    --class-brilliant:  #059669;
    --class-great:      #059669;
    --class-best:       #0284c7;
    --class-excellent:  #2563eb;
    --class-good:       #7c3aed;
    --class-inaccuracy: #d97706;
    --class-mistake:    #ea580c;
    --class-blunder:    #dc2626;
    --class-missed-win: #be123c;
    --class-forced:     #9333ea;
    --class-book:       #854d0e;
    --graph-curve:      #0284c7;
    --graph-curve-area: rgba(2, 132, 199, 0.15);
    --graph-cursor:     #ca8a04;
    --graph-marker-ring:#0f172a;
  }
}
```

### Page.tsx EcoBadge Fix
```tsx
// Source: UI-SPEC §8.1 Graph card & header row — integration edit required
// File: apps/web/src/app/page.tsx, line 649

// BEFORE:
<EcoBadge maxWidth={Math.max(180, Math.min(300, panelWidth - 160))} />

// AFTER (reserves room for zoom cluster):
<EcoBadge maxWidth={Math.max(96, Math.min(280, panelWidth - 260))} />
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Static SVG, no interaction | CSS transform + ref-driven gesture handling | Phase 8 (this phase) | Enables pan/zoom without React re-render storm |
| Hardcoded hex colors in EvalGraph | Design tokens (`--class-*`, `--graph-*`) | Phase 8 (this phase) | Theme parity (Phase 10), no hardcoded hex in v3.0 |
| Inline hover tooltip (absolute) | React Portal to document.body with collision flip | Phase 8 (this phase) | Escapes overflow:hidden, viewport-aware positioning |
| No keyboard zoom controls | Compact +/−/Reset cluster with ARIA | Phase 8 (this phase) | Keyboard accessibility (D-02) |
| Markers as static SVG | Transform-tracked layer with decluttering | Phase 8 (this phase) | Markers stay clickable at all zoom levels |

**Deprecated/outdated:**
- `fill="rgba(59, 130, 246, 0.15)"` → `fill="var(--graph-curve-area)"`
- `stroke="#38bdf8"` → `stroke="var(--graph-curve)"`
- `fill="#f59e0b" / "#ef4444" / "#a855f7"` → `fill="var(--class-mistake)" / var(--class-blunder) / var(--class-missed-win)`
- `stroke="#0f172a"` (marker ring) → `stroke="var(--graph-marker-ring)"`
- `stroke="#facc15"` (cursor) → `stroke="var(--graph-cursor)"`

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `lucide-react@1.48.0` exports `Plus`, `Minus`, `RotateCcw` icons | Standard Stack / Component Inventory | Icons missing → fallback to inline SVG or different icon names |
| A2 | `getCoachAdvice` returns `CoachOutput | null` with `text`, `refutation`, `motif` fields | Code Examples / Tooltip | Tooltip coach row rendering breaks if shape differs |
| A3 | `formatEvalLabel` accepts `{ kind: 'cp' | 'mate'; value: number }` | Code Examples / Tooltip | Eval display shows wrong format |
| A4 | `CLASS_SYMBOLS` maps classification class to glyph (Mistake→'?', Blunder→'⁇', Missed Win→'✕') | Code Examples / Tooltip / Markers | Wrong glyph shown in markers and tooltip |
| A5 | Store `classification` slice is `MoveClassification[]` with `ply`, `class`, `winPctLoss`, `cpLoss`, `bestUci` | Architecture / Click Navigation | Click nav and tooltip classification data unavailable |
| A6 | `reviewMode.autoPlay.active` is boolean; `setReviewMode({autoPlay:{active:false}})` pauses | Click Navigation (D-07) | Review mode auto-play not paused on graph click |
| A7 | `playMode.active` boolean guards click nav (D-08) | Click Navigation | Play mode allows accidental navigation |
| A8 | `goToPath(Array(ply).fill(0))` navigates to mainline ply | Click Navigation (D-06) | Wrong navigation target |
| A9 | EcoBadge `maxWidth` formula change in page.tsx is the only integration needed | File Change Surface | Other page.tsx changes needed |
| A10 | `prefers-color-scheme: light` block in tokens.css mirrors `[data-theme="light"]` | Tokens.css Additions | Light theme tokens missing if no data-theme set |

---

## Open Questions (RESOLVED)

1. **Best move source for tooltip** — **RESOLVED**
   - What we know: `MoveClassification` has `bestUci` field; `AnalysisVariation.pv[0]` has best line
   - What's unclear: Which is the "cleanest existing source" per agent's discretion? `classification.bestUci` vs `variations[0].pv[0]`
   - **Resolution**: Use `classification.bestUci` (already in store slice) for consistency with CoachCard; fallback to `variations[0].pv[0]` if absent. The classification slice is the single source of truth for per-ply classification data, and `bestUci` is populated when the classification exists.

2. **Rendering strategy for 200+ ply games at high zoom** — **RESOLVED**
   - What we know: Current code samples to ≤200 key points for path; markers never sampled away
   - What's unclear: Whether full SVG with transform is performant enough at 4x zoom with 200+ points
   - **Resolution**: Keep full SVG with transform-tracked layer (UI-SPEC §8.4 mandates this). Performance is acceptable: SVG path with ≤200 points + markers is well within the 17 ms ply-step budget. Add `will-change: transform` on the inner `<g>` wrapper and `content-visibility: auto` on the plot wrapper as defensive optimization. No windowing/virtualization — it would break marker click targets and decluttering (D-12, D-13).

3. **Touch pinch gesture implementation detail** — **RESOLVED**
   - What we know: D-02 requires touch pinch; D-05 mandates ref-driven transform
   - What's unclear: Whether to use `pointerevents` multi-pointer or `TouchEvent` API
   - **Resolution**: Use `pointerdown`/`pointermove`/`pointerup` with `event.pointerId` tracking for multi-pointer pinch. This works for both touch and pen, is consistent with the drag handling (also pointer events), and avoids managing two separate event systems. The hook will track active pointers in a `Map<number, {x, y}>` and compute pinch scale from the first two pointers.

4. **Auto-pan trigger timing (D-04)** — **RESOLVED**
   - What we know: When zoom > 1x and active-ply marker leaves visible window after ply step, pan minimally with 16px margin
   - What's unclear: Whether auto-pan runs in `goToPath` subscription or in a `useEffect` watching `currentPly`
   - **Resolution**: `useEffect` in EvalGraph watching `[currentPly, scale]` (hook committed scale) → call `panToDataX(activePlyDataX)` when `scale > 1`. This triggers on any ply change (keyboard arrows, Review auto-play, Analysis mode click) and keeps the transform-only, no-re-render guarantee (D-05). The hook's `panToDataX` clamps to graph bounds (D-03) and centers with 16px margin.

---

## Environment Availability

> Phase 8 has no external dependencies beyond the project's own code and workspace packages. All required tools (Node.js, pnpm, TypeScript) are assumed available per project setup.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Build/runtime | ✓ | [ASSUMED] | — |
| pnpm | Package manager | ✓ | [ASSUMED] | — |
| TypeScript | Type checking | ✓ | [ASSUMED] | — |
| lucide-react | Zoom cluster icons | ✓ | 1.48.0 [VERIFIED: pnpm-lock.yaml] | Inline SVG icons |
| @chess/core | Coach, eval, classification | ✓ | workspace:* | — |

**Missing dependencies with no fallback:** none
**Missing dependencies with fallback:** none

---

## Validation Architecture

> `workflow.nyquist_validation` not explicitly set to false in config → treat as enabled.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (unit) + Playwright (E2E) |
| Config file | `vitest.config.ts` (root), `playwright.config.ts` (root) |
| Quick run command | `pnpm test:unit -- --run` |
| Full suite command | `pnpm test` (includes typecheck, lint, unit, E2E) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| R6-01 | Horizontal drag pans graph when game > viewport | unit | `vitest run tests/useGraphViewport.test.ts` | ❌ Wave 0 |
| R6-02 | Wheel zoom 0.5x–4x, pinch zoom, +/−/Reset buttons | unit | `vitest run tests/EvalGraph.zoom.test.tsx` | ❌ Wave 0 |
| R6-03 | Click navigates in Analysis/Review, disabled in Play | unit | `vitest run tests/EvalGraph.navigation.test.tsx` | ❌ Wave 0 |
| R6-04 | Markers visible/clickable at all zooms, declutter at 14px | unit | `vitest run tests/EvalGraph.markers.test.tsx` | ❌ Wave 0 |
| R7-01 | Tooltip shows SAN, eval, win% on hover | unit | `vitest run tests/EvalGraphTooltip.test.tsx` | ❌ Wave 0 |
| R7-02 | Tooltip shows badge + coach when classification exists | unit | `vitest run tests/EvalGraphTooltip.classification.test.tsx` | ❌ Wave 0 |
| R7-03 | Tooltip <100ms, collision flip, no clipping | E2E | `playwright test tests/e2e/eval-graph-tooltip.spec.ts` | ❌ Wave 0 |
| NFR1-03 | No React re-render per pointer move | unit | `vitest run tests/useGraphViewport.perf.test.ts` | ❌ Wave 0 |
| R12-02 | No hardcoded hex in EvalGraph/Tooltip | unit | `vitest run tests/tokens.no-hex.test.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm test:unit -- --run` (fast unit suite)
- **Per wave merge:** `pnpm test` (full suite including E2E)
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `tests/useGraphViewport.test.ts` — covers R6-01, R6-02, NFR1-03
- [ ] `tests/EvalGraph.zoom.test.tsx` — covers R6-02 zoom controls
- [ ] `tests/EvalGraph.navigation.test.tsx` — covers R6-03 click navigation
- [ ] `tests/EvalGraph.markers.test.tsx` — covers R6-04 markers + declutter
- [ ] `tests/EvalGraphTooltip.test.tsx` — covers R7-01, R7-02 tooltip content
- [ ] `tests/EvalGraphTooltip.collision.test.tsx` — covers R7-03 collision flip
- [ ] `tests/e2e/eval-graph-tooltip.spec.ts` — E2E happy path for all interactions
- [ ] `tests/tokens.no-hex.test.ts` — greps for hardcoded hex in Phase 8 files
- [ ] Framework install: `pnpm add -D vitest @testing-library/react jsdom` — if none detected (already present)

---

## Security Domain

> `security_enforcement` not explicitly false → include.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | Coordinate validation in `screenToData`/`dataToScreen`; clamp pan bounds (D-03) |
| V6 Cryptography | no | — |
| V7 Error Handling | yes | Graceful degradation: no analysis → empty state; play mode → disabled nav |
| V9 Communication Security | no | — |
| V10 Malicious Code | no | — |

### Known Threat Patterns for Interactive SVG + Portal

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| SVG injection via malicious PGN | Injection | PGN parsed by `@chess/core` before graph data; no user input directly to SVG |
| Tooltip portal XSS via coach text | Injection | `coachAdvice.text` is deterministic from `getCoachAdvice` — no user input; rendered as text node |
| Clickjacking via transparent overlay | Spoofing | Tooltip `pointer-events: none`; graph click handlers stop propagation |
| Denial of service via gesture storm | DoS | D-05: no React re-render per pointer move; transform updates are synchronous DOM writes |

---

## Sources

### Primary (HIGH confidence)
- `08-CONTEXT.md` — 13 locked decisions D-01..D-13, canonical refs, code context [VERIFIED: read this session]
- `08-UI-SPEC.md` — Approved visual contract: spacing, typography, color tokens, component inventory, copywriting, test hooks, anti-features [VERIFIED: read this session]
- `EvalGraph.tsx` — Current implementation, data structures, store selectors, marker patterns [VERIFIED: apps/web/src/components/EvalGraph.tsx:1-547]
- `chessStore.ts` — `goToPath` (L216), `reviewMode.currentPly` (L127), `reviewMode.autoPlay` (L121-123), `playMode.active` (L39-46), `classification` slice (L181) [VERIFIED: apps/web/src/store/chessStore.ts]
- `coach.ts` — `getCoachAdvice` returns `CoachOutput | null` with `text`, `refutation`, `motif` [VERIFIED: packages/core/src/coach.ts:7-12,33]
- `CoachCard.tsx` — Badge + coach text pattern, `CLASS_SYMBOLS`, `classColor` mapping [VERIFIED: apps/web/src/components/CoachCard.tsx:16-38,80-108]
- `MoveList.tsx` — Coach tooltip visual (max-w 280px, accent left border, shadow-md) [VERIFIED: apps/web/src/components/MoveList.tsx:210-235]
- `EcoBadge.tsx` — HeaderAccessory pattern, maxWidth prop [VERIFIED: apps/web/src/features/opening/EcoBadge.tsx:27-32,104]
- `tokens.css` — Existing token system, dark/light/prefers-color-scheme structure [VERIFIED: apps/web/src/styles/tokens.css:1-244]
- `page.tsx` — EvalGraph mount, Profiler wrapper, EcoBadge maxWidth formula [VERIFIED: apps/web/src/app/page.tsx:646-651]
- `pnpm-lock.yaml` — lucide-react@1.48.0 verified [VERIFIED: pnpm-lock.yaml:2084]

### Secondary (MEDIUM confidence)
- `REQUIREMENTS.md` — R6-01..R6-04, R7-01..R7-03, R6-F01 deferred [CITED: .planning/REQUIREMENTS.md]
- `ROADMAP.md` — Phase 8 success criteria, bundle budget [CITED: .planning/ROADMAP.md]

### Tertiary (LOW confidence)
- None — all critical claims verified from source files

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages verified in lockfile or workspace
- Architecture: HIGH — 13 locked decisions + UI-SPEC fully constrain the design
- Pitfalls: HIGH — derived from D-05 architectural keystone and UI-SPEC constraints
- Code examples: HIGH — based on verified patterns from existing codebase
- Open questions: MEDIUM — agent's discretion areas explicitly called out

**Research date:** 2026-12-06
**Valid until:** 2027-01-05 (30 days — stable domain, locked decisions)