---
gsd_state_version: "1.0"
milestone: v3.0
milestone_name: Full Release
current_phase: 08
current_phase_name: Interactive Eval Graph + Tooltips
status: in_progress
stopped_at: Phase 8 Plan 00 complete (Wave 0)
last_updated: "2026-12-06T17:03:00.000Z"
last_activity: 2026-12-06
last_activity_desc: Plan 08-00 complete — 8 test stub files + Phase 8 design tokens (--class-*, --graph-*) in tokens.css
state_head: 9afd66447fe2ec7b4e416f040d291fd5335bfcda
progress:
  total_phases: 5
  completed_phases: 1
  total_plans: 14
  completed_plans: 7
  percent: 25
---

# Chess Analysis Web App Upgrade - Project State

## Plan 08-00 Execution Summary

**Completed:** 2026-12-06T17:03:00Z
**Duration:** 12 min
**Tasks:** 2 (test stubs + design tokens)
**Files created:** 8 test files (root + apps/web), 2 stub components
**Files modified:** tokens.css (Phase 8 tokens)
**Tests:** 28 new skipped tests (Nyquist gates for Waves 1-3)

---

# Chess Analysis Web App Upgrade - Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-04)

**Core value:** Lichess-quality game review — accuracy %, phase accuracy, Performance Elo, critical-moment coaching — running fully in the browser with no cloud dependency.
**Current focus:** Phase 8 (Interactive Eval Graph + Tooltips)

## Current Position

Phase: 08 (Interactive Eval Graph + Tooltips) — **IN PROGRESS**
Plan: 0 of 4 in current phase
Status: Wave 0 complete (Plan 08-00)
Last activity: 2026-12-06 — Phase 8 Wave 0 complete (8 test stubs + design tokens)

Progress: [███░░░░░░░] 25%

## Performance Metrics

**Velocity:**
- Total plans completed: 6 (v3.0)
- Average duration: 24 min
- Total execution time: 2.4 hours (v3.0)

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 07-lichess-opening-explorer | 6 | 160 min | 27 min |
| 08-interactive-eval-graph-tooltips | 1 | 12 min | 12 min |

**Recent Trend:**
- Last 7 plans: 07-00 (5 min), 07-01 (15 min), 07-02 (35 min), 07-03 (45 min), 07-04 (25 min), 07-05 (35 min), 08-00 (12 min)
- Trend: 24 min/plan (7-plan avg)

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
- [v3.0 Phase 8 Plan 00]: Test files created in both tests/ (root) and apps/web/test/ (vitest include pattern) for discoverability
- [v3.0 Phase 8 Plan 00]: Minimal stub components (EvalGraphTooltip, useGraphViewport) created to resolve test imports — full implementations in Wave 1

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

Last session: 2026-12-06T17:03:00.000Z
Stopped at: Phase 8 Plan 00 complete (Wave 0)
Resume file: .planning/phases/08-interactive-eval-graph-tooltips/08-01-PLAN.md
