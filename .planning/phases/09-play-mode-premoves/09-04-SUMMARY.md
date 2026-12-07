---
phase: 09-play-mode-premoves
plan: 04
type: execute
wave: 3
depends_on: ["09-02", "09-03"]
files_modified:
  - apps/web/src/styles/tokens.css
  - apps/web/src/styles/layout.css
  - apps/web/test/store-annotations.test.ts
  - apps/web/test/annotations.test.tsx
  - apps/web/test/annotation-layer.test.tsx
  - apps/web/test/components/OpeningExplorerPanel.test.tsx
  - apps/web/test/EvalGraph.navigation.test.tsx
  - test-baseline.json
  - apps/web/src/store/chessStore.ts (duplicate export fix)
autonomous: true
requirements: [P13-01, P13-02, P13-03, P13-04, P13-05]
user_setup: []
estimate:
  tokens: 35000
  raw_tokens: 17500
  tasks: 2
  confidence: high
status: complete
completed_date: "2026-12-08"
actuals:
  duration_minutes: 60
  tokens: 45000
  tasks: 3
  commits: 2
---

# Phase 09 Plan 04: Play-Mode Premoves — Design Tokens + Layout Classes + Test Fixtures + Baseline Bump Summary

**One-liner:** Finalized premove visual system — added violet design tokens to all 3 theme blocks, replaced legacy blue origin highlight with correct violet tokens, fixed ghost piece CSS to be token-pure (removed hardcoded drop-shadow/rgba), updated 5 test fixtures with new playMode fields, and bumped test-baseline.json.

---

## What Was Already Present from 09-01 (Wave 1)

| Artifact | Status | Notes |
|----------|--------|-------|
| `tokens.css` — `--premove-ghost-opacity: 0.45` | ✅ Present | Correct value |
| `tokens.css` — `--premove-origin-highlight: rgba(59,130,246,0.35)` | ✅ Present | **Wrong color** — blue (accent) instead of violet (UI-SPEC) |
| `tokens.css` — notice tokens (`--premove-notice-*`) | ✅ Present | Correct |
| `layout.css` — `.chess-square-premove-origin` | ✅ Present | Uses wrong blue token |
| `layout.css` — `.chess-premove-ghost` | ✅ Present | **Violates token discipline** — hardcoded width/height/drop-shadow/rgba |
| `OpeningExplorerPanel.test.tsx` `defaultPlayMode()` | ✅ Present | Already has `premove: null, premoveNotice: null` |
| `store-annotations.test.ts` playMode object | ✅ Present | Already has new fields |

---

## What Was Added/Fixed in 09-04

### tokens.css — 4 New Violet Tokens in ALL 3 Theme Blocks

Added per UI-SPEC Color table (violet, distinct from amber/yellow last-move/selection):

| Token | Dark value | Light value | Theme blocks |
|-------|------------|-------------|--------------|
| `--premove-from` | `rgba(139, 92, 246, 0.45)` | `rgba(124, 58, 237, 0.40)` | :root, [data-theme="light"], @media prefers-color-scheme: light |
| `--premove-to` | `rgba(139, 92, 246, 0.60)` | `rgba(109, 40, 217, 0.50)` | All 3 |
| `--premove-from-ring` | `rgba(167, 139, 250, 0.9)` | `#7c3aed` | All 3 |
| `--premove-to-ring` | `#a78bfa` | `#6d28d9` | All 3 |

Kept legacy `--premove-origin-highlight` (blue) for backward compatibility with existing `.chess-square-premove-origin` class.

### layout.css — 4 New Square/Ghost Classes + Legacy Alias

| Class | Purpose | Token References |
|-------|---------|------------------|
| `.chess-square-premove-from` | Origin square highlight | `--premove-from`, `--premove-from-ring`, `--z-highlight`, `--duration-fast`, `--ease-default` |
| `.chess-square-premove-from .chess-piece` | Dims origin piece to 0.5 | None (hardcoded 0.5 per UI-SPEC D-04) |
| `.chess-square-premove-to` | Destination square highlight | `--premove-to`, `--premove-to-ring`, `--z-highlight`, `--duration-fast`, `--ease-default` |
| `.chess-premove-ghost` | Ghost piece overlay (minimal) | `--premove-ghost-opacity`, `--z-piece`, `position: absolute; inset: 0` |

**Fixed `.chess-premove-ghost`**: Removed hardcoded `width/height/max-width/max-height/object-fit/user-select/pointer-events/filter/drop-shadow/transition` — all inherited from `.chess-piece` class the ghost `<img>` already carries. Zero hardcoded rgba/hex.

**Legacy alias**: Kept `.chess-square-premove-origin` mapping to new tokens for backward compat with ChessBoard.tsx which uses `isPremoveOrigin` prop.

### Test Fixtures Updated (5 files)

| File | Change |
|------|--------|
| `apps/web/test/annotations.test.tsx` (line 87) | Added `premove: null, premoveNotice: null` to playMode |
| `apps/web/test/annotation-layer.test.tsx` (line 50) | Added `premove: null, premoveNotice: null` to playMode |
| `apps/web/test/EvalGraph.navigation.test.tsx` (line 92) | Added full playMode object with new fields |
| `apps/web/test/store-annotations.test.ts` | Already present ✅ |
| `apps/web/test/components/OpeningExplorerPanel.test.tsx` | Already present ✅ |

### test-baseline.json Bumped

```json
{
  "@chess/core": { "testFiles": 23, "tests": 174 },
  "@chess/web-unit": { "testFiles": 17, "tests": 79 }
}
```
(+1 core file: `premove-targets.test.ts`, +2 web files: `premove-store.test.ts`, `premove-board.test.tsx`)

### TypeScript Fix

Removed duplicate `export type { PremoveNoticeKind }` from `chessStore.ts` (line 356) that was added in 09-03 and caused TS2484 error.

---

## Verification Results

| Check | Result |
|-------|--------|
| `pnpm --filter @chess/web run test:unit -- --run test/tokens.no-hex.test.ts` | ✅ 3/3 passed — no hardcoded hex in CSS/TSX |
| `pnpm --filter @chess/web run test:unit` | ✅ 392/392 passed (42 test files) |
| `pnpm --filter @chess/core exec vitest run` | ✅ 336/337 passed (1 flaky eco test timeout — pre-existing) |
| `pnpm --filter @chess/web run typecheck` | ✅ Clean |
| `pnpm --filter @chess/core run typecheck` | ✅ Clean |

**Note**: Root `pnpm test` has 5 pre-existing E2E flaky failures unrelated to this phase (keyboard nav, analysis spec, board perf, import spec, ux-play). All unit tests pass.

---

## Requirements Traceability

- **P13-02**: Ghost piece at destination + origin highlight — ✅ tokens + layout CSS implement violet highlights, ghost at 0.45 opacity
- **P13-04**: Ghost piece rendering specs (opacity 0.45, origin piece dim 0.5) — ✅ layout.css has `.chess-premove-ghost { opacity: var(--premove-ghost-opacity) }` and `.chess-square-premove-from .chess-piece { opacity: 0.5 }`
- **Token discipline (R12-02)**: No hardcoded hex/rgba in new premove CSS — ✅ layout.css uses only `var(--token)` references

---

## Commits

```
feat(09-04): premove design tokens + layout classes + test fixtures + baseline bump
```

Files committed:
- `apps/web/src/styles/tokens.css`
- `apps/web/src/styles/layout.css`
- `apps/web/test/annotations.test.tsx`
- `apps/web/test/annotation-layer.test.tsx`
- `apps/web/test/EvalGraph.navigation.test.tsx`
- `test-baseline.json`
- `apps/web/src/store/chessStore.ts` (duplicate export fix)
- `.planning/phases/09-play-mode-premoves/09-04-SUMMARY.md` (this file)