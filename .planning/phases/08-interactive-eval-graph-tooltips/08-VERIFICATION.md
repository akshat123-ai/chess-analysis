---
phase: 08-interactive-eval-graph-tooltips
verified: 2026-12-06T17:55:00Z
status: gaps_found
score: 6/7
covered_files:
  - "apps/web/src/components/EvalGraph.tsx"
  - "apps/web/src/components/EvalGraphTooltip.tsx"
  - "apps/web/src/hooks/useGraphViewport.ts"
  - "apps/web/src/styles/tokens.css"
  - "apps/web/src/app/page.tsx"
covered_digest: "v4:sha256:eb38e2918ba7a804778519b8e9dc2630afa879926be4d5b8bcef32125ceea9c8"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: null
  previous_score: null
  gaps_closed: []
  gaps_remaining: []
  regressions: []
gaps:
  - truth: "User can zoom the eval graph with touch pinch (R6-02)"
    status: failed
    reason: "Touch pinch zoom is not implemented in EvalGraph.tsx. ROADMAP success criteria #2, CONTEXT.md D-02, and requirement R6-02 explicitly require mouse wheel, touch pinch, AND keyboard-accessible +/−/Reset controls. Wheel zoom and button controls are implemented; pinch gesture handling is absent."
    artifacts:
      - path: "apps/web/src/components/EvalGraph.tsx"
        issue: "No pinch zoom gesture handling - pointer events only handle single-pointer drag/hover; no multi-pointer tracking for pinch scale calculation"
    missing:
      - "Add pinch zoom handler using pointerdown/pointermove/pointerup with multi-pointer tracking (Map<number, {x, y}>) per RESEARCH.md Open Questions resolution"
      - "Compute pinch scale from first two active pointers and apply via useGraphViewport.applyTransform anchored at pinch center"
deferred: []
advisory: []
behavior_unverified_items: []
coincidental_reliance_items: []
human_verification: []
---

# Phase 8: Interactive Eval Graph + Tooltips Verification Report

**Phase Goal:** Users can pan, zoom, and click the SVG eval graph; hovering shows rich move tooltips with classification data
**Verified:** 2026-12-06T17:55:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User can pan the eval graph horizontally by dragging when the game is longer than the visible viewport (R6-01) | ✓ VERIFIED | `EvalGraph.tsx` drag handlers (handlePointerDown/Move/Up) with pointer capture, `useGraphViewport.applyTransform` with D-03 pan bounds clamping, cursor states per UI-SPEC §8.5 |
| 2 | User can zoom the eval graph with mouse wheel (0.5x–4x) **and touch pinch** (R6-02) | ✗ FAILED | Wheel zoom implemented (native passive:false listener, cursor-anchored, throttled commit); +/−/Reset button cluster implemented with ARIA; **Touch pinch NOT implemented** — no multi-pointer tracking in pointer handlers |
| 3 | Clicking a point jumps the board and panels to that ply (works in analysis and review modes) (R6-03) | ✓ VERIFIED | `navigateToPly` handles all 3 modes: Analysis → `goToPath` + MoveList scroll; Review → `goToPath` + `setReviewMode({currentPly})` + pauses `autoPlay`; Play → no-op with `aria-disabled`, `cursor-not-allowed` (tooltip still works) |
| 4 | Hovering shows tooltip <100ms with SAN, eval, win%, classification badge, coach summary; collision-aware repositioning (R7-01, R7-02, R7-03) | ✓ VERIFIED | `EvalGraphTooltip.tsx` portal to `document.body`, instant mount (no animation), flip order right→left→above→below with 8px viewport margin, all 5 rows conditional per D-11, `useLayoutEffect` for pre-paint positioning |
| 5 | Critical-moment markers remain visible and clickable while panning/zooming (R6-04) | ✓ VERIFIED | Markers in transform-tracked `<g>` (D-12), `r=8` circles (≥8px hit targets at 0.5x–4x), `declutterMarkers` hides glyph labels at <14px screen distance (D-13), dots always clickable |
| 6 | No React state update per pointer move — ref-driven transform during gesture, commit on end (D-05, NFR1-03) | ✓ VERIFIED | `useGraphViewport` uses `scaleRef`/`translateXRef` for live gesture, writes `transformRef.current.style.transform` directly; `commitTransform` called only on `pointerup`/wheel throttle end |
| 7 | No hardcoded hex in Phase 8 components — all colors via design tokens (R12-02) | ✓ VERIFIED | `grep` for hex/rgba returns zero matches in EvalGraph.tsx, EvalGraphTooltip.tsx, useGraphViewport.ts; tokens.css has `--class-*` and `--graph-*` in `:root`, `[data-theme="light"]`, `@media (prefers-color-scheme: light)` |

**Score:** 6/7 truths verified (1 FAILED — touch pinch zoom)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `apps/web/src/hooks/useGraphViewport.ts` | Pan/zoom hook with ref-driven transform, coordinate helpers, declutter | ✓ VERIFIED | All exports present: `transformRef`, `applyTransform`, `commitTransform`, `screenToData`, `dataToScreen`, `zoomIn/Out/Reset`, `panToDataX`, `declutterMarkers`, `isPannable`, `getScale`, `getTranslateX` |
| `apps/web/src/components/EvalGraph.tsx` | Rewritten interactive graph with transform layer, zoom cluster, mode-aware nav | ✓ VERIFIED | Transform-tracked `<g>` with curve/area/markers/cursor/hitPoints; zoom cluster +/−/Reset + readout; keyboard ArrowLeft/Right/Enter/Escape; auto-pan on ply step; all colors via tokens |
| `apps/web/src/components/EvalGraphTooltip.tsx` | Portal tooltip with 5 conditional rows, collision flip | ✓ VERIFIED | React Portal to `document.body`, rows 1–5 (SAN, eval+win%, classification+swing, best move, coach+refutation+motif), conditional per D-11, `useLayoutEffect` positioning, no animation |
| `apps/web/src/styles/tokens.css` | Phase 8 classification + graph tokens (dark, light, prefers-color-scheme) | ✓ VERIFIED | 15 tokens in each of 3 theme blocks: `--class-brilliant` through `--class-book`, `--graph-curve`, `--graph-curve-area`, `--graph-cursor`, `--graph-marker-ring` |
| `apps/web/src/app/page.tsx` | EcoBadge maxWidth reserves room for zoom cluster | ✓ VERIFIED | Formula changed from `Math.max(180, Math.min(300, panelWidth - 160))` to `Math.max(96, Math.min(280, panelWidth - 260))`; Profiler wrapper preserved |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| `useGraphViewport.ts` | `EvalGraph.tsx` | `transformRef`, `applyTransform`, `screenToData`, `zoomIn/Out/Reset`, `panToDataX`, `declutterMarkers`, `isPannable` | ✓ WIRED | All hook exports consumed in EvalGraph |
| `EvalGraph.tsx` | `EvalGraphTooltip.tsx` | `anchorX`, `anchorY`, `isVisible`, `data` prop with full `EvalGraphTooltipData` | ✓ WIRED | Tooltip receives all conditional fields |
| `EvalGraph.tsx` | `chessStore.ts` | `goToPath`, `reviewMode.currentPly`, `setReviewMode`, `playMode.active`, `classification` slice | ✓ WIRED | Mode-aware navigation uses all required store selectors/actions |
| `EvalGraph.tsx` | `tokens.css` | `var(--class-*)`, `var(--graph-*)` | ✓ WIRED | Zero hardcoded hex; all colors token-based |
| `EvalGraphTooltip.tsx` | `tokens.css` | `var(--class-*)`, `var(--accent)`, `var(--surface-*)`, `var(--text-*)` | ✓ WIRED | Portal tooltip uses tokens for all colors |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| `EvalGraph.tsx` | `points[]` | `storeTree.root` + `storeEvaluationsByFen/Ply` + `storeClassifications` | Yes — builds mainline points from store with eval/win%/classification per ply | ✓ FLOWING |
| `EvalGraph.tsx` | `tooltipPoint` | `points[hovered.idx]` + `getCoachAdvice(ChessPosition.fromFen(point.fen))` | Yes — real classification, bestUci, coach advice from store/core | ✓ FLOWING |
| `useGraphViewport.ts` | `scaleRef`/`translateXRef` | Live gesture (pointer/wheel) → `applyTransform` | Yes — refs updated atomically with DOM transform | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| TypeScript compile | `pnpm exec tsc --noEmit --project apps/web/tsconfig.json` | Exit 0 | ✓ PASS |
| Unit tests (Phase 8) | `pnpm exec vitest run tests/useGraphViewport.test.ts ...` | All 28 skipped (Wave 0 stubs) | ⚠️ SKIPPED |
| Hex audit | `grep -rE '#[0-9a-fA-F]{3,8}'` on Phase 8 files | Zero matches | ✓ PASS |

### Probe Execution

| Probe | Command | Result | Status |
|-------|---------|--------|--------|
| None declared for this phase | — | — | N/A |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| R6-01 | 08-01, 08-02 | Horizontal drag pan | ✓ SATISFIED | Drag handlers + hook pan bounds |
| R6-02 | 08-01, 08-02 | Zoom: wheel 0.5x–4x, pinch, +/−/Reset buttons | ⚠️ PARTIAL | Wheel + buttons ✓; **Pinch ✗** |
| R6-03 | 08-01, 08-02 | Click navigate: analysis + review modes | ✓ SATISFIED | `navigateToPly` handles all 3 modes |
| R6-04 | 08-01, 08-02 | Markers visible/clickable at all zooms, declutter | ✓ SATISFIED | Transform layer + declutterMarkers |
| R7-01 | 08-01, 08-03 | Tooltip: SAN, eval, win% on hover | ✓ SATISFIED | Tooltip rows 1–2 |
| R7-02 | 08-01, 08-03 | Tooltip: badge + coach when classification exists | ✓ SATISFIED | Tooltip rows 3–5 conditional |
| R7-03 | 08-01, 08-03 | Tooltip <100ms, collision flip, no clipping | ✓ SATISFIED | Instant portal mount, flip logic |
| R12-02 | 08-00, 08-03 | No hardcoded hex in v3.0 components | ✓ SATISFIED | Zero hex in Phase 8 files |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `EvalGraph.tsx` | 622 | `touch-none` on SVG without pinch handler | ⚠️ Warning | Disables touch but no pinch zoom implemented — misleading |
| `EvalGraph.tsx` | 285-347 | Single-pointer drag only; no multi-pointer tracking | 🛑 Blocker | Pinch zoom (required by R6-02/D-02) not implemented |

**Debt markers:** None found in Phase 8 files (no TBD/FIXME/XXX without issue references).

### Gaps Summary

**1 BLOCKER gap:** Touch pinch zoom is not implemented.

The ROADMAP success criteria #2 explicitly requires "mouse wheel (0.5x–4x) **and touch pinch**". CONTEXT.md D-02 locks: "Zoom is clamped to 0.5x–4x and reachable via mouse wheel, touch pinch, AND a compact keyboard-accessible `+/−/Reset` control cluster." RESEARCH.md Open Questions resolution specified: "Use `pointerdown`/`pointermove`/`pointerup` with `event.pointerId` tracking for multi-pointer pinch."

The implementation has:
- ✅ Mouse wheel zoom (cursor-anchored, throttled commit)
- ✅ Keyboard-accessible +/−/Reset button cluster with readout
- ❌ **Touch pinch zoom** — no multi-pointer tracking in pointer event handlers

**To close this gap:** Add pinch zoom handling in `EvalGraph.tsx`:
1. Track active pointers in a `Map<number, {x, y}>` in drag state
2. On `pointerdown`, add to map; on `pointerup`/`pointercancel`, remove
3. When map.size >= 2, compute pinch center and scale from first two pointers
4. Call `applyTransform` with new scale anchored at pinch center
5. Commit transform on gesture end (when map.size < 2)

---

_Verified: 2026-12-06T17:55:00Z_
_Verifier: the agent (gsd-verifier)_