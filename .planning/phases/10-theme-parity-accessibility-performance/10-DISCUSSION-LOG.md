# Phase 10: Theme Parity, Accessibility & Performance - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-08
**Phase:** 10-Theme Parity, Accessibility & Performance
**Areas discussed:** Axe & theme verification scope, Verification tooling mix, Perf budget measurement, ARIA live announcements

---

## Axe & theme verification scope

| Option | Description | Selected |
|--------|-------------|----------|
| v3.0 regions gated, full-page advisory | Axe-gate the v3.0 surfaces; full-page scan informational only | |
| Whole-page gating | Gate whole-page scans in both themes | ✓ (refined) |
| You decide | Weigh tradeoff | |

**User's choice:** Keep **whole-page axe gating** (both dark + light) at 1280×720 and 360×640 (matching existing `accessibility.spec.ts`), and run the **v3.0 states across all 4 viewports** (1280×720, 1366×768, 1440×900, 360×640) in both themes via the in-app theme toggle.
**Notes:** Whole-page gating was upgraded from "advisory" to "gated" at the two named viewports; v3.0 state coverage extends to the full NFR1 4-viewport set.

| Option | Description | Selected |
|--------|-------------|----------|
| Fix everything gate-blockers, debt-log the rest | Fix critical/serious gate blockers; moderate/minor debt-logged | ✓ |
| Fix all, including moderate | Remediate every finding before Phase 10 completes | |
| v3.0-only fixes, waive v2.0 | Waive v2.0-surface violations, defer to Phase 11 | |

**User's choice:** Fix everything that blocks the gate in this phase (v2.0 or not); moderate/minor findings debt-logged to STATE.md / phase SUMMARY for Phase 11+.

| Option | Description | Selected |
|--------|-------------|----------|
| Token grep + contrast + layout invariants | Three mechanical R12-01 assertions; screenshots never pixel-gated | ✓ |
| Add gated visual baselines | Gated Playwright toHaveScreenshot per theme×viewport | |
| You decide | Define R12 pass criteria | |

**User's choice:** Token grep + contrast + layout invariants. Pixel-diff baselines explicitly rejected (drift risk).

---

## Verification tooling mix

| Option | Description | Selected |
|--------|-------------|----------|
| Grep gate: all v3.0 files | Extend no-hex grep to every v3.0 component + v3.0 CSS | ✓ |
| Grep gate: entire web app | Extend to v2.0 legacy files too | |
| You decide | Pick file boundary | |

**User's choice:** Grep gate over all v3.0 files only (v2.0 legacy excluded unless touched this phase).

| Option | Description | Selected |
|--------|-------------|----------|
| Unit contrast test over tokens + axe | New vitest parses tokens.css, asserts AA in both themes; axe in-situ backstop | ✓ |
| axe color-contrast only | Rely on E2E axe rule | |
| Manual review only | No automated contrast assertion | |

**User's choice:** Unit contrast test over tokens + axe.

| Option | Description | Selected |
|--------|-------------|----------|
| Per-surface tab sequences + focus-visible asserts | Extend accessibility.spec.ts keyboard tests per v3.0 surface | ✓ |
| End-to-end keyboard-only walkthrough | Single no-mouse walkthrough test | |
| No new keyboard tests | Spot-check by hand | |

**User's choice:** Per-surface tab sequences + focus-visible asserts.

| Option | Description | Selected |
|--------|-------------|----------|
| App-theme gated, board themes grep-only | R12's "dark/light" axis only; board themes grep + one axe smoke | ✓ |
| Gate all 6 combos | dark/light × green/brown/blue | |
| You decide | Board-theme axis scope | |

**User's choice:** App-theme gated, board themes grep-only.

---

## Perf budget measurement

| Option | Description | Selected |
|--------|-------------|----------|
| In-page paint timing + Profiler counters | Measure keydown→paint in-page; wall-clock sanity cap only | ✓ |
| Long-task count only | CDP long-task capture | |
| You decide | Measurement mechanism | |

**User's choice:** In-page paint timing + Profiler counters.

| Option | Description | Selected |
|--------|-------------|----------|
| p50 hard <17ms, p95 advisory | Sample ~20 steps; p50 fails test, p95 reported | ✓ |
| Every step <17ms | Strictest, flake-prone | |
| You decide | Pass statistic | |

**User's choice:** p50 hard, p95 advisory (~1.5× tolerance).

| Option | Description | Selected |
|--------|-------------|----------|
| 610,092 B is a hard gate | NFR1-02 fixed number; remediate via lazy-load if breached | ✓ |
| Re-baseline to current + headroom | Update NFR1-02's number | |
| You decide | Budget policy | |

**User's choice:** 610,092 B is a hard gate (re-baseline would be a REQUIREMENTS.md change, out of Phase 10 scope).

| Option | Description | Selected |
|--------|-------------|----------|
| Re-render counter + long-task E2E proof | 1000-ply gesture test asserting transform-driven, no re-render storm | ✓ |
| Manual profile only | Record finding in SUMMARY | |
| You decide | NFR1-03 evidence | |

**User's choice:** Re-render counter + long-task E2E proof.

---

## ARIA live announcements

| Option | Description | Selected |
|--------|-------------|----------|
| One central announcer + queue | Extend board-live-announcer app-wide; coalescing queue | ✓ |
| Per-component regions | Separate live regions per component | |
| You decide | Announcer architecture | |

**User's choice:** One central announcer + queue.

| Option | Description | Selected |
|--------|-------------|----------|
| All polite, one region | Single polite region, game result in queue | |
| Polite queue + assertive game-result region | Dedicated assertive region preempts queue tail | ✓ |
| You decide | Priority split | |

**User's choice:** Polite queue + assertive game-result region.

| Option | Description | Selected |
|--------|-------------|----------|
| User-initiated graph nav only | Announce graph jump only on user click/Enter; suppress auto-play/auto-pan | ✓ |
| All navigations | Announce every graph navigation | |
| You decide | Message policy | |

**User's choice:** User-initiated graph nav only (premove messages keep Phase 9 wording verbatim).

| Option | Description | Selected |
|--------|-------------|----------|
| E2E event assertions + queue unit test | Trigger each event, assert region content; vitest for queue | ✓ |
| Existence asserts only | Assert regions exist; content by hand | |
| You decide | A11y verification depth | |

**User's choice:** E2E event assertions + queue unit test.

---

## the agent's Discretion

No area was left to "you decide" by the user. Discretion retained for implementation detail: contrast-test token allow-list, central announcer internal shape (module/store/context), whether a11y/perf tests extend existing specs or split into new files, and the debt-table location (STATE.md vs 10-SUMMARY.md).

## Deferred Ideas

- Moderate/minor axe findings → Phase 11 / later
- NFR3-01/02 + DOC-01..03 → Phase 11
- Board-theme contrast gating (6-combo) → out of scope for R12
- Gated visual-regression baselines → rejected (flake risk)
- Auto-play announcement coalescing → superseded by full suppression of auto-play announcements
