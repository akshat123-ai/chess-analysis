# Phase 10: Theme Parity, Accessibility & Performance - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Cross-cutting quality gate for all v3.0 surfaces: every new component (EvalGraph + tooltip, premove highlights, OpeningExplorerPanel, ReviewPanel, CoachCard, PlayPanel premove banner) must (a) render correctly in both dark and light themes using design tokens only, (b) pass WCAG 2.1 AA via axe-core with zero critical/serious violations plus full keyboard navigation with visible focus, (c) announce dynamic content through ARIA live regions, and (d) meet the performance budgets — 17 ms ply-step at four viewports, < 610,092 B first-load JS, and transform-driven 100+ ply pan/zoom with no per-pointer-move re-render storm.

This phase is an **audit + remediation** phase: it verifies and fixes what Phases 7-9 built; it adds no new user-facing capability. NFR3 (integration suite, docs, release gate) belongs to Phase 11.

Requirements covered: R12-01, R12-02, NFR1-01, NFR1-02, NFR1-03, NFR2-01, NFR2-02, NFR2-03.
</domain>

<decisions>
## Implementation Decisions

### Axe & Theme Verification Scope
- **D-01:** Axe gate runs on the **whole page** (zero critical/serious violations) in **both dark and light** at **1280×720 and 360×640**, matching the existing `accessibility.spec.ts` pattern. In addition, **v3.0 interactive states** (graph zoom cluster + tooltip, explorer panel, review/CoachCard, premove board states) are checked region-scoped at **all 4 NFR1 viewports** (1280×720, 1366×768, 1440×900, 360×640) in both themes. Theme switching in tests uses the **in-app theme toggle** (`theme-toggle-btn`, `localStorage 'chess-theme'`, `data-theme` on `<html>`), not parallel browser contexts.
- **D-02:** **Remediation policy:** anything that blocks the gate (critical/serious violation on gated scopes, failed contrast assertion, failed budget check) is fixed in this phase — including v2.0-origin surface fixes that are necessary to pass. Moderate/minor findings that do not block: debt-logged (STATE.md deferred-items table and/or 10-SUMMARY.md) for Phase 11 or later.
- **D-03:** R12-01 "renders correctly in both themes" passes when three assertions hold: (1) no hardcoded hex in v3.0 components (grep gate, D-04), (2) axe color-contrast rule passes in both themes, (3) layout invariants per theme×viewport (zero vertical scroll at 1280px+, no overflow at 360px). Screenshot evidence is captured per theme for human review — **pixel-diff baselines are NOT a gate** (they regenerate per run and drift across font/OS renders).

### Verification Tooling
- **D-04:** Extend `tokens.no-hex.test.ts` to cover **all v3.0 component files + v3.0 CSS blocks** (EvalGraph, EvalGraphTooltip, OpeningExplorerPanel, PlayPanel premove banner, ReviewPanel, CoachCard, v3.0 blocks in `tokens.css`/`layout.css`). Do NOT extend the grep gate to untouched v2.0 legacy files.
- **D-05:** Contrast verification = **new vitest that parses `tokens.css`** and asserts WCAG AA contrast for token-on-background pairs in **both** the dark and light blocks (4.5:1 for text tokens, 3:1 for large-text/graphic tokens such as `--premove-from`/`--premove-to`, `--focus-ring`, classification glyphs, graph fills). Axe color-contrast in E2E remains the in-situ backstop for anything rendered on non-token backgrounds.
- **D-06:** NFR2-02 keyboard verification = **per-surface tab/shift-tab sequences in `accessibility.spec.ts`** for every v3.0 surface (graph zoom cluster `+/−/Reset`, graph point focus ring + Enter-to-navigate, tooltip keyboard focus, explorer panel DB switch/speed pills/move rows/Retry, premove Escape/right-click cancel), each asserting a **visible focus indicator** (outline or `--focus-ring` drop-shadow) at every stop.
- **D-07:** **Board themes (green/brown/blue) are out of the gate** — R12's wording is "dark and light" (the app-theme axis). Board themes get automatic no-hex grep coverage (their blocks live in `tokens.css`, D-04) plus one axe smoke at the default board theme. No contrast math is required for square colors (WCAG 1.4.11 non-text contrast vs. chess squares is a judgment call, explicitly not gated).

### Perf Budget Measurement
- **D-08:** NFR1-01 (17 ms ply-step) is measured **in-page**: keydown ArrowRight/Left → next paint, sampled over ~20 consecutive steps at each of the 4 viewports, via rAF/`PerformanceObserver` + the existing React `Profiler` counters in `page.tsx`. Playwright wall-clock assertions are used only as a generous sanity cap (last week's lesson: wall-clock roundtrip overhead is not the metric; in-page paint p95 is).
- **D-09:** Pass statistic: **p50 < 17 ms is the hard assertion**; **p95 is reported as advisory** with ~1.5× tolerance to stay flake-tolerant on the Windows dev box.
- **D-10:** NFR1-02: **610,092 B is a hard gate, NOT re-baseline-able in Phase 10** — it is NFR1-02's fixed number and `bundle-budget.test.ts` already enforces it. If v3.0 growth breaches it, remediate via lazy-load/dynamic import; a re-baseline would be a REQUIREMENTS.md change, outside this phase. axe-core stays devDependencies-only.
- **D-11:** NFR1-03 proof = **new Playwright test on the 1000-ply fixture**: a 60-step wheel-zoom-in + drag-pan gesture over the graph, asserting (1) the graph Profiler commit counter moves only on gesture-end commits (no per-pointer-move React commits), (2) zero 50 ms+ long tasks during the gesture, (3) the plot wrapper's `style.transform` is what moved (CSS-transform driven). Reuses the render-counter/long-task pattern already in `board.spec.ts`.

### ARIA Live Announcements
- **D-12:** Architecture = **one central announcer + queue**: extend the Phase 9 `board-live-announcer` into the app-level announcer (polite region mounted at `page.tsx`) with a small coalescing queue. All NFR2-03 events route through it; Phase 9's premove messages stay where they are (no rework).
- **D-13:** Priority = polite queue for engine move / premove accepted-cancelled / graph navigation, **plus a second ASSERTIVE region dedicated to game result** (checkmate/stalemate/draw/resignation) so a mate preempts the polite queue tail immediately.
- **D-14:** Message policy: graph navigation announced **only when user-initiated** (graph click / Enter on a focused point) — "Jumped to move N, SAN"; **suppressed during review auto-play and auto-pan** (avoids 40 queued announcements nobody asked for). Engine move: "Stockfish: SAN". Premove: keep Phase 9 wording verbatim ("Premove executed" / "Queued premove was illegal and cancelled"). Game result: "Checkmate, white wins" / "Draw by stalemate" / etc.
- **D-15:** Verification = E2E in `accessibility.spec.ts`: trigger each event class and assert the announcer region content updates (play vs Stockfish, premove queue+cancel, graph navigate, mate). Plus a small vitest for the queue itself (ordering, coalescing, assertive preemption).

### the agent's Discretion
- Exact token/pair allow-list for the contrast unit test (all text tokens + interaction tokens listed in D-05; planner chooses the parsing strategy for `tokens.css`).
- Internal shape of the central announcer (module, store slice, or context) as long as it supports coalescing + assertive preemption and keeps Phase 9's premove messages unchanged.
- Whether the new a11y/perf tests extend `accessibility.spec.ts`/`board.spec.ts` or split into new spec files.
- Debt-table location for moderate/minor findings (STATE.md deferred-items vs. 10-SUMMARY.md).
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning Artifacts
- `.planning/ROADMAP.md` §Phase 10 — goal, success criteria 1-5, requirements list
- `.planning/REQUIREMENTS.md` — R12-01, R12-02, NFR1-01..NFR1-03, NFR2-01..NFR2-03 (in scope); NFR3-01/02 → Phase 11
- `.planning/STATE.md` — known debt (bundle headroom ~167 KB, axe-core dev-only), deferred-items table (debt-log target)

### Prior Phase Context (decisions this phase audits or extends)
- `.planning/phases/08-interactive-eval-graph-tooltips/08-CONTEXT.md` — D-05 ref-driven transforms (NFR1-03 foundation), "basic keyboard operability now; full WCAG audit is Phase 10" hand-off, 17 ms budget origin
- `.planning/phases/09-play-mode-premoves/09-CONTEXT.md` — D-03/D-04 premove tokens contrast deferred to Phase 10; D-08/D-11 premove announcement wording (locked verbatim in D-14); `board-live-announcer` (created in Plan 09-02)

### Test Infrastructure
- `apps/web/test/accessibility.spec.ts` — existing whole-page/region axe scans (`[AXE_RESULT]`), keyboard-nav tab sequences, 1280px viewport setup
- `apps/web/test/board.spec.ts` — in-page paint p95 + long-task + render-counter perf pattern, 1000-ply fixture usage, roundtrip-cap lesson
- `apps/web/test/tokens.no-hex.test.ts` — no-hex grep gate to extend (D-04)
- `apps/web/test/bundle-budget.test.ts` — first-load budget gate (D-10)
- `apps/web/playwright.config.ts` — webServer runs `.next/standalone/apps/web/server.js` (rebuild with `NEXT_PUBLIC_E2E=1` before E2E)
- `tests/reference/fixtures.json` — "Synthetic 1000-ply" game for the D-11 proof

### Source (verified 2026-12-08)
- `apps/web/src/styles/tokens.css` — `[data-theme="light"]` block (~L156), system-preference fallback (~L229), board-theme blocks `[data-board-theme=brown|blue|green]` (~L286-312); `--focus-ring`, `--premove-from`, `--premove-to`, `--class-*` tokens
- `apps/web/src/store/chessStore.ts` — theme slice (`theme`, `setTheme` ~L1696, `localStorage 'chess-theme'`), `playMode` slice + `requestEnginePlayMove` (engine-move announcement hook), `gameResult`/terminal paths (game-result announcement hook), `board-live-announcer` wiring from Plan 09-02
- `apps/web/src/app/page.tsx` — `theme-toggle-btn` (~L395), `board-theme-select` (~L378), React `Profiler` wrappers + render counters around EvalGraph (keep)
- `apps/web/src/app/layout.tsx` — `<html data-theme="dark" data-board-theme="green">` defaults
- `apps/web/src/components/EvalGraph.tsx` — user-initiated navigation path (click / Enter on focused point via `navigateToPly`) to distinguish from auto-pan/auto-play for D-14 suppression
- `apps/web/src/components/EvalGraphTooltip.tsx`, `OpeningExplorerPanel.tsx`, `ReviewPanel.tsx`, `CoachCard.tsx`, `PlayPanel.tsx` — the v3.0 audit surface (R12-01 list)
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `board-live-announcer` (Phase 9, Plan 09-02) — existing polite ARIA live region on the board announcing premove executed/cancelled; D-12 extends this into the central announcer
- React `Profiler` counters in `page.tsx` (`__renderedEvalGraph` + board counters) — D-08/D-11 assert against these
- `accessibility.spec.ts` `[AXE_RESULT]` scan pattern + `@axe-core/playwright` (devDep) — D-01/D-06 extend these
- `board.spec.ts` in-page `PerformanceObserver` paint/long-task assertions + 1000-ply fixture — D-11 template
- `tokens.no-hex.test.ts` grep pattern — D-04 extends the file list
- Theme machinery: `theme-toggle-btn` (testid exists), `setTheme` → `localStorage` + `data-theme` attribute — D-01 test flow clicks this
- `bundle-budget.test.ts` — D-10 already enforced; no new tooling, just keep it green

### Established Patterns
- Design tokens via CSS vars, no hardcoded hex — the discipline this phase audits; v3.0 blocks in `tokens.css` have dark + light (board themes separate)
- E2E region-scoped axe + keyboard sequences (`[AXE_RESULT]` console-log convention) — new scans follow the same shape
- Zustand fine-grained selectors — announcer event sources (engine move, premove, terminal, navigation) should read state without new global slices unless the queue needs one
- `data-testid` conventions (`graph-zoom-in/out`, `graph-point-{ply}`, `tab-explorer`, `theme-toggle-btn`) — a11y tests target these
- In-page measurement returned via `page.evaluate`, wall-clock only as sanity cap (board.spec.ts lesson from the 2026-12-08 E2E cleanup)

### Integration Points
- `page.tsx` — mount the central announcer region(s); it already renders Profiler-wrapped EvalGraph + theme toggle
- `chessStore.requestEnginePlayMove` — engine-reply hook: emit "Stockfish: SAN" after `makeMove(engineMove)`
- Premove paths (09 D-08/D-11) — already emit their locked messages; re-route through the central queue without changing wording
- Terminal-state paths (`gameResult` set: checkmate/stalemate/draw/resignation) — assertive region emission point
- `EvalGraph.navigateToPly` user-initiated callers only (click via `handlePointerUp`, Enter on focused point) — D-14 announcement trigger; auto-pan effect and review auto-play must NOT announce
</code_context>

<specifics>
## Specific Ideas

- User verbatim (axe matrix): "Keep whole-page axe gating (both dark and light themes) at 1280×720 and 360×640 (matching existing accessibility.spec.ts), and run the v3.0 states across all 4 viewports ... in both themes via the in-app theme toggle."
- User verbatim (bundle): 610,092 B stays a hard gate — "stays < 610,092 bytes with v3.0 features added" is NFR1-02's fixed promise, not a moving number.
- User verbatim (17 ms): p50 hard / p95 advisory — "sample 20 steps, p50 must be <17ms, p95 reported with tolerance."
- Game result is the ONE assertive event; everything else polite. Graph navigation stays quiet unless the user caused it.
- Board themes are a cosmetic preference axis — grep-checked, never contrast-gated.
</specifics>

<deferred>
## Deferred Ideas

- **Moderate/minor axe findings** — debt-logged during this phase, remediated in Phase 11 (integration/release) or later milestones.
- **NFR3-01/02 (root integration suite + full E2E feature coverage) and DOC-01..03** — Phase 11 by roadmap; this phase only keeps its own gates green.
- **Board-theme contrast gating (6-combo matrix)** — explicitly out of scope for R12; revisit if a board theme ships with a contrast complaint.
- **Gated visual-regression baselines** — rejected in discussion (flake risk on Windows dev box); evidence screenshots remain a human-review artifact only.
- **Auto-play announcement coalescing (one per second)** — alternative considered for graph nav; not needed since auto-play is suppressed entirely (D-14).

### Reviewed Todos (not folded)
None — no pending todos matched this phase.

</deferred>

---

*Phase: 10-Theme Parity, Accessibility & Performance*
*Context gathered: 2026-12-08*
