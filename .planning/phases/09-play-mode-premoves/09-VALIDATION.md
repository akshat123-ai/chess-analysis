---
phase: "09"
slug: "play-mode-premoves"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-07"
---

# Phase 09 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (unit: `apps/web` uses jsdom + `@testing-library/react`; `packages/core` is plain node), Playwright (e2e, Phase 11 scope) |
| **Config file** | `apps/web/vitest.config.mjs` (include `test/**/*.test.{ts,tsx}`, setup `./test/setup.ts`); `packages/core` runs `vitest run` via its `package.json` script (no config file at package root) |
| **Quick run command** | `pnpm --filter @chess/core exec vitest run test/premove-targets.test.ts` / `pnpm --filter @chess/web run test:unit` |
| **Full suite command** | `pnpm test` (root = `pnpm --workspace-concurrency=1 -r run test && node scripts/check-test-counts.mjs`) |
| **Estimated runtime** | ~10s quick (single package) · ~90s full (4 packages + test-counts check; estimate) |

---

## Sampling Rate

- **After every task commit:** Run the quick command for the touched package (`@chess/core` geometry or `@chess/web` unit).
- **After every plan wave:** Run `pnpm --filter @chess/web run test:unit` (full web suite — 309 passed at Phase 8, keep green).
- **Before `/gsd-verify-work`:** Full suite `pnpm test` must be green; `test-baseline.json` must be bumped for any new test files (Pitfall P7) or the root test-counts check fails.
- **Max feedback latency:** ~15s

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-W0-01 | — | 0 | P13-01 | T-09-01 | Pseudo-legal geometry: no check/pin validity; returns `LegalTarget[]` | unit (core) | `pnpm --filter @chess/core exec vitest run test/premove-targets.test.ts` | ❌ W0 | ⬜ pending |
| 09-W0-02 | — | 0 | P13-01 / P13-05 | T-09-01 / T-09-02 | Engine-reply store flow; stale runId ignored; illegal discard; check-resolving executes | unit (store) | `pnpm --filter @chess/web run test:unit` → `test/premove-store.test.ts` | ❌ W0 | ⬜ pending |
| 09-W0-03 | — | 0 | P13-02 / P13-03 / P13-04 | T-09-03 | Ghost + highlights render/clear; right-click/Escape cancel leaves annotations intact; in-check queue rejected | component | `pnpm --filter @chess/web run test:unit` → `test/premove-board.test.tsx` (testids `premove-ghost`, `premove-from-highlight`, `premove-to-highlight`) | ❌ W0 | ⬜ pending |
| 09-W0-04 | — | 0 | P13-05 | T-09-02 | `test-baseline.json` bump: `@chess/core` +1 file, `@chess/web-unit` +2 files; root `pnpm test` green | build/test-config | `pnpm test` | ✅ (edit) | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

> Task IDs above are seeded placeholders (Wave 0 stubs). The planner assigns final `09-01-NN` task IDs per plan and updates this map's `Plan`/`Task ID` columns during planning. `Threat Ref` follows `T-09-NN` numbering (see plan `threat_model` blocks); `T-09-01` stale-engine-response, `T-09-02` terminal/check-resolving execution, `T-09-03` right-click gesture collision (UX-consistency, not security).

---

## Wave 0 Requirements

- [ ] `packages/core/test/premove-targets.test.ts` — P13-01 pseudo-legal geometry (mirror `test/legal-targets.test.ts` style)
- [ ] `apps/web/test/premove-store.test.ts` — store engine-reply flow with mocked `fetch` (Phase 7 precedent: "real store, mocked fetch"); P13-01/04/05
- [ ] `apps/web/test/premove-board.test.tsx` — ChessBoard ghost / in-check gating / right-click + Escape cancel; P13-02/03/04
- [ ] `test-baseline.json` bump: `@chess/core` +1 file; `@chess/web-unit` +2 files; adjust `tests` counts as suites land
- [ ] Existing `playMode` fixture updates in 5 local test files (Pitfall P6) — bundle into the store task, no separate test file

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Playwright e2e "premove cycle" happy path | P13-01..05 | Belongs to Phase 11 / NFR3-02, not this phase | Defer to Phase 11 |
| Ghost piece visual (opacity 0.45 dest / 0.5 origin, violet rings) | P13-02 | Pixel-level contrast/AA check is a theme audit (Phase 10 NFR6-01) | Visual spot-check only; automated render assertions in `premove-board.test.tsx` |

*No phase behavior is manual-only; all in-scope behaviors have automated verification above. The two rows are explicitly out-of-scope / audit-deferred.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
