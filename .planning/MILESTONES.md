# Milestones

## v2.0 Interactive Review Experience (Shipped: 2026-12-04)

**Phases completed:** 4 phases (01, 02, 05, 06), 17 plans, 19 tasks

**Key accomplishments:**
- Wired end-to-end Multi-PV analysis flow through types → native engine → pool → orchestrator → server API with SSE variations, clamped 1..5 default 1, backward-compatible response shape.
- Per-FEN annotation rendering with filled-square shape, Shift+right-click gesture, red Show Threat arrow from opponent PV with legend toggle, and layout.css container-query adjustments for inspector strip.
- End-to-end Review Mode happy path wired across core share module, Zustand store slice, and React UI — Coach Card navigation, auto-play, share URL with lazy lz-string, bundle budget preserved.
- Complete degradation ladder (summary → ann → PGN-only → tooLong toast with Download .pgn fallback) with 18 core share tests and TOO_LONG/INVALID_HASH error handling wired through all three Share Link entry points.
- ReviewPanel fully functional with CoachCard sub-component: classification badges with CLASS_SYMBOLS glyphs, win%/cp swing display, deterministic coach advice text, Show Best Line + Retry Mistake buttons, keyboard navigation, auto-play with 3 speeds, progress indicators, phase accuracy/Elo rows, share toast handling, and zero-scroll height-first layout compliance.
- SummaryPanel review/share entry points with Plan 03 toast handling, phase accuracy + Performance Elo displays, and TDD-locked contracts (14 unit tests) wired into the existing review tab, header Share Link menu, and MoveList keyboard guard

**Verification:** override closeout. Known verification overrides: 2 newly acknowledged, 0 carried forward from a prior close (see STATE.md Deferred Items).
- verification_gaps 05/05-VERIFICATION.md: stale — superseded by Phase 06's passed verification covering the same source files
- deferred_items 06/deferred-items.md: pre-existing `as any` lint error in chessStore.ts buildShareUrl (out of plan scope at discovery; lint exits 0 at close after 06-06 removed it)

### Known Gaps
- [ ] R3 Cloud Engine Fallback — Phase 3 never started
- [ ] R6 Interactive Eval Graph / R7 graph-point tooltips — Phase 4 deferred to Milestone 3 (move-list tooltips shipped via CoachCard)
- [ ] R12 Dark/Light Theme Parity, NFR2 Accessibility, NFR3 Browser Support — Phases 7-8 (Milestone 3)
- [ ] Phase 2 Plan 04 (drill integration E2E plan) never executed as planned; drill functionality shipped via Phase 6 CoachCard
- Phases 1-2 predate the verification gate (no VERIFICATION.md); Phase 5 verification superseded by Phase 6's passed report

---

## v3.0 Full Release (Shipped: 2026-12-17)

**Phases completed:** 5 phases (07-11), 26 plans, 32 requirements validated

**Key accomplishments:**
- **Lichess Opening Explorer** (Phase 7): Server-proxied `/api/explorer` with SQLite cache (7-day TTL), Masters + Online DB with speed filters, ECO fallback, 350ms debounce + AbortController, graceful offline states, full test coverage (21 unit + 9 E2E)
- **Interactive Eval Graph + Tooltips** (Phase 8): Pan/zoom/click SVG graph (`useGraphViewport` hook, CSS-transform driven), pinch-zoom support (08-GAP `8295a37`), rich hover tooltips with SAN/eval/win%/classification/coach rows, collision-aware positioning <100ms
- **Play-Mode Premoves** (Phase 9): Single premove with ghost piece (0.45 opacity violet), origin/destination highlights, engine-reply auto-execution with runId guard, Escape/right-click cancel, in-check gate, full design token discipline (no hardcoded hex/rgba)
- **Theme Parity, Accessibility & Performance** (Phase 10): All v3.0 components token-compliant (zero hardcoded hex), WCAG 2.1 AA via axe-core (0 critical/serious), full keyboard nav (roving tabindex), ARIA live regions (polite + assertive), ply-step <17ms at 4 viewports, first-load JS 542.75 KB (<610 KB budget)
- **Integration Testing, Docs & Release** (Phase 11): Full E2E coverage for all 3 new v3.0 features (26 specs / 290 tests), legacy suite stabilized, README/ARCHITECTURE/PROGRESS updated, test-baseline.json raised to actual counts, D-10 manual smoke passed (19 PASS / 1 SKIP), `v3.0.0` tagged

**Verification:** verified closeout. All phases verified, all 32 v3.0 requirements validated, D-10 smoke gate passed with human sign-off.

### Known Gaps
- P13-F01: Multi-premove queue (depth 2+) with sequential execution and fail-cancels-rest semantics — deferred
- P14-F01: Rating-band and date-range filters for Lichess online database — deferred
- P14-F02: Per-user Lichess token in settings UI (v3.0 uses shared server-env token) — deferred
- R6-F01: Double-click fit-to-game zoom reset; vertical eval-range pan — deferred
- Pre-existing E2E infrastructure flakes in `e2e/` directory (Phase 6 specs, analysis spec, import spec, ux-play spec) — unrelated to v3.0 features

---