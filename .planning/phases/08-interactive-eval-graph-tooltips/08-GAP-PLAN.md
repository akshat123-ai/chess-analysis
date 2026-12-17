---
phase: 08-interactive-eval-graph-tooltips
plan: 04
type: execute
wave: 1
depends_on:
  - 08-01
  - 08-02
files_modified:
  - apps/web/src/components/EvalGraph.tsx
  - apps/web/test/EvalGraph.zoom.test.tsx
  - tests/EvalGraph.zoom.test.tsx
autonomous: true
gap_closure: true
requirements:
  - R6-02
estimate:
  tokens: 32000
  raw_tokens: 20000
  tasks: 2
  confidence: low
must_haves:
  truths:
    - "User can zoom the eval graph with a two-finger touch pinch (spread to zoom in, bring together to zoom out), clamped to 0.5x-4x"
    - "Pinch zoom anchors at the midpoint between the two fingers so the content under the fingers stays put while scaling"
    - "Single-pointer drag pan (R6-01), click-to-navigate (R6-03), and wheel + +/−/Reset cluster (D-02) all still work unchanged"
    - "No React re-render per pointer move during pinch - transform is ref-driven via applyTransform, committed only on gesture end (D-05/NFR1-03)"
    - "The pinch behavior is covered by a passing automated test (deterministic geometry + a two-pointer integration test), replacing the it.skip stubs"
  artifacts:
    - "apps/web/src/components/EvalGraph.tsx with multi-pointer pinch handlers and exported pure pinch helpers"
    - "apps/web/test/EvalGraph.zoom.test.tsx with active (non-skipped) pinch tests"
  key_links:
    - from: apps/web/src/components/EvalGraph.tsx
      to: apps/web/src/hooks/useGraphViewport.ts
      via: "applyTransform, commitTransform, screenToData, getScale, getTranslateX"
    - from: apps/web/src/components/EvalGraph.tsx
      to: apps/web/test/EvalGraph.zoom.test.tsx
      via: "exported pinchScaleFactor, pinchTargetScale, pinchTranslateX"
---

<objective>
Close the single Phase 8 verification BLOCKER: touch pinch zoom (R6-02) is required by ROADMAP success-criterion #2 ("mouse wheel (0.5x-4x) and touch pinch") and locked decision D-02 ("zoom clamped to 0.5x-4x and reachable via mouse wheel, touch pinch, AND +/−/Reset"), but `EvalGraph.tsx` today tracks only a single pointer (drag/pan). This plan adds two-finger pinch zoom, wired end-to-end to the existing ref-driven viewport, with a passing automated test.

Purpose: Wheel and button zoom are implemented and verified; pinch is the one missing zoom input. Until it exists, success-criterion #2 fails and the `touch-none` class on the SVG (which disables the browser's own touch handling) is misleading.

Output: pinch zoom in `EvalGraph.tsx` + passing unit/integration tests; single-pointer pan/click and wheel/button zoom unaffected; R12-02 (no hardcoded hex) still holds.
</objective>

<execution_context>
@C:/Users/Administrator/.config/opencode/gsd-core/workflows/execute-plan.md
@C:/Users/Administrator/.config/opencode/gsd-core/templates/summary.md
</execution_context>

<context>
@D:/app/Chess App/chess engine/apps/web/src/components/EvalGraph.tsx
@D:/app/Chess App/chess engine/apps/web/src/hooks/useGraphViewport.ts
@D:/app/Chess App/chess engine/apps/web/test/EvalGraph.zoom.test.tsx
@D:/app/Chess App/chess engine/.planning/phases/08-interactive-eval-graph-tooltips/08-VERIFICATION.md
@D:/app/Chess App/chess engine/.planning/phases/08-interactive-eval-graph-tooltips/08-RESEARCH.md
@D:/app/Chess App/chess engine/.planning/phases/08-interactive-eval-graph-tooltips/08-CONTEXT.md
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Add two-finger pinch zoom to EvalGraph (R6-02, D-02)</name>
  <files>apps/web/src/components/EvalGraph.tsx, apps/web/test/EvalGraph.zoom.test.tsx</files>
  <behavior>
    - pinchScaleFactor(100, 200) === 2 (fingers spread to 2x the start distance -> 2x zoom)
    - pinchScaleFactor(200, 100) === 0.5
    - pinchScaleFactor(0, 50) === 1 (zero start distance is guarded: no zoom)
    - pinchTargetScale(1, 100, 200) === 2 ; pinchTargetScale(0.5, 100, 200) === 1 ; pinchTargetScale(2, 200, 100) === 1
    - pinchTranslateX(50, 10, 2) === 30 ; pinchTranslateX(50, 10, 1) === 40 ; pinchTranslateX(50, 0, 3) === 50
    - integration: on the rendered EvalGraph, fire two pointerdowns on #graph-plot, spread one finger via pointermove, then pointerup - the committed #graph-viewport transform reflects a scale greater than 1 (the pinch path actually mutates the viewport, proving multi-pointer tracking exists)
  </behavior>
  <action>
    Implement pinch zoom in `apps/web/src/components/EvalGraph.tsx` (the VERIFICATION gap.missing list, matching RESEARCH Open-Question #3 resolution: pointerdown/pointermove/pointerup with a Map<number,{x,y}>, pinch computed from the first two pointers). This is the thinnest end-to-end slice for the gap: write the test in `apps/web/test/EvalGraph.zoom.test.tsx` first (convert the it.skip stubs to a real `describe('EvalGraph pinch zoom (R6-02)')` covering the <behavior> cases above), watch it fail, then implement.

    1. Exported pure helpers (module scope, above the component) so the geometry is unit-testable and the handler stays small:
       - `pinchScaleFactor(startDistance, currentDistance)` returning `startDistance > 0 ? currentDistance / startDistance : 1` (guard divide-by-zero).
       - `pinchTargetScale(startScale, startDistance, currentDistance)` returning `startScale * pinchScaleFactor(startDistance, currentDistance)`. Do NOT clamp here - the 0.5x-4x clamp (D-02) is applied inside `useGraphViewport.applyTransform`.
       - `pinchTranslateX(midVbX, anchorDataX, targetScale)` returning `midVbX - anchorDataX * targetScale` - the same anchor math the existing wheel handler uses (keep the data point under the start midpoint pinned as the fingers move; RESEARCH Pitfall 4).
       - A small local `clientToVbX(clientX, rect)` mirroring the inline `((clientX - rect.left) / Math.max(1, rect.width)) * VIEW_WIDTH` already used by the hover and wheel handlers, so the pinch reuses one conversion.

    2. Two new refs beside the existing `dragState`:
       - `activePointers = useRef(new Map<number, { x: number; y: number }>())` - client coords of every down pointer.
       - `pinch = useRef<{ startDistance: number; startScale: number; anchorDataX: number } | null>(null)` - captured start state, active only while two pointers are down.

    3. Rework the three SVG pointer handlers WITHOUT changing single-pointer behavior (R6-01 pan, R6-03 click, hover). Leave the single-pointer branches byte-for-byte as today:
       - `handlePointerDown`: after the existing `mouse non-left` guard, call `activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })` and `e.currentTarget.setPointerCapture?.(e.pointerId)`. When `activePointers.current.size === 2`: cancel the single-pointer drag (`dragState.current = null; setIsDragging(false); setHoveredFromIndex(null)`), read the two pointers `[a, b]`, and set `pinch.current = { startDistance: Math.hypot(b.x - a.x, b.y - a.y), startScale: getScale(), anchorDataX: screenToData(clientToVbX((a.x + b.x) / 2, rect)) }`, then return. When `size === 1`: initialize `dragState` exactly as today.
       - `handlePointerMove`: if the event pointer id is in `activePointers`, update its stored coords. When `activePointers.current.size >= 2 && pinch.current`: take the first two map values `[a, b]`, `curDistance = Math.hypot(b.x - a.x, b.y - a.y)`, `midVbX = clientToVbX((a.x + b.x) / 2, rect)`, `targetScale = pinchTargetScale(pinch.current.startScale, pinch.current.startDistance, curDistance)`, then `applyTransform(targetScale, pinchTranslateX(midVbX, pinch.current.anchorDataX, targetScale))` and return (no hover, no pan while pinching). Otherwise fall through to the existing single-pointer pan and hover logic unchanged.
       - `handlePointerUp` (also bound to `onPointerCancel`): capture `wasPinch = activePointers.current.size >= 2` before removing, then `activePointers.current.delete(e.pointerId)`. If `wasPinch`: once `size < 2`, call `commitTransform()` and set `pinch.current = null`; if exactly one pointer remains, hand it off to single-pointer pan by seeding `dragState.current` from the remaining `{ x, y }` with `moved: true` so a later release cannot misfire as a click; return. Otherwise run the existing single-pointer end-of-gesture logic unchanged (clear drag, `setIsDragging(false)`, `commitTransform()`, click detection).

    4. Keep the SVG `touch-none` class as-is. It sets `touch-action: none`, which is exactly what lets the browser forward touch pointermove events to our handler instead of performing its own native pinch/scroll. Adding the handler makes that class correct - this resolves the VERIFICATION anti-pattern warning "touch-none without a pinch handler".

    Decision anchors: D-02 (pinch is one of the three required zoom inputs, clamped 0.5x-4x), D-05 / NFR1-03 (ref-driven `applyTransform`; `commitTransform` only on gesture end - never per pointermove), D-03 (pan-bounds clamping is inherited from `applyTransform`). No new dependencies. If the multi-pointer DOM integration test proves unreliable in jsdom, keep the deterministic geometry tests as the required floor and simplify the integration test to assert the committed transform after a programmatic two-pointer sequence - never delete the geometry tests.
  </action>
  <verify>
    <automated>pnpm --filter ./apps/web exec vitest run test/EvalGraph.zoom.test.tsx</automated>
    <automated>pnpm --filter ./apps/web run typecheck</automated>
  </verify>
  <done>Two-finger pinch spreads/zooms the graph clamped to 0.5x-4x with the midpoint anchored; single-pointer pan/click and wheel/button zoom still pass; the new pinch tests in EvalGraph.zoom.test.tsx are active (not it.skip) and green; typecheck is clean.</done>
</task>

<task type="auto">
  <name>Task 2: Keep the root test mirror in sync + full regression/typecheck gate</name>
  <files>tests/EvalGraph.zoom.test.tsx</files>
  <action>
    The repo keeps a byte-identical mirror of the web test tree at `tests/`. Both `apps/web/test/EvalGraph.zoom.test.tsx` and `tests/EvalGraph.zoom.test.tsx` currently hash-identical; only `apps/web/test/` is executed (by `apps/web/vitest.config.mjs` `include: ['test/**/*.test.{ts,tsx}']` and the `check-test-counts` guard), so `tests/` is a stale mirror. Copy the exact contents of `apps/web/test/EvalGraph.zoom.test.tsx` into `tests/EvalGraph.zoom.test.tsx` so the two trees do not drift - do NOT edit the root file's logic independently; it must remain a mirror.

    Then run the full regression gate to prove the pinch work broke nothing:
    - `pnpm --filter ./apps/web exec vitest run` - whole web unit suite: single-pointer pan/click/zoom, navigation, markers, and tooltip tests must stay green. The test-count guard is a >= baseline floor, so adding passing tests cannot trip it.
    - `pnpm --filter ./apps/web run typecheck`.
    - Confirm no hardcoded hex was introduced in the component (R12-02, HEAD baseline: 0 matches): `Select-String -Path apps/web/src/components/EvalGraph.tsx -Pattern '#[0-9a-fA-F]{3,8}\b'` must return 0 matches.
  </action>
  <verify>
    <automated>pnpm --filter ./apps/web exec vitest run</automated>
    <automated>pnpm --filter ./apps/web run typecheck</automated>
  </verify>
  <done>tests/EvalGraph.zoom.test.tsx is byte-identical to apps/web/test/EvalGraph.zoom.test.tsx; the full web unit suite and typecheck pass with no new failures; zero hardcoded hex in EvalGraph.tsx.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| User touch/pen input -> SVG pointer handlers | Raw `clientX`/`clientY` from trusted DOM `PointerEvent`s cross into the pinch math in `EvalGraph.tsx`; no server or untrusted string involved. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-08-11 | DoS | `EvalGraph.tsx` pinch handler | low | mitigate | Pinch follows the D-05 ref-driven pattern: `applyTransform` writes the DOM transform only (no React state per pointermove); `activePointers` is bounded to the down pointers and `commitTransform` fires only on gesture end (< 2 pointers), so a pointer-event storm cannot grow state unboundedly or cause a re-render storm. |
| T-08-12 | Tampering | `EvalGraph.tsx` client pointer events | low | accept | Pinch consumes the same trusted `PointerEvent` `clientX`/`clientY` already used by the existing single-pointer drag and wheel zoom; no new untrusted input path or sink is introduced, so no new tampering surface. |
| T-08-SC | Tampering | npm/pip/cargo installs | low | accept | No packages are installed by this gap closure (all gesture math is hand-rolled per RESEARCH "no new runtime dependencies"); the package-legitimacy gate is not triggered. |
</threat_model>

<verification>
Overall Phase 8 re-verification after this plan:
- `pnpm --filter ./apps/web exec vitest run test/EvalGraph.zoom.test.tsx` green (pinch tests active + passing).
- `pnpm --filter ./apps/web run typecheck` green.
- `pnpm --filter ./apps/web exec vitest run` full web suite green (no regression to R6-01 pan, R6-03 click, wheel/button zoom, R6-04 markers, R7-* tooltip).
- Hex audit on the component returns 0 (R12-02).
- ROADMAP success-criterion #2 and requirement R6-02 move from PARTIAL (wheel + buttons only) to SATISFIED (wheel + pinch + buttons).
</verification>

<success_criteria>
- [ ] Two-finger pinch zooms the graph in and out, clamped 0.5x-4x, anchored at the finger midpoint (R6-02 / D-02).
- [ ] Single-pointer drag pan (R6-01), click-to-navigate (R6-03), and wheel + +/−/Reset cluster still work (no regression).
- [ ] No React re-render per pointer move during pinch (D-05/NFR1-03): transform via `applyTransform`, `commitTransform` only on gesture end.
- [ ] Deterministic + integration pinch tests are active and passing; full web unit suite and typecheck green.
- [ ] Zero hardcoded hex in `EvalGraph.tsx` (R12-02).
- [ ] Root `tests/EvalGraph.zoom.test.tsx` mirror kept byte-identical to the executed `apps/web/test/` copy.
</success_criteria>

<output>
On completion, create `.planning/phases/08-interactive-eval-graph-tooltips/08-04-SUMMARY.md` recording that the R6-02 pinch gap is closed, listing the modified files, the new test cases, and the verify commands that passed.
</output>
