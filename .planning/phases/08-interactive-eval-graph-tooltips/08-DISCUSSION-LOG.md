# Phase 8: Interactive Eval Graph + Tooltips - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-05
**Phase:** 8-interactive-eval-graph-tooltips
**Areas discussed:** Viewport & default scale, Click-to-navigate across modes, Tooltip trigger & touch, Marker density at low zoom

---

## Area Selection

| Option | Description | Selected |
|--------|-------------|----------|
| Viewport & default scale | Default scale on load (no auto-zoom), auto-pan on ply step, pan bounds | ✓ |
| Click-to-navigate across modes | Store state per mode (analysis/review/play), MoveList scroll | ✓ |
| Tooltip trigger & touch | Touch trigger, conditional fields, positioning strategy | ✓ |
| Marker density at low zoom | Label hiding vs dot visibility, hit targets, layer strategy | ✓ |

**User's choice:** All 4 areas — user locked decisions for every area in a single batch response.
**Notes:** No follow-up questions needed; the batch answer was complete and internally consistent. Agent verified all referenced store APIs exist (`goToPath`, `reviewMode.currentPly`, `reviewMode.autoPlay`, `playMode.active`) before writing CONTEXT.md.

---

## Viewport & default scale

| Option | Description | Selected |
|--------|-------------|----------|
| Fit-to-game on load (1x baseline) | Whole game visible; zoom relative to fitted scale | ✓ |
| Fixed px-per-ply baseline | 1x = fixed width per ply; long games overflow and require pan | |
| Follow-current-ply viewport | Viewport tracks active ply instead of showing whole game | |

**User's choice (freeform batch):** Start at 1x (whole game fitted, no auto-zoom on load); zoom clamped 0.5x–4x via mouse wheel, touch pinch, and compact keyboard-accessible +/−/Reset controls; pan strictly clamped to graph bounds; when zoomed in (>1x), stepping plies via keyboard or Review controls auto-pans minimally to keep the active-ply marker visible; drive pan/zoom via CSS transform on an inner plot wrapper (ref-updated during drag/pinch — no per-pointer-move React re-render storm) to hold the <17 ms ply-step budget.
**Notes:** Aligns with R6-F01 anti-feature (no auto-zoom on load). Reset is a button, not the deferred double-click gesture.

---

## Click-to-navigate across modes

| Option | Description | Selected |
|--------|-------------|----------|
| Analysis: goToPath + MoveList scroll | Jump mainline ply, keep move visible (block: 'nearest') | ✓ |
| Review: goToPath + currentPly + pause autoplay | Full review-cursor sync | ✓ |
| Play mode: navigation disabled | No accidental mid-game jumps vs Stockfish | ✓ |

**User's choice (freeform batch):** All three mode behaviors selected together — Analysis calls `goToPath` and scrolls `MoveList` (`block: 'nearest'`); Review updates both `goToPath` and `reviewMode.currentPly` and pauses `autoPlay` if running; Play mode (`playMode.active`) disables graph click navigation entirely.
**Notes:** Agent verified exact store APIs: `goToPath` (chessStore L216), `ReviewModeState.currentPly` (L127), `reviewMode.autoPlay` (L574 — lives inside reviewMode, not top-level), `playMode.active` (L151).

---

## Tooltip trigger & touch

| Option | Description | Selected |
|--------|-------------|----------|
| Pointer hover + keyboard focus + touch tap/scrub/long-press | All input modalities covered | ✓ |
| Mouse-only tooltip | Simpler, no touch support | |
| Inline tooltip (SVG foreignObject / absolutely positioned) | No portal | |
| React Portal to document.body | Collision-aware, never clipped | ✓ |

**User's choice (freeform batch):** Trigger on pointer hover (desktop, <100 ms), keyboard focus seeking, and tap/scrub (pointerdown / long-press on touch), dismissed on tap-away or Escape. Render via React Portal (`document.body`) with viewport-collision clamping (flip left/right/above/below). Always show move SAN, White-perspective eval (cp/mate), Win%; conditionally show classification badge + glyph, best line/move, and deterministic coach.ts summary when classification data exists for that ply.
**Notes:** Conditional content mirrors CoachCard/SummaryPanel patterns (R7-02 "when classification data exists").

---

## Marker density at low zoom

| Option | Description | Selected |
|--------|-------------|----------|
| Dots always visible, labels decluttered | Hide glyph labels when adjacent markers < ~14px; dots stay | ✓ |
| Scale markers with zoom | Markers shrink at 0.5x (harder to hit) | |
| Separate absolutely-positioned marker layer | Markers outside transform-tracked SVG layer | |
| Markers inside transform-tracked SVG layer, ≥8px hit targets | Clickable at all zoom levels 0.5x–4x | ✓ |

**User's choice (freeform batch):** Keep critical-moment markers inside the transform-tracked SVG layer with ≥8 px hit targets so they stay clickable at all zoom levels; at low zoom / dense 100+ ply games keep colored dots visible and clickable while hiding overlapping glyph labels when adjacent markers are closer than ~14px.
**Notes:** Existing `criticalMarkers` + `data-testid="graph-marker-ply-{ply}"` structure in EvalGraph.tsx already supports this; decluttering is additive.

---

## the agent's Discretion

- Exact "1x" semantic (fit-to-game scale factor vs fixed px-per-ply baseline) — any implementation acceptable if default shows whole game with no auto-zoom
- Internal decomposition (hooks, tooltip component name, declutter utility, pointer-event details)
- Source for "best line/move" tooltip field (existing store variations/PV data)
- Rendering strategy for long games at high zoom (full SVG vs windowed) within the 17 ms budget
- ARIA roles/labels for new controls (full WCAG audit is Phase 10)

## Deferred Ideas

- Double-click fit-to-game zoom reset — already deferred as R6-F01 (REQUIREMENTS.md); +/−/Reset button cluster covers reset meanwhile
- Vertical eval-range pan — deferred as R6-F01; Phase 8 is horizontal-only
- Auto-zoom on load — anti-feature per R6-F01; never do this
