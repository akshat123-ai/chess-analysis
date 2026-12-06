import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// Wave 0 stub for token hex audit (R12-02)
// Following Phase 7 Plan 00 pattern: it.skip() for Wave 0 stubs

describe('No hardcoded hex in Phase 8 files', () => {
  // Test file is in apps/web/test/, source files are in apps/web/src/
  const testDir = __dirname;
  const evalGraphPath = resolve(testDir, '../src/components/EvalGraph.tsx');
  const evalGraphTooltipPath = resolve(testDir, '../src/components/EvalGraphTooltip.tsx');
  const useGraphViewportPath = resolve(testDir, '../src/hooks/useGraphViewport.ts');

  // Regex to match hex color literals (3, 4, 6, or 8 digit)
  const hexColorRegex = /#[0-9a-fA-F]{3,8}/g;

  it('no hardcoded hex in EvalGraph.tsx', () => {
    // R12-02: No hardcoded hex in Phase 8 components after tokens added
    // Expected: EvalGraph.tsx uses only var(--class-*) and var(--graph-*) tokens
    // Current hardcoded hex to be replaced:
    // - #38bdf8 (curve stroke) → var(--graph-curve)
    // - rgba(59, 130, 246, 0.15) (area fill) → var(--graph-curve-area)
    // - #f59e0b (Mistake) → var(--class-mistake)
    // - #ef4444 (Blunder) → var(--class-blunder)
    // - #a855f7 (Missed Win) → var(--class-missed-win)
    // - #0f172a (marker ring) → var(--graph-marker-ring)
    // - #facc15 (cursor) → var(--graph-cursor)
    const content = readFileSync(evalGraphPath, 'utf-8');
    const matches = content.match(hexColorRegex) || [];
    // Filter out hex in comments, test IDs, and non-color contexts if needed
    expect(matches).toHaveLength(0);
  });

  it('no hardcoded hex in EvalGraphTooltip.tsx', () => {
    // R12-02: No hardcoded hex in tooltip component
    // Expected: EvalGraphTooltip.tsx uses only design tokens
    const content = readFileSync(evalGraphTooltipPath, 'utf-8');
    const matches = content.match(hexColorRegex) || [];
    expect(matches).toHaveLength(0);
  });

  it('no hardcoded hex in useGraphViewport.ts', () => {
    // R12-02: No hardcoded hex in viewport hook
    // Expected: useGraphViewport.ts uses only design tokens (should have no colors at all)
    const content = readFileSync(useGraphViewportPath, 'utf-8');
    const matches = content.match(hexColorRegex) || [];
    expect(matches).toHaveLength(0);
  });
});