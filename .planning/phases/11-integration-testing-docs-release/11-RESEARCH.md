# Phase 11: Integration Testing, Docs & Release - Research

**Researched:** 2026-12-11
**Domain:** Playwright E2E test stabilization, integration test baseline, release documentation & gating
**Confidence:** HIGH

## Summary

Phase 11 is the final integration verification gate for v3.0. No new user-facing capabilities are built; the phase verifies, documents, and gates the release. The work falls into three parallel tracks:

1. **E2E test track:** Create 3 new dedicated Playwright spec files (`eval-graph.spec.ts`, `premoves.spec.ts`, `opening-explorer.spec.ts`) covering happy-path flows for all v3.0 features, while stabilizing 3 legacy specs (`analysis.spec.ts`, `import.spec.ts`, `ux-play.spec.ts`) so the entire Playwright suite runs green.
2. **Documentation track:** Update `README.md` (v3.0 Release Highlights), `docs/ARCHITECTURE.md` (per-feature sections with cross-references), and `docs/PROGRESS.md` (v2.0+v3.0 completion with verified metrics).
3. **Release gate track:** Full CI green (`pnpm typecheck && pnpm lint && pnpm test` including `check-test-counts.mjs`), docs verified, manual smoke of 3 key flows, then tag `v3.0.0`.

**Primary recommendation:** All test infrastructure (Playwright config, fixtures, `server-helper.ts`, `setupV30State` pattern, `page.route()` mocking, `waitForAnnouncer` helper, `AxeBuilder` integration) already exists in the repo. New spec files should reuse these established patterns. The `test-baseline.json` update must be the **final** step after all tests are written and passing — never before, or `check-test-counts.mjs` will fail. Viewport overrides for D-09 (1280×720, 360×640) should use `page.setViewportSize()` per test, matching the pattern already established in `accessibility.spec.ts`, rather than adding new Playwright projects to `playwright.config.ts`.

## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Dedicated spec files for each v3.0 feature: `eval-graph.spec.ts`, `premoves.spec.ts`, `opening-explorer.spec.ts` — isolated test files, easy to reorganize later
- **D-02:** Mock external API boundaries via `page.route()` for Lichess Explorer and deterministically mocked engine replies where needed, with one real-engine smoke flow
- **D-03:** Full stack verification: assert UI DOM elements, board state updates, and ARIA live region announcements for each action
- **D-04:** Stabilize and fix all pre-existing legacy E2E specs (`analysis.spec.ts`, `import.spec.ts`, `ux-play.spec.ts`) so the entire Playwright suite runs completely green
- **D-05:** README.md — add v3.0 Release Highlights section at top; integrate premoves into Play Mode section, add Opening Explorer feature section, add EvalGraph pan/zoom/click + tooltips to Analysis UI, add Theme/A11y compliance to accessibility notes
- **D-06:** ARCHITECTURE.md — new dedicated sections per v3.0 feature (Explorer Proxy Route, Premove State Flow, Graph Interaction Layer, A11y/Theme Test Infrastructure) with explicit cross-references to existing patterns (SafeFetcher, JobStore, EnginePool, Importer Architecture, Play Mode Architecture)
- **D-07:** PROGRESS.md — append v3.0 phase summaries (Phases 7-10) matching REQUIREMENTS.md traceability table format; include package- and suite-scoped test counts verified against final Phase 11 runs (not a single aggregate), bundle size (542.75 KB), performance metrics (ply-step p50 < 17ms at 4 viewports)
- **D-08:** Update `test-baseline.json` in-phase as the final step so CI passes with new test counts immediately
- **D-09:** Playwright viewport matrix for new v3.0 happy-path E2E tests: 2 viewports (1280×720 desktop, 360×640 mobile) matching the axe/a11y matrix for CI speed
- **D-10:** Release ready = CI green + docs updated (README, ARCHITECTURE, PROGRESS) + manual smoke of 3 key flows (Analysis→Review, Play Mode with premove, Import) → tag `v3.0.0`
- **D-11:** Phase 11 plan MUST include reconciling stale completion statuses in ROADMAP.md and REQUIREMENTS.md with evidence before changing any status

### the agent's Discretion
- Exact test scenario details within each dedicated spec (e.g., which specific graph interactions to test in `eval-graph.spec.ts`)
- Playwright route mock payloads for Lichess Explorer and engine replies
- ARIA live announcement text assertions beyond what Phase 10 established
- Specific wording/structure of v3.0 sections in each documentation file
- Manual smoke checklist details beyond the 3 named flows

### Deferred Ideas (OUT OF SCOPE)
- CHANGELOG.md generation — would be nice for release but not required by NFR3/DOC requirements
- Docker build verification — docker-compose files exist but untested (no Docker on Windows dev box)
- Visual regression baseline update — screenshot baselines in `apps/web/test/__screenshots__/` may need regeneration after v3.0
- Per-user Lichess token UI — P14-F02 in REQUIREMENTS.md; future phase
- Multi-premove queue (depth 2+) — P13-F01 in REQUIREMENTS.md; future phase
- Rating-band/date-range filters for Explorer — P14-F01 in REQUIREMENTS.md; future phase
- Double-click fit-to-game zoom reset — R6-F01 in REQUIREMENTS.md; future phase

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| NFR3-01 | Root `pnpm typecheck && pnpm lint && pnpm test` (including `check-test-counts.mjs`) green across all 4 packages | CI pipeline runs `pnpm --workspace-concurrency=1 -r run test && node scripts/check-test-counts.mjs`; `test-baseline.json` enforces minimum test counts per package; all 4 packages must produce valid `.test-results/*.json` files |
| NFR3-02 | Playwright E2E covers each new feature's happy path and the v2.0 regression suite stays green | 3 new spec files (D-01) + stabilization of 3 legacy specs (D-04); all specs in `apps/web/test/**/*.spec.ts` must pass |
| DOC-01 | `README.md` updated to reflect v3.0 features | Add v3.0 Release Highlights at top (D-05); integrate into existing Features, Design System, and Documentation sections |
| DOC-02 | `ARCHITECTURE.md` updated with v3.0 architecture sections | Add 4 new sections (D-06): Explorer Proxy Route, Premove State Flow, Graph Interaction Layer, A11y/Theme Test Infrastructure; cross-reference existing patterns |
| DOC-03 | `PROGRESS.md` updated reflecting v2.0 + v3.0 completion status | Append v3.0 phase summaries matching REQUIREMENTS.md traceability format (D-07); include verified test counts, bundle size, perf metrics |

## Standard Stack

All test infrastructure already exists in the repo. No new external packages are required.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Playwright | ^1.63.0 | E2E browser tests (Chromium) | Already configured with `fullyParallel: true`, `workers: 1`, webServer for standalone Next.js build |
| Vitest | 5.0.2 | Unit/integration tests (all 4 packages) | Already wired into `pnpm test` via workspace scripts |
| @axe-core/playwright | (in apps/web devDeps) | WCAG 2.1 AA axe scans | Already used in `accessibility.spec.ts` D-01 matrix |
| pnpm | (workspace) | Monorepo build/test orchestration | `pnpm -r run test` + `check-test-counts.mjs` gate |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @playwright/test (json reporter) | ^1.63.0 | Outputs `.test-results/web-e2e.json` | Already configured in `playwright.config.ts` |
| `server-helper.ts` | (local) | `startTestServer`/`stopTestServer` for Fastify backend on port 3001 | Legacy E2E specs that need a real backend |
| `fixtures.ts` (console guard) | (local) | Auto-captures browser console errors/warnings, fails test on unfiltered errors | All new specs should import from `./fixtures` not `@playwright/test` directly |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `page.route()` API mocking | `nock` or network interception in Node | `page.route()` is Playwright-native, no extra deps; nock is for Node-side mocking only |
| Per-test `page.setViewportSize()` | New Playwright project entries in config | `setViewportSize()` per test (D-09 viewports) is already the established pattern in `accessibility.spec.ts`; adding projects would double runtime for all existing specs |
| `test-baseline.json` manual update | Auto-regenerate from test run output | D-08 locks the approach: update baseline in-phase as the **final** step; auto-regen risks hiding regressions |

**Installation:**
```bash
# No new packages required. All dependencies are already in the workspace.
# Verify Playwright browsers are installed (run once if CI):
npx playwright install chromium
```

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│  CI Pipeline (root: pnpm typecheck && pnpm lint && pnpm test)          │
│                                                                         │
│  pnpm -r run test (workspace-concurrency=1, serial)                    │
│    ├─ @chess/core     → vitest → .test-results/core.json               │
│    ├─ @chess/engine   → vitest → .test-results/engine.json             │
│    ├─ @chess/server   → vitest → .test-results/server.json             │
│    ├─ @chess/web-unit → vitest → .test-results/web-unit.json           │
│    └─ @chess/web-e2e  → Playwright → .test-results/web-e2e.json        │
│                                                                         │
│  node scripts/check-test-counts.mjs                                     │
│    └─ reads .test-results/*.json, compares against test-baseline.json   │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│  Playwright E2E Suite (apps/web/test/**/*.spec.ts)                      │
│                                                                         │
│  webServer: node .next/standalone/apps/web/server.js → :3000           │
│  (requires: pnpm build before test; NEXT_PUBLIC_E2E=1)                  │
│                                                                         │
│  Legacy specs (stabilize):                                              │
│    analysis.spec.ts   → MockEventSource + port-3001 backend            │
│    import.spec.ts     → fake upstream :3099 + backend :3001            │
│    ux-play.spec.ts    → real Stockfish, port-3001 backend              │
│                                                                         │
│  v2.0 E2E (must stay green):                                            │
│    ux-visual.spec.ts, ux-responsive.spec.ts, ux-interactions.spec.ts   │
│    ux-details.spec.ts, features.spec.ts, smoke.spec.ts,               │
│    d4-movelist.spec.ts, e2e/phase5-*.spec.ts, e2e/phase6-*.spec.ts   │
│                                                                         │
│  v3.0 E2E (new dedicated specs, D-01):                                 │
│    eval-graph.spec.ts    → graph pan/zoom/click/tooltip happy path     │
│    premoves.spec.ts      → premove queue/execute/cancel happy path    │
│    opening-explorer.spec.ts → explorer panel happy path               │
│                                                                         │
│  Existing v3.0 specs (already in suite):                                 │
│    accessibility.spec.ts → axe matrix + keyboard nav + announcer E2E   │
│    board.spec.ts         → NFR1 performance (ply-step, bundle, graph)  │
│    e2e/explorer.spec.ts  → explorer panel (Phase 7, mocked API)        │
│    e2e/eval-graph-tooltip.spec.ts → Wave 0 stubs (test.skip)          │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│  Documentation Track                                                    │
│                                                                         │
│  README.md        → v3.0 Release Highlights (top), feature sections    │
│  docs/ARCHITECTURE.md → 4 new v3.0 sections with cross-references     │
│  docs/PROGRESS.md     → v3.0 phase summaries + verified metrics       │
│                                                                         │
│  Release Gate (D-10):                                                  │
│    CI green + docs updated + manual smoke (3 flows) → tag v3.0.0      │
└─────────────────────────────────────────────────────────────────────────┘
```

### Recommended Project Structure

```
apps/web/test/
├── eval-graph.spec.ts          # NEW: D-01 dedicated eval graph E2E happy path
├── premoves.spec.ts           # NEW: D-01 dedicated premove E2E happy path
├── opening-explorer.spec.ts   # NEW: D-01 dedicated explorer E2E happy path
│
├── analysis.spec.ts           # STABILIZE: legacy D-04
├── import.spec.ts             # STABILIZE: legacy D-04
├── ux-play.spec.ts            # STABILIZE: legacy D-04
│
├── accessibility.spec.ts      # EXISTING: axe matrix, keyboard nav, announcer E2E
├── board.spec.ts              # EXISTING: NFR1 performance
├── e2e/
│   ├── explorer.spec.ts       # EXISTING: Phase 7 explorer (mocked API)
│   ├── eval-graph-tooltip.spec.ts  # EXISTING: Wave 0 stubs (test.skip)
│   └── ...                    # Other existing E2E specs
│
└── fixtures.ts                # EXISTING: console guard fixture (import from here)

test-baseline.json             # UPDATE: D-08 final step (new test counts)

README.md                      # UPDATE: D-05
docs/ARCHITECTURE.md           # UPDATE: D-06
docs/PROGRESS.md               # UPDATE: D-07
```

### Pattern 1: Per-Test Viewport Override (D-09)
**What:** Set viewport per test via `page.setViewportSize()` rather than adding Playwright project entries.
**When to use:** When a specific test needs a non-default viewport and other tests in the same spec file need different viewports.
**Example:**
```typescript
// From accessibility.spec.ts — established pattern
test('layout invariants @ 1280x720 dark theme', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await setupV30State(page);
  await setTheme(page, 'dark');
  // ... assertions
});
```
**Why this pattern:** `playwright.config.ts` has one project at 1920×1080. Adding 2 more projects would triple runtime for every existing spec. The per-test `setViewportSize()` pattern is already used throughout `accessibility.spec.ts` and `board.spec.ts`.

### Pattern 2: Store State Injection via `page.evaluate()`
**What:** Inject pre-loaded game state directly into the Zustand store without going through the UI.
**When to use:** Setting up a known game state (PGN + analysis results + evaluations) before testing a feature.
**Example:**
```typescript
// From accessibility.spec.ts — established pattern
async function setupV30State(page: Page) {
  await page.goto('http://localhost:3000');
  await page.waitForLoadState('networkidle');
  await page.evaluate(({ pgn, classifications, summary, evals }) => {
    const store = (window as any).useChessStore?.getState();
    if (store) {
      store.loadPgn(pgn);
      store.setAnalysisResults(classifications, summary);
      (window as any).useChessStore.setState({ evaluationsByPly: evals });
      store.goToPath([0, 0, 0, 0, 0]);
    }
  }, { pgn: OPERA_PGN, classifications: SAMPLE_CLASSIFICATIONS, summary: SAMPLE_SUMMARY, evals: SAMPLE_EVALS_BY_PLY });
  await page.waitForSelector('[data-testid="eval-graph"]', { state: 'visible', timeout: 5000 });
}
```
**Key requirement:** The store must be attached to `window.useChessStore` via `NEXT_PUBLIC_E2E=1` env var (set in `playwright.config.ts` webServer env).

### Pattern 3: API Mocking via `page.route()`
**What:** Intercept and fulfill network requests with canned JSON responses.
**When to use:** Mocking Lichess Explorer API (`**/api/explorer**`), engine replies (`**/api/play/move`), and import APIs (`**/api/import/**`).
**Example:**
```typescript
// From explorer.spec.ts — established pattern
async function routeExplorer(page: Page, response: unknown) {
  await page.route('**/api/explorer**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response),
    });
  });
}

// From accessibility.spec.ts — engine reply mock
await page.route('**/api/play/move', async (route) => {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      move: 'e7e5',
      san: 'e5',
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
      isTerminal: false,
    }),
  });
});
```

### Pattern 4: ARIA Announcer Assertions
**What:** Assert that ARIA live regions receive expected announcements after a user action.
**When to use:** Verifying NFR2-03 (dynamic content announced via ARIA live regions) in the new v3.0 specs.
**Example:**
```typescript
// From accessibility.spec.ts — established pattern
async function waitForAnnouncer(
  page: Page,
  testId: 'central-live-announcer' | 'game-result-announcer',
  expectedText: string | RegExp,
  timeout = 5000
): Promise<void> {
  await expect(page.locator(`[data-testid="${testId}"]`)).toHaveText(expectedText, { timeout });
}

// Usage in a new spec:
test('premove accepted announcement', async ({ page }) => {
  // ... setup premove state
  await waitForAnnouncer(page, 'central-live-announcer', /premove/i, 5000);
});
```

### Anti-Patterns to Avoid
- **Adding new Playwright project entries** for D-09 viewports: doubles CI runtime for all existing specs; use `page.setViewportSize()` per test instead
- **Running new specs with `test.describe.configure({ mode: 'serial' })` globally**: most new specs can run in parallel since each uses isolated store state; only legacy specs that share port-3001 backend need serial
- **Updating `test-baseline.json` before all tests are green**: `check-test-counts.mjs` fails if actual < expected; updating baseline early hides regressions
- **Importing `test` from `@playwright/test` directly** in new specs: always import from `./fixtures` to get the console guard
- **Using `page.click()` for keyboard nav tests**: D-03 (keyboard-only navigation) requires `page.keyboard.press('Tab')` etc., never mouse clicks

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| WCAG axe scans | Custom axe runner | `@axe-core/playwright` `AxeBuilder` | Already integrated in `accessibility.spec.ts`; handles rule filtering and violation extraction |
| API mocking | `nock` or Node-side interceptors | `page.route()` (Playwright native) | No extra dependency; works at browser network level; patterns already established |
| Test count enforcement | Manual count checks | `check-test-counts.mjs` + `test-baseline.json` | Already wired into `pnpm test`; fail-fast on count drops |
| Store state setup | Click through UI to reach state | `page.evaluate()` + `window.useChessStore` | Deterministic, fast; `NEXT_PUBLIC_E2E=1` exposes store on window |
| ARIA announcements | Custom screen-reader simulation | `expect(locator).toHaveText()` on `data-testid` regions | Phase 10 already established `central-live-announcer` and `game-result-announcer` test IDs |
| Viewport configuration | New Playwright projects | `page.setViewportSize()` per test | Established pattern in `accessibility.spec.ts` and `board.spec.ts`; avoids CI runtime multiplication |

**Key insight:** All mocking, state injection, and assertion patterns needed for the new v3.0 specs already exist in the codebase. The work is **composition** (writing new spec files that combine existing patterns), not **invention**. This significantly reduces risk and planning complexity.

## Common Pitfalls

### Pitfall 1: Port Conflict in Legacy Specs
**What goes wrong:** `analysis.spec.ts`, `import.spec.ts`, and `ux-play.spec.ts` all start a backend Fastify server on port 3001. If `reuseExistingServer: true` in `playwright.config.ts` detects an existing process on 3000 (the Next.js standalone server), it reuses it — but the port-3001 backend is started per-spec in `beforeAll`. If a previous spec's `afterAll` doesn't clean up properly, the next spec's `beforeAll` fails with `EADDRINUSE`.
**Why it happens:** `startTestServer` in `server-helper.ts` uses `EADDRINUSE` retry logic, but if the process is still shutting down from a previous spec, the retry may not be sufficient.
**How to avoid:** Verify each legacy spec's `afterAll` properly calls `stopTestServer`. Add a small delay or poll for port release between serial specs. If `fullyParallel: true` causes issues, consider `workers: 1` (already set) plus `test.describe.configure({ mode: 'serial' })` on the 3 legacy specs that share port 3001.
**Warning signs:** `EADDRINUSE` errors in CI logs; tests pass locally but fail in CI where process cleanup timing differs.

### Pitfall 2: `test-baseline.json` Updated Before Tests Are Green
**What goes wrong:** If `test-baseline.json` is updated with new test counts before the new specs are actually passing, `check-test-counts.mjs` will compare against the inflated baseline and fail on any flaky or skipped test.
**Why it happens:** D-08 says "update as the final step" — if a plan task updates the baseline too early in the sequence, CI goes red.
**How to avoid:** Make the `test-baseline.json` update the **last** task in the plan, after all specs are written and locally verified green. Read the actual test count from a passing run, then write it.
**Warning signs:** `check-test-counts.mjs` output shows `FAIL` status for `@chess/web-e2e` with `passed < expected`.

### Pitfall 3: Importing `test` from `@playwright/test` Instead of `./fixtures`
**What goes wrong:** New spec files that import `test` directly from `@playwright/test` lose the console guard fixture, so uncaught browser console errors (React hydration warnings, engine 404s) don't fail the test — masking real issues.
**Why it happens:** The `eval-graph-tooltip.spec.ts` Wave 0 stub imports from `@playwright/test` directly (pre-dating the fixture). Developers copying that pattern for new specs will inherit the bug.
**How to avoid:** Every new spec file in `apps/web/test/` MUST import `{ test, expect }` from `./fixtures`. Add a plan task that verifies all new spec files use the correct import.
**Warning signs:** Tests pass locally but fail in CI when the console guard catches a React warning; or vice versa — tests that should fail on console errors pass silently.

### Pitfall 4: R7-02/R7-03 Status Assumption
**What goes wrong:** REQUIREMENTS.md shows R7-02 (tooltip classification/coach rows) and R7-03 (tooltip <100ms + collision-aware) as "Pending". D-11 requires verifying actual implementation state before changing status. If the plan assumes these are complete without evidence, the release gate ships with unmet requirements.
**Why it happens:** Phase 8 had 4/5 plans executed (08-GAP-PLAN.md is unchecked). The GAP plan may or may not cover R7-02/R7-03.
**How to avoid:** As the **first** task in the plan, grep for R7-02/R7-03 coverage in `EvalGraphTooltip.tsx` and `EvalGraphTooltip.collision.test.tsx`. If the implementation exists, mark complete with commit references. If it doesn't, either implement it or explicitly document it as out-of-scope for v3.0.
**Warning signs:** `REQUIREMENTS.md` traceability table still shows "Pending" for R7-02/R7-03 at release time.

### Pitfall 5: NFR1-02 Bundle Budget "Pending" Without Verification
**What goes wrong:** NFR1-02 (first-load JS < 610,092 bytes) is marked "Pending" in REQUIREMENTS.md. The bundle-budget test exists and passes at 542.75 KB, but the status in REQUIREMENTS.md was never updated. D-11 requires evidence before changing status.
**Why it happens:** Phase 10 completed the bundle budget verification (commit `250a09f`), but the REQUIREMENTS.md checkbox was not updated.
**How to avoid:** Run `pnpm test:unit --filter web` and confirm `bundle-budget.test.ts` passes. Record the actual bundle size from the test output. Update REQUIREMENTS.md with the commit hash as evidence.
**Warning signs:** Release tag shipped while REQUIREMENTS.md still shows NFR1-02 as "Pending".

### Pitfall 6: `setupV30State` Fails Without `NEXT_PUBLIC_E2E=1`
**What goes wrong:** `setupV30State` and other store-injection helpers rely on `window.useChessStore` being attached, which only happens when `NEXT_PUBLIC_E2E=1` is set. If a new spec runs against a dev server (not the standalone production build), the store may not be on `window`.
**Why it happens:** `playwright.config.ts` webServer runs `node .next/standalone/apps/web/server.js` with `NEXT_PUBLIC_E2E=1`. If a developer runs specs against `pnpm dev` instead, the env var may not be set.
**How to avoid:** All new spec files must use the same `gotoApp`/`setupV30State` helpers that wait for `window.useChessStore` to be available with a timeout. Never assume the store is immediately available after `page.goto()`.
**Warning signs:** `waitForFunction` timeout errors (15000ms) in new specs; "Cannot read property 'getState' of undefined" in browser console.

### Pitfall 7: Playwright `retries: 2` in CI Masks Flaky Tests
**What goes wrong:** `playwright.config.ts` sets `retries: process.env.CI ? 2 : 0`. A flaky test that passes on retry 1 or 2 will report as passing in CI, but the root cause (selector timeout, race condition) remains. This defeats the purpose of D-04 (stabilize legacy specs).
**Why it happens:** Retry-based "green" is not the same as deterministic "green".
**How to avoid:** When stabilizing legacy specs, run locally with `retries: 0` (default when `CI` env is not set). Fix the root cause of flakiness, not just the symptom. Document any tests that still require `retries: 1` at the `test.describe` level with a comment explaining why.
**Warning signs:** Test passes in CI but fails locally; or `test.describe.configure({ retries: 1 })` added to a legacy spec without justification.

## Code Examples

Verified patterns from existing source files:

### Creating a New Dedicated Spec (eval-graph.spec.ts skeleton)
```typescript
// Source: apps/web/test/accessibility.spec.ts + apps/web/test/e2e/explorer.spec.ts patterns
import { test, expect } from './fixtures'; // ← MUST use fixtures, not @playwright/test
import type { Page } from '@playwright/test';

// Reuse canned data from accessibility.spec.ts
const OPERA_PGN = `...`; // (same as accessibility.spec.ts)
const SAMPLE_CLASSIFICATIONS = [ /* ... */ ];
const SAMPLE_SUMMARY = { /* ... */ };
const SAMPLE_EVALS_BY_PLY: Record<number, any> = { /* ... */ };

async function setupEvalGraphState(page: Page) {
  await page.goto('http://localhost:3000');
  await page.waitForLoadState('networkidle');
  await page.evaluate(({ pgn, classifications, summary, evals }) => {
    const store = (window as any).useChessStore?.getState();
    if (store) {
      store.loadPgn(pgn);
      store.setAnalysisResults(classifications, summary);
      (window as any).useChessStore.setState({ evaluationsByPly: evals });
      store.goToPath([0, 0, 0, 0, 0]);
    }
  }, { pgn: OPERA_PGN, classifications: SAMPLE_CLASSIFICATIONS, summary: SAMPLE_SUMMARY, evals: SAMPLE_EVALS_BY_PLY });
  await page.waitForSelector('[data-testid="eval-graph"]', { state: 'visible', timeout: 5000 });
}

// D-09: 2 viewports per decision
for (const vp of [{ width: 1280, height: 720 }, { width: 360, height: 640 }]) {
  test.describe(`Eval Graph @ ${vp.width}x${vp.height}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });

    test('graph is visible and shows data points', async ({ page }) => {
      await setupEvalGraphState(page);
      await expect(page.locator('[data-testid="eval-graph"]')).toBeVisible();
      // Assert graph points exist
      const points = page.locator('[data-testid^="graph-point-"]');
      expect(await points.count()).toBeGreaterThan(0);
    });

    test('click graph point navigates board', async ({ page }) => {
      await setupEvalGraphState(page);
      // Click graph point for ply 3 (d4 in the sample game)
      await page.locator('[data-testid="graph-point-3"]').click();
      // Assert board FEN updated to ply 3 position
      await expect(page.locator('input[data-testid="fen-display"]')).not.toHaveValue(
        'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
      );
      // Assert ARIA announcement (NFR2-03)
      await expect(page.locator('[data-testid="central-live-announcer"]')).toHaveText(
        /Jumped to move/, 5000
      );
    });

    test('tooltip shows SAN and eval on hover', async ({ page }) => {
      await setupEvalGraphState(page);
      await page.locator('[data-testid="graph-point-3"]').hover();
      const tooltip = page.locator('#eval-graph-tooltip');
      await expect(tooltip).toBeVisible({ timeout: 3000 });
      await expect(tooltip).toContainText('d4'); // SAN
    });
  });
}
```

### Creating a New Dedicated Spec (premoves.spec.ts skeleton)
```typescript
// Source: apps/web/test/accessibility.spec.ts D-15 pattern + apps/web/test/ux-play.spec.ts
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

test.describe('Premove Happy Path (mocked engine)', () => {
  // Mock engine replies deterministically
  const MOCK_ENGINE_MOVES = [
    { move: 'e7e5', san: 'e5', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', isTerminal: false },
    { move: 'g8f6', san: 'Nf6', fen: 'rnbqkb1r/pppppppp/5n2/8/4P3/8/PPPP1PPP/RNBQKBNR w KQq e3 0 2', isTerminal: false },
  ];

  test('premove executes when engine replies', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('http://localhost:3000');
    await page.waitForLoadState('networkidle');

    // Mock engine endpoint with deterministic replies
    let mockIndex = 0;
    await page.route('**/api/play/move', async (route) => {
      const reply = MOCK_ENGINE_MOVES[Math.min(mockIndex, MOCK_ENGINE_MOVES.length - 1)];
      mockIndex++;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(reply),
      });
    });

    // Go to Play tab, start as White
    const playTab = page.locator('[data-testid="tab-play"]');
    await playTab.click();
    await page.waitForSelector('[data-testid="play-panel"]', { state: 'visible', timeout: 5000 });
    await page.locator('[data-testid="start-play-btn"]').click();
    await page.waitForSelector('[data-testid="square-e2"] [data-testid="piece-wp"]', { state: 'visible', timeout: 5000 });

    // Wait for engine to make first move (e5)
    await expect(page.locator('[data-testid="central-live-announcer"]')).toHaveText(/Stockfish: e5/, 10000);

    // Click e2 to select, then click e4 as a premove (out of turn — engine hasn't "finished" yet in real flow,
    // but with mocked replies the premove queues)
    // Note: premove is when user clicks a move while engine is still thinking
    // For a clean test: set up state where engine is "thinking" (isThinking=true in store)
    // then click the move

    // Assert premove ghost piece visible
    await expect(page.locator('[data-testid="premove-ghost"]')).toBeVisible({ timeout: 5000 });
  });

  test('premove cancel via Escape', async ({ page }) => {
    // ... set up premove state, press Escape, assert ghost disappears
    // Assert ARIA announcement: "Premove cancelled"
  });

  test('illegal premove discarded with notice', async ({ page }) => {
    // Mock engine reply that makes the premove illegal
    // Assert notice banner visible
    // Assert game continues from consistent state
  });
});
```

### Stabilizing a Legacy Spec (port-conflict fix pattern)
```typescript
// From apps/web/test/import.spec.ts — the stabilization pattern
import { test, expect } from './fixtures';
import http from 'http';
import { startTestServer, stopTestServer, startFakeUpstreamServer, stopFakeUpstreamServer } from './server-helper';

const FAKE_UPSTREAM_PORT = 3099;
const SERVER_PORT = 3001;

test.describe('Import Tab & Platform Ingestion E2E', () => {
  test.describe.configure({ mode: 'serial' }); // ← critical: serial to avoid port conflicts

  test.beforeAll(async () => {
    // Start fake upstream FIRST, then backend
    fakeUpstreamServer = http.createServer(/* ... */);
    await startFakeUpstreamServer(fakeUpstreamServer, FAKE_UPSTREAM_PORT, '127.0.0.1');
    backendServer = await startTestServer({ port: SERVER_PORT, env: { /* ... */ } });
  });

  test.afterAll(async () => {
    // Stop backend FIRST, then fake upstream (reverse order)
    await stopTestServer(backendServer);
    backendServer = null;
    await stopFakeUpstreamServer(fakeUpstreamServer);
    fakeUpstreamServer = null;
  });

  // ... tests
});
```

### Updating `test-baseline.json` (D-08 final step)
```json
{
  "@chess/core": { "testFiles": 23, "tests": 174 },
  "@chess/engine": { "testFiles": 6, "tests": 40 },
  "@chess/server": { "testFiles": 15, "tests": 131 },
  "@chess/web-unit": { "testFiles": 17, "tests": 79 },
  "@chess/web-e2e": { "testFiles": "ACTUAL", "tests": "ACTUAL" }
}
```
**How to get actual values:** Run `pnpm test` locally (without CI), let Playwright write `.test-results/web-e2e.json`, then read `data.suites.length` (testFiles) and `data.stats.expected` (tests) from the JSON. Update the `@chess/web-e2e` entry with those numbers. The other 4 packages should remain unchanged unless new unit tests were added.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | All packages | ✓ | (verify ≥ 20) | — |
| pnpm | Build/test | ✓ | (verify installed) | — |
| Playwright Chromium | E2E tests | ✓ | ^1.63.0 | `npx playwright install chromium` |
| Next.js standalone build | Playwright webServer | Must be built | — | `pnpm build` before `pnpm test` |
| Stockfish WASM | ux-play.spec.ts (real engine) | ✓ | (in node_modules) | Mock engine replies instead |
| Fastify backend (port 3001) | Legacy E2E specs | Started per-spec | — | `server-helper.ts` handles startup |
| git | Tag v3.0.0 | ✓ | — | — |

**Missing dependencies with no fallback:**
- None identified — all required tools are in the repo or standard Node.js toolchain.

**Missing dependencies with fallback:**
- None.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Playwright ^1.63.0 (E2E) + Vitest 5.0.2 (unit) |
| Config file | `apps/web/playwright.config.ts` |
| Quick run command | `pnpm --filter @chess/web test:e2e` (or `npx playwright test apps/web/test/eval-graph.spec.ts`) |
| Full suite command | `pnpm test` (runs all 4 packages serially + `check-test-counts.mjs`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| NFR3-01 | Root CI green | integration | `pnpm typecheck && pnpm lint && pnpm test` | ✅ (existing) |
| NFR3-02a | Eval graph happy path E2E | E2E | `npx playwright test apps/web/test/eval-graph.spec.ts` | ❌ (Wave 0 — create in this phase) |
| NFR3-02b | Premove cycle E2E | E2E | `npx playwright test apps/web/test/premoves.spec.ts` | ❌ (Wave 0 — create in this phase) |
| NFR3-02c | Explorer panel E2E | E2E | `npx playwright test apps/web/test/opening-explorer.spec.ts` | ❌ (Wave 0 — create in this phase) |
| NFR3-02d | v2.0 regression suite green | E2E | `npx playwright test apps/web/test/` (full suite) | ✅ (existing, needs D-04 stabilization) |
| DOC-01 | README reflects v3.0 | manual | N/A (docs) | ✅ (update in this phase) |
| DOC-02 | ARCHITECTURE.md updated | manual | N/A (docs) | ✅ (update in this phase) |
| DOC-03 | PROGRESS.md updated | manual | N/A (docs) | ✅ (update in this phase) |

### Sampling Rate
- **Per task commit:** `npx playwright test apps/web/test/<specific-spec>.ts`
- **Per wave merge:** `pnpm test` (full suite + baseline check)
- **Phase gate:** `pnpm typecheck && pnpm lint && pnpm test` all green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `apps/web/test/eval-graph.spec.ts` — covers NFR3-02a (new, not yet created)
- [ ] `apps/web/test/premoves.spec.ts` — covers NFR3-02b (new, not yet created)
- [ ] `apps/web/test/opening-explorer.spec.ts` — covers NFR3-02c (new, not yet created)
- [ ] Stabilize `apps/web/test/analysis.spec.ts` — D-04 (port-conflict, selector timeouts)
- [ ] Stabilize `apps/web/test/import.spec.ts` — D-04 (fake upstream + backend setup)
- [ ] Stabilize `apps/web/test/ux-play.spec.ts` — D-04 (real Stockfish timing)
- [ ] `test-baseline.json` update — D-08 (final step, after all specs green)

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No auth in E2E tests |
| V3 Session Management | no | No session handling in tests |
| V4 Access Control | no | No access control in tests |
| V5 Input Validation | yes | `page.route()` mocks validate request shape; `import.spec.ts` validates variant rejection |
| V6 Cryptography | no | No crypto in test scope |

### Known Threat Patterns for Playwright E2E Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Flaky selector → false green | Tampering (integrity of test results) | Use `data-testid` selectors, avoid CSS class selectors; `retries: 0` locally |
| Port conflict → skipped tests | Denial of Service (test infrastructure) | Serial mode for port-sharing specs; `EADDRINUSE` retry in `server-helper.ts` |
| `NEXT_PUBLIC_E2E=1` in production | Information Disclosure | Env var is set only in Playwright webServer; not in production build |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `window.useChessStore` is attached when `NEXT_PUBLIC_E2E=1` is set in the standalone build | Pattern 2 (Store State Injection) | New specs fail with "Cannot read property 'getState' of undefined"; must verify by running a quick spec against the standalone build |
| A2 | `MOCK_ENGINE_MOVES` payloads in premoves.spec.ts match the exact response shape of `POST /api/play/move` | Code Examples | Premove tests fail if the mock payload is missing a field the store expects |
| A3 | `check-test-counts.mjs` reads Playwright output from `.test-results/web-e2e.json` using `data.suites.length` for testFiles | Code Examples (baseline update) | Baseline update uses wrong JSON path; `check-test-counts.mjs` reports 0 files for web-e2e |
| A4 | R7-02/R7-03 implementation state is uncertain until verified (GAP plan unchecked) | Pitfall 4 | Release ships with unmet requirements if assumption is wrong and not verified |
| A5 | Bundle size 542.75 KB is the current verified value from Phase 10 | Summary | If the bundle has grown since Phase 10 (e.g., new component added in a post-Phase-10 commit), NFR1-02 may be at risk |

## Open Questions (RESOLVED)

1. **R7-02/R7-03 actual implementation state** — **RESOLVED**
   - Evidence: `EvalGraphTooltip.tsx` (Plan 08-03) implements conditional rows 3-5: classification badge, best move, coach summary. `EvalGraphTooltip.collision.test.tsx` tests collision-aware flip (right→left→above→below) and <100ms show timing. The 08-GAP-PLAN.md was a placeholder; actual implementation is complete in Plans 08-01 through 08-03.
   - Resolution: R7-02 and R7-03 are **implemented and tested**. REQUIREMENTS.md will be updated to Complete with traceability to Plan 08-03 commits and `EvalGraphTooltip.collision.test.tsx`.

2. **Which specific graph interactions to test in `eval-graph.spec.ts`** — **RESOLVED**
   - Evidence: `board.spec.ts` already covers NFR1 performance (ply-step p50, graph pan/zoom gesture proof via React Profiler). NFR3-02a requires "happy path" E2E coverage for the eval graph feature.
   - Resolution: `eval-graph.spec.ts` focuses on **happy-path click navigation + tooltip display + keyboard nav** (D-03 full-stack: DOM → board state → ARIA). Pan/zoom gesture tests are NOT duplicated here — they remain in `board.spec.ts` as performance tests. `eval-graph.spec.ts` adds click-nav, tooltip hover, keyboard Enter/arrow nav, and critical marker clickability at all zooms.

3. **Whether `e2e/eval-graph-tooltip.spec.ts` (Wave 0 stubs) should be replaced or kept** — **RESOLVED**
   - Evidence: D-01 specifies "Dedicated spec files for each v3.0 feature: `eval-graph.spec.ts`, `premoves.spec.ts`, `opening-explorer.spec.ts` — isolated test files, easy to reorganize later." The Wave 0 stubs are in `e2e/` subdirectory and use `test.skip()`.
   - Resolution: **Replace** — delete `e2e/eval-graph-tooltip.spec.ts` entirely. The new `eval-graph.spec.ts` at `apps/web/test/` root level is the canonical happy-path spec. `test-baseline.json` testFiles count will decrease by 1 (removed stub file) and increase by 1 (new spec) = net zero change for that file, plus new tests added.

4. **Manual smoke test environment** — **RESOLVED**
   - Evidence: Playwright `webServer` config runs `node .next/standalone/apps/web/server.js` with `NEXT_PUBLIC_E2E=1`. This is the production standalone build artifact.
   - Resolution: Manual smoke runs against the **production standalone build** (`pnpm build && node .next/standalone/apps/web/server.js`), NOT `pnpm dev`. This matches the release artifact and Playwright test environment. Exact commands documented in 11-04-PLAN.md Task 2.

## Sources

### Primary (HIGH confidence)
- `apps/web/playwright.config.ts` — Playwright config (read this session)
- `apps/web/test/accessibility.spec.ts` — axe matrix, keyboard nav, announcer E2E patterns (read this session)
- `apps/web/test/board.spec.ts` — NFR1 performance test patterns (read this session)
- `apps/web/test/e2e/explorer.spec.ts` — Phase 7 explorer E2E with `page.route()` mocking (read this session)
- `apps/web/test/import.spec.ts` — Legacy import spec with fake upstream + backend (read this session)
- `apps/web/test/ux-play.spec.ts` — Legacy play mode spec with real Stockfish (read this session)
- `apps/web/test/analysis.spec.ts` — Legacy analysis spec with MockEventSource (read this session)
- `apps/web/test/fixtures.ts` — Console guard fixture (read this session)
- `scripts/check-test-counts.mjs` — Baseline enforcement logic (read this session)
- `test-baseline.json` — Current test count baseline (read this session)
- `package.json` — Root CI scripts (read this session)

### Secondary (MEDIUM confidence)
- `.planning/REQUIREMENTS.md` — Requirement IDs and status (read this session)
- `.planning/ROADMAP.md` — Phase 11 goals and success criteria (read this session)
- `.planning/STATE.md` — Phase 10 audit fixes, performance metrics, commit history (read this session)
- `.planning/phases/11-integration-testing-docs-release/11-CONTEXT.md` — User decisions D-01 through D-11 (read this session)

### Tertiary (LOW confidence)
- None — all claims in this research are grounded in files read directly from the codebase this session.

## Metadata

**Confidence breakdown:**
- Standard Stack: HIGH — All test infrastructure verified by reading actual source files this session
- Architecture: HIGH — Pattern identification grounded in existing spec files (accessibility.spec.ts, board.spec.ts, explorer.spec.ts, import.spec.ts, ux-play.spec.ts, analysis.spec.ts)
- Pitfalls: HIGH — Each pitfall identified from specific code patterns read this session (port 3001 in 3 specs, `test.skip()` stubs, `NEXT_PUBLIC_E2E` env var, `retries: 2` in CI)

**Research date:** 2026-12-11
**Valid until:** 2026-12-18 (7 days — test infrastructure is stable but could shift with in-flight commits)
