---
phase: "11-integration-testing-docs-release"
plan: "03"
type: "execute"
subsystem: "docs"
tags:
  - "docs"
  - "roadmap"
  - "requirements"
  - "status-reconciliation"
  - "d11-evidence"
dependency_graph:
  requires:
    - "11-02"
  provides:
    - "v3.0 public docs (README / ARCHITECTURE / PROGRESS) reflecting all four pillars"
    - "ROADMAP + REQUIREMENTS status reconciled with commit/test evidence (D-11)"
  affects:
    - "11-04"
tech_stack:
  added: []
  patterns:
    - "evidence-backed-status-change (D-11)"
    - "cross-reference-to-existing-pattern (SafeFetcher / JobStore / EnginePool)"
key_files:
  created:
    - ".planning/phases/11-integration-testing-docs-release/11-03-SUMMARY.md"
  modified:
    - "README.md"
    - "docs/ARCHITECTURE.md"
    - "docs/PROGRESS.md"
    - ".planning/ROADMAP.md"
    - ".planning/REQUIREMENTS.md"
requirements:
  - "DOC-01"
  - "DOC-02"
  - "DOC-03"
requirements_completed:
  - "DOC-01"
  - "DOC-02"
  - "DOC-03"
coverage:
  - id: "D-DOC-01"
    description: "README.md reflects v3.0 features — Release Highlights at top, Premoves in Play Mode, Opening Explorer section, EvalGraph in Analysis UI, Accessibility/Theme section"
    requirement: "DOC-01"
    verification:
      - kind: "docs"
        ref: "README.md (v3.0 Release Highlights + 4 integrated sections)"
        status: "pass"
    human_judgment: false
  - id: "D-DOC-02"
    description: "ARCHITECTURE.md documents explorer proxy route, premove state flow, graph interaction layer, and a11y/theme test infrastructure with cross-references"
    requirement: "DOC-02"
    verification:
      - kind: "docs"
        ref: "docs/ARCHITECTURE.md (4 new v3.0 sections under 'v3.0 Feature Architecture')"
        status: "pass"
    human_judgment: false
  - id: "D-DOC-03"
    description: "PROGRESS.md reflects v2.0 + v3.0 completion — Phases 7-10 summaries with requirements tables, package/suite test counts, bundle + perf metrics"
    requirement: "DOC-03"
    verification:
      - kind: "docs"
        ref: "docs/PROGRESS.md (v3.0 Milestone section)"
        status: "pass"
    human_judgment: false
  - id: "D-11-reconciliation"
    description: "ROADMAP Phase 8/9/10 statuses + REQUIREMENTS R7-02/R7-03/NFR1-02/NFR2-02/NFR2-03 reconciled to Complete with evidence (D-11)"
    requirement: "NFR3-01"
    verification:
      - kind: "docs"
        ref: ".planning/ROADMAP.md + .planning/REQUIREMENTS.md"
        status: "pass"
    human_judgment: false
status: complete
---

# Phase 11 Plan 03: Docs & Status Reconciliation Summary

**One-liner:** v3.0 public docs (README / ARCHITECTURE / PROGRESS) updated to reflect all four pillars, and stale ROADMAP / REQUIREMENTS statuses reconciled to evidence-backed Complete (D-11).

## What changed

### Task 1 — `README.md` (DOC-01)
- **v3.0 Release Highlights** added at the top: 4 pillars (Interactive Eval Graph, Play-Mode Premoves, Opening Explorer, Theme Parity & Accessibility) with one-line descriptions.
- **Premoves** subsection added under "Play Against Stockfish Engine" (`premove-ghost`, `premove-notice`, in-check gate, cancel via right-click/Escape).
- **Opening Explorer (Lichess)** added as a new major section (dual DB, speed filter, ECO names, move-click nav, ~350 ms debounce, SQLite 7-day cache, offline fallback, Lichess attribution).
- **Interactive Evaluation Graph** bullet expanded with pan/zoom (0.5x–4x)/click/tooltip + collision-aware <100 ms tooltip.
- **Accessibility & Theme Parity (WCAG 2.1 AA)** section added (axe-core 12-run matrix, keyboard nav, ARIA announcers, token-only colors, perf budgets).
- "No opening-book labels" known limitation corrected → opening names now come from the Lichess Explorer.

### Task 2 — `docs/ARCHITECTURE.md` (DOC-02)
Added a "v3.0 Feature Architecture" section with 4 subsections, each cross-referencing an established pattern:
- **Explorer Proxy Route** — `GET /api/explorer` (`apps/server/src/routes/explorer.ts`), `SafeFetcher` SSRF guard, `SqlitePersistentCache` (7-day TTL, `explorer` cache type), server-only `EXPLORER_BASE_URL` + `LICHESS_TOKEN` (reuses the importer's token, not a dedicated `EXPLORER_TOKEN` — documented as such), Lichess attribution. Cross-ref SafeFetcher / JobStore / P14-04 / P14-07.
- **Premove State Flow** — `playMode` slice (`premove`, `premoveNotice` kinds, `isThinking`, `runId`), `requestEnginePlayMove()` reply flow, `premove-ghost` rendering, cancel handlers, `PlayPanel` notice. Cross-ref Play Mode Architecture / EnginePool.
- **Graph Interaction Layer** — `useGraphViewport` ref-driven CSS transform, `navigateToPly` click, marker decluttering + auto-pan, `EvalGraphTooltip` collision-aware flip + coach rows, critical markers. Cross-ref `board.spec.ts` render-budget + `EvalGraph.zoom.test.tsx`.
- **A11y/Theme Test Infrastructure** — console-guard fixture, 12-run axe matrix, keyboard-nav test patterns, `central-live-announcer`/`game-result-announcer`, `waitForAnnouncer`/`setupV30State`, `check-test-counts.mjs`. Cross-ref `bundle-budget.test.ts` + `tokens.no-hex.test.ts`.

### Task 3 — `docs/PROGRESS.md`, `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md` (DOC-03 + D-11)
- **PROGRESS.md**: appended a "v3.0 Milestone — Phases 7-10" section with per-phase requirements tables (Req | Status | Evidence), package/suite-scoped test counts from the final Phase 11 green run (core 31/336, engine 7/64, server 20/198, web-unit 44/418, web-e2e 26/290; 1306 total), bundle 542.75 KB, ply-step p50 <17 ms at 4 viewports.
- **ROADMAP.md**: Phase 8 → 5/5 Complete (08-GAP `8295a37`); Phase 9 → 5/5 Complete (P13 evidence); Phase 11 → In Progress (11-01/11-02 done). Status lines + progress-table rows updated with commit evidence.
- **REQUIREMENTS.md**: R7-02, R7-03, NFR1-02, NFR2-02, NFR2-03 → `[x]` Complete with commit/test evidence; traceability rows → Complete; footer notes the reconciliation. NFR3-01/02 + DOC-01/02/03 left Pending (Phase 11 in progress).

## Evidence (D-11)
- R7-02 / R7-03: `EvalGraphTooltip.tsx` classification+coach rows (`c6bb9fc`), collision test `af15798`.
- NFR1-02: `bundle-budget.test.ts` — first-load JS 542.75 KB < 610,092 B.
- NFR2-02: `accessibility.spec.ts` D-06 keyboard nav (`dc82415`) + `EvalGraph.tsx` roving-tabindex fix (`811fd90`).
- NFR2-03: `accessibility.spec.ts` D-15 announcer E2E (`ac6aa59`); `centralAnnouncer` in `chessStore.ts`, `announcer-queue.test.ts`.
- Phase 8 GAP: `08-GAP-SUMMARY.md` `status: complete` (`8295a37`).
- Phase 9: `3fcd373`, `11b88d1`, `73b2b5b` (P13-01..05).

## Verification
- README / ARCHITECTURE / REQUIREMENTS plan one-liners all return `OK true`.
- No code changes this plan (docs + planning files only); `pnpm typecheck && pnpm lint` unaffected by markdown.
- Test-count figures in PROGRESS.md sourced from the full green `pnpm test` run in the same session (all 5 packages + `check-test-counts.mjs` PASS).

## Handoff to 11-04
test-baseline.json is still at the old floors (23/174, 6/40, 15/131, 17/79, 17/149). Per D-08 it must be raised to the actual passing counts (31/336, 7/64, 20/198, 44/418, 26/290) as the FINAL automated step, then the full gate + manual smoke close the release.
