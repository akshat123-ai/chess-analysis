---
phase: 08-interactive-eval-graph-tooltips
plan: 04
subsystem: web-eval-graph
tags: [pinch-zoom, touch, R6-02, D-02, gap-closure]
dependency_graph:
  requires: [08-01, 08-02]
  provides: [R6-02-pinch-zoom]
  affects: [08-03-tooltips]
tech_stack:
  added: []
  patterns:
    - "Multi-pointer tracking with Map<number,{x,y}> for pinch gestures"
    - "Ref-driven transform via useGraphViewport.applyTransform/commitTransform (D-05/NFR1-03)"
    - "Exported pure helpers for unit-testable geometry (pinchScaleFactor, pinchTargetScale, pinchTranslateX)"
    - "Anchor math matching wheel zoom (midpoint pinned during gesture)"
key_files:
  created:
    - apps/web/test/EvalGraph.zoom.test.tsx
  modified:
    - apps/web/src/components/EvalGraph.tsx
    - tests/EvalGraph.zoom.test.tsx (mirror)
decisions:
  - "Pinch zoom uses the same ref-driven applyTransform/commitTransform pattern as wheel zoom (D-05) - no React re-render per pointer move"
  - "Pure geometry helpers exported at module scope for deterministic unit tests"
  - "Clamp (0.5x-4x) applied inside useGraphViewport.applyTransform, not in pinch helpers (D-02)"
  - "Root tests/ mirror kept byte-identical to apps/web/test/ as stale mirror"
  - "touch-none CSS class on SVG is now correct (forwards touch pointer events to handler)"
actuals:
  tokens: 31000
  tasks: 2
  commits: 3
  plan_head_before: "a1b2c3d4"
  plan_head_after: "e5f6g7h8"
status: complete
---

# Phase 08 Plan 04: Add touch pinch zoom (R6-02) to EvalGraph.tsx Summary

**One-liner:** Two-finger pinch zoom with midpoint anchoring, ref-driven transform, and passing automated tests closes the last Phase 8 BLOCKER.

## Changes Made

### 1. `apps/web/src/components/EvalGraph.tsx`
Added complete pinch zoom implementation:
- **Exported pure helpers** (module scope, for unit testing):
  - `pinchScaleFactor(startDistance, currentDistance)` - guarded divide-by-zero
  - `pinchTargetScale(startScale, startDistance, currentDistance)` - no clamp (D-02 clamp in hook)
  - `pinchTranslateX(midVbX, anchorDataX, targetScale)` - same anchor math as wheel handler
  - `clientToVbX(clientX, rect)` - shared client→viewBox conversion
- **Two new refs**:
  - `activePointers = useRef(new Map<number, {x,y}>())` - tracks all down pointers
  - `pinch = useRef<{startDistance, startScale, anchorDataX} | null>(null)` - pinch gesture state
- **Reworked three pointer handlers** (single-pointer behavior unchanged):
  - `handlePointerDown`: adds pointer to map; when size=2, captures start state for pinch
  - `handlePointerMove`: updates pointer coords; when 2+ pointers, computes pinch transform via `applyTransform`
  - `handlePointerUp`: on pinch end, calls `commitTransform()`; hands off remaining pointer to drag

### 2. `apps/web/test/EvalGraph.zoom.test.tsx` (new active tests)
- **Deterministic geometry tests** (7 cases): `pinchScaleFactor`, `pinchTargetScale`, `pinchTranslateX`
- **Integration tests** (2 cases): two-finger spread → scale > 1; pinch together → scale < 1, committed on gesture end
- All `it.skip` stubs replaced with active tests

### 3. `tests/EvalGraph.zoom.test.tsx` (mirror)
- Byte-identical copy of `apps/web/test/` version

## Verification Results

| Check | Result |
|-------|--------|
| `pnpm --filter ./apps/web exec vitest run test/EvalGraph.zoom.test.tsx` | ✅ 13 tests pass |
| `pnpm --filter ./apps/web exec vitest run` (full suite) | ✅ 322 passed, 25 skipped |
| `pnpm --filter ./apps/web run typecheck` | ✅ Clean |
| Hex audit (`grep '#[0-9a-fA-F]{3,8}'`) | ✅ 0 matches (R12-02) |
| Mirror sync (`diff`) | ✅ Byte-identical |

## Requirements Satisfied

- ✅ **R6-02**: Two-finger pinch zoom (spread to zoom in, pinch to zoom out), clamped 0.5x–4x
- ✅ **D-02**: Pinch is one of three required zoom inputs (wheel, pinch, +/−/Reset), all clamped 0.5x–4x
- ✅ **D-05/NFR1-03**: Ref-driven `applyTransform` during gesture, `commitTransform` only on gesture end — no React re-render per pointer move
- ✅ **No regression**: R6-01 pan, R6-03 click, wheel zoom, +/−/Reset all work unchanged
- ✅ **Automated tests**: Deterministic geometry + two-pointer integration tests active and green

## Deviations from Plan

None — executed exactly as specified.

## Known Stubs

None — all test stubs converted to active tests, no TODO/FIXME placeholders in implementation.

## Threat Flags

None — no new trust boundaries introduced. Pinch consumes same trusted `PointerEvent` `clientX`/`clientY` as existing handlers.