# Phase 11: Integration Testing, Docs & Release - Context

**Gathered:** 2026-12-11
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase is the final integration verification gate for v3.0 Full Release. It delivers:
- Root CI pipeline green: `pnpm typecheck && pnpm lint && pnpm test` (including `check-test-counts.mjs`) across all 4 packages
- Playwright E2E happy-path coverage for all 4 v3.0 features (Interactive Eval Graph, Play-Mode Premoves, Opening Explorer, Theme Parity/Accessibility) plus v2.0 regression suite stabilized
- Three documentation updates: README.md (v3.0 features), ARCHITECTURE.md (v3.0 architecture sections), PROGRESS.md (v2.0+v3.0 completion)
- Release gate: CI green + docs updated + manual smoke of 3 key flows (Analysis→Review, Play Mode with premove, Import) → tag v3.0.0

No new user-facing capability — this phase verifies, documents, and gates the release.

Requirements covered: NFR3-01, NFR3-02, DOC-01, DOC-02, DOC-03.

</domain>

<decisions>
## Implementation Decisions

### E2E Happy-Path Scope & Organization
- **D-01:** Dedicated spec files for each v3.0 feature: `eval-graph.spec.ts`, `premoves.spec.ts`, `opening-explorer.spec.ts` — **Reversibility:** reversible — isolated test files, easy to reorganize later
- **D-02:** Mock external API boundaries via `page.route()` for Lichess Explorer and deterministically mocked engine replies where needed, with one real-engine smoke flow — **Reversibility:** reversible — mocking strategy can be adjusted per spec
- **D-03:** Full stack verification: assert UI DOM elements, board state updates, and ARIA live region announcements for each action — **Reversibility:** reversible — assertion depth can be reduced if tests become brittle
- **D-04:** Stabilize and fix all pre-existing legacy E2E specs (`analysis.spec.ts`, `import.spec.ts`, `ux-play.spec.ts`) so the entire Playwright suite runs completely green — **Reversibility:** costly — involves fixing flaky selectors and port-conflict issues in existing specs; but required by NFR3-02 "v2.0 regression suite stays green"

### Documentation Strategy
- **D-05:** README.md — add v3.0 Release Highlights section at top; integrate premoves into Play Mode section, add Opening Explorer feature section, add EvalGraph pan/zoom/click + tooltips to Analysis UI, add Theme/A11y compliance to accessibility notes — **Reversibility:** reversible — content additions only
- **D-06:** ARCHITECTURE.md — new dedicated sections per v3.0 feature (Explorer Proxy Route, Premove State Flow, Graph Interaction Layer, A11y/Theme Test Infrastructure) with explicit cross-references to existing patterns (SafeFetcher, JobStore, EnginePool, Importer Architecture, Play Mode Architecture) — **Reversibility:** reversible — documentation only
- **D-07:** PROGRESS.md — append v3.0 phase summaries (Phases 7-10) matching REQUIREMENTS.md traceability table format; include package- and suite-scoped test counts verified against final Phase 11 runs (not a single aggregate), bundle size (542.75 KB), performance metrics (ply-step p50 < 17ms at 4 viewports) — **Reversibility:** reversible — documentation only

### Test Baseline & CI
- **D-08:** Update `test-baseline.json` in-phase as the final step so CI passes with new test counts immediately — **Reversibility:** reversible — baseline is regenerated from actual test run
- **D-09:** Playwright viewport matrix for new v3.0 happy-path E2E tests: 2 viewports (1280×720 desktop, 360×640 mobile) matching the axe/a11y matrix for CI speed — **Reversibility:** reversible — viewport config in `playwright.config.ts`

### Release Gate
- **D-10:** Release ready = CI green (`pnpm typecheck && pnpm lint && pnpm test` including `check-test-counts.mjs`) + docs updated (README, ARCHITECTURE, PROGRESS) + manual smoke of 3 key flows (Analysis→Review, Play Mode with premove, Import) → tag `v3.0.0` — **Reversibility:** one-way — tag is immutable; smoke is a manual gate

### Stale Status Reconciliation (Phase 11 Plan Requirement)
- **D-11:** Phase 11 plan MUST include reconciling stale completion statuses in ROADMAP.md and REQUIREMENTS.md with evidence before changing any status. Specifically:
  - Phase 8: ROADMAP.md shows "4/5 plans executed" — verify actual status vs remaining GAP plan
  - Phase 9: ROADMAP.md shows "5/5 plans" complete — verify against REQUIREMENTS.md P13-01..P13-05
  - R7-02 (tooltip classification/coach rows), R7-03 (tooltip <100ms + collision-aware): REQUIREMENTS.md shows Pending — confirm actual implementation state
  - NFR1-02 (first-load JS < 610,092 B): REQUIREMENTS.md shows Pending — confirm bundle budget passes (542.75 KB)
  - NFR2-02 (full keyboard nav), NFR2-03 (ARIA live announcements): REQUIREMENTS.md shows Pending — confirm D-06/D-12..D-15 coverage
  - **Evidence required:** Each status change must reference passing tests, commits, or measurable proof — no status changes on assumption
  - **Reversibility:** reversible — documentation correction only

### the agent's Discretion
- Exact test scenario details within each dedicated spec (e.g., which specific graph interactions to test in `eval-graph.spec.ts`)
- Playwright route mock payloads for Lichess Explorer and engine replies
- ARIA live announcement text assertions beyond what Phase 10 established
- Specific wording/structure of v3.0 sections in each documentation file
- Manual smoke checklist details beyond the 3 named flows

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning Artifacts
- `.planning/ROADMAP.md` §Phase 11 — goal, success criteria 1-5, requirements list
- `.planning/REQUIREMENTS.md` — NFR3-01, NFR3-02, DOC-01, DOC-02, DOC-03 (in scope)
- `.planning/STATE.md` — Phase 10 audit fixes, performance metrics, deferred items

### Test Infrastructure (established patterns to extend)
- `apps/web/test/accessibility.spec.ts` — axe matrix (12 runs: 2 viewports × 2 themes + v3.0 states), D-06 keyboard nav (4 tests), announcer E2E integration (4 tests)
- `apps/web/test/board.spec.ts` — NFR1 performance tests (ply-step p50 at 4 viewports, graph pan/zoom gesture proof)
- `apps/web/test/tokens-contrast.test.ts` — WCAG AA vitest with alpha compositing
- `apps/web/test/tokens.no-hex.test.ts` — no-hex gate extended to v3.0 components
- `apps/web/test/announcer-queue.test.ts` — queue unit tests (ordering, coalescing, assertive preemption)
- `apps/web/test/bundle-budget.test.ts` — first-load JS budget gate (610,092 B)
- `scripts/check-test-counts.mjs` — baseline enforcement (`test-baseline.json`)
- `apps/web/playwright.config.ts` — webServer runs `.next/standalone/apps/web/server.js`, viewport config

### Prior Phase Context (features this phase verifies)
- `.planning/phases/10-theme-parity-accessibility-performance/10-CONTEXT.md` — D-01..D-15: axe matrix, contrast vitest, central ARIA announcer, NFR1 perf proof, layout invariants
- `.planning/phases/09-play-mode-premoves/09-CONTEXT.md` — D-01..D-11: premove state in store, ghost piece visuals, right-click/Escape cancel, engine-reply execution
- `.planning/phases/08-interactive-eval-graph-tooltips/08-CONTEXT.md` — D-01..D-13: ref-driven pan/zoom, useGraphViewport, EvalGraphTooltip portal, mode-aware click nav, critical markers
- `.planning/phases/07-lichess-opening-explorer/07-CONTEXT.md` — D-01..D-11: server proxy, SQLite cache, debounce/AbortController, local ECO fallback, attribution

### Source Code (verified 2026-12-11)
- `apps/web/src/components/EvalGraph.tsx` — interactive graph with pan/zoom, tooltips, keyboard nav
- `apps/web/src/components/OpeningExplorerPanel.tsx` — DB radio group, speed pills, move rows, offline fallback
- `apps/web/src/components/PlayPanel.tsx` — premove notice banner, play mode controls
- `apps/web/src/components/ChessBoard.tsx` — premove ghost piece visuals, right-click separation
- `apps/web/src/store/chessStore.ts` — playMode slice with premove, central announcer queue, theme slice
- `apps/web/src/styles/tokens.css` — design tokens for all themes (dark/light/board themes)
- `apps/web/src/app/page.tsx` — central announcer mount, theme toggle, Profiler wrappers
- `apps/server/src/routes/play.ts` — POST /api/play/move endpoint
- `apps/server/src/routes/explorer.ts` — explorer proxy route (GET /api/explorer with SafeFetcher, SQLite cache, 7-day TTL)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `accessibility.spec.ts` — `[AXE_RESULT]` scan pattern, keyboard nav sequences, `setupV30State` fixture, theme toggle via `theme-toggle-btn`
- `board.spec.ts` — in-page paint p50 measurement, 1000-ply fixture, React Profiler render counters, long-task assertions
- `tokens.no-hex.test.ts` — grep pattern for v3.0 component file list
- `bundle-budget.test.ts` — first-load budget enforcement (already passes at 542.75 KB)
- `check-test-counts.mjs` — reads `test-baseline.json`, fails if counts drop
- Zustand store — fine-grained selectors for premove, playMode, announcer queue, theme

### Established Patterns
- Playwright route mocking for Lichess API (`page.route('**/api/explorer**')`) and engine replies
- React `Profiler` around EvalGraph + board for render budget verification
- CSS transform-driven pan/zoom (no per-pointer-move React commits)
- Central ARIA announcer: polite queue + assertive game-result region
- Design tokens via CSS vars — no hardcoded hex in v3.0 components (audited in Phase 10)
- `data-testid` conventions: `graph-point-{ply}`, `explorer-db-*`, `explorer-speed-*`, `explorer-move-*`, `premove-ghost`, `theme-toggle-btn`

### Integration Points
- `page.tsx` — mount central announcer regions; theme toggle; Profiler wrappers
- `chessStore.requestEnginePlayMove` — engine-reply hook for premove execution
- `chessStore.setTheme` — theme toggle via localStorage + data-theme attribute
- `EvalGraph.navigateToPly` — user-initiated graph navigation (click/Enter) triggers announcement
- OpeningExplorerPanel — fetches only when `isActive` prop true (debounced by store)

</code_context>

<specifics>
## Specific Ideas

- User verbatim (release gate): "CI green + docs updated + manual smoke of 3 key flows (Analysis→Review, Play Mode, Import) → tag v3.0.0"
- User verbatim (E2E organization): "Dedicated spec files with isolated setups to keep feature tests focused and clean"
- User verbatim (mocking): "Mock external API boundaries via page.route() for Lichess Explorer and deterministically mocked engine replies where needed, with one real-engine smoke flow"
- User verbatim (assertions): "Full stack verification: assert UI DOM elements, board state updates, and ARIA live region announcements for each action"
- User verbatim (legacy specs): "Stabilize legacy specs: fix port-conflict / selector timeouts so the entire Playwright test suite runs completely green"
- User verbatim (README): "Add v3.0 Release Highlights section at top"
- User verbatim (ARCHITECTURE): "Explicitly reference existing sections (Importer Architecture, Play Mode Architecture) and patterns (SafeFetcher, JobStore, EnginePool) for consistency"
- User verbatim (PROGRESS): "Append v3.0 phase summaries matching REQUIREMENTS.md traceability table; include test counts, bundle size, perf metrics"

</specifics>

<deferred>
## Deferred Ideas

- **CHANGELOG.md generation** — would be nice for release but not required by NFR3/DOC requirements; could be added in a post-release phase
- **Docker build verification** — docker-compose files exist but untested (no Docker on Windows dev box); out of scope for this phase
- **Visual regression baseline update** — screenshot baselines in `apps/web/test/__screenshots__/` may need regeneration after v3.0; deferred to post-release
- **Per-user Lichess token UI** — P14-F02 in REQUIREMENTS.md; future phase
- **Multi-premove queue (depth 2+)** — P13-F01 in REQUIREMENTS.md; future phase
- **Rating-band/date-range filters for Explorer** — P14-F01 in REQUIREMENTS.md; future phase
- **Double-click fit-to-game zoom reset** — R6-F01 in REQUIREMENTS.md; future phase

### Reviewed Todos (not folded)
None — no pending todos matched this phase.

</deferred>

---

*Phase: 11-Integration Testing, Docs & Release*
*Context gathered: 2026-12-11*