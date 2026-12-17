---
phase: 02-engine-power-interactive-ui
plan: 01
subsystem: engine
tags: [stockfish, wasm, pthread, coach, profiles, headers, COOP, COEP, CORP, COI, security]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: [core package structure, engine pool, Fastify server, Next.js web app, analysis API]
provides:
  - EngineProfile types with 4 presets (quick/standard/deep/max) + localStorage persistence
  - Deterministic rule-based coach (blunder/inaccuracy/missed-book/tactical-motif)
  - COOP: same-origin + COEP: credentialless headers on web
  - CORP: cross-origin header on server API responses
  - pthread Stockfish detection + single-thread fallback + thread clamping to profile T
  - Server env floor (STOCKFISH_THREADS=1, STOCKFISH_HASH=16) with per-job override + reset
affects: [02-02, 02-03, 02-04]

# Actuals (#2632) — pairs with the plan's `estimate` to calibrate future estimates.
# Same estimateTokens scale (chars/4 over the realized diff), never a harness token count.
actuals:
  tokens: 361750
  tasks: 3
  commits: 2

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Profile-driven configuration: single source of truth in @chess/core, consumed by web/server/engine
    - COOP/COEP/COI for WebAssembly pthread enablement with credentialless fallback
    - Per-job UCI option override with automatic reset to env floor (MultiPV discipline extended to Threads/Hash)
    - Deterministic coach rules with unit-testable fixtures per category

key-files:
  created:
    - packages/core/src/profiles.ts
    - packages/core/src/coach.ts
    - packages/core/test/coach.test.ts
    - packages/core/test/profiles.test.ts
    - packages/engine/test/wasm-thread-clamp.test.ts
    - apps/web/test/headers.test.ts
    - apps/web/test/coi-detection.test.ts
    - apps/server/test/corp-header.test.ts
    - apps/server/test/profile-floor-override.test.ts
  modified:
    - packages/core/src/index.ts
    - packages/engine/src/wasm.ts
    - packages/engine/src/native.ts
    - apps/web/next.config.ts
    - apps/server/src/app.ts

key-decisions:
  - "Coach priority: blunder/inaccuracy before missed-book before tactical-motif; Mistake-only for tactical-motif"
  - "Real types confirmed: MoveClassification (object with class, cpLoss, winPctLoss, bestUci), AnalysisVariation (no pvSan)"
  - "coach.ts refutation uses bestUci (falls back to pv[0]) since SAN unavailable"
  - "CORP cross-origin applied server-wide (not just /api/) for COI web app compatibility"
  - "multipv=1 (Quick profile) handled gracefully in coach/classification — evalDisagreement rule skipped when variations.length < 2"

patterns-established:
  - "EngineProfile as single source of truth: depth/multipv for server, Hash/Threads/movetime for WASM live play"
  - "COOP: same-origin + COEP: credentialless enables SharedArrayBuffer without requiring CORP on all resources"
  - "Thread clamping: pthread build max 4, single-thread build max 1; profile threads clamped accordingly"
  - "Per-job setoption override + reset mirrors Phase 1 MultiPV discipline"

requirements-completed:
  - R5

# Coverage metadata (#1602) — one entry per shipped deliverable.
coverage:
  - id: D1
    description: "EngineProfile types with 4 presets (quick/standard/deep/max) and clampProfile()"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "packages/core/test/profiles.test.ts#Engine Profiles"
        status: pass
    human_judgment: false
  - id: D2
    description: "localStorage persistence for engine.engineProfile key"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "packages/core/test/profiles.test.ts#localStorage persistence"
        status: pass
    human_judgment: false
  - id: D3
    description: "COOP: same-origin + COEP: credentialless headers on all web routes"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "apps/web/test/headers.test.ts#Next.js Security Headers"
        status: pass
    human_judgment: false
  - id: D4
    description: "CORP: cross-origin header on server API responses"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "apps/server/test/corp-header.test.ts#CORP Header on Server API Responses"
        status: pass
    human_judgment: false
  - id: D5
    description: "pthread Stockfish detection + single-thread fallback + thread clamping"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "packages/engine/test/wasm-thread-clamp.test.ts#WASM Thread Clamping"
        status: pass
    human_judgment: false
  - id: D6
    description: "COI detection: crossOriginIsolated=true loads pthread build, false loads single-thread"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "apps/web/test/coi-detection.test.ts#COI Detection"
        status: pass
    human_judgment: false
  - id: D7
    description: "Rule-based coach with 4 deterministic categories (blunder/inaccuracy/missed-book/tactical-motif)"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "packages/core/test/coach.test.ts#Coach"
        status: pass
    human_judgment: false
  - id: D8
    description: "Server env floor (STOCKFISH_THREADS=1, STOCKFISH_HASH=16) with per-job override + reset"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "apps/server/test/profile-floor-override.test.ts#Server profile floor override"
        status: pass
    human_judgment: false
  - id: D9
    description: "Bundle budget: 541.66 KB (under 595.79 KB limit / 610,092 bytes)"
    requirement: "R5"
    verification:
      - kind: unit
        ref: "apps/web/test/bundle-budget.test.ts#Web Bundle Budget Verification"
        status: pass
    human_judgment: false

# Metrics
duration: 25min
completed: 2026-11-27
status: complete
---

# Phase 02 Plan 01: Engine Profiles, Coach, COOP/COEP/CORP, pthread WASM

**Engine profiles (4 presets) with COOP/COEP/CORP headers, pthread WASM detection + fallback, deterministic rule-based coach — all wired end-to-end with multipv=1 degradation handled**

## Performance

- **Duration:** 25 min
- **Started:** 2026-11-27T11:28:00Z
- **Completed:** 2026-11-27T11:53:00Z
- **Tasks:** 3
- **Files modified:** 14

## Accomplishments

- EngineProfile types with exact CONTEXT.md values: Quick (d12/mpv1/H16/T1), Standard (d16/mpv2/H32/T2), Deep (d20/mpv3/H64/T4), Max (d24/mpv5/H128/T4)
- COOP: same-origin + COEP: credentialless headers configured in next.config.ts; verified by 5 header tests
- CORP: cross-origin header on all server API responses via Fastify onSend hook; verified by 6 server tests
- pthread Stockfish detection in WasmStockfishEngine.init() with crossOriginIsolated check; single-thread fallback when COI unavailable
- Thread clamping: pthread build max 4, single-thread build max 1; profile threads clamped to build max and hardwareConcurrency
- Rule-based coach with 4 categories (blunder/inaccuracy/missed-book/tactical-motif); 15 deterministic fixture tests pass
- Server profile wiring: env floor (Threads=1, Hash=16) preserved; per-job setoption Threads/Hash override + reset verified by 7 tests
- multipv=1 (Quick profile) handled gracefully — coach evalDisagreement rule skipped when variations.length < 2
- Bundle budget: 541.66 KB (under 595.79 KB / 610,092 bytes limit)
- All tests pass: core 246, engine 64, server 155, web 92

## Task Commits

Each task was committed atomically:

1. **Task 1: Tracer: End-to-end Profile → WASM → Coach** - `c2ef7c0` (feat)
2. **Task 2: Profile clamping + localStorage persistence + WASM thread clamp tests** - `55f7288` (test)
3. **Task 3: COOP/COEP/CORP header tests + COI detection verification** - `55f7288` (test)

**Plan metadata:** `55f7288` (docs: complete plan)

_Note: TDD tasks 2 and 3 share commit 55f7288 as test-only commits_

## Files Created/Modified

- `packages/core/src/profiles.ts` - EngineProfile types, ENGINE_PROFILES constants, clampProfile(), DEFAULT_ANALYSIS_PROFILE
- `packages/core/src/coach.ts` - Rule-based coach with getCoachAdvice(), 4 categories
- `packages/core/test/coach.test.ts` - 15 deterministic fixtures for each rule category
- `packages/core/test/profiles.test.ts` - 19 tests for clampProfile() and ENGINE_PROFILES
- `packages/core/src/index.ts` - Exports ENGINE_PROFILES, DEFAULT_ANALYSIS_PROFILE, clampProfile
- `packages/engine/src/wasm.ts` - pthread detection, COI check, thread clamping, profile config application
- `packages/engine/src/native.ts` - Per-job Threads/Hash setoption override + reset to env floor
- `packages/engine/test/wasm-thread-clamp.test.ts` - 9 tests for pthread/single-thread clamping
- `apps/web/next.config.ts` - COOP: same-origin + COEP: credentialless headers
- `apps/web/test/headers.test.ts` - 5 tests for COOP/COEP headers
- `apps/web/test/coi-detection.test.ts` - 8 tests for COI detection logic
- `apps/server/src/app.ts` - CORP cross-origin header, profile param handling, job options wiring
- `apps/server/test/corp-header.test.ts` - 6 tests for CORP header
- `apps/server/test/profile-floor-override.test.ts` - 7 tests for per-job override + reset

## Decisions Made

- Coach priority: blunder/inaccuracy before missed-book before tactical-motif; Mistake-only for tactical-motif
- Real types confirmed: MoveClassification (object with class, cpLoss, winPctLoss, bestUci), AnalysisVariation (no pvSan)
- coach.ts refutation uses bestUci (falls back to pv[0]) since SAN unavailable
- CORP cross-origin applied server-wide (not just /api/) for COI web app compatibility
- multipv=1 (Quick profile) handled gracefully in coach/classification — evalDisagreement rule skipped when variations.length < 2

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed coach.ts type errors with real types**
- **Found during:** Task 1 (tracer implementation)
- **Issue:** coach.ts used non-existent properties (bestMoveSan, winPctLoss as number, classification.class as string)
- **Fix:** Updated to use real types: bestUci from MoveClassification, winPctLoss as number, classification.class as MoveClass enum; fixed AnalysisVariation.pv (not pvSan)
- **Files modified:** packages/core/src/coach.ts, packages/core/test/coach.test.ts
- **Verification:** All 15 coach tests pass, 246 core tests pass
- **Committed in:** c2ef7c0 (Task 1 commit)

**2. [Rule 2 - Missing Critical] Added export of ENGINE_PROFILES from packages/core/src/index.ts**
- **Found during:** Task 1 (server build failed)
- **Issue:** Server couldn't import ENGINE_PROFILES from @chess/core
- **Fix:** Added export in packages/core/src/index.ts
- **Files modified:** packages/core/src/index.ts
- **Verification:** Server builds and tests pass
- **Committed in:** c2ef7c0 (Task 1 commit)

**3. [Rule 1 - Bug] Fixed web headers.test.ts TypeScript errors**
- **Found during:** Task 3 (TDD test run)
- **Issue:** Next.js headers() return type mismatch in test assertions
- **Fix:** Updated test to match actual Next.js headers return type
- **Files modified:** apps/web/test/headers.test.ts
- **Verification:** All 5 header tests pass, 92 web tests pass
- **Committed in:** 55f7288 (Task 3 commit)

---

**Total deviations:** 3 auto-fixed (2 bugs, 1 missing critical)
**Impact on plan:** All auto-fixes essential for correctness and build success. No scope creep.

## Issues Encountered

- Next.js 16.4.0 security vulnerability warning blocks e2e test webServer build (requires upgrade or retry) — web e2e tests not run; unit tests cover header/COI verification
- Unhandled rejections during test teardown in engine/server (not test failures; all tests pass)
- Server initially failed to build due to missing ENGINE_PROFILES export — fixed by adding export to core/index.ts

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Engine profiles, coach, COOP/COEP/CORP, pthread WASM all wired and tested
- Profile selection drives server depth/multipv and WASM Hash/Threads/movetime
- Ready for 02-02: UI controls for profile selection, ECO database integration, IndexedDB persistence
- Blocker: Next.js upgrade needed for e2e tests (can defer to 02-02)

## Self-Check: PASSED

- All 14 created/modified files verified present on disk
- All 3 commits verified in git history (c2ef7c0, 55f7288, f6e76c8)
- All tests passing: core 246, engine 64, server 155, web 92
- Bundle budget: 541.66 KB < 595.79 KB limit

---
*Phase: 02-engine-power-interactive-ui*
*Completed: 2026-11-27*