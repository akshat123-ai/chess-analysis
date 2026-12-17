---
phase: "11"
slug: "integration-testing-docs-release"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-11"
---

# Phase 11 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Playwright ^1.63.0 (E2E) + Vitest 5.0.2 (unit) |
| **Config file** | `apps/web/playwright.config.ts` |
| **Quick run command** | `pnpm --filter @chess/web test:e2e` |
| **Full suite command** | `pnpm test` (runs all 4 packages serially + `check-test-counts.mjs`) |
| **Estimated runtime** | ~120 seconds (E2E only) / ~180 seconds (full suite) |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @chess/web test:e2e` (or specific spec file)
- **After every plan wave:** Run `pnpm test` (full suite + baseline check)
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 11-01-01 | 01 | 1 | NFR3-02a | — | N/A | E2E | `pnpm --filter @chess/web exec playwright test test/eval-graph.spec.ts` | ❌ W0 | ⬜ pending |
| 11-01-02 | 01 | 1 | NFR3-02b | — | N/A | E2E | `pnpm --filter @chess/web exec playwright test test/premoves.spec.ts --project=chromium` | ❌ W0 | ⬜ pending |
| 11-01-03 | 01 | 1 | NFR3-02c | — | N/A | E2E | `pnpm --filter @chess/web exec playwright test test/opening-explorer.spec.ts --project=chromium` | ❌ W0 | ⬜ pending |
| 11-02-01 | 02 | 2 | NFR3-02a | — | N/A | E2E | `pnpm --filter @chess/web exec playwright test test/eval-graph.spec.ts` | ❌ W0 | ⬜ pending |
| 11-02-02 | 02 | 2 | NFR3-02b | — | N/A | E2E | `pnpm --filter @chess/web exec playwright test test/premoves.spec.ts --project=chromium` | ❌ W0 | ⬜ pending |
| 11-02-03 | 02 | 2 | NFR3-02c, NFR3-02d | T-11-04, T-11-05 | N/A | E2E | `pnpm --filter @chess/web exec playwright test test/opening-explorer.spec.ts test/analysis.spec.ts test/import.spec.ts test/ux-play.spec.ts --project=chromium` | mixed (1 ❌ W0, 3 ✅) | ⬜ pending |
| 11-03-01 | 03 | 3 | DOC-01 | — | N/A | content check | `node -e "const fs=require('fs');const c=fs.readFileSync('README.md','utf8');const ok=c.includes('v3.0 Release Highlights')&&c.includes('Premoves')&&c.includes('Opening Explorer')&&c.includes('Interactive Eval Graph')&&c.includes('WCAG 2.1 AA');process.exit(ok?0:1)"` | ✅ | ⬜ pending |
| 11-03-02 | 03 | 3 | DOC-02 | — | N/A | content check | `node -e "const fs=require('fs');const c=fs.readFileSync('docs/ARCHITECTURE.md','utf8');const ok=c.includes('Explorer Proxy Route')&&c.includes('Premove State Flow')&&c.includes('Graph Interaction Layer')&&c.includes('A11y/Theme Test Infrastructure')&&c.includes('SafeFetcher')&&c.includes('EnginePool')&&c.includes('JobStore');process.exit(ok?0:1)"` | ✅ | ⬜ pending |
| 11-03-03 | 03 | 3 | DOC-03 | — | N/A | content check | `node -e "const fs=require('fs');const f1=fs.existsSync('docs/PROGRESS.md'),f2=fs.existsSync('.planning/ROADMAP.md'),f3=fs.existsSync('.planning/REQUIREMENTS.md');const r=f3?fs.readFileSync('.planning/REQUIREMENTS.md','utf8'):'';const ok=f1&&f2&&f3&&r.includes('R7-02')&&r.includes('Complete')&&r.includes('R7-03')&&r.includes('Complete')&&r.includes('NFR1-02')&&r.includes('Complete')&&r.includes('NFR2-02')&&r.includes('Complete')&&r.includes('NFR2-03')&&r.includes('Complete');process.exit(ok?0:1)"` | ✅ | ⬜ pending |
| 11-04-01 | 04 | 4 | NFR3-01, NFR3-02 | T-11-02 | Baseline integrity | CI | `pnpm typecheck && pnpm lint && pnpm test` | ✅ | ⬜ pending |
| 11-04-02 | 04 | 4 | D-10 | — | N/A | manual smoke | — (human-check: 3-flow manual smoke) | — | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/web/test/eval-graph.spec.ts` — NEW: D-01 dedicated eval graph E2E happy path
- [ ] `apps/web/test/premoves.spec.ts` — NEW: D-01 dedicated premove E2E happy path
- [ ] `apps/web/test/opening-explorer.spec.ts` — NEW: D-01 dedicated explorer E2E happy path
- [ ] Stabilize `apps/web/test/analysis.spec.ts` — D-04 (port-conflict, selector timeouts)
- [ ] Stabilize `apps/web/test/import.spec.ts` — D-04 (fake upstream + backend setup)
- [ ] Stabilize `apps/web/test/ux-play.spec.ts` — D-04 (real Stockfish timing)
- [ ] `test-baseline.json` update — D-08 (final step, after all specs green)

*Note: All test infrastructure (Playwright, Vitest, fixtures, server-helper) already exists in the repo. No new packages needed.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Analysis→Review flow | D-10 (Release Gate) | End-to-end user journey across multiple features | Load a PGN → run analysis → enter Review Mode → navigate critical moments |
| Play Mode with premove | D-10 (Release Gate) | Real-engine interaction timing not testable in CI | Start game vs Stockfish → queue premove → engine replies → auto-execute |
| Import flow | D-10 (Release Gate) | External API dependency (Lichess/Chess.com) | Lichess/Chess.com search → load game → analyze |

*Smoke environment: production standalone build (`pnpm build && node .next/standalone/apps/web/server.js`)*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending