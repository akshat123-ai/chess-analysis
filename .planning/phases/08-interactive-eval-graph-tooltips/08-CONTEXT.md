# Phase 8: Interactive Eval Graph + Tooltips - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase turns the existing static SVG `EvalGraph` (right side-panel column) into an interactive widget:

- **Pan** — horizontal drag when the game is longer than the visible viewport (R6-01)
- **Zoom** — mouse wheel (0.5x–4x) and touch pinch, plus compact keyboard-accessible `+/−/Reset` controls (R6-02)
- **Click-to-navigate** — clicking a point jumps the board and panels to that ply in analysis AND review modes (R6-03)
- **Rich tooltip** — hovering a point shows move SAN, White-perspective eval (cp/mate), win%, classification badge + coach summary within 100 ms, collision-aware near viewport edges (R7-01, R7-02, R7-03)
- **Marker resilience** — critical-moment markers from v2.0 review data stay visible and clickable through all pan/zoom states (R6-04)

All changes are isolated to `EvalGraph.tsx` + a new tooltip portal component + a viewport/interaction layer. Phase 9 (premoves) depends on this phase's "graph interaction layer" being clean and reusable.

Requirements covered: R6-01, R6-02, R6-03, R6-04, R7-01, R7-02, R7-03.

**Explicitly deferred (REQUIREMENTS.md R6-F01):** double-click fit-to-game zoom reset and vertical eval-range pan. **Anti-feature:** auto-zoom on load must NOT happen.
</domain>

<decisions>
## Implementation Decisions

### Viewport & Default Scale
- **D-01:** Graph loads at **1x = whole game fitted** in the viewport; no auto-zoom on load (this mirrors the R6-F01 anti-feature). The fitted scale is the 1x baseline; zoom levels are relative to it.
- **D-02:** Zoom is clamped to **0.5x–4x** and reachable via mouse wheel, touch pinch, AND a compact **keyboard-accessible `+/−/Reset` control cluster** on the graph. (Reset here is a button — the deferred double-click reset gesture stays out of scope.)
- **D-03:** Horizontal pan is **strictly clamped to graph bounds** — the curve can never be panned off-screen. When the whole curve fits at the current zoom, panning is a no-op.
- **D-04:** When zoomed in (> 1x), stepping plies via keyboard navigation or Review controls **auto-pans minimally** so the active-ply marker stays visible.
- **D-05:** Pan/zoom is driven by a **CSS transform on an inner plot wrapper**, with the transform ref-updated during drag/pinch — no per-pointer-move React re-render storm. This protects the 17 ms ply-step render budget. React state commits only on gesture end (or throttled), never per pointer move.

### Click-to-Navigate Across Modes
- **D-06:** **Analysis mode:** graph click calls `goToPath` (store action, `chessStore.ts` L216) to jump to that mainline ply, then scrolls `MoveList` so the move stays visible (`scrollIntoView({ block: 'nearest' })`).
- **D-07:** **Review mode:** graph click updates BOTH `goToPath` AND `reviewMode.currentPly` (`ReviewModeState.currentPly`, `chessStore.ts` L127), and **pauses `reviewMode.autoPlay`** (`reviewMode.autoPlay.active → false` via `setReviewMode`) if autoplay is running.
- **D-08:** **Play mode (`playMode.active === true`):** graph click navigation is **disabled** while a game vs Stockfish is active — no accidental mid-game jumps.

### Tooltip Trigger & Touch
- **D-09:** Tooltip triggers on **pointer hover** (desktop, appears < 100 ms), **keyboard focus** seeking through graph points, and **tap/scrub on touch** (`pointerdown` / long-press on touch devices), dismissed on tap-away or `Escape`.
- **D-10:** Tooltip renders via **React Portal to `document.body`** with viewport-collision clamping — flips left/right/above/below so it is never clipped at screen or card edges.
- **D-11:** Tooltip always shows **move SAN**, **White-perspective eval (cp/mate)**, and **Win%**. Conditionally shows **classification badge + glyph**, **best line/move**, and the deterministic **`coach.ts` summary** — only when classification data exists for that ply (mirrors R7-02 "when classification data exists").

### Marker Density at Low Zoom
- **D-12:** Critical-moment markers live **inside the transform-tracked SVG layer** with **≥ 8 px hit targets** so they remain clickable at all zoom levels (0.5x–4x).
- **D-13:** At low zoom / dense 100+ ply games, colored dots stay **visible and clickable** while overlapping **glyph labels are hidden** when adjacent markers are closer than **~14 px** apart (decluttering hides labels, never dots).

### the agent's Discretion
- Exact "1x" semantic (fit-to-game scale factor vs fixed px-per-ply baseline) — any implementation is acceptable as long as the default view shows the whole game and no auto-zoom occurs on load.
- Internal decomposition (e.g., `useGraphViewport` hook, tooltip component name, declutter utility, pointer-event handling details).
- Where the "best line/move" tooltip field is sourced from (existing variations/PV data in the store) — agent picks the cleanest existing source.
- Rendering strategy for very long games at high zoom (full SVG vs windowed/virtualized plies) as long as the 17 ms ply-step budget holds.
- ARIA roles/labels for the new controls (basic keyboard operability is required now; the full WCAG audit is Phase 10).
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning Artifacts
- `.planning/ROADMAP.md` §Phase 8 — goal, success criteria, "isolated to EvalGraph.tsx + tooltip portal" boundary
- `.planning/REQUIREMENTS.md` — R6-01..R6-04, R7-01..R7-03 (in scope); R6-F01 (deferred: double-click fit-to-game reset, vertical eval-range pan; anti-feature: auto-zoom on load)

### Prior Phase Context (patterns to coexist with)
- `.planning/phases/06-game-review-mode-sharing-track-b-polish/06-CONTEXT.md` — Review Mode navigation contract (`m`/`]`/`[`/`Shift+M`/arrows, Space auto-play, auto-pause rules) that graph clicks must integrate with
- `.planning/phases/07-lichess-opening-explorer/07-CONTEXT.md` — design-token discipline, debounce/AbortController precedent, bundle-budget process
- `.planning/phases/02-engine-power-interactive-ui/02-CONTEXT.md` — classification system origin (MoveClassification, CLASS_SYMBOLS, win% mapping)

### Code (verified 2026-12-05)
- `apps/web/src/components/EvalGraph.tsx` — the component being upgraded; already has `criticalMarkers` with `data-testid="graph-marker-ply-{ply}"` + onClick, `data-testid="current-ply-marker"`, primitive hover display, `EvalGraphDataPoint`/`EvalGraphProps`, `headerAccessory` slot
- `apps/web/src/store/chessStore.ts` — `goToPath` (L216), `ReviewModeState.currentPly` (L127), `reviewMode.autoPlay` (L574), `setReviewMode` (L576), `playMode.active` (L151), `classification` per-ply store slice (L234 usage)
- `packages/core/src/coach.ts` — `getCoachAdvice` (deterministic, returns null for Best/Excellent/Good), `CoachOutput`
- `apps/web/src/components/MoveList.tsx` — scroll-into-view target for D-06
- `apps/web/src/components/CoachCard.tsx`, `apps/web/src/components/SummaryPanel.tsx` — existing classification-badge + coach-summary rendering patterns to mirror in the tooltip
- `apps/web/src/app/page.tsx` — EvalGraph mount point (right column, `eval-graph-wrapper`, React `Profiler` wrapper — keep the Profiler)
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `EvalGraph.tsx` SVG graph: `EvalGraphDataPoint` already carries `ply`, `winPercent`, `evaluation`, `classification`; `criticalMarkers` useMemo already extracts blunder/mistake/missed-win points with `data-testid` hooks for tests
- `@chess/core` helpers: `formatEvalLabel`, `getEvalWinPercent`, `CLASS_SYMBOLS`, `MoveClassification`, `getCoachAdvice`
- `findPositionEvaluation` (store helper) — eval lookup per position, already normalized via `toEvaluation()` in EvalGraph
- Existing marker `onClick` handlers — navigation wiring partially exists; needs the mode-aware routing (D-06/D-07/D-08)
- EcoBadge via `headerAccessory` — pattern for slotting compact controls (the `+/−/Reset` cluster can use the same header row)

### Established Patterns
- Zustand selector subscriptions (`useChessStore(s => ...)`) — keep selectors fine-grained to avoid re-renders
- React `Profiler` around EvalGraph in `page.tsx` with `__renderedEvalGraph` counter — render-budget test hooks depend on this; preserve
- `data-testid` conventions (`graph-marker-ply-{ply}`, `current-ply-marker`) — new controls/tooltip should follow the same testability convention
- Design tokens via CSS vars (no hardcoded hex) — tooltip and controls must use tokens for theme parity (Phase 10 audits this)
- Bundle budget: first-load JS 542.75 KB / 595.79 KB (52.9 KB headroom) — hand-rolled pan/zoom math, no new interaction libraries

### Integration Points
- `page.tsx` renders `<EvalGraph headerAccessory={...} />` inside `.eval-graph-wrapper` in the side-panels section — interaction layer wraps this mount, not the page
- Store actions `goToPath` / `setReviewMode` are the only mutation points needed; no new store slices required for navigation
- MoveList scroll sync: after `goToPath`, scroll the active move row into view (`block: 'nearest'`)
- Review Mode auto-pause: Phase 6 established "auto-pause on board move" — graph clicks join that same pause pathway (`reviewMode.autoPlay.active = false`)
</code_context>

<specifics>
## Specific Ideas

- User framing (verbatim intent): "ref-updated during drag/pinch — no per-pointer-move React re-render storm" — the transform-during-gesture / commit-on-end pattern is the architectural keystone of this phase.
- Concrete numbers chosen by user: **0.5x–4x** zoom clamp, **≥ 8 px** marker hit targets, **~14 px** adjacent-marker declutter threshold, **< 100 ms** tooltip appearance.
- Tooltip content mirrors CoachCard/SummaryPanel conventions (badge + glyph + deterministic coach text) so visual language stays consistent.
- Keyboard-accessible `+/−/Reset` cluster is a user requirement, not a nice-to-have — wheel/pinch alone is insufficient.
</specifics>

<deferred>
## Deferred Ideas

- **Double-click fit-to-game zoom reset** — already deferred as R6-F01 in REQUIREMENTS.md; the new `+/−/Reset` button cluster (D-02) covers the reset need in the meantime.
- **Vertical eval-range pan** — deferred as R6-F01; Phase 8 is horizontal-only pan.
- **Auto-zoom on load** — explicitly an anti-feature per R6-F01; never do this.

### Reviewed Todos (not folded)
None — no pending todos matched this phase.

</deferred>

---

*Phase: 8-Interactive Eval Graph + Tooltips*
*Context gathered: 2026-12-05*
