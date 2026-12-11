# Phase 11: Integration Testing, Docs & Release - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-11
**Phase:** 11-integration-testing-docs-release
**Areas discussed:** E2E Happy-Path Scope, Documentation Strategy, Test Baseline & CI, Release Gate

---

## E2E Happy-Path Scope

| Option | Description | Selected |
|--------|-------------|----------|
| Dedicated spec files (Recommended) | Create dedicated spec files (e.g. eval-graph.spec.ts, premoves.spec.ts, opening-explorer.spec.ts) with isolated setups to keep feature tests focused and clean | ✓ |
| Consolidate in existing specs | Append tests into existing board.spec.ts, ux-play.spec.ts, and accessibility.spec.ts to keep the total number of spec files low | |
| Single unified v3 spec | Create a single unified v3-features.spec.ts that walks through an end-to-end user session using all new capabilities sequentially | |

| Option | Description | Selected |
|--------|-------------|----------|
| Mocked API + 1 real smoke (Recommended) | Mock external API boundaries via page.route() for Lichess Explorer and deterministically mocked engine replies where needed, with one real-engine smoke flow | ✓ |
| 100% mocked network routes | Pure mocked routes: all explorer and engine calls intercepted via page.route() for maximum CI speed and zero network dependency | |
| Fully live backend | Real backend only: tests must hit running server and real Stockfish process without route mocks | |

| Option | Description | Selected |
|--------|-------------|----------|
| DOM + State + ARIA (Recommended) | Full stack verification: assert UI DOM elements, board state updates, and ARIA live region announcements for each action | ✓ |
| Visual/DOM only | Visual & DOM only: verify user can click, drag, see highlights, and observe board move without asserting ARIA live texts | |
| Store-heavy assertions | Store-level: inject and inspect Zustand store state directly via page.evaluate() on every step | |

| Option | Description | Selected |
|--------|-------------|----------|
| Stabilize & fix all (Recommended) | Stabilize legacy specs: fix port-conflict / selector timeouts so the entire Playwright test suite runs completely green | ✓ |
| Quarantine flakes | Quarantine known flakes into a separate test project/flag and require 100% pass rate on core + v3.0 specs | |
| Gate on verified specs only | Leave legacy specs as documented non-regression and only gate CI on the new + verified specs | |

**User's choice:** All four decisions above selected as shown.
**Notes:** Phase 10 already has axe matrix, D-06 keyboard tests, and announcer E2E in existing specs. New dedicated specs should extend coverage without duplicating. Mocking strategy follows Phase 7/10 precedent. Full stack assertions align with Phase 10's announcer E2E tests. Legacy specs have known port 3001 EADDRINUSE flakes and selector timeouts — must be fixed for NFR3-02 "v2.0 regression suite stays green".

---

## Documentation Strategy

| Option | Description | Selected |
|--------|-------------|----------|
| Structured per-file approach (Recommended) | README: concise feature additions + v3.0 Release Highlights; ARCHITECTURE: new dedicated sections per v3.0 feature with cross-references; PROGRESS: append v3.0 phase summaries matching REQUIREMENTS.md traceability table with metrics | ✓ |
| Rich README + integrated ARCHITECTURE | README: add screenshots/GIFs for each new feature; ARCHITECTURE: integrate v3.0 content into existing sections; PROGRESS: narrative milestone summary | |
| Minimal README + appendix ARCHITECTURE + table PROGRESS | README: minimal (just feature names); ARCHITECTURE: new appendix for v3.0; PROGRESS: mirror REQUIREMENTS.md table exactly | |

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, add highlights (Recommended) | Add a short v3.0 Release Highlights section summarizing the 4 v3.0 features at the top of README.md | ✓ |
| No, integrate only | Just integrate into existing feature sections without a highlights section | |

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, cross-reference existing (Recommended) | Explicitly reference existing sections (Importer Architecture, Play Mode Architecture) and patterns (SafeFetcher, JobStore, EnginePool) for consistency | ✓ |
| No, standalone | Treat v3.0 sections as standalone without linking to prior sections | |

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, include metrics (Recommended) | Include test counts, bundle size, perf numbers in PROGRESS.md | ✓ |
| Narrative only | Narrative summaries only without metrics | |

**User's choice:** All four decisions above selected as shown.
**Notes:** README already has extensive feature docs — just needs v3.0 additions integrated into existing structure plus highlights section. ARCHITECTURE.md has established patterns (Importer, Play Mode) that v3.0 sections should cross-reference. PROGRESS.md currently tracks 17 stages — v3.0 should append Phases 7-10 with traceability table format matching REQUIREMENTS.md.

---

## Test Baseline & CI

| Option | Description | Selected |
|--------|-------------|----------|
| Update in-phase (Recommended) | Update test-baseline.json as the final step in this phase so CI passes with new counts immediately | ✓ |
| Separate post-phase step | Keep baseline unchanged; document new counts in PROGRESS.md and update baseline in a separate follow-up PR/commit | |

| Option | Description | Selected |
|--------|-------------|----------|
| 2 viewports (Recommended) | Run happy-path tests at 2 viewports (1280×720 desktop, 360×640 mobile) matching axe/a11y matrix for CI speed | ✓ |
| 4 viewports (full NFR1 parity) | Run at all 4 NFR1 viewports (1280×720, 1366×768, 1440×900, 360×640) for full parity with perf suite | |
| Desktop only | Desktop only (1280×720) for happy-path; mobile covered by axe/a11y tests | |

**User's choice:** Both decisions selected as shown.
**Notes:** Phase 10 added ~25 new unit tests and ~77 E2E tests. test-baseline.json must be updated for CI to pass. 2-viewport matrix matches Phase 10 axe/a11y config and keeps CI fast; perf tests already cover 4 viewports separately.

---

## Release Gate

| Option | Description | Selected |
|--------|-------------|----------|
| CI + Docs + Manual smoke + tag v3.0.0 (Recommended) | CI green + docs updated + manual smoke of 3 key flows (Analysis→Review, Play Mode with premove, Import) → tag v3.0.0 | ✓ |
| CI + Docs + CHANGELOG + tag | CI green + docs updated + generate CHANGELOG.md entry for v3.0 → tag v3.0.0 | |
| CI + Docs + Docker build + tag | CI green + docs updated + Docker build verification → tag v3.0.0 | |
| CI + Docs only | CI green + docs updated only (no extra gates) | |

| Option | Description | Selected |
|--------|-------------|----------|
| Analysis→Review, Play Mode, Import (Recommended) | Smoke: Load game → run analysis → enter Review Mode → navigate critical moments; Start game vs Stockfish → queue premove → engine replies → auto-execute; Lichess/Chess.com search → load game → analyze | ✓ |
| Analysis, Play Mode, Explorer | Analysis, Play Mode, Opening Explorer panel | |
| All 4 v3.0 features | All 4 v3.0 features: EvalGraph, Premoves, Explorer, Theme/A11y toggle | |

**User's choice:** Both decisions selected as shown.
**Notes:** Manual smoke covers the core v3.0 user journeys. CHANGELOG and Docker build are nice-to-have but not required by NFR3/DOC requirements. Tag v3.0.0 is a one-way gate.

---

## the agent's Discretion

The following areas were explicitly deferred to the agent's discretion during discussion:
- Exact test scenario details within each dedicated spec
- Playwright route mock payloads for Lichess Explorer and engine replies
- Specific ARIA live announcement text assertions beyond Phase 10
- Specific wording/structure of v3.0 sections in each documentation file
- Manual smoke checklist details beyond the 3 named flows

---

## Deferred Ideas

- CHANGELOG.md generation — post-release phase
- Docker build verification — untested on Windows dev box
- Visual regression baseline update — post-release
- Per-user Lichess token UI (P14-F02) — future phase
- Multi-premove queue depth 2+ (P13-F01) — future phase
- Rating-band/date-range filters for Explorer (P14-F01) — future phase
- Double-click fit-to-game zoom reset (R6-F01) — future phase