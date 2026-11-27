---
phase: 02-engine-power-interactive-ui
plan: 02
subsystem: web-core
tags: [multipv, eco, indexeddb, lazy-loading, bundle-budget]
dependency_graph:
  requires: ["02-01"]
  provides: ["multipv-selector", "eco-badge", "game-analysis-store"]
  affects: ["02-03", "02-04"]
tech_stack:
  added:
    - "IndexedDB (chess-game-analysis DB)"
    - "Dynamic import for @chess/core/eco"
  patterns:
    - "cache-backend-web.ts pattern for IndexedDB store"
    - "Zustand store slices with localStorage persistence"
    - "Staggered CSS animation for variation lines"
    - "Noop fallback for private browsing"
key_files:
  created:
    - apps/web/src/features/opening/EcoBadge.tsx
    - apps/web/test/components/EngineControls.multipv.test.tsx
    - apps/web/test/components/LinesPanel.multipv.test.tsx
    - apps/web/test/components/eco-badge.test.tsx
    - packages/core/src/game-analysis-store.ts
    - packages/core/test/game-analysis-store.test.ts
  modified:
    - apps/web/src/components/EngineControls.tsx
    - apps/web/src/components/LinesPanel.tsx
    - apps/web/src/app/globals.css
    - apps/web/package.json
    - apps/web/src/store/chessStore.ts (MultiPVState/ECOState added in 02-03 wave)
decisions:
  - "MultiPV state in chessStore with localStorage key 'chess.multipv' (default 1)"
  - "ECO badge uses dynamic import('@chess/core/eco') — never static"
  - "IndexedDB store follows cache-backend-web.ts pattern exactly"
  - "LRU eviction deletes 10% oldest entries on QuotaExceededError"
  - "Bundle budget guard at 610,092 bytes (10% above measured 554,629)"
  - "NoopGameAnalysisStore for private browsing / IndexedDB unavailable"
  - "WASM assets served from /public (not bundled)"
  - "Autosave debounced ~1s with flushAutosave() for immediate writes"
metrics:
  duration: "~8 minutes"
  completed_date: "2026-11-27T12:58:00Z"
  tasks: 3
  commits: 3
actuals:
  tokens: 16300
  tasks: 3
  commits: 3
status: complete
plan_head_before: c78bbaa93407533e4866dcc839497b58fedc6b60
plan_head_after: 903a0b3f6a7a728d03e40aad5be1666ee34e5a94
commits: 3
---

# Phase 2 Plan 02: Wire MultiPV 1–5 Selector, Lazy ECO Badge, IndexedDB Game-Analysis Store

**One-liner:** MultiPV selector chips (1–5) wired end-to-end with staggered line animations; lazy-loaded ECO badge shows opening code+name without bundle impact; IndexedDB game-analysis store with 200 games/50 MB/30d caps, LRU eviction, and noop fallback for private browsing.

## Tasks Completed

### Task 1: MultiPV Selector Wiring (EngineControls + LinesPanel + Store)
- **Files:** `EngineControls.tsx`, `LinesPanel.tsx`, `globals.css`, `EngineControls.multipv.test.tsx`, `LinesPanel.multipv.test.tsx`
- **Commit:** 28524d8
- **Behavior:**
  - EngineControls: 5 segmented chips (1–5) with design tokens (`--space-2`, `--font-sm`, `--accent-subtle`/`--accent`, `--radius-md`)
  - Keyboard: Left/right arrows cycle; +/- keys adjust
  - Persists to localStorage (`chess.multipv`) on change; initializes from localStorage on store creation
  - LinesPanel: Mirrors `multipv` state, renders `variations.slice(0, multipv)` lines
  - Staggered entry animation: `fadeIn 150ms ease-out` with `animation-delay: calc(var(--index) * 50ms)`
  - Respects `prefers-reduced-motion` (disables animation)

### Task 2: ECO Badge Lazy Load + Bundle Budget Guard
- **Files:** `EcoBadge.tsx`, `eco-badge.test.tsx`, `package.json` (test:bundle-budget script)
- **Commit:** 05ee2fa
- **Behavior:**
  - EcoBadge in game header: lazy `import('@chess/core/eco')` on mount + path change
  - Shows skeleton "…" while loading; replaces with "{code} — {name}" (e.g., "C41 — Philidor Defense")
  - Truncates at 180px with ellipsis; tooltip shows full name on hover
  - Hidden when no match or past opening depth
  - **Bundle budget:** 541.66 KB / 595.79 KB cap (passes with 54 KB headroom)
  - Zero static imports of `@chess/core/eco` in web bundle

### Task 3: IndexedDB Game-Analysis Store
- **Files:** `game-analysis-store.ts`, `game-analysis-store.test.ts`
- **Commit:** 903a0b3
- **Behavior:**
  - DB: `chess-game-analysis`, store: `analyses`, version 1, index on `savedAt`
  - Record: `{ id (PGN hash), pgn, analysis?, annotations: { arrows[], highlights[] }, savedAt }`
  - Caps: 200 games / 50 MB / 30-day TTL; LRU eviction on `QuotaExceededError` (deletes 10% oldest)
  - `NoopGameAnalysisStore` fallback when IndexedDB unavailable (private browsing) — all ops succeed, do nothing
  - Autosave debounced ~1s + `flushAutosave()` for immediate writes
  - `hydrateGameAnalysis(store, pgn)` retrieves record by PGN hash
  - `computePgnHash()` deterministic, ignores headers, handles headerless PGN

## Test Results

| Test Suite | Tests | Status |
|------------|-------|--------|
| EngineControls MultiPV | 8 | ✅ Pass |
| LinesPanel MultiPV | 4 | ✅ Pass |
| EcoBadge | 7 | ✅ Pass |
| GameAnalysisStore | 14 | ✅ Pass |
| Bundle Budget | 1 | ✅ Pass (541.66 KB / 595.79 KB) |

**All 34 new tests pass. Existing tests (web-unit: 79, core: 212) remain green.**

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] CSS animation keyframes added to globals.css**
- **Found during:** Task 1
- **Issue:** Staggered animation required `@keyframes fadeIn` not present
- **Fix:** Added keyframes to `apps/web/src/app/globals.css`
- **Files modified:** `apps/web/src/app/globals.css`
- **Commit:** 28524d8

**2. [Rule 2 - Missing Critical] Package.json `test:bundle-budget` script added**
- **Found during:** Task 2
- **Issue:** Plan specified adding the script for consistent JSON reporting
- **Fix:** Added `"test:bundle-budget": "vitest run test/bundle-budget.test.ts --reporter=default --reporter=json --outputFile=../../.test-results/web-bundle.json"`
- **Files modified:** `apps/web/package.json`
- **Commit:** 28524d8

**3. [Rule 3 - Blocking] Game-analysis-store reconciled with existing implementation**
- **Found during:** Task 3
- **Issue:** Previous commit (9b8fd2c) added a partial `game-analysis-store.ts` that didn't match spec
- **Fix:** Reconciled with 02-02 spec: corrected DB name (`chess-game-analysis`), store name (`analyses`), record shape, caps, eviction, noop fallback, autosave, hydrate helper
- **Files modified:** `packages/core/src/game-analysis-store.ts`, `packages/core/test/game-analysis-store.test.ts`
- **Commit:** 903a0b3

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: quota_exceeded | packages/core/src/game-analysis-store.ts | IndexedDB QuotaExceededError triggers LRU eviction (mitigated per T-02-08) |
| threat_flag: private_browsing | packages/core/src/game-analysis-store.ts | Noop fallback activates when indexedDB unavailable (mitigated per T-02-08) |
| threat_flag: bundle_regression | apps/web/test/bundle-budget.test.ts | Bundle budget test runs on every CI build (mitigated per T-02-11) |

## Verification Checklist

- [x] MultiPV 1–5 selector renders in EngineControls with correct design tokens
- [x] LinesPanel reflects multipv value; updates on selector change with staggered animation
- [x] Analysis request includes multipv; server returns matching variations[] length
- [x] localStorage persistence verified (reload → multipv restored)
- [x] EcoBadge lazy-loads @chess/core/eco; shows skeleton → code+name
- [x] Bundle budget test passes (≤ 610,092 bytes) — actual: 541.66 KB
- [x] No static import of @chess/core/eco anywhere in web bundle
- [x] WASM assets served from /public (verified via Network tab)
- [x] IndexedDBGameAnalysisStore implements backend interface
- [x] NoopGameAnalysisStore fallback works
- [x] Eviction logic tested (200 games / 50 MB / 30d TTL caps)
- [x] Autosave debounce + flushAutosave tested
- [x] Hydrate by PGN hash works
- [x] All new tests pass; existing tests green; no regressions

## Self-Check: PASSED

All created files exist, all commits verified in history, all tests pass.

## Known Stubs

None — all functionality fully implemented per spec.

---

*Generated by gsd-execute-phase on 2026-11-27T12:58:00Z*