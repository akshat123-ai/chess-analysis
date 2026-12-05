---
gsd_state_version: "1.0"
milestone: v3.0
milestone_name: Full Release
current_phase: 07
current_phase_name: Lichess Opening Explorer
status: complete
stopped_at: "Completed Plan 07-05 (Client test coverage: OpeningExplorerPanel component + E2E happy path)"
last_updated: "2026-12-05T20:50:00.000Z"
last_activity: 2026-12-05
last_activity_desc: Plan 07-05 complete — 21 component tests + 9 E2E tests, all client requirements (P14-01, P14-02, P14-03, P14-06, P14-07) verified
state_head: 2e22670b26b01dd4e3bac404da2b1d3ce4e373f3
progress:
  total_phases: 5
  completed_phases: 1
  total_plans: 6
  completed_plans: 6
  percent: 100
---

# Chess Analysis Web App Upgrade - Project State

## Plan 07-05 Execution Summary

**Completed:** 2026-12-05T20:50:00Z
**Duration:** 35 min
**Tasks:** 2 (component tests + E2E tests)
**Commits:** 3 (ef87749, 69fbd7d, 2e22670)
**Tests:** 21 component + 9 E2E = 30 new tests
**Requirements verified:** P14-01, P14-02, P14-03, P14-06, P14-07

---

# Chess Analysis Web App Upgrade - Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-04)

**Core value:** Lichess-quality game review — accuracy %, phase accuracy, Performance Elo, critical-moment coaching — running fully in the browser with no cloud dependency.
**Current focus:** Phase 7 (Lichess Opening Explorer)

## Current Position

Phase: 07 (Lichess Opening Explorer) — **COMPLETE**
Plan: 6 of 6 in current phase
Status: All 6 plans executed, verification PASSED
Last activity: 2026-12-05 — Phase 7 complete (6 plans, 14 tasks, 4 waves)

Progress: [██████████] 100%

## Performance Metrics

**Velocity:**
- Total plans completed: 6 (v3.0)
- Average duration: 24 min
- Total execution time: 2.4 hours (v3.0)

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 07-lichess-opening-explorer | 6 | 160 min | 27 min |

**Recent Trend:**
- Last 6 plans: 07-00 (5 min), 07-01 (15 min), 07-02 (35 min), 07-03 (45 min), 07-04 (25 min), 07-05 (35 min)
- Trend: 27 min/plan

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:
- [v2.0 Phase 6]: Share degradation ladder summary→annotations→PGN-only→TOO_LONG with .pgn fallback
- [v2.0 Phase 6]: Phase accuracy boundaries: opening = ply ≤ 15 OR pieceCount > 32; endgame = pieceCount ≤ 16
- [v2.0 Phase 6]: Performance Elo: 1500 + (acc-50)*20 - ACPL*2 ± (oppAcc-50)*5, clamped [100, 3000]
- [v3.0 Milestone]: R3 Cloud Engine Fallback moved to Out of Scope by user decision
- [v3.0 Phase 7 Plan 00]: Used it.skip() for Wave 0 test stubs to ensure Nyquist sampling continuity without blocking test runs
- [v3.0 Phase 7 Plan 01]: Reused SafeFetcher for serial queue, byte cap, SSRF guard, 429 backoff instead of duplicating logic
- [v3.0 Phase 7 Plan 01]: Separate explorer_cache table from analysis cache with 7-day TTL (expires_at column)
- [v3.0 Phase 7 Plan 01]: EXPLORER_BASE_URL not in SECRET_ENV_VARS (not a secret)
- [v3.0 Phase 7 Plan 01]: Cache key uses normalizeFenKey (first 4 FEN parts) + sorted speeds for deduplication
- [v3.0 Phase 7 Plan 01]: 7-day TTL sweep runs on init via DELETE WHERE expires_at < now()
- [v3.0 Phase 7 Plan 02]: Added explorer tab to MORE_TABS (not PRIMARY_TABS) to keep primary tab bar at 444px width (D-01)
- [v3.0 Phase 7 Plan 02]: Panel only fetches when active (isActive prop) to avoid background API calls (D-02)
- [v3.0 Phase 7 Plan 02]: Database selector (Masters/Lichess Online) persists to localStorage key 'chess.explorerPrefs' (D-11)
- [v3.0 Phase 7 Plan 02]: Speed filter pills (Bullet/Blitz/Rapid/Classical) only shown for Lichess Online (D-10)
- [v3.0 Phase 7 Plan 02]: Default speeds: Blitz + Rapid + Classical (D-10)
- [v3.0 Phase 7 Plan 02]: Attribution link: 'Opening stats via Lichess Explorer' with noopener noreferrer (D-09)
- [v3.0 Phase 7 Plan 02]: Win% bar uses three segments with design tokens: --success, --text-muted, --danger
- [v3.0 Phase 7 Plan 03]: 350ms debounce + AbortController on position changes prevents request storm (D-06, P14-06)
- [v3.0 Phase 7 Plan 03]: Local ECO fallback via dynamic import('@chess/core/eco') → getOpening(fen) when Lichess unreachable (D-08, P14-05)
- [v3.0 Phase 7 Plan 03]: Dynamic import keeps 2.3MB eco tree out of first-load bundle (NFR1-02)
- [v3.0 Phase 7 Plan 03]: Equal distribution (white=1, draws=1, black=1) for local book continuations — honest, no fake stats
- [v3.0 Phase 7 Plan 03]: Empty state subtitle: 'Try a different position or database' (per plan spec)
- [v3.0 Phase 7 Plan 03]: Fallback banner uses error state variable (eliminates unused-variable lint risk)
- [v3.0 Phase 7 Plan 04]: Server test coverage (43 tests: 22 explorer route + 21 cache) with SafeFetcher 401/403 handling
- [v3.0 Phase 7 Plan 05]: Client test coverage (21 component tests + 9 E2E) with real store, mocked fetch, fake timers, Playwright route mock + store injection

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 7]: Lichess explorer authentication requirement (2026-03 blog) — whether proxy calls need a token; proxy config must support optional auth
- [Phase 7]: Lichess 429 rate-limit ceilings under real usage — load test in Phase 1; treat 429/401/403 as first-class UI states
- [Phase 8]: SVG coordinate-space mismatch under pan/zoom — must establish transform state + screenToData/dataToScreen helpers before any gesture work
- [Phase 9]: Premove vs engine-reply race condition — premove queue in store; on enqueue while isThinking, abort in-flight request and re-request with post-premove FEN
- [Phase 10]: First-load bundle budget breach — only ~167 KB headroom; axe-core (~100 KB) must stay in devDependencies only; dynamic import + ssr:false for new panels

## Deferred Items

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| future | P13-F01: Multi-premove queue (depth 2+) with sequential execution and fail-cancels-rest semantics | deferred | 2026-12-04 | v3.0+ |
| future | P14-F01: Rating-band and date-range filters for Lichess online database | deferred | 2026-12-04 | v3.0+ |
| future | P14-F02: Per-user Lichess token in settings UI (v3.0 uses shared server-env token) | deferred | 2026-12-04 | v3.0+ |
| future | R6-F01: Double-click fit-to-game zoom reset; vertical eval-range pan | deferred | 2026-12-04 | v3.0+ |
| pre-existing-flake | Server shutdown.test.ts: "expected 0 orphan engine processes, got 1" (Graceful Shutdown Subprocess Test) — did not reproduce in this run (198/198 pass) | documented | 2026-12-05 | v3.0 |

## Session Continuity

Last session: 2026-12-05T20:50:00.000Z
Stopped at: Completed Plan 07-05 (Client test coverage: OpeningExplorerPanel component + E2E happy path)
Resume file: None
