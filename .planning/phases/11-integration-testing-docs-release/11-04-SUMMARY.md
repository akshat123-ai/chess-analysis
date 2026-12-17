---
phase: "11-integration-testing-docs-release"
plan: "04"
type: "execute"
subsystem: "release-gate"
tags:
  - "test-baseline"
  - "release-gate"
  - "d08"
  - "d10"
  - "manual-smoke"
dependency_graph:
  requires:
    - "11-03"
  provides:
    - "test-baseline.json raised to actual passing v3.0 counts (D-08)"
    - "SMOKE-CHECKLIST.md for the 3-flow manual release gate (D-10)"
  affects:
    - "release tag v3.0.0"
tech_stack:
  added: []
  patterns:
    - "actual-counts-baseline (D-08)"
    - "blocking-human-smoke-gate (D-10)"
key_files:
  created:
    - ".planning/phases/11-integration-testing-docs-release/11-04-SUMMARY.md"
    - ".planning/phases/11-integration-testing-docs-release/SMOKE-CHECKLIST.md"
  modified:
    - "test-baseline.json"
requirements:
  - "NFR3-01"
  - "NFR3-02"
requirements_completed:
  - "NFR3-01"
  - "NFR3-02"
coverage:
  - id: "D-08-baseline"
    description: "test-baseline.json raised to actual passing counts from a full green pnpm test run; guard re-verified"
    requirement: "NFR3-01"
    verification:
      - kind: "command"
        ref: "pnpm typecheck && pnpm lint && node scripts/check-test-counts.mjs (all 5 PASS)"
        status: "pass"
    human_judgment: false
  - id: "D-10-smoke"
    description: "3-flow manual smoke (Analysis→Review, Play+premove, Import) against the production standalone build"
    requirement: "NFR3-02"
    verification:
      - kind: "docs"
        ref: "SMOKE-CHECKLIST.md"
        status: "pending"
    human_judgment: true
status: awaiting-human-verify
---

# Phase 11 Plan 04: Release Gate Summary

**One-liner:** test-baseline.json raised to the actual passing v3.0 counts (D-08) with the full gate green; the 3-flow manual smoke (D-10) is scaffolded and **awaiting human sign-off** before the v3.0.0 tag.

## Task 1 — test-baseline.json update + full CI green (DONE, `ad01122`)

Per D-08 the baseline was raised from the stale v2.0-era floors to the **actual passing counts** from the full green `pnpm test` run (2026-12-17):

| Package | Was (floor) | Now (actual) |
|---|---|---|
| @chess/core | 23 / 174 | **31 / 336** |
| @chess/engine | 6 / 40 | **7 / 64** |
| @chess/server | 15 / 131 | **20 / 198** |
| @chess/web-unit | 17 / 79 | **44 / 418** |
| @chess/web-e2e | 17 / 149 | **26 / 290** |

Verification (this session):
- `pnpm test` — all 5 packages PASS + `check-test-counts.mjs` PASS (1306 total tests; web-e2e 290 in 12.8 m).
- After the baseline update: `pnpm typecheck` (0) + `pnpm lint` (0) + `node scripts/check-test-counts.mjs` → all 5 packages PASS (actual == baseline).

Note: `pnpm test` regenerated ~30 `docs/evidence/screens/*.png` evidence files with a 1–67 byte re-encode variance (no visual change — the build is functionally identical). These were reverted in the 11-03 commit to keep it docs-scoped; they re-appear on each full run and are expected.

## Task 2 — Manual smoke of 3 key flows (PENDING, human gate, D-10)

`SMOKE-CHECKLIST.md` is scaffolded for the 3 flows:
1. **Analysis → Review** (load PGN → analyze → Review mode → critical moments → graph/tooltip/markers/ARIA → theme toggle)
2. **Play Mode + premove** (e4 → queue premove during engine thinking → ghost piece → auto-execute → ARIA → Escape cancel → in-check gate)
3. **Import** (Lichess by ID/URL → load → auto-analysis → graph populated → Chess.com unsupported-variant notice)

This is a `checkpoint:human-verify` and **blocking**: the v3.0.0 tag should only be created once a human confirms all 3 flows PASS and marks the verdict **"Release Ready"** in SMOKE-CHECKLIST.md. Residual known flakiness: native Stockfish first-`go` hang on Windows (mitigated by `retries: 1` in the E2E specs; if it recurs under CI, add server-side pool warm-up to `apps/server/src/app.ts`, `ENGINE_POOL_SIZE` default 2).

## Status
- **Task 1: complete** (baseline raised, gate green, committed `ad01122`).
- **Task 2: awaiting human verify.** v3.0.0 tag is held until the smoke checklist is signed off.
