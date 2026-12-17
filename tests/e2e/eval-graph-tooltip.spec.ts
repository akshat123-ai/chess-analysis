import { test, expect } from '@playwright/test';

// Wave 0 stubs for E2E happy path (R6-01, R6-02, R6-03, R6-04, R7-01, R7-02, R7-03)
// Following Phase 7 Plan 00 pattern: test.skip() for Wave 0 stubs

test.describe('EvalGraph E2E interactions', () => {
  test.skip('pan by drag works on 100+ ply game', async ({ page }) => {
    // R6-01: Horizontal drag pans graph when game > viewport
    // Expected: Drag on graph with 100+ plies moves curve horizontally
    // Pan clamped to graph bounds (D-03)
  });

  test.skip('wheel zoom 0.5x–4x, pinch zoom', async ({ page }) => {
    // R6-02: Wheel zoom clamps 0.5x–4x; touch pinch zoom works
    // Expected: Wheel up zooms in (cursor-anchored), wheel down zooms out
    // Zoom cluster buttons also work; readout shows integer percent
  });

  test.skip('click navigates in Analysis and Review, disabled in Play', async ({ page }) => {
    // R6-03, D-06, D-07, D-08: Mode-aware click navigation
    // Analysis: goToPath + MoveList scroll
    // Review: goToPath + currentPly + pause autoPlay
    // Play: disabled, aria-disabled=true
  });

  test.skip('hover shows tooltip with all fields, collision flip at edges', async ({ page }) => {
    // R7-01, R7-02, R7-03, D-10: Tooltip content + collision flip
    // Expected: Hover shows SAN, eval, win%, classification badge, best move, coach
    // Tooltip flips right→left→above→below at viewport edges
    // Appears < 100ms, no animation, escapes overflow:hidden
  });

  test.skip('markers clickable at 0.5x zoom', async ({ page }) => {
    // R6-04, D-12: Critical markers clickable at all zoom levels
    // Expected: Mistake/Blunder/MissedWin markers clickable at 0.5x zoom
    // Hit targets ≥ 8px (r=8 in data coords inside transform layer)
  });
});