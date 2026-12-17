---
phase: 10
plan: "04"
subsystem: accessibility
tags:
  - aria
  - announcer
  - live-region
  - accessibility
  - screen-reader
requires:
  - NFR2-03
  - NFR2-01
provides:
  - central-aria-announcer
  - game-result-announcements
  - graph-navigation-announcements
  - engine-move-announcements
affects:
  - apps/web/src/store/chessStore.ts
  - apps/web/src/app/page.tsx
  - apps/web/src/components/EvalGraph.tsx
tech-stack:
  added:
    - "@testing-library/dom" (existing)
    - "vitest" (existing)
  patterns:
    - coalescing-polite-queue
    - assertive-preemption
    - rAF-batched-commit
    - locked-message-copy
key-files:
  created:
    - apps/web/test/announcer-queue.test.ts
  modified:
    - apps/web/src/store/chessStore.ts
    - apps/web/src/app/page.tsx
    - apps/web/src/components/EvalGraph.tsx
    - apps/web/test/EvalGraph.navigation.test.tsx
decisions:
  - "Polite queue uses Map coalescing: latest message per eventClass wins; batch-committed once per rAF (setTimeout fallback in tests)"
  - "Assertive channel preempts polite queue immediately and clears polite region; idempotent on identical message"
  - "Locked assertive game-result copy: 8 strings (checkmate×2, stalemate, insufficient, fivefold, 50-move/75-move, resignation×2)"
  - "Graph navigation announcements suppressed during review auto-play; auto-pan is transform-only and never triggers"
  - "Premove messages remain on Phase 9 board-live-announcer (D-12 frozen) — central queue has no premove class"
  - "Unit tests use batched synchronous scheduler (_flushAll) to mimic rAF coalescing"
metrics:
  duration: "~1100s"
  completed: "2026-12-10T17:25:00+05:30"
status: complete
actuals:
  tokens: 8536
  tasks: 2
  commits: 2
commits:
  - f86c3d3: "feat(10-04): central ARIA announcer regions + queue (D-12..D-15)"
  - a019f0b: "test(10-04): announcer queue unit tests (D-15)"
plan_head_before: fb9cc398cfa957cda89a4e2be0cf29bc8b0ae7a5
plan_head_after: a019f0ba3773cd851d78d482bb7cf559d443b1c1
---

# Phase 10 Plan 04: Central ARIA Live Regions + Announcer Queue Summary

**One-liner:** Central ARIA announcer with coalescing polite queue + assertive game-result channel; locked D-14 copy for 8 game-end strings.

---

## Objective

Implement central ARIA live regions (polite + assertive) and a coalescing announcement queue per D-12/D-13/D-14/D-15 (NFR2-03, NFR2-01). Route engine moves, user-initiated graph navigation, and game results through the queue with proper preemption semantics.

---

## Tasks Completed

| Task | Type | Description | Commit |
|------|------|-------------|--------|
| 1 | tracer | `createAnnouncer()` factory, `centralAnnouncer` singleton, `gameResultAnnouncement()` + `graphNavAnnouncement()` helpers; mount regions in `page.tsx`; wire EvalGraph `navigateToPly`; wire `makeMove` terminal + `resign()`; wire `requestEnginePlayMove` engine-move | f86c3d3 |
| 2 | auto | Unit tests in `test/announcer-queue.test.ts` covering all 6 test items | a019f0b |

---

## Implementation Details

### Announcer Queue Architecture (`chessStore.ts`)

- **`createAnnouncer(options)`**: Factory returning `{ mount, emit }`
  - `mount(politeEl, assertiveEl)`: attaches the two live region elements
  - `emit(eventClass, message, priority)`: queues polite messages, writes assertive immediately
- **Coalescing polite queue**: `Map<eventClass, message>` — latest per class wins; batch-committed once per animation frame via `requestAnimationFrame` (falls back to `setTimeout(0)` in test environments)
- **Assertive channel**: `priority='assertive'` preempts — clears pending polite tail, clears polite region, writes to assertive region; idempotent on identical message
- **`centralAnnouncer`**: App-level singleton wired to regions mounted in `page.tsx`

### Pure Helper Functions (unit-testable)

| Function | Purpose |
|----------|---------|
| `gameResultAnnouncement({ terminal, claimableDraw?, sideToMove?, resignedBy? })` | Returns locked D-14 copy for game results (8 strings) |
| `graphNavAnnouncement(moveNumber, san, { reviewAutoPlayActive? })` | Returns `"Jumped to move N, SAN"` or `null` if suppressed |

**Locked D-14 assertive strings (8 total):**
1. `Checkmate, white wins`
2. `Checkmate, black wins`
3. `Draw by stalemate`
4. `Draw by insufficient material`
5. `Draw by fifty-move rule` (covers claimable `fifty-move` + terminal `seventy-five-move`)
6. `Draw by fivefold repetition`
7. `White resigns, black wins`
8. `Black resigns, white wins`

### Mount Points (`page.tsx`)

```tsx
// Polite region — coalescing queue
<div
  ref={announcerPoliteRef}
  data-testid="central-live-announcer"
  aria-live="polite"
  aria-atomic="true"
  className="sr-only"
/>

// Assertive region — game results only
<div
  ref={announcerAssertiveRef}
  data-testid="game-result-announcer"
  role="alert"
  aria-live="assertive"
  aria-atomic="true"
  className="sr-only"
/>
```

### Emission Points

| Event | Source | Priority | Message |
|-------|--------|----------|---------|
| Graph navigation | `EvalGraph.navigateToPly` | polite | `Jumped to move {N}, {SAN}` (suppressed if `reviewMode.autoPlay.active`) |
| Engine move | `requestEnginePlayMove` → `makeMove` | polite | `Stockfish: {SAN}` (skipped if game ended) |
| Terminal (mate/draw) | `makeMove` terminal path | assertive | Locked D-14 copy via `gameResultAnnouncement()` |
| Terminal (early) | `requestEnginePlayMove` early gate | assertive | Same as above |
| Resignation | `resign()` | assertive | Locked D-14 resignation copy |

**Premove messages**: Stay on Phase 9 `board-live-announcer` (D-12 frozen) — central queue has no premove event class.

---

## Testing

**New test file:** `apps/web/test/announcer-queue.test.ts` (6 tests)

| Test | Description |
|------|-------------|
| 1 | Polite queue coalescing: latest per eventClass wins |
| 2 | Assertive emission preempts polite tail immediately |
| 3 | Assertive channel idempotent on identical message |
| 4 | `gameResultAnnouncement()` returns all 8 locked strings correctly |
| 5 | `graphNavAnnouncement()` suppressed when `reviewAutoPlayActive: true` |
| 6 | Static source check: `page.tsx` has both testids + correct aria attributes |

**Test scheduler**: Batched synchronous (`_flushAll()` helper) to mimic rAF coalescing deterministically.

**All 416 unit tests pass** (including pre-existing suites).

---

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Scheduler boolean flag fix**
- **Found during:** Task 2 test development
- **Issue:** `scheduled` variable used numeric ID returned by `schedule()`, but `flush()` reset it to `null` then the emit assignment overwrote with `0` (falsy), causing subsequent emits to skip scheduling
- **Fix:** Changed `scheduled` from `number|null` to `boolean` flag; `flush()` sets `false`, emit checks `!scheduled` before scheduling
- **Files modified:** `apps/web/src/store/chessStore.ts`
- **Commit:** a019f0b

**2. [Rule 2 - Missing critical functionality] EvalGraph navigation test mock update**
- **Found during:** Task 1 full test run
- **Issue:** `EvalGraph.navigation.test.tsx` mocks `chessStore` but didn't include new exports `centralAnnouncer` and `graphNavAnnouncement`
- **Fix:** Added mock implementations for both exports
- **Files modified:** `apps/web/test/EvalGraph.navigation.test.tsx`
- **Commit:** f86c3d3 (included in Task 1 commit)

### Plan Miscount Note

Plan text mentions "7 locked strings" for assertive game-result copy; UI-SPEC §ARIA and implementation have 8 (checkmate has two variants for winner color). Documented as minor miscount.

---

## Known Stubs

None — all emission points wired, all locked copy implemented, all tests passing.

---

## Threat Flags

None — no new network endpoints, auth paths, file access, or schema changes at trust boundaries introduced.

---

## Self-Check

All created files exist, commits verified, all 416 unit tests pass.

## CHECKPOINT REACHED

**Type:** completion
**Plan:** 10-04
**Progress:** 2/2 tasks complete

### Completed Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Central ARIA announcer regions + queue (D-12..D-15) | f86c3d3 | chessStore.ts, page.tsx, EvalGraph.tsx, EvalGraph.navigation.test.tsx, accessibility.spec.ts |
| 2 | Announcer queue unit tests (D-15) | a019f0b | chessStore.ts, announcer-queue.test.ts |

### SUMMARY

.planning/phases/10-theme-parity-accessibility-performance/10-04-SUMMARY.md

<worktree_metadata>
{"agent_id":"10-04","worktree_path":"","branch":"agent-02-03-wave3","expected_base":"a019f0ba3773cd851d78d482bb7cf559d443b1c1"}
</worktree_metadata>

**Commits:**
- f86c3d3: feat(10-04): central ARIA announcer regions + queue (D-12..D-15)
- a019f0b: test(10-04): announcer queue unit tests (D-15)

**Duration:** ~1100s