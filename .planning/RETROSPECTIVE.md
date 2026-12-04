# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v2.0 — Interactive Review Experience

**Shipped:** 2026-12-04
**Phases:** 4 executed (01, 02, 05, 06) | **Plans:** 17 | **Sessions:** ~15

### What Was Built
- Multi-PV analysis (1..5) end-to-end with SSE streaming, persistent SQLite/IndexedDB caching, request deduplication, ECO opening book (lazy prefix tree), and named engine profiles (Quick/Standard/Deep/Max) with pthread WASM
- Per-FEN annotation layer (right-drag arrows, NAG chips, PGN round-trip, Show Threat) with side-by-side zero-scroll layout verified at 4 viewports
- Game Review Mode: CoachCard, critical-moment jumps (m/]/Shift+M/[), auto-play with auto-pause, phase accuracy + Performance Elo
- Shareable `#s=` URLs with lz-string degradation ladder (< 2000 chars, 3 entry points, TOO_LONG → .pgn fallback)
- Quality gates: 605 unit + 35 E2E tests green, typecheck/lint clean, bundle 443 KB < 610,092 B budget

### What Worked
- TDD RED→GREEN per plan with traced commits; E2E-first surfaced 4 real app bugs before UAT (PGN-menu z-index swallowing clicks, `]` key, `#s=` mount wiring, `as any` lint blocker)
- Wave parallelization of independent plans (06-04/06-05/06-06 overlap) compressed calendar time
- Review pipeline: Nyquist audit (0 gaps) → security register (14/14) → UI audit → code review (3 Critical caught: `fenBefore` never populated, share round-trip dropped summary, 100-ply clamp) → disposition ledger
- Regression gate re-running prior-phase suites before every phase close caught cross-phase breakage early

### What Was Inefficient
- Parallel executors sharing one worktree branch caused an orphaned RED/GREEN commit chain (one executor ran `git reset HEAD~1`); re-landing cost a reconciliation pass
- Phases 3 and 4 were never scoped/executed but stayed on the roadmap until milestone close, making readiness checks report permanent incompleteness
- REQUIREMENTS.md checkboxes drifted from reality (R2/R4/R8/R9 delivered but never ticked) — reconciliation happened only at milestone close
- SUMMARY.md files lacked `one_liner` frontmatter, so milestone accomplishment extraction fell back to plan-objective text

### Patterns Established
- Every plan ends with: typecheck + lint + targeted tests + bundle budget gate
- Toast contracts use dedicated testids (`pgn-share-toast`/`pgn-share-toast-action`) and persist until action
- Phase accuracy boundaries locked (opening = ply ≤ 15 OR pieceCount > 32; endgame = pieceCount ≤ 16); Elo formula clamped [100, 3000]
- Share degradation ladder: summary → annotations → PGN-only → TOO_LONG with Download .pgn action
- Height-first zero-scroll layout: container queries + per-breakpoint height budgets, never min-height page scroll

### Key Lessons
1. Never `git reset HEAD~1` on a shared branch with parallel executors — rebase/re-land preserves ancestry and avoids orphan reconciliation
2. Cross-phase file touches invalidate prior phases' VERIFICATION.md (stale detection) — run the owning phase's verifier after shared-file changes, or the milestone audit flags it
3. Catch correctness bugs in review, not UAT: the 3 Critical findings (fenBefore, share round-trip, ply clamp) were all invisible to passing tests
4. Keep ROADMAP phase status synchronized the same day plans complete — deferred phases must be marked deferred immediately, not at milestone close

### Cost Observations
- Model mix: primarily sonnet-class executors with opus-class planning/review
- Sessions: ~15 across 4 phases; the 06-06 verification plan alone spanned 9h (E2E authoring + gates)
- Notable: most calendar time went to verification/review passes, not feature code — a deliberate quality-heavy posture that paid off in caught bugs

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Sessions | Phases | Key Change |
|-----------|----------|--------|------------|
| v2.0 | ~15 | 4 executed | Wave parallelization + full review pipeline (Nyquist, security, UI, code review) introduced |

### Cumulative Quality

| Milestone | Tests | Coverage | Zero-Dep Additions |
|-----------|-------|----------|-------------------|
| v2.0 | 605 unit + 35 E2E | not measured | lz-string, lucide-react |

### Top Lessons (Verified Across Milestones)

1. E2E-first test authoring catches integration bugs that unit suites miss
2. Verification gates (typecheck/lint/bundle) as per-plan exit criteria keep the tree releasable at any commit
