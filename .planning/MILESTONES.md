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
