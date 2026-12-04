---
phase: "7"
slug: "lichess-opening-explorer"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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

Seeded from RESEARCH.md "Validation Architecture" → Phase Requirements → Test Map. Plan/Wave columns are filled by the planner's task breakdown; validate-phase §6 updates Status.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | P14-01 | — | N/A | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | P14-02 | — | N/A | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | P14-03 | — | N/A | component + E2E | `pnpm --filter @chess/web test:e2e -- explorer` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | P14-04 | T-SSRF-redirect, T-token-leak | Token from env only, never logged; SafeFetcher enforced | unit | `pnpm --filter @chess/server test -- explorer.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | P14-05 | T-cache-poisoning | Zod validation + normalizeFenKey + parameterized SQLite | unit + integration | `pnpm --filter @chess/server test -- explorer-cache.test.ts` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | P14-06 | T-rate-limit-exhaustion | 350 ms debounce + AbortController | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | P14-07 | — | N/A | component | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/server/test/explorer.test.ts` — stubs covering P14-04 (route validation, SafeFetcher mock, token injection, error codes)
- [ ] `apps/server/test/explorer-cache.test.ts` — stubs covering P14-05 (SQLite cache 7-day TTL, key format, hit/miss, corruption fallback)
- [ ] `apps/web/test/components/OpeningExplorerPanel.test.tsx` — stubs covering P14-01, P14-02, P14-03, P14-06, P14-07 (mock `/api/explorer`, debounce, move click, fallback)
- [ ] `apps/web/test/e2e/explorer.spec.ts` — stubs covering P14-01–P14-07 happy path (open panel, switch DB, click move)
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

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter
