---
phase: "06"
slug: "game-review-mode-sharing-track-b-polish"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-04"
---

# Phase 06 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Reconstructed in State B (no draft VALIDATION.md existed) from the six
> PLAN/SUMMARY artifacts on 2026-12-04. No gaps found — all requirements
> carry green automated verification.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (unit, packages/core + apps/web) · Playwright (E2E, apps/web) |
| **Config file** | `apps/web/vitest.config.ts` (existing) · `apps/web/playwright.config.ts` (existing, webServer = standalone build) |
| **Quick run command** | `pnpm test:unit` |
| **Full suite command** | `pnpm test` (unit + bundle-budget + e2e) |
| **Estimated runtime** | ~45s unit + ~45s bundle + ~3min e2e |

---

## Sampling Rate

- **After every task commit:** Run `pnpm test:unit`
- **After every plan wave:** Run `pnpm test`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency** | 60 seconds (unit + bundle gate)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 06-01-01 | 01 | 1 | R10, R11 | — | N/A | unit/component | `pnpm test:unit` | ✅ | ✅ green |
| 06-01-02 | 01 | 1 | R11, NFR1 | — | N/A | bundle gate | `pnpm test:bundle-budget` | ✅ | ✅ green |
| 06-01-03 | 01 | 1 | R10, R11 | — | N/A | unit | `pnpm test:unit` | ✅ `packages/core/test/share.test.ts` (12 tests) + `apps/web/test/unit/reviewMode.test.tsx` (7 tests) | ✅ green |
| 06-02-01 | 02 | 2 | R10 | — | N/A | unit | `pnpm test:unit` | ✅ `packages/core/test/classification/summary.test.ts` (16 tests: phase boundaries, rounding, Elo clamping, edge cases) | ✅ green |
| 06-02-02 | 02 | 2 | R10 | — | N/A | unit | `pnpm test:unit` | ✅ store + panel display assertions in web unit suite | ✅ green |
| 06-03-01 | 03 | 2 | R11 | — | N/A | unit | `pnpm test:unit` | ✅ `packages/core/test/share.test.ts` extended (18 tests: full degradation ladder, SSR, null/non-object validation) | ✅ green |
| 06-03-02 | 03 | 2 | R11 | — | N/A | unit | `pnpm test:unit` | ✅ `buildShareUrl` TOO_LONG throw + toast contract (web unit) | ✅ green |
| 06-04-01 | 04 | 3 | R10 | — | N/A | unit | `pnpm test:unit` | ✅ `apps/web/test/unit/reviewMode.test.tsx` extended (37 tests: CoachCard, keyboard nav, auto-play, progress) | ✅ green |
| 06-04-02 | 04 | 3 | R10, NFR1 | — | N/A | e2e | `pnpm test:e2e` | ✅ zero-scroll at 1280×720, 1366×768, 1440×900, 360×640 — 7/7 | ✅ green |
| 06-05-01 | 05 | 3 | R10, R11 | — | N/A | unit | `pnpm test:unit` | ✅ `apps/web/test/unit/summaryPanel.test.tsx` (14 tests, TDD RED→GREEN; toasts + phase accuracy + Perf Elo rows) | ✅ green |
| 06-05-02 | 05 | 3 | R10 | — | N/A | unit/e2e | `pnpm test:unit` | ✅ page.tsx review tab + MoveList D-13 keyboard guard | ✅ green |
| 06-06-01 | 06 | 4 | R10 | — | N/A | e2e | `pnpm test:e2e` | ✅ `apps/web/test/e2e/phase6-review-mode.spec.ts` (19 scenarios) | ✅ green |
| 06-06-02 | 06 | 4 | R11, NFR1 | — | N/A | e2e/budget | `pnpm test:e2e` + `pnpm test:bundle-budget` | ✅ `apps/web/test/e2e/phase6-sharing.spec.ts` (9 tests incl. PGN-menu toast fix ade29d1) + bundle 542.75 KB < 595.79 KB gate | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- Existing infrastructure covers all phase requirements. (vitest + Playwright + bundle-budget gate pre-existed Phase 06; Wave 0 not applicable.)

---

## Manual-Only Verifications

- All phase behaviors have automated verification. (Nine UAT human-confirmation checkpoints in `06-UAT.md` were additionally run conversationally on 2026-12-04 — all passing — but each maps to an automated suite, so no behavior is manual-only.)

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags (all commands one-shot: `vitest run`, `playwright test`)
- [x] Feedback latency < 60s for unit + bundle gate
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-04 (reconstructed State B audit; zero gaps)

## Validation Audit

| Run | Gaps found | Resolved | Escalated |
|-----|-----------|----------|-----------|
| 2026-12-04 (State B reconstruction) | 0 | 0 | 0 |
