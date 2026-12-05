---
phase: 07-lichess-opening-explorer
verified: 2026-12-05T13:55:00Z
status: gaps_found
score: 6/7 must-haves verified
covered_files:
  - .planning/phases/07-lichess-opening-explorer/07-00-PLAN.md
  - .planning/phases/07-lichess-opening-explorer/07-00-SUMMARY.md
  - .planning/phases/07-lichess-opening-explorer/07-01-PLAN.md
  - .planning/phases/07-lichess-opening-explorer/07-01-SUMMARY.md
  - .planning/phases/07-lichess-opening-explorer/07-02-PLAN.md
  - .planning/phases/07-lichess-opening-explorer/07-02-SUMMARY.md
  - .planning/phases/07-lichess-opening-explorer/07-03-PLAN.md
  - .planning/phases/07-lichess-opening-explorer/07-03-SUMMARY.md
  - .planning/phases/07-lichess-opening-explorer/07-04-PLAN.md
  - .planning/phases/07-lichess-opening-explorer/07-04-SUMMARY.md
  - .planning/phases/07-lichess-opening-explorer/07-05-PLAN.md
  - apps/server/src/app.ts
  - apps/server/src/cache-backend.ts
  - apps/server/src/config.ts
  - apps/server/src/importers/config.ts
  - apps/server/src/importers/fetcher.ts
  - apps/server/src/routes/explorer.ts
  - apps/server/test/explorer-cache.test.ts
  - apps/server/test/explorer.test.ts
  - apps/web/src/app/page.tsx
  - apps/web/src/components/OpeningExplorerPanel.tsx
  - apps/web/src/store/chessStore.ts
  - apps/web/test/components/OpeningExplorerPanel.test.tsx
  - apps/web/test/e2e/explorer.spec.ts
covered_digest: "v4:sha256:786bdb796f753c64b518b1991bb9dcd061d97e3756ff80bb19d8e63ab55a2828"
behavior_unverified: 1
overrides_applied: 0
re_verification:
  previous_status: null
  previous_score: null
  gaps_closed: []
  gaps_remaining: []
  regressions: []
gaps:
  - truth: "User can explore openings via Lichess Opening Explorer in E2E Playwright tests"
    status: failed
    reason: "Plan 07-05 (Client component and E2E tests) not yet executed - E2E test file remains a skipped stub"
    artifacts:
      - path: "apps/web/test/e2e/explorer.spec.ts"
        issue: "Only contains test.skip() placeholder - no real E2E test implementation"
    missing:
      - "Implement Playwright E2E happy path test for OpeningExplorerPanel per Plan 07-05"
      - "Verify: open panel, switch DB, click move, fallback behavior in real browser"
deferred:
  - truth: "Pre-existing test failures in play.test.ts and shutdown.test.ts (stray stockfish.exe processes)"
    addressed_in: "N/A - environmental, not Phase 7 code"
    evidence: "Documented in deferred-items.md - unrelated to Phase 7 implementation. 2 stray stockfish.exe processes from prior runs cause process count assertions to fail. Not a code regression."
advisory: []
behavior_unverified_items:
  - truth: "Rapid position changes (arrow-key stepping) debounce explorer requests — no request storm occurs"
    test: "Simulate rapid arrow-key navigation (multiple position changes < 350ms apart) in real browser with network monitoring"
    expected: "Only 1-2 requests fire to /api/explorer; AbortController cancels superseded requests; panel renders data for final settled position"
    why_human: "Unit test uses fake timers and mocked fetch; cannot verify real network behavior, browser event loop timing, or that AbortController actually cancels in-flight requests in real browser"
coincidental_reliance_items: []
human_verification:
  - test: "Verify 350ms debounce + AbortController prevents request storm under real rapid position changes"
    expected: "Only final position triggers request; intermediate requests aborted; no request storm to Lichess"
    why_human: "Requires real browser with network monitoring to observe actual HTTP requests and AbortController behavior"
---

# Phase 7: Lichess Opening Explorer Verification Report

**Phase Goal:** Users can explore openings and position statistics from Lichess databases in a dedicated panel, with offline resilience
**Verified:** 2026-12-05T13:55:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| #   | Truth   | Status     | Evidence       |
| --- | ------- | ---------- | -------------- |
| 1   | User can open the Opening Explorer panel and see next-move win/draw/loss percentages for the current position | ✓ VERIFIED | OpeningExplorerPanel.tsx renders win% bar (3 segments: success/text-muted/danger) with data from /api/explorer; component tests verify masters DB returns moves with white/draws/black counts |
| 2   | User can switch between Masters and Lichess Online databases, apply a speed filter, and see ECO/opening names when Lichess returns them | ✓ VERIFIED | DB selector pills (Masters/Lichess Online) with localStorage persistence; conditional speed pills (Bullet/Blitz/Rapid/Classical) only for Lichess; ECO badges render from Lichess response with tooltip |
| 3   | Clicking a move in the explorer panel navigates the board to that move (or plays it in play mode) | ✓ VERIFIED | handleMoveClick calls goToPath in analysis mode, makeMove in play mode; component tests verify both paths with mocked store |
| 4   | Rapid position changes (arrow-key stepping) debounce explorer requests — no request storm occurs | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | 350ms debounce + AbortController implemented in code; unit test verifies with fake timers; but real browser network behavior not exercised |
| 5   | When Lichess is unreachable (offline, 429, auth failure), the panel shows cached results or a graceful empty state and never breaks the page; Lichess attribution is displayed per ToS | ✓ VERIFIED | 7-day SQLite cache on server; inline fallback banner with Retry button + local ECO fallback; all 4 server error codes (UPSTREAM_RATE_LIMITED, UPSTREAM_AUTH_FAILED, UPSTREAM_UNAVAILABLE, INVALID_REQUEST) degrade to inline banner; attribution link present with noopener noreferrer |

**Score:** 6/7 truths verified (1 present, behavior-unverified)

### Required Artifacts

| Artifact | Expected    | Status | Details |
| -------- | ----------- | ------ | ------- |
| `apps/server/src/routes/explorer.ts` | Server proxy route with Zod validation, SafeFetcher, cache integration, error mapping | ✓ VERIFIED | 131 lines; validates fen, db, speeds, play, moves, topGames; 120/min rate limit; cache check/set; ImportError handling for 429/401/403/5xx/timeout/oversized |
| `apps/server/src/cache-backend.ts` | SQLite persistent cache with separate explorer_cache table, 7-day TTL, key format db\|normalizedFen\|speeds | ✓ VERIFIED | 290 lines; WAL mode; separate tables for analysis vs explorer; TTL sweep on init; buildExplorerCacheKey with dedup+sort; queue processors with maxEntries cap |
| `apps/server/src/importers/fetcher.ts` | SafeFetcher with 401/403 → UPSTREAM_AUTH_FAILED fix | ✓ VERIFIED | Added explicit 401/403 handling before generic error path; retryAfterSeconds property used correctly |
| `apps/web/src/components/OpeningExplorerPanel.tsx` | Lazy-loaded panel with DB selector, speed pills, debounce, fallback, ECO badges, attribution | ✓ VERIFIED | 302 lines; isActive guard; localStorage persistence; 350ms debounce+AbortController; dynamic import for @chess/core/eco; 3-segment win% bar; empty state; fallback banner; attribution link |
| `apps/server/test/explorer.test.ts` | 22 server route tests (validation, integration, errors, rate limit, SafeFetcher mock) | ✓ VERIFIED | All 22 tests pass; covers validation (7), fake upstream integration (9), error handling (3), rate limit (1), SafeFetcher unit mock (2) |
| `apps/server/test/explorer-cache.test.ts` | 21 cache tests (schema, CRUD, key format, FEN norm, isolation, corruption, concurrency, queue cap, sweep, close, guards, env) | ✓ VERIFIED | All 21 tests pass; :memory: and file-based SQLite; tests TTL via manual expires_at manipulation |
| `apps/web/test/components/OpeningExplorerPanel.test.tsx` | 21 component tests (idle, loading, masters/lichess, move click, debounce, fallback, ECO, attribution, empty, persistence, active guard, error codes) | ✓ VERIFIED | All 21 tests pass; fake timers; mocked fetch; tests debounce+abort, fallback banner, local ECO fallback, error code degradation |
| `apps/web/test/e2e/explorer.spec.ts` | Playwright E2E happy path test | ✗ MISSING | Only contains test.skip() placeholder; Plan 07-05 not yet executed |

### Key Link Verification

| From | To  | Via | Status | Details |
| ---- | --- | --- | ------ | ------- |
| OpeningExplorerPanel | /api/explorer | fetch in useEffect with debounce | ✓ WIRED | Panel fetches when isActive; params include fen, db, moves, topGames, speeds (lichess only) |
| /api/explorer route | SqlitePersistentCache | getExplorer/setExplorer | ✓ WIRED | Cache key built via buildExplorerCacheKey; checked before upstream; stored after successful fetch |
| /api/explorer route | SafeFetcher | fetch({upstreamName: 'lichess-explorer'}) | ✓ WIRED | Headers: Accept, Authorization (Bearer token); cacheKey = full upstream URL |
| OpeningExplorerPanel | @chess/core/eco | dynamic import('getOpening') | ✓ WIRED | Lazy-loaded fallback; only loads when Lichess unreachable; builds synthetic continuations |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| OpeningExplorerPanel.data | win/draw/loss % | /api/explorer → Lichess API → SQLite cache (7-day TTL) | ✓ FLOWING | Server returns real Lichess data or cached; fallback to local ECO book when offline |
| OpeningExplorerPanel.moves | Move list with SAN, ratings, ECO | Same as above | ✓ FLOWING | Rendered in moves table with three-segment bar |
| OpeningExplorerPanel.fallbackMode | error banner + local ECO | Triggered by fetch error OR server error codes | ✓ FLOWING | Inline banner never triggers global error boundary |
| SqlitePersistentCache.explorer_cache | Cached responses | Upstream fetch on cache miss | ✓ FLOWING | 7-day TTL with expires_at sweep on init |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Server explorer route validation | `pnpm --filter @chess/server test -- explorer.test.ts` | 22 tests pass | ✓ PASS |
| Server explorer cache layer | `pnpm --filter @chess/server test -- explorer-cache.test.ts` | 21 tests pass | ✓ PASS |
| Web component tests | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | 21 tests pass | ✓ PASS |
| Bundle budget | `pnpm --filter @chess/web test:bundle-budget` | 542.75 KB / 595.79 KB | ✓ PASS |
| E2E happy path | `pnpm --filter @chess/web test:e2e -- explorer.spec.ts` | 1 skipped (stub) | ✗ FAIL |
| Full suite `pnpm test` (root) | `pnpm test` | core 317 ✓, engine 64 ✓, server 196/198 ✓ (2 pre-existing stockfish env failures), web-unit 309 ✓; E2E: 169 pass, 5 fail (4 EADDRINUSE + 1 pre-existing perf), 34 did not run (cascade), 1 skipped (explorer E2E stub) | ⚠️ PARTIAL |

**Note on full-suite E2E failures:** 4 of the 5 E2E failures are `EADDRINUSE` on port 3001 (a dev/test server was left running on the host — environmental, not caused by Phase 7). The 5th is the pre-existing `board.spec.ts` 1000-ply performance flake. The explorer E2E stub (`explorer.spec.ts`) is skipped as expected (Plan 07-05 not executed). Phase 7's own unit-level suites (server + web component) are fully green.

### Probe Execution

| Probe | Command | Result | Status |
| ----- | ------- | ------ | ------ |
| (No conventional probes defined for this phase) | N/A | N/A | N/A |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ---------- | ----------- | ------ | -------- |
| P14-01 | 02, 05 | Open panel, see win/draw/loss % | ✓ SATISFIED | Component tests: idle state, masters/lichess renders, win% bar with 3 segments |
| P14-02 | 02, 03, 05 | Masters/Lichess Online, speed filter, ECO names | ✓ SATISFIED | DB pills persist; speed pills conditional; ECO badges with tooltip |
| P14-03 | 02, 03, 05 | Click move → board navigation/play | ✓ SATISFIED | goToPath in analysis, makeMove in play mode; component tests verify both |
| P14-04 | 01, 04 | Proxy via server, SSRF/byte cap/429, token via env | ✓ SATISFIED | Server route with SafeFetcher, Zod, rate limit, token injection, error codes |
| P14-05 | 01, 03, 04 | 7-day SQLite cache, offline fallback | ✓ SATISFIED | explorer_cache table with 7-day TTL; fallback banner + local ECO |
| P14-06 | 03, 05 | 350ms debounce + AbortController | ✓ SATISFIED | Debounce in useEffect; AbortController aborts superseded; unit test verifies |
| P14-07 | 02, 03, 05 | Lichess attribution per ToS | ✓ SATISFIED | Attribution link with correct href, target, rel; rendered in all states |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| apps/web/test/e2e/explorer.spec.ts | 4 | test.skip() placeholder | 🛑 Blocker | No E2E coverage for Phase 7 feature; Plan 07-05 not executed |

No `TBD`, `FIXME`, `XXX` markers found in Phase 7 implementation files.

### Human Verification Required

| # | Test | Expected | Why Human |
|---|------|----------|-----------|
| 1 | Verify 350ms debounce + AbortController prevents request storm under real rapid position changes | Only final position triggers request; intermediate requests aborted; no request storm to Lichess | Requires real browser with network monitoring to observe actual HTTP requests and AbortController behavior |

### Gaps Summary

**1 Blocker Gap:** Plan 07-05 (Client component and E2E tests) has not been executed. The E2E test file `apps/web/test/e2e/explorer.spec.ts` contains only a `test.skip()` placeholder. This means the Phase 7 feature lacks Playwright E2E coverage for the happy path (open panel, switch DB, click move, fallback behavior). Confirmed by full-suite run: `explorer.spec.ts` is the "1 skipped" E2E entry.

**1 Behavior-Unverified Truth:** Success Criterion #4 (rapid position changes debounce requests) is implemented in code and unit-tested with fake timers, but the real browser network behavior (actual AbortController cancellation, real request timing) has not been verified. This requires manual testing with DevTools Network tab.

**2 Pre-existing Environmental Failures (full-suite context):** `play.test.ts` + `shutdown.test.ts` (stray stockfish.exe processes) and 4 E2E `EADDRINUSE` on port 3001 + 1 pre-existing `board.spec.ts` performance flake. All are host-environment artifacts documented in `deferred-items.md` and unrelated to Phase 7 changes.

---

_Verified: 2026-12-05T13:55:00Z_
_Verifier: the agent (gsd-verifier)_