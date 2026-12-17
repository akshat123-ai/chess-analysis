# Requirements: Chess Analysis Web App Upgrade — Milestone v3.0 Full Release

**Defined:** 2026-12-04
**Core Value:** Lichess-quality game review — accuracy %, phase accuracy, Performance Elo, critical-moment coaching — running fully in the browser with no cloud dependency.
**Milestone:** v3.0 Full Release

**Continuity:** R6, R7, R12, NFR2, NFR3 carried forward from v2.0 (unstarted there); re-scoped below for v3.0. R3 (Cloud Engine Fallback) moved to Out of Scope by user decision.

## v3.0 Requirements

### Interactive Eval Graph

- [x] **R6-01**: User can pan the eval graph horizontally by dragging when the game is longer than the visible viewport
- [x] **R6-02**: User can zoom the eval graph with mouse wheel (0.5x–4x) and touch pinch
- [x] **R6-03**: User can click a point on the eval graph to jump the board and panels to that ply (works in analysis and review modes)
- [x] **R6-04**: Critical-moment markers (from v2.0 review data) stay visible and clickable while panning/zooming
- [x] **R7-01**: Hovering an eval-graph point shows a tooltip with move SAN, White-perspective eval (cp/mate), and win%
- [x] **R7-02**: The tooltip includes the move classification badge and coach summary (e.g., "Inaccuracy: best was Nf3") when classification data exists for that ply — **Complete (08-03)**: classification + coach rows implemented in `apps/web/src/components/EvalGraphTooltip.tsx` (`c6bb9fc`); covered by `apps/web/test/EvalGraphTooltip.test.tsx` and `EvalGraphTooltip.collision.test.tsx`.
- [x] **R7-03**: The tooltip appears < 100 ms and repositions collision-aware near viewport edges (flip/shift, never clipped) — **Complete (08-GAP/08-03)**: <100 ms show + right→left→above→below flip verified in `apps/web/test/EvalGraphTooltip.collision.test.tsx` (`af15798`).

### Play Mode Premoves

- [x] **P13-01**: While playing Stockfish, the user can queue a single premove that executes automatically when the engine replies
- [x] **P13-02**: A queued premove renders a ghost piece at the destination square and highlights the origin square
- [x] **P13-03**: The user can cancel a queued premove via right-click or Escape without breaking existing right-click annotation gestures
- [x] **P13-04**: Premove input is disabled while the user is in check
- [x] **P13-05**: An illegal premove is discarded on engine reply with a visible notice, and the game continues from a consistent state (no stuck turn, no stale board)

### Lichess Opening Explorer

- [x] **P14-01**: The user can open an Opening Explorer panel showing next-move win/draw/loss percentages for the current position
- [x] **P14-02**: The explorer offers the Masters database and the Lichess online database with a speed filter (bullet/blitz/rapid/classical), showing ECO/opening names when Lichess returns them
- [x] **P14-03**: Clicking an explorer move navigates (or plays, in play mode) the board to that move
- [x] **P14-04**: Explorer API calls are proxied through `@chess/server` reusing the existing SSRF guard, byte cap, and 429 handling; the Lichess token is supplied via server env and never exposed to the client
- [x] **P14-05**: Explorer responses are cached (SQLite, 7-day TTL); when Lichess is unreachable (offline, 429, auth failure) the panel falls back to cached results or a graceful empty state and never breaks the page
- [x] **P14-06**: Rapid position changes (arrow-key stepping) debounce explorer requests so no request storm occurs
- [x] **P14-07**: The explorer panel displays Lichess attribution per Lichess ToS

### Theme Parity & Accessibility

- [x] **R12-01**: All v2.0 + v3.0 components (ReviewPanel, CoachCard, EcoBadge, MoveList menu & inspector, SummaryPanel, EvalGraph + tooltip, premove highlights, OpeningExplorerPanel) render correctly in both dark and light themes
- [x] **R12-02**: Chart and interaction colors (eval graph fills, threat arrows, classification glyphs, premove highlight) are design tokens with verified contrast in both themes — no hardcoded hex in v3.0 components
- [x] **NFR2-01**: All v3.0 interactive elements pass WCAG 2.1 AA via axe-core in a real browser (Playwright) with zero critical or serious violations
- [x] **NFR2-02**: Full keyboard navigation for new features — graph pan/zoom/navigate, tooltip, premove cancel, explorer panel — with visible focus and sane tab order — **Complete (10-03)**: keyboard-only nav sequences + visible-focus assertions in `apps/web/test/accessibility.spec.ts` D-06 (`dc82415`); eval graph roving-tabindex container fix in `EvalGraph.tsx` (`811fd90`).
- [x] **NFR2-03**: Dynamic content (engine move in play mode, premove accepted/cancelled, game result, graph navigation) is announced via ARIA live regions — **Complete (10-06)**: `central-live-announcer` (polite) + `game-result-announcer` (assertive) E2E integration in `apps/web/test/accessibility.spec.ts` D-15 (`ac6aa59`); the `centralAnnouncer` queue lives in `apps/web/src/store/chessStore.ts` (rendered in `apps/web/src/app/page.tsx`), unit-tested by `apps/web/test/announcer-queue.test.ts` (10-04, `cc16593`).

### Performance Budgets

- [x] **NFR1-01**: Ply-step interaction (arrow-key stepping) stays < 17 ms with the interactive eval graph and tooltip mounted, verified at 1280×720, 1366×768, 1440×900, and 360×640
- [x] **NFR1-02**: First-load JS stays < 610,092 bytes with v3.0 features added (new runtime deps lazy-loadable or within headroom; axe-core in devDependencies only) — **Complete (10-05)**: first-load JS measured **542.75 KB** (< 610,092 B budget, 595.79 KB), enforced by `apps/web/test/bundle-budget.test.ts`.
- [x] **NFR1-03**: Panning/zooming a 100+ ply game stays smooth (CSS-transform driven, no per-pointer-move React re-render storm)

### Integration Testing, Docs & Release

- [x] **NFR3-01**: Root `pnpm typecheck && pnpm lint && pnpm test` (including `check-test-counts.mjs`) green across all 4 packages — **Complete (11-04)**: `pnpm typecheck` + `pnpm lint` (0) + `pnpm test` green (all 5 packages, 1306 tests, web-e2e 290) + `check-test-counts.mjs` PASS; `test-baseline.json` raised to actual counts (`ad01122`).
- [x] **NFR3-02**: Playwright E2E covers each new feature's happy path (graph interactions, premove cycle, explorer panel, theme/a11y checks) and the v2.0 regression suite stays green — **Complete (11-02)**: 26 E2E spec files / 290 tests green covering `eval-graph`, `premoves`, `opening-explorer`, and theme/a11y happy paths; v2.0 regression suite stays green.
- [x] **DOC-01**: `README.md` updated to reflect v3.0 features (interactive eval graph, premoves, opening explorer, theme parity/accessibility) — **Complete (11-03)**: `6453803` (v3.0 Release Highlights + 4 integrated sections).
- [x] **DOC-02**: `ARCHITECTURE.md` updated (explorer proxy route, premove state flow, graph interaction layer, a11y/theme test infrastructure) — **Complete (11-03)**: `6453803` (4 new "v3.0 Feature Architecture" sections).
- [x] **DOC-03**: `PROGRESS.md` updated reflecting v2.0 + v3.0 completion status — **Complete (11-03)**: `6453803` (v3.0 Milestone section, Phases 7-10 summaries).

## Future Requirements

Deferred, not in the current roadmap.

### Play Mode

- **P13-F01**: Multi-premove queue (depth 2+) with sequential execution and fail-cancels-rest semantics

### Opening Explorer

- **P14-F01**: Rating-band and date-range (since/until) filters for the Lichess online database
- **P14-F02**: Per-user Lichess token in a settings UI (v3.0 uses a shared server-env token)

### Eval Graph

- **R6-F01**: Double-click fit-to-game zoom reset; vertical eval-range pan (anti-feature: auto-zoom on load)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| R3 Cloud Engine Fallback (external auth + cloud delegation) | Excluded by user decision for v3.0 — local Stockfish WASM is the core value |
| Multiplayer / real-time play | Carried from v2.0; not core value |
| Puzzle generation / training modes | Carried from v2.0 |
| Mobile app (React Native) | Carried from v2.0 |
| Endgame tablebase integration | Carried from v2.0 |
| Per-user Lichess token settings UI | Env-token MVP this milestone; deferred to P14-F02 |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| R6-01 | Phase 8 | Complete |
| R6-02 | Phase 8 | Complete |
| R6-03 | Phase 8 | Complete |
| R6-04 | Phase 8 | Complete |
| R7-01 | Phase 8 | Complete |
| R7-02 | Phase 8 | Complete |
| R7-03 | Phase 8 | Complete |
| P13-01 | Phase 9 | Complete |
| P13-02 | Phase 9 | Complete |
| P13-03 | Phase 9 | Complete |
| P13-04 | Phase 9 | Complete |
| P13-05 | Phase 9 | Complete |
| P14-01 | Phase 7 | Complete |
| P14-02 | Phase 7 | Complete |
| P14-03 | Phase 7 | Complete |
| P14-04 | Phase 7 | Complete |
| P14-05 | Phase 7 | Complete |
| P14-06 | Phase 7 | Complete |
| P14-07 | Phase 7 | Complete |
| R12-01 | Phase 10 | Complete |
| R12-02 | Phase 10 | Complete |
| NFR1-01 | Phase 10 | Complete |
| NFR1-02 | Phase 10 | Complete |
| NFR1-03 | Phase 10 | Complete |
| NFR2-01 | Phase 10 | Complete |
| NFR2-02 | Phase 10 | Complete |
| NFR2-03 | Phase 10 | Complete |
| NFR3-01 | Phase 11 | Complete |
| NFR3-02 | Phase 11 | Complete |
| DOC-01 | Phase 11 | Complete |
| DOC-02 | Phase 11 | Complete |
| DOC-03 | Phase 11 | Complete |

**Coverage:**
- v3.0 requirements: 32 total
- Mapped to phases: 32 ✓
- Unmapped: 0
- Complete: 32 / 32 (release gate D-10 manual smoke still pending human sign-off)

---
*Requirements defined: 2026-12-04*
*Last updated: 2026-12-17 — v3.0 status reconciliation (D-11): R7-02, R7-03, NFR1-02, NFR2-02, NFR2-03, NFR3-01, NFR3-02, DOC-01, DOC-02, DOC-03 all Complete with commit/test evidence. All 32 v3.0 requirements are now Complete; the only remaining release step is the D-10 manual smoke sign-off (SMOKE-CHECKLIST.md) before the v3.0.0 tag.*
