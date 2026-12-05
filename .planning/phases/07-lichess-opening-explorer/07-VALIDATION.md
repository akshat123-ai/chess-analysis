---
phase: "7"
slug: "lichess-opening-explorer"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase ⬥6)
# audit-milestone ⬥5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-04"
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.0.2 (unit/component), Playwright 1.63.0 (E2E) |
| **Config file** | `apps/server/vitest.config.ts`, `apps/web/vitest.config.ts`, `apps/web/playwright.config.ts` |
| **Quick run command** | `pnpm --filter @chess/server test --reporter=dot && pnpm --filter @chess/web test:unit --reporter=dot` |
| **Full suite command** | `pnpm test` |
| **Estimated runtime** | ~60 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @chess/server test --reporter=dot && pnpm --filter @chess/web test:unit --reporter=dot`
- **After every plan wave:** Run `pnpm test`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds

---

## Per-Task Verification Map

Seeded from RESEARCH.md "Validation Architecture" + Phase Requirements + Test Map. Plan/Wave columns are filled by the planner's task breakdown; validate-phase ⬥6 updates Status.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 07-00-T1 | 07-00 | 0 | P14-01..P14-07 | N/A | Create Wave 0 test stubs for sampling continuity | setup | `pnpm --filter @chess/server test -- explorer.test.ts && pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | YES W0 | pending |
| 07-01-T1 | 07-01 | 1 | P14-04 | T-07-01, T-07-02, T-07-03 | Token from env only; SafeFetcher SSRF guard; Zod query validation | route | `pnpm --filter @chess/server test -- explorer.test.ts` | YES W0 | pending |
| 07-01-T2 | 07-01 | 1 | P14-04 | T-07-02 | Config override for base URL; token not in SECRET_ENV_VARS (already configured) | config | `pnpm --filter @chess/server typecheck` | YES W0 | pending |
| 07-01-T3 | 07-01 | 1 | P14-05 | T-07-05, T-07-06 | 7-day SQLite TTL cache; parameterized queries; db\|fen\|speeds key | cache | `pnpm --filter @chess/server test -- explorer-cache.test.ts` | YES W0 | pending |
| 07-02-T1 | 07-02 | 1 | P14-01, P14-07 | T-07-10 | Lazy-load panel with ssr: false; attribution link with noopener | component | `pnpm --filter @chess/web typecheck` | YES W0 | pending |
| 07-02-T2 | 07-02 | 1 | P14-02 | T-07-09 | Non-sensitive prefs in localStorage (db, speeds) | component | `pnpm --filter @chess/web typecheck` | YES W0 | pending |
| 07-02-T3 | 07-02 | 1 | P14-02 | T-07-09 | Speed pills render only for Lichess Online (default Blitz+Rapid+Classical) | component | `pnpm --filter @chess/web typecheck` | YES W0 | pending |
| 07-03-T1 | 07-03 | 2 | P14-06 | T-07-07, T-07-11 | 350ms debounce + AbortController cancellation on position change | component | `pnpm --filter @chess/web typecheck` | YES W0 | 🟢 green |
| 07-03-T2 | 07-03 | 2 | P14-05 | T-07-08, T-07-14 | Local ECO fallback when Lichess down; inline fallback banner; never global error | component | `pnpm --filter @chess/web typecheck` | YES W0 | 🟢 green |
| 07-03-T3 | 07-03 | 2 | P14-01, P14-07 | N/A | UI polish; 3-segment win% bar; bundle budget < 610,092 bytes | component | `pnpm --filter @chess/web test:bundle-budget` | YES W0 | 🟢 green |
| 07-04-T1 | 07-04 | 3 | P14-04 | T-07-01..T-07-06 | Unit test suite for /api/explorer route validation & error codes | unit | `pnpm --filter @chess/server test -- explorer.test.ts` | YES W0 | 🟢 green |
| 07-04-T2 | 07-04 | 3 | P14-05 | T-07-05, T-07-06 | Unit test suite for SqlitePersistentCache 7-day TTL & keys | integration | `pnpm --filter @chess/server test -- explorer-cache.test.ts` | YES W0 | 🟢 green |
| 07-05-T1 | 07-05 | 3 | P14-01..P14-07 | T-07-07..T-07-15 | Component test suite for OpeningExplorerPanel | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | YES W0 | 🟢 green |
| 07-05-T2 | 07-05 | 3 | P14-01..P14-07 | T-07-16..T-07-18 | Playwright E2E test suite for OpeningExplorerPanel happy path | E2E | `pnpm --filter @chess/web test:e2e -- explorer.spec.ts` | YES W0 | pending |

*Status: ⬤ pending ⬅ 🟢 green ⬅ 🔴 red ⬅ ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `apps/server/test/explorer.test.ts` — stubs covering P14-04 (route validation, SafeFetcher mock, token injection, error codes)
- [x] `apps/server/test/explorer-cache.test.ts` — stubs covering P14-05 (SQLite cache 7-day TTL, key format, hit/miss, corruption fallback)
- [x] `apps/web/test/components/OpeningExplorerPanel.test.tsx` — stubs covering P14-01, P14-02, P14-03, P14-06, P14-07 (mock `/api/explorer`, debounce, move click, fallback)
- [x] `apps/web/test/e2e/explorer.spec.ts` — stubs covering P14-01–P14-07 happy path (open panel, switch DB, click move)
- [x] Framework install: none — Vitest/Playwright already in workspace deps

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Live Lichess 429 backoff + Retry-After honored end-to-end | P14-05 | Requires real upstream rate limiting; CI mocks cannot reproduce genuine 429 responses | Run dev server, set speeds/fen requests in rapid succession against live `explorer.lichess.ovh`, confirm panel shows `UPSTREAM_RATE_LIMITED` state and recovers after backoff window |
| Browser-offline graceful fallback to cached results / local ECO book | P14-05 | Requires real network isolation (DevTools offline mode), not mockable in unit tests | Open panel with cached results, toggle DevTools offline, step position → panel shows cached data or ECO fallback, page never crashes |
| Lichess attribution link navigates to lichess.org | P14-07 | External URL navigation outside test harness scope | Open panel, click attribution link in footer, confirm it opens https://lichess.org |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 60s
- [x] `nyquist_compliant: true` set in frontmatter