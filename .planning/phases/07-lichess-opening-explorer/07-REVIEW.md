# Phase 7: Lichess Opening Explorer - Plan Review

**Reviewed:** 2026-12-05
**Plans checked:** 6 (07-00 through 07-05)
**Verdict:** REVISE

---

## Executive Summary

The six plans are **well-structured, decision-compliant, and architecturally sound**. All 11 locked decisions (D-01 through D-11) are faithfully implemented. All 7 requirements (P14-01 through P14-07) have covering tasks. Wave ordering is correct. Nyquist validation infrastructure is in place (`wave_0_complete: true`, `nyquist_compliant: true`, Per-Task Verification Map populated, all tasks have `<fails_when>`). UI-SPEC compliance is complete (approved 7/7). Security threat mitigations are represented across all plans.

**One BLOCKER remains:** RESEARCH.md `## Open Questions` section lacks `(RESOLVED)` suffix and inline `RESOLVED` markers, even though the plans have adopted all three recommendations. This is a documentation-state gap that must be closed before execution.

**No WARNINGS, no other BLOCKERS.** The prior REVISE findings (missing `<fails_when>`, TBD mapping, missing Wave 0 stubs, Plan 04 task count, missing bundle budget verify) have all been addressed.

---

## Dimension-by-Dimension Findings

### 1. Goal-Backward Analysis — Phase Goal + 5 Success Criteria (ROADMAP.md)

| Success Criterion (ROADMAP.md §38-43) | Plan Coverage | Status |
|---|---|---|
| 1. User opens panel, sees win/draw/loss % for current position | 01 (route) + 02 (tracer panel) + 03 (polish) | Covered |
| 2. Switch Masters/Lichess Online, speed filter, ECO names | 02 (DB selector, speed pills) + 03 (ECO badges) | Covered |
| 3. Click move → navigates board (analysis) or plays (play mode) | 02 (tracer: goToPath/makeMove) + 03 (polish) | Covered |
| 4. 350ms debounce + AbortController prevents request storm | 03 (tracer: debounce + AbortController) | Covered |
| 5. Offline/429/auth failure → cached or graceful fallback; attribution shown | 01 (7-day cache) + 03 (fallback banner + local ECO) + 02 (attribution) | Covered |

**Assessment:** All 5 success criteria are addressed across the 6 plans. The task breakdown logically achieves the phase goal.

---

### 2. Requirement Coverage (P14-01 through P14-07)

| Requirement | Plans Claiming (frontmatter) | Tasks Addressing | Status |
|---|---|---|---|
| P14-01: Open panel, see win/draw/loss % | 02, 05 | 02-T1 (tracer), 05-T1 (component tests) | Covered |
| P14-02: Masters/Lichess Online, speed filter, ECO names | 02, 03, 05 | 02-T2 (DB selector), 02-T3 (speed pills), 03-T2 (ECO badges), 05-T1 | Covered |
| P14-03: Click move → board navigation/play | 02, 03, 05 | 02-T1 (goToPath/makeMove), 03-T3 (polish), 05-T1, 05-T2 (E2E) | Covered |
| P14-04: Proxy via server, SSRF/byte cap/429, token via env | 01, 04 | 01-T1 (tracer route), 01-T2 (config), 04-T1 (server tests) | Covered |
| P14-05: 7-day SQLite cache, offline fallback | 01, 03, 04 | 01-T3 (cache), 03-T1/T2 (fallback), 04-T2 (cache tests) | Covered |
| P14-06: 350ms debounce + AbortController | 03, 05 | 03-T1 (tracer debounce), 05-T1 (component test) | Covered |
| P14-07: Lichess attribution per ToS | 02, 03, 05 | 02-T1 (attribution link), 03-T3 (styling), 05-T1 | Covered |

**Assessment:** All 7 requirements have covering tasks across the plans. No requirement is orphaned. Plan 00 (Wave 0) correctly claims all 7 for test stub coverage.

---

### 3. Decision Compliance (D-01 through D-11 from CONTEXT.md)

| Decision | Plan/Task Implementation | Status |
|---|---|---|
| D-01: Add `explorer` tab to `MORE_TABS` with Search icon, label "Opening Explorer" | 02-T1: adds to `MORE_TABS`, `TAB_ICONS` (Search), `TAB_LABELS`, lazy import | **Compliant** |
| D-02: Only fetch when panel active (`isActive` guard) | 02-T1: `isActive` prop passed, `useEffect` only runs when `isActive === true` | **Compliant** |
| D-03: Reuse `LICHESS_TOKEN` from server env, never leaked, redacted via `SECRET_ENV_VARS` | 01-T1: uses `config.lichessToken` in SafeFetcher headers; 01-T2: explicitly does NOT add `EXPLORER_BASE_URL` to `SECRET_ENV_VARS` (correct — it's already there) | **Compliant** |
| D-04: Add `EXPLORER_BASE_URL` env override (default `https://explorer.lichess.ovh`) | 01-T2: adds to `config.ts` and `importers/config.ts` following `LICHESS_BASE_URL` pattern | **Compliant** |
| D-05: Proxy via SafeFetcher with 7-day SQLite cache keyed by `db|normalizedFen|speeds` | 01-T1: SafeFetcher with cacheKey; 01-T3: `explorer_cache` table, 7-day TTL, key format | **Compliant** |
| D-06: 350ms debounce + AbortController on position changes | 03-T1: `debounceRef` + `abortRef`, 350ms timer, AbortController cancellation | **Compliant** |
| D-07: 7-day cached responses when offline/429 | 01-T3: SQLite cache with 7-day TTL; 03-T2: fallback to cached/local ECO | **Compliant** |
| D-08: Inline fallback banner ("Explorer unavailable — using local ECO book" + Retry button), never global error banner | 03-T2: `fallbackMode` state, banner with Retry button, `getOpening` fallback, no global error | **Compliant** |
| D-09: Attribution line "Opening stats via Lichess Explorer" linking to `https://lichess.org/opening` | 02-T1: attribution link in panel footer; 03-T3: styling verified per UI-SPEC | **Compliant** |
| D-10: Speed pills (Bullet/Blitz/Rapid/Classical) only for Lichess Online, default Blitz+Rapid+Classical | 02-T3: conditional render `db === 'lichess'`, 4 pills, default speeds array | **Compliant** |
| D-11: Persist DB selector + speed pills in `localStorage` (`chess.explorerPrefs`) | 02-T2: `localStorage.getItem/setItem` for `db` and `speeds` in `chess.explorerPrefs` | **Compliant** |

**Scope creep check:** No plan implements deferred ideas (P14-F01, P14-F02, panel history, move preview).  
**Scope reduction check:** No "v1", "static for now", "future enhancement", "placeholder", "minimal", "stub", "skip for now", "not wired", "too complex", or time-estimate-as-scope-justification language found in any task action.

**Assessment:** All 11 locked decisions are faithfully implemented. No contradictions, no scope creep, no scope reduction.

---

### 4. Architecture Invariants

| Invariant | Plan Coverage | Status |
|---|---|---|
| Zero chess logic in `@chess/web` | Plans 02, 03: all move logic delegated to `chessStore.goToPath`/`makeMove`; ECO fallback uses `@chess/core/eco` | **Compliant** |
| Design tokens only (CSS variables) | 02-T1, 02-T2, 02-T3, 03-T3 all specify design tokens (`var(--surface-*)`, `var(--accent)`, `var(--success)`, `var(--danger)`, `var(--text-muted)`) | **Compliant** |
| Lazy-loaded panel (`next/dynamic` with `ssr: false`) | 02-T1: explicit dynamic import with `{ ssr: false }` following `ImportTab` pattern | **Compliant** |
| First-load JS < 610,092 B | Plan 03-T3 `done` criterion includes bundle budget; verify runs `pnpm test:bundle-budget` | **Compliant** |

---

### 5. Verify Commands (Nyquist Checks 8a–8g)

**All 14 tasks have `<automated>` + `<fails_when>` siblings** — **FIXED** from prior review.

| Plan | Task | Type | `<automated>` | `<fails_when>` | Check 8g Note |
|---|---|---|---|---|---|
| 00 | 1 | auto | `pnpm --filter @chess/server test -- explorer.test.ts && pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | Exit code != 0 OR output contains "FAIL" OR test files missing | UNVALIDATABLE (pre-execution) |
| 01 | 1 (tracer) | tracer | `pnpm --filter @chess/server test -- explorer.test.ts` | Exit code != 0 OR output contains "FAIL" OR no test file found | UNVALIDATABLE |
| 01 | 2 | auto | `pnpm --filter @chess/server typecheck && pnpm --filter @chess/server lint` | TypeScript errors reported OR lint warnings/errors found | UNVALIDATABLE |
| 01 | 3 | auto | `pnpm --filter @chess/server test -- explorer-cache.test.ts` | Exit code != 0 OR output contains "FAIL" OR test count = 0 | UNVALIDATABLE |
| 02 | 1 (tracer) | tracer | `pnpm --filter @chess/web typecheck && pnpm --filter @chess/web lint` | TypeScript errors reported OR lint warnings/errors found | UNVALIDATABLE |
| 02 | 2 | auto | `pnpm --filter @chess/web typecheck && pnpm --filter @chess/web lint` | TypeScript errors reported OR lint warnings/errors found | UNVALIDATABLE |
| 02 | 3 | auto | `pnpm --filter @chess/web typecheck && pnpm --filter @chess/web lint` | TypeScript errors reported OR lint warnings/errors found | UNVALIDATABLE |
| 03 | 1 (tracer) | tracer | `pnpm --filter @chess/web typecheck && pnpm --filter @chess/web lint` | TypeScript errors reported OR lint warnings/errors found | UNVALIDATABLE |
| 03 | 2 | auto | `pnpm --filter @chess/web typecheck && pnpm --filter @chess/web lint` | TypeScript errors reported OR lint warnings/errors found | UNVALIDATABLE |
| 03 | 3 | auto | `pnpm --filter @chess/web typecheck && pnpm --filter @chess/web test:bundle-budget` | Bundle size exceeds 610092 bytes OR TypeScript errors reported OR command fails | UNVALIDATABLE |
| 04 | 1 (tracer) | tracer | `pnpm --filter @chess/server test -- explorer.test.ts` | Exit code != 0 OR output contains "FAIL" OR test count = 0 | UNVALIDATABLE |
| 04 | 2 | auto | `pnpm --filter @chess/server test -- explorer-cache.test.ts` | Exit code != 0 OR output contains "FAIL" OR test count = 0 | UNVALIDATABLE |
| 05 | 1 (tracer) | tracer | `pnpm --filter @chess/web test:unit -- OpeningExplorerPanel` | Exit code != 0 OR output contains "FAIL" OR test count = 0 | UNVALIDATABLE |
| 05 | 2 | auto | `pnpm --filter @chess/web test:e2e -- explorer.spec.ts` | Exit code != 0 OR output contains "FAIL" OR test count = 0 | UNVALIDATABLE |

**Check 8f (Stated Failing Direction):** Every `<automated>` has a `<fails_when>` sibling naming the failure condition. ✓  
**Check 8g (Validate-Only Record):** Plans do not include `[VALIDATED: ...]` or `[UNVALIDATABLE: ...]` annotations in `<verify>` blocks. These are execution-time annotations added by the verifier during dry-run; not a plan-structure defect. Noted as **INFO** below.  
**Format sanity:** No `pnpm ls | grep -E '^package'`, no `2>/dev/null || echo` feeding comparisons, no `|| true` in assignments, no hard-coded count assertions without measurement. ✓  
**Path resolvability:** All `pnpm --filter` commands reference existing package names; test files created in Wave 0. ✓

---

### 6. Wave Ordering

| Plan | Wave | depends_on | Valid |
|---|---|---|---|
| 07-00 | 0 | [] | Yes |
| 07-01 | 1 | [07-00] | Yes |
| 07-02 | 1 | [07-00] | Yes |
| 07-03 | 2 | [07-01, 07-02] | Yes |
| 07-04 | 3 | [07-01, 07-02, 07-03] | Yes |
| 07-05 | 3 | [07-01, 07-02, 07-03] | Yes |

Wave 1 plans are independent (server vs client). Wave 2 depends on both Wave 1 plans. Wave 3 depends on all prior. No cycles, no forward references. ✓

---

### 7. Nyquist Validation (VALIDATION.md Alignment)

- `nyquist_compliant: true` ✓
- `wave_0_complete: true` ✓
- Per-Task Verification Map: **Populated with concrete Task IDs** (07-00-T1 through 07-05-T2) — **FIXED** from prior review (was all TBD)
- Wave 0 Requirements: All 4 test stub files listed as `YES W0` ✓
- Sampling continuity: No 3 consecutive tasks without automated verify ✓
- Feedback latency < 60s ✓
- No watch-mode flags ✓

**Assessment:** Nyquist validation infrastructure is complete and correct.

---

### 8. UI-SPEC Compliance (Approved 7/7 PASS)

| UI-SPEC Requirement | Plan Coverage | Status |
|---|---|---|
| Design tokens only (CSS variables) | 02-T1, 02-T2, 02-T3, 03-T3 all specify design tokens | Covered |
| Visual anchor: win% bar (3 segments: success/text-muted/danger) | 02-T1, 03-T3 specify three-segment bar with tokens | Covered |
| Database selector pills (Masters/Lichess Online) | 02-T2: pill buttons with `bg-[var(--accent)]` active, tokens for inactive | Covered |
| Speed filter pills (Bullet/Blitz/Rapid/Classical, conditional) | 02-T3: conditional render, 4 pills, toggle behavior | Covered |
| "Retry Connection" CTA in fallback banner | 03-T2: button with exact copy, `bg-[var(--accent)] text-white` | Covered |
| Attribution link "Opening stats via Lichess Explorer" | 02-T1, 03-T3: link with correct href, styling per UI-SPEC | Covered |
| Empty state copy | 03-T3: "No opening data available" + subtitle | Covered |
| Loading skeletons (3-4 rows, shimmer) | 02-T1, 03-T3: `animate-pulse` skeleton rows | Covered |
| ECO badge (truncated, tooltip) | 03-T2: `truncate max-w-[80px]` with `title={name}` | Covered |
| Spacing scale (multiples of 4) | UI-SPEC declares `--space-1` through `--space-12`; plans use Tailwind equivalents (gap-1, p-2, mb-3, etc.) | Covered |
| Typography (2 weights: 400/600) | UI-SPEC standardized; plans use `text-xs`, `text-sm`, `font-mono` | Covered |

**Assessment:** All UI-SPEC requirements are addressed in the plans. The UI-SPEC was approved 7/7 PASS by gsd-ui-checker.

---

### 9. Security Domain (Threat Mitigations from RESEARCH.md §694-719)

| Threat Pattern | STRIDE | Plan Mitigation | Threat IDs |
|---|---|---|---|
| SSRF via redirect to internal host | Tampering | SafeFetcher manual redirect + hostname allowlist (already in fetcher.ts) | T-07-03 (Plan 01) |
| Upstream response too large (DoS) | Denial of Service | SafeFetcher streaming byte cap (default 5MB) | T-07-04 (Plan 01) |
| Lichess rate limit exhaustion | Denial of Service | Client debounce (350ms) + server rate limit (120/min) + 7-day cache | T-07-05, T-07-11 (Plans 01, 03) |
| Token leakage via logs/error messages | Information Disclosure | `SECRET_ENV_VARS` redaction in `getServerConfig()` + `PRODUCTION_LOGGER_REDACT` | T-07-02 (Plan 01) |
| Cache poisoning via crafted FEN | Tampering | Zod validation + `normalizeFenKey` + parameterized SQLite queries | T-07-06 (Plan 01) |
| XSS via opening name in ECO badge | Cross-Site Scripting | React auto-escapes; `truncate` + `title` for long names; no `dangerouslySetInnerHTML` | T-07-08, T-07-13 (Plan 03) |
| localStorage prefs readable | Information Disclosure | Non-sensitive prefs only (db, speeds) — accepted | T-07-09 (Plan 02) |
| Attribution link hijack | Spoofing | Hardcoded https with `noopener noreferrer` | T-07-10 (Plan 02) |

**Unique threat IDs across all 6 plans:** T-07-01 through T-07-18 (Plan 01: 01-06, Plan 02: 07-10, Plan 03: 11-15, Plan 04: 16-18, Plans 00/05: SC only). No orphan threats. ✓

---

### 10. Cross-Plan Data Contracts (Dimension 9)

| Shared Entity | Producers | Consumers | Contract | Status |
|---|---|---|---|---|
| Cache key `db|normalizedFen|speeds` | Plan 01 (server) | Plan 01 (server), Plan 03 (client params) | Speeds sorted, comma-joined, empty for Masters | **Compatible** |
| FEN normalization | Core (`normalizeFenKey`) | Plan 01 (cache key), Plan 02/03 (client) | First 4 FEN parts only | **Compatible** |
| DB/speeds query params | Plan 02 (UI), Plan 03 (debounced) | Plan 01 (route validation) | Zod enum `masters|lichess`; speeds only for lichess | **Compatible** |
| Server response schema | Plan 01 (route) | Plan 02, 03 (panel) | Lichess API schema: moves[], opening{eco,name}, white/draws/black | **Compatible** |
| Local ECO fallback | `@chess/core/eco` (`getOpening`) | Plan 03 (fallback) | Returns `OpeningInfo & { ply }` or null | **Compatible** |

No conflicting transforms on shared data entities. No preservation mechanism needed (server owns cache; client only reads via proxy). ✓

---

### 11. Research Resolution (Dimension 11) — **BLOCKER**

**RESEARCH.md lines 627-643:** `## Open Questions` section exists **without** `(RESOLVED)` suffix. Three questions listed, each has "Recommendation:" but **no inline `RESOLVED` marker**:

1. **Cache eviction policy** — Recommendation: 5000 entries, 7-day TTL, simple TTL sweep. → **Plan 01-T3 implements exactly this.**
2. **Speeds parameter format** — Recommendation: comma-joined. → **Plan 01-T1 uses comma-joined.**
3. **makeMove expects SAN or UCI?** — Recommendation: pass UCI directly. → **Plan 02-T1/03-T3 pass UCI to `makeMove`.**

The **substance is resolved in the plans**, but the RESEARCH.md artifact was not updated to reflect the resolutions. Per Dimension 11 verification rule: *FAIL if any question lacks a resolution* → **BLOCKER**.

---

### 12. Pattern Compliance (Dimension 12)

PATTERNS.md maps all 12 files to exact analogs (12/12). Plans reference patterns correctly:

| Plan/Task | Analog Referenced | Match |
|---|---|---|
| 01-T1 | `play.ts` route pattern | Exact |
| 01-T3 | `SqlitePersistentCache` extension | Exact |
| 02-T1 | `ImportTab` lazy load + tab registration | Exact |
| 02-T2/03 | `ImportTab` localStorage preferences | Exact |
| 03-T1 | Debounce + AbortController (from RESEARCH.md) | Adapted |
| 03-T2 | Local ECO fallback (`@chess/core/eco`) | Exact |
| 04-T1 | `play.test.ts` + fake upstream pattern | Exact |
| 04-T2 | `importers.test.ts` cache test pattern | Exact |
| 05-T1 | `ImportTab.test.tsx` component test pattern | Exact |
| 05-T2 | `phase6-review-mode.spec.ts` E2E pattern | Exact |

All files have analogs. Shared patterns (Auth/Token Injection, SafeFetcher Usage, Error Reporter, Zod Strict Schema, Rate Limit Config, Design Tokens, Lazy Loading, FEN Normalization, Local ECO Fallback, localStorage Preferences) all referenced where applicable. ✓

---

### 13. Scope Sanity (Dimension 5)

| Plan | Tasks | Files Modified | Estimate (tokens) | Status |
|---|---|---|---|---|
| 07-00 | 1 | 4 | 15,000 | Within budget |
| 07-01 | 3 | 5 | 45,000 | Within budget |
| 07-02 | 3 | 2 | 38,000 | Within budget |
| 07-03 | 3 | 1 | 42,000 | Within budget (3 tasks on 1 file — dense but acceptable) |
| 07-04 | 2 | 2 | 30,000 | Within budget |
| 07-05 | 2 | 2 | 32,000 | Within budget |

All plans at 2-3 tasks (optimal). Plan 04 split from 4 tasks into 2 plans (04 + 05) — **FIXED** from prior review. Estimate-check advisory runs show calibrated estimates within budget (high confidence for Plans 00, 04, 05; med for 01, 02, 03).

---

### 14. AGENTS.md Compliance (Dimension 10)

No project-level `AGENTS.md` at `D:/app/Chess App/chess engine/` (only Next.js-generated `apps/web/AGENTS.md`). **SKIPPED** — no project conventions to verify against.

---

## Structured Issues

```yaml
issues:
  - plan: "07-RESEARCH.md"
    dimension: "research_resolution"
    severity: "blocker"
    required_property: "RESEARCH.md carries no unresolved open question (heading has (RESOLVED) suffix; each question has inline RESOLVED marker)"
    description: "RESEARCH.md ## Open Questions section lacks (RESOLVED) suffix; 3 questions have Recommendations but no inline RESOLVED markers. Plans 01/02/03 have adopted all three recommendations (5000 entries/7-day TTL/no LRU, comma-joined speeds, pass UCI to makeMove)."
    fix_hint: "Update RESEARCH.md: change heading to '## Open Questions (RESOLVED)' and add 'RESOLVED:' prefix to each answer with the adopted decision."

  - plan: "all"
    dimension: "nyquist_compliance"
    severity: "info"
    required_property: "Each runnable <automated> command has a [VALIDATED: ...] or [UNVALIDATABLE: ...] annotation in its <verify> block (Check 8g)"
    description: "Plans do not include Validate-Only Record annotations ([VALIDATED: ...] or [UNVALIDATABLE: ...]) in verify blocks. These are execution-time annotations added by the verifier during dry-run; not a plan-structure defect."
    fix_hint: "No plan change needed. Verifier will add [UNVALIDATABLE: pre-execution] during dry-run at execution time."

  - plan: "07-03"
    dimension: "scope_sanity"
    severity: "info"
    required_property: "Each plan stays within the per-plan context budget (2-3 tasks optimal)"
    description: "Plan 03 has 3 tasks all modifying the same file (OpeningExplorerPanel.tsx). While within the 2-3 task budget, the density of changes to a single file may increase context pressure during execution."
    fix_hint: "Consider if tracer (debounce/AbortController) and auto (ECO/fallback) could be ordered to minimize re-reading the same file, or accept as-is since task count is at budget limit."

  - plan: "07-00"
    dimension: "requirement_coverage"
    severity: "info"
    required_property: "Wave 0 test stub plan claims requirements it covers via test stubs"
    description: "Plan 00 frontmatter claims all P14-01..P14-07. This is acceptable because the 4 test stubs collectively cover all requirements, but typically Wave 0 plans claim only 'test infrastructure' rather than feature requirements."
    fix_hint: "No change required; test stubs do enable coverage for all 7 requirements."
```

---

## Recommendation

**1 BLOCKER** (RESEARCH.md Open Questions marker), **0 WARNINGS**, **3 INFO**.

The BLOCKER is a trivial documentation-state fix: update RESEARCH.md to record the resolutions already adopted in the plans. No plan redesign required.

**REVISE** — Return to planner with the single BLOCKER fix. After RESEARCH.md is updated, plans will be APPROVED.

---

## PLAN CHECK COMPLETE

**Verdict: REVISE**