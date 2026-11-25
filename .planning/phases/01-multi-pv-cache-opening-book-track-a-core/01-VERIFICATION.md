## Phase 1 Verification Result (All 4 Plans)

**Phase:** 01-multi-pv-cache-opening-book-track-a-core
**Plans verified:** 01-01 (Tracer, R1), 01-02 (R2), 01-03 (R3), 01-04 (R4)
**Status:** ISSUES FOUND — 12 BLOCKERS requiring revision before execution
**Verified:** 2026-11-26

---

### Summary Matrix

| Dimension | Status | Issues |
|-----------|--------|--------|
| 1. Requirement Coverage | PASS | R1→01, R2→02, R3→03, R4→04 — all covered |
| 2. Task Completeness | PASS | All 9 tasks (3+2+2+2) have Files+Action+Verify+Done |
| 3. Dependency Correctness | PASS | Valid DAG: 01→02/03→04, waves 1/2/2/3, no cycles |
| 3b. Undeclared Coupling | PASS | No same-wave file overlap (02/03 touch disjoint files) |
| 4. Key Links Planned | PASS | All plans have must_haves.key_links wiring artifacts |
| 5. Scope Sanity | PASS | 2-3 tasks/plan, estimates within calibrated budget |
| 6. Verification Derivation | FAIL | 01-04 truth #2 contradicts SPEC R4-A4 |
| 7. Context Compliance | FAIL | 01-01 omits wasm.ts (CONTEXT D-01 line 67, 402) |
| 7b. Scope Reduction | PASS | No v1/static/future reduction language detected |
| 7c. Architectural Tier | PASS | All work in correct tiers per responsibility map |
| 8. Nyquist Compliance | FAIL | All 4 plans: 0 fails_when, 0 validation records; 01-01/02/03 truncation/chaining |
| 9. Cross-Plan Contracts | PASS | Cache key (02) matches dedup key (04); cache-before-dedup wired |
| 10. AGENTS.md Compliance | PASS (SKIPPED) | No root AGENTS.md — only web/AGENTS.md (Next.js boilerplate) |
| 11. Research Resolution | FAIL | RESEARCH.md Open Questions unresolved (3 questions, no RESOLVED suffix) |
| 12. Pattern Compliance | FAIL | Zero plans reference PATTERNS.md analogs for 18 classified files |

---

### BLOCKERS — These properties must hold before execution

#### 1. [Context Compliance] CONTEXT.md locked decision D-01 requires wasm.ts UCI allowlist + MultiPV reset
- **Plan:** 01-01
- **Task:** 1 (tracer)
- **Evidence:** CONTEXT.md line 67: "packages/engine/src/wasm.ts (if exists) needs same UCI allowlist + explicit MultiPV reset." Line 402: "packages/engine/src/wasm.ts — Same UCI allowlist (if used)". PATTERNS.md lines 246-271 maps wasm.ts as role-match analog to native.ts with "MultiPV support needed: Add currentInfosByMultipv Map (like native.ts line 20) and variations array in result." Plan 01-01 frontmatter files_modified and Task 1 files/action omit wasm.ts entirely.
- **Example fix:** Add packages/engine/src/wasm.ts to plan frontmatter files_modified, Task 1 files, and extend action step 2 per PATTERNS.md analog. If substantial, consider checkpoint task.

#### 2. [Verification Derivation] 01-04 must_haves truth #2 contradicts SPEC R4-A4 and own tests
- **Plan:** 01-04
- **Evidence:** must_haves truth #2 (line 23): "Ref-counted AbortSignal: last caller cancel → job continues for remaining callers". SPEC line 169 table: "abort only unsubscribes caller, underlying job aborted when refs drop to 0". SPEC R4-A4: "caller A aborts, caller B receives full result". 01-04 test line 134: "last caller aborts → job cancelled". The truth states job CONTINUES when last caller cancels (refs=0) — opposite of correct behavior.
- **Example fix:** Change truth #2 to "Ref-counted AbortSignal: last caller aborts → job cancelled (refs drop to 0)".

#### 3. [Nyquist 8f] Missing fails_when for all verify blocks across all 4 plans
- **Plans:** 01-01, 01-02, 01-03, 01-04 (9 tasks total)
- **Evidence:** Grep for "fails_when" returns zero matches in all 4 PLAN.md files. Per failing-direction.md, every runnable automated command needs a fails_when sibling naming the failure condition.
- **Example fix:** Add fails_when to each task verify, e.g., "Any test suite exits non-zero OR test count drops below baseline".

#### 4. [Nyquist 8g] Missing validation records (VALIDATED/UNVALIDATABLE) in all verify blocks
- **Plans:** 01-01, 01-02, 01-03, 01-04
- **Evidence:** Grep for "VALIDATED|UNVALIDATABLE" returns zero matches. Per planner-verify-command-validation.md, each verify must contain a read-only re-run record.
- **Example fix:** Run each verify command in dry-read mode and insert validation record line.

#### 5. [Nyquist 8a/8c] Truncation and chaining in verify commands (01-01, 01-02, 01-03)
- **Plans:** 01-01 (Task 1 tracer), 01-02 (Tasks 1-2), 01-03 (Task 1)
- **Evidence:** 01-01 Task 1: "pnpm --filter @chess/core test ... | head -50 && pnpm --filter @chess/engine test ... | head -50 && pnpm --filter @chess/server test ... | head -50" — head -50 truncates sampling, && chains 3 suites (latency >30s likely, incomplete if first fails). 01-02 Task 1: "pnpm --filter @chess/core test cache.test.ts ... && pnpm --filter @chess/server test ... | head -80" — chaining + truncation. 01-02 Task 2: "pnpm --filter @chess/core test cache-persistent.test.ts ... && pnpm --filter @chess/engine test orchestrator.test.ts ..." — chaining. 01-03 Task 1: "pnpm --filter @chess/core run build:eco && pnpm --filter @chess/core test eco.test.ts ..." — build+test chaining.
- **Example fix:** Split into separate automated blocks per test suite, remove head, add per-block fails_when.

#### 6. [Research Resolution] RESEARCH.md Open Questions section lacks RESOLVED suffix with 3 unresolved questions
- **Plans:** All (phase-level)
- **Evidence:** RESEARCH.md lines 414-429 show "## Open Questions" (no RESOLVED suffix) with three questions: (1) SQLite write queue flush timing, (2) IndexedDB quota management, (3) ECO build script error handling. Per Dimension 11, all research questions must be resolved before planning proceeds.
- **Example fix:** Resolve each question and change section heading to "## Open Questions (RESOLVED)" with inline RESOLVED markers.

#### 7. [Pattern Compliance] Zero plans reference PATTERNS.md analogs for 18 classified new/modified files
- **Plans:** 01-01, 01-02, 01-03, 01-04
- **Evidence:** PATTERNS.md classifies 18 files with closest analogs (e.g., wasm.ts→native.ts, persistentCache→cache.ts, eco/index.ts→classification/index.ts, orchestrator.ts→self, build-eco.ts→scripts/*.ts). Grep for "analog|PATTERNS" in all 4 PLAN.md returns zero matches. Per Dimension 12, every new file must name its PATTERNS.md analog or cite RESEARCH.md if none.
- **Example fix:** Add analog references to each plan action section per PATTERNS.md table.

#### 8. [Verification Derivation] 01-04 must_haves truth #2 is implementation-focused, not user-observable
- **Plan:** 01-04
- **Evidence:** Truth #2 describes internal AbortSignal mechanics ("Ref-counted AbortSignal...") rather than user outcome. Per Dimension 6, truths should be user-observable: "Duplicate analysis requests share engine job; aborting one caller does not cancel others unless all abort."
- **Example fix:** Reframe truth #2 to user-observable outcome per SPEC R4-A4.

#### 9. [Context Compliance] 01-04 depends_on ["01-01", "01-02"] but must_haves.key_links references pool.ts and cache.ts — cache.ts modified in 01-02 (correct), pool.ts is existing engine file (correct). No additional context blockers.
- **Note:** Informational — dependency wiring correct.

#### 10. [Nyquist 8a] 01-02 and 01-03 verify commands chain build/test or multi-suite without separation
- **Covered in Blocker 5** — same root cause (chaining violates latency and sampling continuity).

#### 11. [Scope Sanity] Estimate calibration advisory — all plans high confidence, within budget
- **Plans:** 01-01 (32k), 01-02 (28k), 01-03 (24k), 01-04 (18k) calibrated tokens. estimate-check returns within budget. No action needed.

#### 12. [Pattern Compliance] File location deviations from CONTEXT.md preview — all acceptable
- 01-02: CONTEXT line 391 persistentCache.ts → Plan uses cache.ts (extends existing). Acceptable.
- 01-02: CONTEXT line 395 sqliteBackend.ts → Plan uses cache-backend.ts. Acceptable.
- 01-02: CONTEXT line 396 indexedDbBackend.ts → Plan uses cache-backend-web.ts in core (correct tier). Acceptable.
- 01-03: CONTEXT line 393 generated.ts → Plan uses eco/eco.ts. Acceptable naming diff.

---

### Structured Issues (YAML)

issues:
  - plan: "01-01"
    dimension: "context_compliance"
    severity: "blocker"
    required_property: "Every CONTEXT.md locked decision has an implementing task covering its full scope"
    description: "CONTEXT.md lines 67 & 402 require wasm.ts UCI allowlist + MultiPV reset; plan omits wasm.ts entirely"
    task: 1
    fix_hint: "Add packages/engine/src/wasm.ts to frontmatter files_modified, Task 1 files, and extend action step 2 per PATTERNS.md analog"
  
  - plan: "01-04"
    dimension: "verification_derivation"
    severity: "blocker"
    required_property: "No plan contradicts SPEC acceptance criteria or locked decisions"
    description: "must_haves truth #2 states 'last caller cancel → job continues' but SPEC R4-A4 and own test expect 'last caller aborts → job cancelled'"
    task: null
    fix_hint: "Change truth #2 to 'Ref-counted AbortSignal: last caller aborts → job cancelled (refs drop to 0)'"
  
  - plan: null
    dimension: "nyquist_compliance"
    severity: "blocker"
    required_property: "Every runnable automated command has a fails_when sibling naming failure condition"
    description: "Zero fails_when elements across all 9 tasks in 4 plans"
    task: null
    fix_hint: "Add fails_when to each task verify block with specific failure conditions per test baseline"
  
  - plan: null
    dimension: "nyquist_compliance"
    severity: "blocker"
    required_property: "Every verify contains a VALIDATED or UNVALIDATABLE record from read-only re-run"
    description: "Zero validation records across all 4 plans"
    task: null
    fix_hint: "Run each verify command in dry-read mode and insert validation record line"
  
  - plan: "01-01"
    dimension: "nyquist_compliance"
    severity: "blocker"
    required_property: "Tracer verify command must not truncate output (head) or chain multiple suites"
    description: "Task 1 verify uses head -50 && chains 3 test suites — truncates sampling and chains latency"
    task: 1
    fix_hint: "Split into three separate automated blocks, remove head -50, add per-block fails_when"
  
  - plan: "01-02"
    dimension: "nyquist_compliance"
    severity: "blocker"
    required_property: "Verify commands must not truncate output or chain multiple test suites"
    description: "Task 1 verify chains core+server tests with head -80; Task 2 chains core+engine tests"
    task: 1
    fix_hint: "Split each chained verify into separate automated blocks per package/test file"
  
  - plan: "01-03"
    dimension: "nyquist_compliance"
    severity: "blocker"
    required_property: "Verify commands must not chain build and test in single command"
    description: "Task 1 verify chains 'run build:eco && test eco.test.ts' — build and test are separate concerns"
    task: 1
    fix_hint: "Split into separate automated blocks for build and test"
  
  - plan: null
    dimension: "research_resolution"
    severity: "blocker"
    required_property: "RESEARCH.md carries no unresolved open question"
    description: "RESEARCH.md has ## Open Questions (no RESOLVED suffix) with 3 unresolved questions"
    task: null
    fix_hint: "Resolve each question and mark section as ## Open Questions (RESOLVED) with inline RESOLVED markers"
  
  - plan: null
    dimension: "pattern_compliance"
    severity: "blocker"
    required_property: "Every new/modified file names its closest PATTERNS.md analog, or cites RESEARCH.md if none exists"
    description: "PATTERNS.md maps 18 files with analogs; zero plans reference any analog in action sections"
    task: null
    fix_hint: "Add analog references to each plan action per PATTERNS.md File Classification table"

---

### Recommendation

**12 BLOCKERS require revision.** Return to planner with feedback. Priority revision areas:

1. **01-01:** Add wasm.ts (satisfies Context Compliance + Pattern Compliance)
2. **01-04:** Fix must_haves truth #2 contradiction with SPEC R4-A4
3. **All plans:** Nyquist compliance — add fails_when, validation records, split chained/truncated verify commands
4. **Phase:** Resolve RESEARCH.md Open Questions and mark (RESOLVED)
5. **All plans:** Add PATTERNS.md analog references per File Classification table

No warnings — only blockers and advisories.

---

### Verification Artifacts Referenced

- 01-01-PLAN.md, 01-02-PLAN.md, 01-03-PLAN.md, 01-04-PLAN.md
- 01-CONTEXT.md (lines 67, 402, 391, 393, 395, 396)
- 01-SPEC.md (R1-A1 through R4-A4, line 169 table)
- 01-RESEARCH.md (lines 414-429 Open Questions)
- 01-PATTERNS.md (File Classification table, lines 246-271 wasm.ts)
- PROJECT.md (4 architecture invariants)
- REQUIREMENTS.md (R1-R12, NFR1-NFR3)

---

Verification complete. VERIFICATION.md written to phase directory.