---
phase: "05-annotation-layer-side-by-side-layout-track-b-layout"
plan: "02"
subsystem: "web-annotation-rendering"
tags: ["annotation-layer", "move-arrows", "threat-arrow", "layout-css", "container-queries"]
status: "complete"
dependency_graph:
  requires: ["05-01"]
  provides: ["per-fen-annotation-rendering", "threat-arrow", "move-inspector-strip"]
  affects: ["annotation-layer", "chessboard", "move-arrows", "layout"]
tech_stack:
  added: []
  patterns: ["per-fen-isolation", "fen-gated-evaluation", "container-queries", "css-container-names"]
key_files:
  created:
    - "apps/web/test/move-arrows-threat.test.tsx"
    - "apps/web/test/e2e/zero-scroll.spec.ts"
  modified:
    - "apps/web/src/components/MoveArrows.tsx"
    - "apps/web/src/components/ChessBoard.tsx"
    - "apps/web/src/features/annotations/AnnotationLayer.tsx"
    - "apps/web/src/styles/layout.css"
    - "apps/web/test/annotations.test.tsx"
    - "apps/web/test/coach-ui.test.tsx"
    - "apps/web/test/components/MoveArrows.test.tsx"
    - "packages/core/src/game-analysis-store.ts"
decisions:
  - "Threat arrow uses --danger CSS custom property (#ef4444 fallback) with same geometry as best/played arrows (strokeWidth 14, shorten 28, opacity 0.85, start circle r=12)"
  - "Threat legend toggle is third chip in MoveArrowsLegend, off by default, persisted as chess.showThreat in localStorage"
  - "Threat arrow only renders when position-scoped eval exists AND top PV has ≥2 moves (per D-24)"
  - "Paint order: threat (first/bottom) → played → best (last/top) in MoveArrowsOverlay SVG, then AnnotationLayer SVG on top, both at z-20"
  - ".side-panel-movelist gets container-type: inline-size; container-name: movelist in all three media query blocks (desktop, compact, mobile)"
  - "Mobile .side-panel-movelist strip grows to flex: 0 0 clamp(92px, 13vh, 117px) (was clamp(60px, 9vh, 85px))"
  - ".move-inspector-strip added with 32px collapsed height, expandable to 172px/40%, container-query responsive NAG chips"
metrics:
  duration: "3h 45m"
  completed_date: "2026-12-01T15:11:00Z"
actuals:
  tokens: 48500
  tasks: 3
  commits: 2
plan_head_before: "7fa59db783f4df7535484e4c912e29c9b7413a57"
plan_head_after: "d3fc686e2b7fe9ccceeefa52ec963b42152cca12"
---

# Phase 05 Plan 02: Annotation Rendering + Layout + Threat Summary

**One-liner:** Per-FEN annotation rendering with filled-square shape, Shift+right-click gesture, red Show Threat arrow from opponent PV with legend toggle, and layout.css container-query adjustments for inspector strip.

## Changes Implemented

### Task 1: AnnotationLayer per-FEN read + filled-square shape + ChessBoard Shift branch (TDD)
- **AnnotationLayer.tsx**: Switched from global `annotations.arrows/highlights` to per-FEN `annotationsByFen[normalizeFenKey(currentFen)]` read
- **Filled-square shape**: Added `shape?: 'ring' | 'square'` to `SquareHighlight` (in core package). `renderHighlight` now renders a single `<rect>` with `rx="6"`, `width="88"`, `height="88"`, fill opacity 0.35, stroke width 3 for `shape="square"`, and retains double-circle for `shape="ring"`
- **data-shape attribute**: Added to highlight `<g>` elements for testability
- **ChessBoard.tsx**: `handleSquareUp` now checks `e.shiftKey` on right-click release (<10px drag) — Shift+right-click calls `addHighlight({ square, color, shape: 'square' })`, plain right-click calls `addHighlight({ square, color })` for ring
- **Convert-not-stack**: Store's `addHighlight` (from Plan 01) replaces existing highlight on same square with other shape rather than stacking
- **AnnotationControls**: Clear dialog text updated to "Clear all annotations on this position? This cannot be undone."; counter reads from per-FEN entry

### Task 2: MoveArrows threat arrow + Threat legend toggle + tests (TDD)
- **MoveArrowsOverlay**: Added `showThreat`, `threatMoveUci`, `threatSan` props. When truthy, renders red (--danger) arrow BEFORE played and best arrows in SVG (paint order: threat → played → best)
- **Threat geometry**: Uses same strokeWidth 14, shorten 28, opacity 0.85, start circle r=12, with new `arrowhead-red` marker (`fill="#ef4444"`)
- **data-testid="threat-arrow"**: On the threat arrow `<g>` with `data-from`, `data-to`, `data-san` attributes
- **MoveArrowsLegend**: Added `showThreat`, `onToggleThreat`, `threatSan`, `threatMoveUci` props. Third chip (after Best, Played) — only rendered when `threatMoveUci` non-null (not disabled)
- **Chip styling**: Off = `--surface-2` bg, `--surface-border`, `--text-secondary`; On = `--danger-subtle` bg, `--danger` border, `--text-primary` with "✓" prefix
- **Threat label**: "Threat: {SAN}" with 8px --danger square glyph, `data-testid="threat-arrow-label"`
- **ChessBoard integration**: Reads `showThreat` from store, computes `threatMoveUci` from `evaluationsByFen[currentFen].variations[0].pv[1]` (opponent's reply), derives `threatSan` via `uciToSan`, passes all to `MoveArrowsOverlay` and `MoveArrowsLegend`
- **Persistence**: `showThreat` defaults to `false`, `toggleShowThreat` persists to `localStorage` key `chess.showThreat`

### Task 3: Layout CSS — container name, mobile strip growth, inspector strip
- **Container name on MoveList**: Added `container-type: inline-size; container-name: movelist` to `.side-panel-movelist` in all three media query blocks (desktop ≥1100px, compact 650-1099px, mobile ≤649px)
- **Mobile strip growth**: Updated `@media (max-width: 649px), (orientation: portrait)` block: `.side-panel-movelist` now `flex: 0 0 clamp(92px, 13vh, 117px)` and matching `height` (was `clamp(60px, 9vh, 85px)`)
- **Inspector strip**: Added `.move-inspector-strip` (32px collapsed, flex-shrink: 0, surface-2 bg, border-top) with `.expanded` variant (auto height, max 172px/40%)
- **Container queries**: Added `@container movelist (max-width: 320px)` and `@container movelist (max-width: 260px)` for compact NAG chip collapse and horizontal scroll
- **Zero-scroll gate**: Created `apps/web/test/e2e/zero-scroll.spec.ts` — verifies zero vertical scroll at 1280×720, 1366×768, 1440×900, 360×640

## Test Results

### Unit Tests (209 passing)
- `annotation-layer.test.tsx`: 9 tests (per-FEN isolation, shape toggle, caps, clear)
- `move-arrows-threat.test.tsx`: 12 tests (threat visibility, paint order, toggle, persistence, legend)
- `MoveArrows.test.tsx`: 3 tests (updated for new props)
- `coach-ui.test.tsx`: 16 tests (updated mock store for showThreat)
- `annotations.test.tsx`: 7 tests (updated mock store for showThreat and annotationsByFen)
- All other test suites: green

### E2E Tests (7 passing)
- Zero vertical scroll at 4 required viewports ✓
- Container query on `.side-panel-movelist` (container-name: movelist, container-type: inline-size) ✓
- Mobile strip clamp dimensions ✓
- `.move-inspector-strip` rules exist ✓

### Build & Quality Gates
- `pnpm typecheck`: 0 errors
- `pnpm lint`: 0 warnings
- `pnpm build`: Successful (Next.js 16.4.6, Turbopack)
- Bundle budget: 542.75 KB / 595.79 KB (under budget)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Missing showThreat in test mock stores**
- **Found during**: Running `coach-ui.test.tsx` and `annotations.test.tsx` after Task 2 implementation
- **Issue**: `ChessBoard.tsx` added `const showThreat = useChessStore((s) => s.showThreat.showThreat);` but test mock stores lacked `showThreat` property
- **Fix**: Added `showThreat: { showThreat: false, toggleShowThreat: vi.fn() }` to mock stores in `coach-ui.test.tsx` and `annotations.test.tsx`. Also added `annotationsByFen: {}` to annotations mock.
- **Files modified**: `apps/web/test/coach-ui.test.tsx`, `apps/web/test/annotations.test.tsx`
- **Commit**: d3fc686

**2. [Rule 1 - Bug] getNodeAtPath returning null fenAfter**
- **Found during**: Running `annotations.test.tsx` after mock updates
- **Issue**: `@chess/core` mock's `getNodeAtPath` returned `fenAfter: null`, causing `normalizeFenKey` to fail
- **Fix**: Updated mock to return `fenAfter: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'`
- **Files modified**: `apps/web/test/annotations.test.tsx`
- **Commit**: d3fc686

**3. [Rule 2 - Missing critical functionality] SquareHighlight.shape in core package**
- **Found during**: TypeScript build failure after Task 1
- **Issue**: `SquareHighlight` type in `packages/core/src/game-analysis-store.ts` was missing `shape?: 'ring' | 'square'` (was added in Plan 01 but not committed to core package)
- **Fix**: Added `shape?: 'ring' | 'square'` to `SquareHighlight` interface and rebuilt core package
- **Files modified**: `packages/core/src/game-analysis-store.ts`
- **Commit**: e4939aa (included in feat commit)

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: threat-arrow-pv-leak | apps/web/src/components/ChessBoard.tsx | Threat arrow derives from `evaluationsByFen[currentFen].variations[0].pv[1]` — must ensure this is always position-scoped (FEN-gated), not live WASM. Verified in code: uses same lookup as LinesPanel/EvalBar (D-26). |

## Known Stubs

None — all features fully implemented and tested.

## Self-Check

All created files exist, commits verified, tests passing, build successful.

## Commits

- **e4939aa**: feat(05-02): add threat arrow rendering, legend toggle, and layout CSS adjustments
- **d3fc686**: test(05-02): add unit and E2E tests for threat arrow, legend toggle, and layout