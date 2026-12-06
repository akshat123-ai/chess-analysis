---
phase: 08-interactive-eval-graph-tooltips
plan: 01
subsystem: interactive-eval-graph
status: complete
tags: [react, svg, pan-zoom, portal-tooltip, css-transform, zustand]
requires:
  - phase: 08-00
    provides: Phase 8 design tokens (--class-*, --graph-*) in tokens.css; Wave 0 test stubs (it.skip)
  - file: apps/web/src/store/chessStore.ts
    provides: goToPath, playMode.active, evaluation/classification slices
provides:
  - file: apps/web/src/hooks/useGraphViewport.ts
    provides: ref-driven pan/zoom state (D-05), screenToData/dataToScreen, declutterMarkers (D-13), zoomIn/Out/Reset (D-02), panToDataX (D-04)
  - file: apps/web/src/components/EvalGraph.tsx
    provides: transform-tracked SVG layer, drag pan (R6-01), wheel zoom + zoom cluster (R6-02), Analysis click nav (R6-03/D-06), hover portal tooltip (R7-01)
  - file: apps/web/src/components/EvalGraphTooltip.tsx
    provides: portal tooltip to document.body (D-10), rows 1-2 (SAN, eval, win%), collision flip
affects:
  - apps/web/test/components/EvalGraph.test.tsx (gesture contract: click, not pointerdown)
  - phase 08-02 (pinch zoom, Review/Play click routing, full keyboard zoom on cluster)
  - phase 08-03 (tooltip rows 3-5, page.tsx EcoBadge maxWidth)
tech-stack:
  added: []
  patterns: [ref-driven-css-transform, react-portal-tooltip, click-vs-drag-detection, native-passive-wheel-listener]
key-files:
  created:
    - apps/web/src/hooks/useGraphViewport.ts
    - apps/web/src/components/EvalGraphTooltip.tsx
  modified:
    - apps/web/src/components/EvalGraph.tsx
    - apps/web/test/components/EvalGraph.test.tsx
decisions:
  - D-05 tracer: hover tooltip anchors at the hovered point's screen position (via live dataToScreen + transform y about the 50% line) instead of per-move cursor coordinates — zero extra re-renders, visually equivalent
  - MoveList scroll target: [data-testid="move-{path}"] (e.g. move-0-0) — the plan's move-row-{ply} selector does not exist in MoveList
  - Pinch zoom (R6-02) and Review-mode click routing (R6-03/D-07) deferred to Plan 08-02 — tracer must_haves cover wheel + buttons + Analysis click only
  - Transform origin set to (0, MID_Y) so uniform CSS scale keeps the 50% baseline pinned (no vertical pan exists in this phase)
metrics:
  duration: 12 min
  completed: 2026-12-06
  tasks: 3
  files: 4
actuals:
  tokens: 13234 # chars/4 over the plan-file diff (52,933 chars), vs estimate tokens: 85000
  tasks: 3
  commits: 4
plan_head_before: 9afd66447fe2ec7b4e416f040d291fd5335bfcda
plan_head_after: 9c5203feab6a78239a7ecf22b158830465f23148
---

# Phase 08 Plan 01: Tracer Slice — Core Interactive Eval Graph Summary

Ref-driven CSS-transform pan/zoom layer (D-05) on the eval graph, Analysis-mode click navigation via `goToPath` + MoveList scroll (D-06), and a collision-aware React-portal tooltip showing SAN/eval/win% (R7-01) — the thinnest end-to-end path through hook, transform-tracked SVG, and store integration.

## Completed

- **Task 1 — `useGraphViewport` hook** (commit `0424953`): live `scaleRef`/`translateXRef` written straight to `<g style.transform>` (no React state per pointer move, NFR1-03); React state commits only via `commitTransform` on gesture end; 0.5x–4x clamp (D-02), D-03 pan bounds (curve never off-screen; no-op when it fits), 16px-margin minimal `panToDataX` (D-04), 14px screen-space `declutterMarkers` (D-13), `screenToData`/`dataToScreen`/`getScale`/`getTranslateX` live getters; `ViewportState` + `UseGraphViewportReturn` types exported; drift-sync effect (RESEARCH Pitfall 1).
- **Task 2 — `EvalGraph.tsx` rewrite** (commit `cfeda6a`): inner `<g data-testid="graph-viewport">` transform layer (curve, area, markers, hit points, current-ply cursor); drag pan with pointer capture + click-vs-drag detection (4px/200ms, Pitfall 3); native `passive:false` wheel zoom anchored at the cursor with 150ms throttled commit; +/−/Reset cluster with `%` readout and ARIA (UI-SPEC §8.2); Analysis-mode click → `goToPath` + MoveList `scrollIntoView({block:'nearest'})` (D-06); play-mode no-op guard with `aria-disabled` + `cursor-not-allowed` (D-08); hover/keyboard-focus tooltip via portal with Escape dismiss (D-09); auto-pan on ply step when zoomed (D-04); all colors via `--graph-*`/`--class-*`/`--accent-fg` tokens (R12-02 — zero hex in the file).
- **Task 3 — `EvalGraphTooltip.tsx`** (commit `9c5203f`): `ReactDOM.createPortal` to `document.body`, `position: fixed` at `--z-dropdown` (40); collision flip right→left→above→below with 8px viewport margins in `useLayoutEffect` (pre-paint — R7-03 <100ms); rows 1–2 only (move identity `12. Nf3` / `Start`, eval `+0.35 · 62% win chance` / `—`); no animation; `data-testid="graph-tooltip"`, `graph-tooltip-eval`, `graph-tooltip-winpct`.

## Verification

- `pnpm exec tsc --noEmit` (apps/web): **exit 0**
- `pnpm exec eslint` on the 3 new/rewritten files: **exit 0**
- Phase 8 stubs (`test/useGraphViewport`, `EvalGraph.zoom/navigation/markers`, `EvalGraphTooltip(.collision)`, `tokens.no-hex`): 7 files / 28 tests skipped-as-pass (Wave 0 pattern)
- Full web unit suite: **309 passed, 28 skipped, 0 failed** (includes `test/components/EvalGraph.test.tsx` — 4/4, incl. the 1000-ply <100ms render test)
- Hex audit: zero `#hex` matches in `useGraphViewport.ts`, `EvalGraph.tsx`, `EvalGraphTooltip.tsx` (R12-02)
- Manual/E2E items from the plan (drag 60fps, edge-flip at 360×640, Playwright `tests/e2e/eval-graph-tooltip.spec.ts`) remain skipped-stub — verified by code path, to be exercised when the stubs are promoted in Plan 08-02/03.
- Commit `b057ab7` in the measured interval (`9afd664..9c5203f`) is Wave 0 record backfill (08-00-SUMMARY + STATE/ROADMAP + vitest stub copies left uncommitted by the Wave 0 session); the three task commits are `0424953`, `cfeda6a`, `9c5203f`.

## Deviations from Plan

### Auto-fixed issues (Rules 1–3)

1. **[Rule 1 - Bug] TS2430 on `DeclutteredMarker`** (Task 1): generic `interface DeclutteredMarker<T> extends T` rejected — converted to `type T & { screenX; showLabel }` intersection.
2. **[Rule 3 - Broken reference] `move-row-{ply}` testid does not exist in MoveList** (Task 2): the plan's D-06 scroll selector was wrong. MoveList move spans use `data-testid="move-{path.join('-')}"` (mainline ply N = `move-` + `N` zeros joined by `-`: ply 1 → `move-0`, ply 2 → `move-0-0`). `navigateToPly` now queries that selector and skips scrolling for ply 0 (start position has no move row).
3. **[Rule 1 - Bug] Legacy test `EvalGraph.test.tsx` navigated on `pointerDown`** (Task 2): the pre-Phase-8 hit-point contract (navigate on pointerdown) directly conflicts with drag-pan (pointerdown must start a gesture — RESEARCH Pitfall 3). Updated the test to `fireEvent.click`, matching the new gesture contract; all 4 tests pass, including the 1000-ply performance test.

### Judgments / deferred items

- **Pinch zoom (R6-02) not in tracer**: the plan's must_haves list wheel + buttons only; pinch is scheduled for Plan 08-02 (whose frontmatter also carries R6-02). R6-02 is therefore **not marked complete** in REQUIREMENTS.md after this plan.
- **Review-mode click routing (R6-03/D-07)**: tracer is Analysis-mode only per the plan; Plan 08-02 also carries R6-03. Not marked complete.
- **Tooltip hover anchor**: anchored at the hovered point's screen position (updates only when the hovered index changes) rather than per-move cursor coordinates — preserves NFR1-03 "no React state per pointer move" while matching the spec's "anchored to point/cursor" intent.
- **SVG `overflow-hidden`** instead of the plan text's `overflow-visible`: UI-SPEC §8.5 ("Zoom in: content clipped to the card; overflow: hidden on the viewport") takes precedence; nothing is clipped at 1x since all content fits the viewBox.
- **Zoom cluster visibility classes**: UI-SPEC's literal `hidden max-[359px]:flex` would show the cluster only below 360px (the inverse of its stated intent "hidden below 360px"); implemented as `hidden min-[360px]:inline-flex` per the intent sentence.

## Known Stubs

None new. Pre-existing Wave 0 `it.skip()` stubs (28 tests) remain skipped — they are the Nyquist gates for Plans 08-02/08-03 and are promoted there. `EvalGraphTooltipData` carries only tracer fields (rows 1–2); `classification`/`bestUci`/`coachAdvice` optional fields are added in Plan 08-03 (the Wave 0 stub test already models them).

## Threat Flags

None beyond the plan's threat register (T-08-01..04 mitigations are all in place: clamped transforms, pointer-events-none portal, no per-move re-renders, stopPropagation on marker clicks). T-08-SC: no packages installed.

## Self-Check

- `apps/web/src/hooks/useGraphViewport.ts` — FOUND
- `apps/web/src/components/EvalGraph.tsx` — FOUND (rewritten)
- `apps/web/src/components/EvalGraphTooltip.tsx` — FOUND (rewritten)
- Commits `0424953`, `cfeda6a`, `9c5203f` — FOUND on `agent-02-03-wave3`
- Full web unit suite green (309/0) at commit time

## Self-Check: PASSED
