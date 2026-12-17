# Phase 11: Integration Testing, Docs & Release - Pattern Map

**Mapped:** 2026-12-11
**Files analyzed:** 13 new/modified (3 new specs, 1 optional deletion, 3 legacy spec fixes, 1 baseline config, 3 docs, 2 planning-doc reconciliations)
**Analogs found:** 13 / 13

> Note: `chess engine` is not a git repo (per environment metadata), so the tracked-source gate (`git ls-files`) does not apply. All analogs below are direct working-tree source files.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `apps/web/test/eval-graph.spec.ts` | test (E2E) | request-response, event-driven | `apps/web/test/accessibility.spec.ts` | exact |
| `apps/web/test/premoves.spec.ts` | test (E2E) | request-response (mocked API) | `apps/web/test/accessibility.spec.ts` (D-15 engine-move test) + `apps/web/test/ux-play.spec.ts` | exact |
| `apps/web/test/opening-explorer.spec.ts` | test (E2E) | request-response (mocked API) | `apps/web/test/e2e/explorer.spec.ts` | exact |
| `apps/web/test/e2e/eval-graph-tooltip.spec.ts` | test (E2E, delete) | — | `apps/web/test/eval-graph.spec.ts` (its replacement) | n/a |
| `apps/web/test/analysis.spec.ts` | test (E2E, stabilize) | streaming (SSE mocks) | itself + `apps/web/test/server-helper.ts` | self-fix |
| `apps/web/test/import.spec.ts` | test (E2E, stabilize) | batch (fake upstream + backend) | itself + `server-helper.ts` | self-fix |
| `apps/web/test/ux-play.spec.ts` | test (E2E, stabilize) | streaming (real engine) | itself + `server-helper.ts` | self-fix |
| `test-baseline.json` | config | batch | itself (format) + `scripts/check-test-counts.mjs` | self-update |
| `README.md` | docs | — | itself (existing sections: Features, Design System) | self-update |
| `docs/ARCHITECTURE.md` | docs | — | itself (Import/Play Mode section formats) | self-update |
| `docs/PROGRESS.md` | docs | — | itself (Stage 10/11/12 entry format) | self-update |
| `.planning/ROADMAP.md` | planning-doc | — | itself (Phase 8/9 status lines) | self-update |
| `.planning/REQUIREMENTS.md` | planning-doc | — | itself (traceability table + checkboxes) | self-update |

---

## Pattern Assignments

### `apps/web/test/eval-graph.spec.ts` (test, request-response + event-driven)

**Analog:** `apps/web/test/accessibility.spec.ts` (root-level v3.0 spec, same directory → same import depth `./fixtures`)

**Imports pattern** (lines 1-14):
```typescript
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
```
- MUST import from `./fixtures`, NOT `@playwright/test` directly (console-guard fixture; see `apps/web/test/e2e/eval-graph-tooltip.spec.ts` line 1 for the anti-pattern to avoid — it imports `{ test, expect } from '@playwright/test'`).

**Canned data** (lines 16-51): Copy `OPERA_PGN`, `SAMPLE_CLASSIFICATIONS`, `SAMPLE_SUMMARY`, `SAMPLE_EVALS_BY_PLY` from `accessibility.spec.ts` (lines 16-51) rather than inventing new fixtures.

**State injection setup helper** (lines 699-717):
```typescript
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

**Per-test viewport loop (D-09)** (lines 302-306 — same pattern as `board.spec.ts` lines 666-706):
```typescript
// D-09: 2 viewports (1280×720 desktop, 360×640 mobile) — per-test setViewportSize, NOT new Playwright projects
for (const vp of [{ width: 1280, height: 720 }, { width: 360, height: 640 }]) {
  test.describe(`Eval Graph @ ${vp.width}x${vp.height}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });
    // tests...
  });
}
```

**Core click-navigation pattern** (from `analysis.spec.ts` lines 160-177 — graph point click → board FEN assertion):
```typescript
await page.locator('[data-testid="graph-point-1"]').click();
const eval1Label = await page.locator('[data-testid="eval-bar-label"]').textContent();
expect(eval1Label).toMatch(/^\+[0-9]/);
// FEN display assertion:
await expect(page.locator('input[data-testid="fen-display"]')).toHaveValue(expectedPlyFen);
```

**ARIA announcement assertion** (from `accessibility.spec.ts` lines 1017-1024 `waitForAnnouncer`):
```typescript
async function waitForAnnouncer(page, testId: 'central-live-announcer' | 'game-result-announcer', expectedText, timeout = 5000) {
  await expect(page.locator(`[data-testid="${testId}"]`)).toHaveText(expectedText, { timeout });
}
// Usage (line 1039): await waitForAnnouncer(page, 'central-live-announcer', 'Jumped to move 1, e4');
```

**Tooltip assertion testids:** `#eval-graph-tooltip` (accessibility.spec.ts line 677); graph points `[data-testid^="graph-point-"]` (RESEARCH.md §Existing patterns); zoom cluster `graph-zoom-out` / `graph-zoom-in` / `graph-zoom-reset` (accessibility.spec.ts lines 399-405, 678-680).

**Scope decision (RESEARCH.md Open Question 2):** Focus on happy-path click navigation + tooltip; do NOT duplicate pan/zoom perf assertions (covered by `board.spec.ts` lines 662-676 NFR1 suite).

**Wave 0 stub replacement:** `apps/web/test/e2e/eval-graph-tooltip.spec.ts` (32 lines, 5× `test.skip` at lines 7,13,19,26,33) is deleted; its requirement IDs (R6-01..R6-04, R7-01..R7-03) are re-covered by the new spec + existing `accessibility.spec.ts` D-06 tests. Update `test-baseline.json` `@chess/web-e2e.testFiles` accordingly (17 → 18 with 3 new + 1 deleted).

---

### `apps/web/test/premoves.spec.ts` (test, request-response with deterministic mocked engine)

**Analog:** `apps/web/test/accessibility.spec.ts` D-15 "engine move" test (lines 1042-1076) + `apps/web/test/ux-play.spec.ts` (play-panel testids)

**Imports** (root-level spec):
```typescript
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
```

**Mocked engine replies via page.route** (accessibility.spec.ts lines 1047-1058):
```typescript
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
For sequenced replies, use the indexed-mock pattern (RESEARCH.md `premoves.spec.ts` skeleton, lines 412-432): a `MOCK_ENGINE_MOVES` array with `mockIndex++` per route hit.

**Play-mode setup testids** (accessibility.spec.ts lines 1061-1075 + ux-play.spec.ts lines 36-56):
```typescript
const playTab = page.locator('[data-testid="tab-play"]');
await playTab.click();
await page.waitForSelector('[data-testid="play-panel"]', { state: 'visible', timeout: 5000 });
const colorSelect = page.locator('[data-testid="play-color-select"]');
await colorSelect.selectOption('b');
const startBtn = page.locator('[data-testid="start-play-btn"]');
await startBtn.click();
await expect(page.locator('[data-testid="square-e2"] [data-testid="piece-wp"]')).toBeVisible({ timeout: 5000 });
```

**Premove-specific testids:** `[data-testid="premove-ghost"]` (RESEARCH.md §Existing patterns), right-click = premove / click = normal move separation in `ChessBoard.tsx`, Escape cancels premove.

**ARIA assertions (D-03):** `waitForAnnouncer(page, 'central-live-announcer', /premove/i, 5000)` — copy the helper from accessibility.spec.ts lines 1017-1024 into the spec (it is not exported; each spec is self-contained — that is the established convention; compare: explorer.spec.ts defines its own `gotoApp`, `routeExplorer` helpers).

**Illegal-premove notice:** `[data-testid="error-banner"]` pattern from ux-play.spec.ts lines 130-170 (illegal engine reply → banner with /illegal|invalid/ text).

**One real-engine smoke flow (D-02):** Model on `ux-play.spec.ts` test 1 (lines 29-128) — uses `startTestServer`/`stopTestServer` from `./server-helper` with port 3001, real Stockfish, `test.setTimeout(90000)`, `expect.poll(...).toBeGreaterThanOrEqual(...)` row counting. Wrap in `test.describe.configure({ mode: 'serial' })` since it shares port 3001 with legacy specs.

---

### `apps/web/test/opening-explorer.spec.ts` (test, request-response with mocked Lichess proxy)

**Analog:** `apps/web/test/e2e/explorer.spec.ts` (Phase 7, exact same feature)

**Imports (root-level spec — note the `./fixtures` depth change vs `../fixtures` in e2e/):**
```typescript
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';
```

**Canned explorer payloads** (explorer.spec.ts lines 21-48): Copy `EXPLORER_RESPONSE_MASTERS`, `EXPLORER_RESPONSE_LICHESS`, `EXPLORER_EMPTY`, `START_FEN`.

**Route mock helper** (lines 92-96):
```typescript
async function routeExplorer(page: Page, response: unknown) {
  await page.route('**/api/explorer**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(response) });
  });
}
```

**gotoApp with store-hook wait** (lines 71-80):
```typescript
async function gotoApp(page: Page) {
  await page.goto('/');
  await page.waitForSelector('[data-testid="chessboard"]', { state: 'visible' });
  await page.waitForFunction(
    () => Boolean((window as unknown as { useChessStore?: unknown }).useChessStore),
    null,
    { timeout: 15000 }
  );
}
```
(Covers Pitfall 6 in RESEARCH.md — never assume store available after bare `page.goto`.)

**Panel open helper** (lines 82-90): More menu → `tab-explorer` → wait `[role="radiogroup"][aria-label="Database"]`.

**Store-state injection for play-mode row clicks** (lines 98-102 + 245-290): `setStoreState` with full `tree`/`currentPath`/`playMode` shape — the playMode object literal `{ active: true, userColor: 'b', strength: 1500, movetime: 0.5, isThinking: false, gameResult: null }` (line 228/270) is the canonical shape.

**Testids:** `explorer-db-*`, `explorer-speed-*`, `explorer-move-*` (RESEARCH.md §Existing patterns); role-based locators `getByRole('list', { name: 'Opening moves' })`, scoped speed group `getByRole('group', { name: 'Speed filter' })` (lines 169-173) to avoid collision with Play panel pills; localStorage key `chess.explorerPrefs` seeded via `addInitScript` (lines 158-160); `retries: 0` config at line 104.

**Viewport loop (D-09):** Wrap happy-path tests in the `for (const vp of [...])` + `setViewportSize` beforeEach pattern from accessibility.spec.ts lines 302-306.

---

### `apps/web/test/analysis.spec.ts` (test, stabilize D-04)

**Self-fix; analogs for patterns:**
- Port-3001 lifecycle: `startTestServer({ port: 3001, env: { DEEP_ANALYSIS_DEPTH: '14' } })` in `beforeAll` (lines 108-113) and `stopTestServer` + `delete process.env.DEEP_ANALYSIS_DEPTH` in `afterAll` (lines 115-119) — keep; verify `afterAll` always runs (RESEARCH.md Pitfall 1).
- Add `test.describe.configure({ mode: 'serial' })` to the port-3001 describe block if it isn't fully serial already (line 105 has it on the "Opera Game" block only; the first block at line 5 has no backend).
- SSE mocking: `MockEventSource` class injected via `page.addInitScript` (lines 26-40) + `page.route('**/api/analyze-game')` / `**/api/jobs/*` with OPTIONS/DELETE handling and `route.fallback()` for non-matched methods (lines 8-24, 42-57) — the CORS header trio `Access-Control-Allow-Origin/Methods/Headers` (lines 13-17) is required for browser fetch to succeed.
- Flake fixes: selector timeouts → prefer `data-testid` locators over text selectors (e.g., `button:has-text("Start Full Analysis")` at lines 83/96/99 → `[data-testid="start-analysis-btn"]` per accessibility.spec.ts line 122).
- `retries: 0` locally (playwright.config.ts line 8: `retries: process.env.CI ? 2 : 0`) — fix root causes, document any per-describe `retries: 1` with a comment (RESEARCH.md Pitfall 7).

---

### `apps/web/test/import.spec.ts` (test, stabilize D-04)

**Self-fix; analog: itself + `server-helper.ts`**
- Dual-server lifecycle (fake upstream :3099 FIRST, then backend :3001; reverse order in `afterAll`) — lines 21-99. The RESEARCH.md stabilization skeleton matches this file exactly; keep the ordering, verify `afterAll` nulls both handles.
- Serial mode: add `test.describe.configure({ mode: 'serial' })` if absent (the file currently lacks it — compare the RESEARCH.md Code Example line 478 which shows it as "critical").
- `resetDefaultRegistry()` from `../../server/src/importers` after env re-pointing (line 81) — required so the fake-upstream URLs take effect.
- `test.setTimeout(90000)` for the long test (line 102).

---

### `apps/web/test/ux-play.spec.ts` (test, stabilize D-04)

**Self-fix; analogs: itself + `server-helper.ts`**
- Dynamic port detection from `process.env.NEXT_PUBLIC_API_URL` in `beforeAll` (lines 8-22) — keep (C5 pattern from Stage 13).
- Port-3001 lifecycle with `startTestServer`/`stopTestServer` (lines 21, 25) — verify EADDRINUSE retry headroom: `server-helper.ts` `startTestServer` defaults `maxRetryMs: 10000` and exponential backoff with jitter (lines 69-76).
- Real-Stockfish timing: `expect(page.locator('[data-testid="engine-thinking"]')).toBeHidden({ timeout: 15000 })` polling between user moves (line 64) — the main flake source; keep generous timeouts but prefer `expect.poll` intervals (line 96-99) where state is countable.
- Mock illegal-reply test (lines 130-170) uses `page.route('**/api/play/move')` with `e7e8q` illegal move + `[data-testid="error-banner"]` assertions — deterministic, low flake risk.
- Post-test process-leak guard (lines 117-127, Windows `Get-Process` check) — keep.

---

### `test-baseline.json` (config, batch)

**Analog: itself (current format) + `scripts/check-test-counts.mjs` lines 43-97**

Current format (5 packages × `testFiles` + `tests`):
```json
{ "@chess/web-e2e": { "testFiles": 17, "tests": 149 } }
```
- Playwright source: `.test-results/web-e2e.json` → `data.suites.length` (files) and `data.stats.expected` (tests) (check-test-counts.mjs lines 71-74).
- Vitest packages: `.test-results/<pkg>.json` → `data.testResults.length` + `data.numPassedTests`.
- Comparison is `actual >= expected` (line 87) — the update must reflect actual passing counts, never inflated numbers.
- **Sequence (D-08):** this is the LAST task in the plan, after all 3 new specs are green and legacy specs stabilized. New web-e2e entry ≈ `testFiles: 18` (17 + 3 new − 1 deleted stub; recompute from actual run), `tests` = `data.stats.expected` from a full green Playwright run.

---

### `README.md` (docs)

**Analog: itself — insert into existing sections, do not create new top-level structure.**
- **v3.0 Release Highlights (D-05):** New `##` section at top (after line 3 intro). Precedent: the README's section style is short `##` headings + bolded sub-items with backtick testids (lines 76-101).
- **Play Mode section (line 95-100):** Add premove bullet to "Play Against Stockfish Engine" — pattern: `- **Name**: description with \`data-testid=...\` references.`
- **Opening Explorer + Eval Graph:** Add to "Full Game Analysis UI" block (lines 85-93) or as new sub-bullets under "Features" (line 76+). The existing "Interactive Evaluation Graph" bullet (line 87) is where pan/zoom/click + tooltips get integrated.
- **Theme/A11y:** extend "Design System & Tokens" section (lines 44-54) with theme parity + WCAG AA compliance note; link `docs/ARCHITECTURE.md` per the Documentation list (lines 32-42).

---

### `docs/ARCHITECTURE.md` (docs)

**Analog: itself — 4 new `##` sections appended following the Importer/Play Mode section format (lines 109-153).**

Established section pattern to copy (per-feature section = title + intro sentence + bullet list of mechanisms + explicit cross-references):
```markdown
## Play Mode Architecture (`POST /api/play/move`)
The "Play vs Stockfish" capability is powered by a dedicated Fastify route served by the background `EnginePool`:
- **Strict Zod Schema**: ...
- **Terminal Bypass**: ...
- **Engine Pool Integration**: ...
```
New sections (D-06):
1. **Explorer Proxy Route** — `GET /api/explorer`, SafeFetcher, SQLite cache 7-day TTL, local ECO fallback; cross-reference "Importer Architecture & Flow" (line 109) for the fetcher/caching pattern and `SafeFetcher`.
2. **Premove State Flow** — premove in `playMode` slice of `chessStore`, ghost piece visuals, right-click/Escape cancel, execution on engine reply via `chessStore.requestEnginePlayMove`; cross-reference "Play Mode Architecture" (line 145).
3. **Graph Interaction Layer** — `useGraphViewport` ref-driven pan/zoom (CSS transform, no React commits), `EvalGraphTooltip` portal, mode-aware `navigateToPly`; cross-reference "Move List Rendering Optimization" (line 82) for the memo/render-budget convention.
4. **A11y/Theme Test Infrastructure** — axe matrix, contrast vitest, central ARIA announcer, NFR1 perf proof; cross-reference "UI Data Flow and State Architecture" (line 85).

---

### `docs/PROGRESS.md` (docs)

**Analog: itself — append v3.0 entries matching the "Stage N" entry format (lines 106-116 Stage 9 entry is the template).**

Entry template (copy from Stage 9/Stage 10 blocks):
```markdown
## Stage 16: <v3.0 feature name> (Completed)
- **What changed**:
  - ...
- **What was tested**:
  - <pkg>: N tests (M files)  ← package- and suite-scoped counts, NOT one aggregate
  - ...
```
- v3.0 entries cover Phases 7-10 (Opening Explorer, Eval Graph/Tooltips, Premoves, Theme/Perf) — one entry per phase, matching REQUIREMENTS.md traceability IDs (RESEARCH.md D-07 / Pitfall 1 format: include P13-01..P13-05 style refs).
- Metrics to cite: bundle 542.75 KB (< 610,092 B budget, `apps/web/test/bundle-budget.test.ts`), ply-step p50 < 17 ms at 4 viewports (board.spec.ts lines 673-675: `PLY_STEP_P50_BUDGET_MS = 17`), test counts from the FINAL Phase 11 run (test-baseline.json after D-08 update).
- "Current Status" block (line 142+): append Stage 16-19 / v3.0 lines as `**Completed**`.

---

### `.planning/ROADMAP.md` + `.planning/REQUIREMENTS.md` (planning-docs, D-11 reconciliation)

**Analog: themselves. No code patterns — evidence-gated status edits only.**

REQUIREMENTS.md current state (verified 2026-12-11):
- Lines 18-19: R7-02, R7-03 unchecked (`- [ ]`); traceability lines 102-103: `Pending`.
- Line 50: NFR1-02 unchecked; line 119: `Pending` — evidence: `bundle-budget.test.ts` passing at 542.75 KB (Phase 10 commit `250a09f`).
- Lines 44-45: NFR2-02/NFR2-03 unchecked; lines 122-123: `Pending` — evidence: `accessibility.spec.ts` D-06 keyboard nav tests (lines 795-970) + D-15 announcer E2E tests (lines 1026-1132).
- Format to update: checkbox `- [ ]` → `- [x]` AND traceability table row `| R7-02 | Phase 8 | Pending |` → `Complete`. Each flip must cite the test file or commit in ROADMAP.md Phase 8/9 notes (RESEARCH.md Pitfall 4: verify `EvalGraphTooltip.tsx` conditional rows 3-5 + `EvalGraphTooltip.collision.test.tsx` exist before marking R7-02/R7-03).

---

## Shared Patterns

### 1. Console-Guard Fixture Import (all new specs)
**Source:** `apps/web/test/fixtures.ts` (entire file, 40 lines)
**Apply to:** `eval-graph.spec.ts`, `premoves.spec.ts`, `opening-explorer.spec.ts`
```typescript
import { test, expect } from './fixtures';   // root-level specs
import type { Page } from '@playwright/test';
```
`consoleGuard` auto-fixture collects browser console errors/warnings and throws after each test (fixtures.ts lines 13-45). Direct `@playwright/test` imports bypass this (anti-pattern, RESEARCH.md Pitfall 3).

### 2. Store State Injection (`NEXT_PUBLIC_E2E=1`)
**Source:** `accessibility.spec.ts` lines 699-717 (`setupV30State`), `explorer.spec.ts` lines 71-80 (`gotoApp` + `waitForFunction` store-hook wait, 15000 ms)
**Apply to:** All 3 new specs
- Store exposed at `window.useChessStore` only in the standalone build with `NEXT_PUBLIC_E2E=1` (playwright.config.ts lines 48-51 webServer env).
- Always `waitForFunction(() => Boolean(window.useChessStore), null, { timeout: 15000 })` before first `getState()` — never assume readiness after `page.goto` (RESEARCH.md Pitfall 6).

### 3. API Mocking via `page.route()`
**Source:** `accessibility.spec.ts` lines 1047-1058 (`**/api/play/move`), `explorer.spec.ts` lines 92-96 (`**/api/explorer**`), `accessibility.spec.ts` lines 180-201 (`**/api/import/**` incl. 429 body)
**Apply to:** All 3 new specs
```typescript
await page.route('**/api/explorer**', async (route) => {
  await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(response) });
});
```
Sequenced engine replies: index into a `MOCK_ENGINE_MOVES` array per route hit (RESEARCH.md skeleton lines 412-432).

### 4. Per-Test Viewport Overrides (D-09)
**Source:** `accessibility.spec.ts` lines 302-306 (for-loop + `beforeEach` + `setViewportSize`), `board.spec.ts` lines 666-706 (`NFR1_VIEWPORTS` + per-test `setViewportSize`)
**Apply to:** All 3 new specs
```typescript
for (const vp of [{ width: 1280, height: 720 }, { width: 360, height: 640 }]) {
  test.describe(`Feature @ ${vp.width}x${vp.height}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
    });
    // ...
  });
}
```
Do NOT add Playwright project entries (playwright.config.ts lines 19-36 is a single 1920×1080 chromium project; adding projects multiplies runtime for every existing spec — RESEARCH.md Anti-Patterns).

### 5. ARIA Announcer Assertions (D-03)
**Source:** `accessibility.spec.ts` lines 1017-1024 (`waitForAnnouncer` helper, not exported — copy into each spec), announcer testids `central-live-announcer` / `game-result-announcer` (lines 1111-1131)
**Apply to:** All 3 new specs
```typescript
async function waitForAnnouncer(page: Page, testId: 'central-live-announcer' | 'game-result-announcer', expectedText: string | RegExp, timeout = 5000): Promise<void> {
  await expect(page.locator(`[data-testid="${testId}"]`)).toHaveText(expectedText, { timeout });
}
```
- Polite region: `aria-live="polite"`, `aria-atomic="true"`, `.sr-only` class (lines 1123-1125).
- Assertive game-result region: `role="alert"`, `aria-live="assertive"` (lines 1127-1130).
- Full-stack verification per action: DOM element visible + board FEN/store state + announcer text (D-03).

### 6. Port-3001 Backend Lifecycle (legacy specs + real-engine smoke)
**Source:** `apps/web/test/server-helper.ts` (entire file): `startTestServer` (EADDRINUSE retry, lines 32-88), `stopTestServer` (closeAllConnections + disposePool, lines 97-121), `startFakeUpstreamServer`/`stopFakeUpstreamServer` (lines 131-159)
**Apply to:** `analysis.spec.ts`, `import.spec.ts`, `ux-play.spec.ts` stabilization + `premoves.spec.ts` real-engine flow
```typescript
test.describe('...port 3001...', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(async () => { /* fake upstream FIRST, then startTestServer({ port: 3001 }) */ });
  test.afterAll(async () => { /* stopTestServer FIRST, then stopFakeUpstreamServer — reverse order */ });
});
```
- `retries: 0` locally (playwright.config.ts line 8); fix flake root causes, never blanket `retries` (RESEARCH.md Pitfall 7).
- `test.setTimeout(90000)` for long engine tests (ux-play.spec.ts line 30, analysis.spec.ts line 122).

### 7. Test-Baseline Enforcement
**Source:** `scripts/check-test-counts.mjs` lines 17-38 (result file map: vitest → `data.testResults.length`/`data.numPassedTests`; playwright → `data.suites.length`/`data.stats.expected`), lines 87-97 (`actual >= expected`, PASS/FAIL table)
**Apply to:** `test-baseline.json` update task
- Update only after the full suite is green; read numbers from a real passing `.test-results/*.json` output.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `apps/web/test/eval-graph.spec.ts` (content) | test | request-response | No existing spec covers graph click-nav + tooltip happy path at root level — but every pattern it composes has an exact analog above; this is pure composition, not invention (RESEARCH.md key insight) |
| `apps/web/test/premoves.spec.ts` | test | request-response | No premove E2E exists yet; patterns sourced from accessibility.spec.ts D-15 + ux-play.spec.ts (listed above) |
| v3.0 README/ARCHITECTURE/PROGRESS sections | docs | — | No prior v3.0 doc entries exist; section templates sourced from each file's own v2.0-era structure (lines cited above) |

---

## Metadata

**Analog search scope:** `apps/web/test/**/*.spec.ts`, `apps/web/test/{fixtures,server-helper}.ts`, `apps/web/playwright.config.ts`, `scripts/check-test-counts.mjs`, `test-baseline.json`, `README.md`, `docs/{ARCHITECTURE,PROGRESS}.md`, `.planning/REQUIREMENTS.md`
**Files scanned:** 37 spec/test files globbed; 12 read in full; 2 grep-targeted (board.spec.ts, REQUIREMENTS.md)
**Pattern extraction date:** 2026-12-11
