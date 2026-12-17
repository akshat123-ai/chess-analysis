# Roadmap: Chess Analysis Web App Upgrade

## Milestones

- ✅ **v2.0 Interactive Review Experience** — Phases 1-6 (shipped 2026-12-04)
- 🚧 **v3.0 Full Release** — Phases 7-11 (in progress)

## Phases

<details>
<summary>✅ v2.0 Interactive Review Experience (Phases 1-6) — SHIPPED 2026-12-04</summary>

- [x] **Phase 1: Multi-PV + Cache + ECO** — 4/4 plans completed 2026-11-26
- [x] **Phase 2: Engine Power + Interactive UI** — 4/4 plans completed 2026-11-27
- [x] **Phase 5: Annotation Layer + Side-by-Side Layout** — 3/3 plans completed 2026-12-04
- [x] **Phase 6: Game Review Mode + Sharing** — 6/6 plans completed 2026-12-04
- [ ] Phase 3: Cloud Engine Fallback — deferred to out of scope
- [ ] Phase 4: Interactive Eval Graph — deferred to Phase 8 (v3.0)

</details>

### 🚧 v3.0 Full Release (In Progress)

**Milestone Goal:** Complete the interactive experience — explorable eval graph, play-mode premoves, Lichess opening explorer — and bring the whole app to full release polish: theme parity, WCAG 2.1 AA accessibility, performance budgets, full E2E coverage, and updated docs.

- [x] **Phase 7: Lichess Opening Explorer** — Server proxy + panel with masters/online DB stats, offline fallback
- [x] **Phase 8: Interactive Eval Graph + Tooltips** — Pan/zoom/click SVG graph, rich hover tooltips (GAP plan complete 2026-12-06, `8295a37`)
- [x] **Phase 9: Play-Mode Premoves** — Single premove with ghost piece, cancel, engine-reply execution (complete 2026-12-08, `73b2b5b`)
- [x] **Phase 10: Theme Parity, Accessibility & Performance** — Cross-cutting token/a11y/perf audit of all v3.0 components
- [x] **Phase 11: Integration Testing, Docs & Release** — Full E2E coverage, docs update, release gate (complete 2026-12-17, D-10 smoke 19 PASS / 1 SKIP, v3.0.0 tagged)

## Phase Details

### Phase 7: Lichess Opening Explorer
**Status**: ✓ **COMPLETE** (2026-12-05)
**Goal**: Users can explore openings and position statistics from Lichess databases in a dedicated panel, with offline resilience
**Depends on**: Nothing (server proxy is independent; panel is a new component)
**Requirements**: P14-01, P14-02, P14-03, P14-04, P14-05, P14-06, P14-07
**Success Criteria** (what must be TRUE):
  1. User can open the Opening Explorer panel and see next-move win/draw/loss percentages for the current position
  2. User can switch between Masters and Lichess Online databases, apply a speed filter, and see ECO/opening names when Lichess returns them
  3. Clicking a move in the explorer panel navigates the board to that move (or plays it in play mode)
  4. Rapid position changes (arrow-key stepping) debounce explorer requests — no request storm occurs
  5. When Lichess is unreachable (offline, 429, auth failure), the panel shows cached results or a graceful empty state and never breaks the page; Lichess attribution is displayed per ToS
**Plans**: 6 plans
**UI hint**: yes

Plans:
**Wave 1**
- [x] 07-00-PLAN.md — Wave 0 test stubs for server and client test suites
- [x] 07-01-PLAN.md — Server proxy route (/api/explorer) with SafeFetcher, SQLite cache (7-day TTL), EXPLORER_BASE_URL config
- [x] 07-02-PLAN.md — Client tab registration (MORE_TABS), lazy-loaded OpeningExplorerPanel, DB selector + speed pills + localStorage

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 07-03-PLAN.md — 350ms debounce + AbortController, ECO badges, local ECO fallback, fallback banner, UI polish + attribution

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 07-04-PLAN.md — Server unit and cache tests for /api/explorer and SqlitePersistentCache
- [x] 07-05-PLAN.md — Client component and E2E tests for OpeningExplorerPanel

### Phase 8: Interactive Eval Graph + Tooltips
**Status**: ✓ **COMPLETE** (2026-12-06) — all 5 plans executed, including the 08-GAP pinch-zoom blocker (`08-GAP-SUMMARY.md` `status: complete`, `8295a37`)
**Goal**: Users can pan, zoom, and click the SVG eval graph; hovering shows rich move tooltips with classification data
**Depends on**: Nothing (independent of premoves; isolated to EvalGraph.tsx + tooltip portal)
**Requirements**: R6-01, R6-02, R6-03, R6-04, R7-01, R7-02, R7-03
**Success Criteria** (what must be TRUE):
  1. User can pan the eval graph horizontally by dragging when the game is longer than the visible viewport
  2. User can zoom the eval graph with mouse wheel (0.5x–4x) and touch pinch
  3. Clicking a point on the eval graph jumps the board and panels to that ply (works in analysis and review modes)
  4. Hovering an eval-graph point shows a tooltip within 100 ms with move SAN, White-perspective eval (cp/mate), win%, classification badge, and coach summary; tooltip repositions collision-aware near viewport edges
  5. Critical-moment markers from v2.0 review data remain visible and clickable while panning/zooming
**Plans**: 5/5 plans executed
**UI hint**: yes

Plans:
- [x] 08-GAP-PLAN.md — Touch pinch zoom (R6-02) closing the last Phase 8 BLOCKER; `08-GAP-SUMMARY.md` `status: complete` (`8295a37`)

**Wave 0**
- [x] 08-00-PLAN.md — Wave 0 test stubs for all Phase 8 components (useGraphViewport, EvalGraph zoom/navigation/markers, EvalGraphTooltip, E2E, tokens)

**Wave 1**
- [x] 08-01-PLAN.md — Tracer slice: useGraphViewport hook + EvalGraph with ref-driven transform, pan/zoom, Analysis-mode click nav, basic portal tooltip (SAN/eval/win%)

**Wave 2**
- [x] 08-02-PLAN.md — Complete EvalGraph: zoom cluster, Review/Play mode click nav, keyboard nav, critical markers with decluttering, auto-pan on ply step

**Wave 3**
- [x] 08-03-PLAN.md — Complete EvalGraphTooltip (classification, best move, coach rows), tokens.css classification+graph tokens, page.tsx EcoBadge maxWidth fix

### Phase 9: Play-Mode Premoves
**Status**: ✓ **COMPLETE** (2026-12-08) — P13-01..P13-05 all implemented (`3fcd373` ghost+notice, `11b88d1` engine-reply validation/execution, `73b2b5b` tokens + baseline)
**Goal**: Users can queue a single premove while playing Stockfish; it executes automatically on engine reply with ghost-piece visuals and safe cancellation
**Depends on**: Phase 8 (store/board patterns stabilized; graph interaction layer in place)
**Requirements**: P13-01, P13-02, P13-03, P13-04, P13-05
**Success Criteria** (what must be TRUE):
  1. While playing Stockfish, user clicks an out-of-turn move and sees a ghost piece at the destination square with the origin highlighted; the premove executes automatically when the engine replies
  2. User can cancel a queued premove via right-click or Escape without breaking existing right-click annotation gestures
  3. Premove input is disabled (no ghost piece, no queue accepted) while the user is in check
  4. An illegal premove is discarded on engine reply with a visible notice; the game continues from a consistent state (no stuck turn, no stale board)
**Plans**: 5/5 plans executed
**UI hint**: yes

Plans:
**Wave 0**
- [x] 09-00-PLAN.md — Wave 0 test stubs for core geometry, store flow, and board component

**Wave 1**
- [x] 09-01-PLAN.md — Tracer slice: premoveTargets geometry + playMode slice extension + Square ghost rendering

**Wave 2** *(parallel after Wave 1)*
- [x] 09-02-PLAN.md — ChessBoard input handlers: premoveGated branch, click/drag queue, right-click/Escape cancel, in-check gate
- [x] 09-03-PLAN.md — Store engine-reply flow (runId guard, terminal gate, premove validation/execution) + PlayPanel notice banner

**Wave 3** *(after Wave 2)*
- [x] 09-04-PLAN.md — CSS tokens + layout classes + test fixture updates + test-baseline.json bump + full suite green

### Phase 10: Theme Parity, Accessibility & Performance
**Status**: ✓ **COMPLETE** (2026-12-10)
**Goal**: All v3.0 components render correctly in both themes, pass WCAG 2.1 AA, and meet performance budgets (17 ms ply-step, 610,092 B first-load bundle)
**Depends on**: Phase 7, Phase 8, Phase 9 (audits all new v3.0 surfaces)
**Requirements**: R12-01, R12-02, NFR1-01, NFR1-02, NFR1-03, NFR2-01, NFR2-02, NFR2-03
**Success Criteria** (what must be TRUE):
  1. All v3.0 components (EvalGraph, tooltip, premove highlights, OpeningExplorerPanel, ReviewPanel, CoachCard) render correctly in both dark and light themes with design-token-based colors (no hardcoded hex)
  2. All v3.0 interactive elements pass WCAG 2.1 AA via axe-core in Playwright with zero critical/serious violations; full keyboard navigation works for graph pan/zoom/navigate, tooltip, premove cancel, and explorer panel with visible focus
  3. Dynamic content (engine move in play mode, premove accepted/cancelled, game result, graph navigation) is announced via ARIA live regions
  4. Ply-step interaction (arrow-key stepping) stays < 17 ms with graph+tooltip mounted at 1280×720, 1366×768, 1440×900, and 360×640
  5. First-load JS stays < 610,092 bytes with v3.0 features added; panning/zooming a 100+ ply game is CSS-transform driven with no per-pointer-move React re-render storm
**Plans**: 6/6 plans executed
**UI hint**: yes

Plans:
**Wave 1**
- [x] 10-01-PLAN.md — Token parity: CoachCard badges, EngineControls button, tokens.css class values
- [x] 10-02-PLAN.md — Token parity: EvalGraph focus, PlayPanel palette, OpeningExplorerPanel radiogroup

**Wave 2** *(parallel after Wave 1)*
- [x] 10-03-PLAN.md — Axe matrix contrast parsing no-hex gate
- [x] 10-04-PLAN.md — Central polite announcer assertive game-result queue

**Wave 3** *(after Waves 1-2 complete)*
- [x] 10-05-PLAN.md — Performance proof ply-step bundle graph transform
- [x] 10-06-PLAN.md — Layout invariants E2E regression full suite

### Phase 11: Integration Testing, Docs & Release
**Status**: ✓ **COMPLETE** (2026-12-17) — 11-01 (`432a2e7`) + 11-02 (full suite green, `11-02-SUMMARY.md`) + 11-03 (docs `6453803`) + 11-04 (test-baseline `ad01122`) complete; D-10 release smoke **19 PASS / 1 SKIP** (2.8 in-check gate cross-referenced to mocked D-11 in premoves.spec.ts), human "Release Ready" confirmed, `v3.0.0` tagged
**Goal**: Full integration suite green, E2E coverage for all v3.0 features, docs updated, and release gate passed
**Depends on**: Phase 10 (all features and quality gates must be in place before integration verification)
**Requirements**: NFR3-01, NFR3-02, DOC-01, DOC-02, DOC-03
**Success Criteria** (what must be TRUE):
  1. Root `pnpm typecheck && pnpm lint && pnpm test` (including `check-test-counts.mjs`) is green across all 4 packages
  2. Playwright E2E covers each v3.0 feature happy path (graph interactions, premove cycle, explorer panel, theme/a11y) and the v2.0 regression suite stays green
  3. README.md reflects v3.0 features (interactive eval graph, premoves, opening explorer, theme parity/accessibility)
  4. ARCHITECTURE.md documents the explorer proxy route, premove state flow, graph interaction layer, and a11y/theme test infrastructure
  5. PROGRESS.md reflects v2.0 + v3.0 completion status
**Plans**: 4 plans

Plans:
- [x] 11-01-PLAN.md — Tracer: eval-graph.spec.ts happy path + scaffold premoves/opening-explorer specs + delete Wave 0 stub (`432a2e7`)
- [x] 11-02-PLAN.md — Expand: full happy-path coverage for all 3 new v3.0 specs + stabilize 3 legacy E2E specs (`3847e21`, full suite green, see `11-02-SUMMARY.md`)
- [x] 11-03-PLAN.md — Docs: README/ARCHITECTURE/PROGRESS updates + ROADMAP/REQUIREMENTS status reconciliation (`6453803`)
- [x] 11-04-PLAN.md — Gate: test-baseline.json update (`ad01122`) + full CI green; D-10 manual smoke pending human sign-off

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Multi-PV + Cache + ECO | v2.0 | 4/4 | Complete | 2026-11-26 |
| 2. Engine Power + Interactive UI | v2.0 | 4/4 | Complete | 2026-11-27 |
| 5. Annotation Layer + Layout | v2.0 | 3/3 | Complete | 2026-12-04 |
| 6. Game Review Mode + Sharing | v2.0 | 6/6 | Complete | 2026-12-04 |
| 7. Lichess Opening Explorer | v3.0 | 6/6 | Complete | 2026-12-05 |
| 8. Interactive Eval Graph + Tooltips | v3.0 | 5/5 | Complete | 2026-12-06 (incl. GAP `8295a37`) |
| 9. Play-Mode Premoves | v3.0 | 5/5 | Complete | 2026-12-08 |
| 10. Theme Parity, A11y & Performance | v3.0 | 6/6 | Complete | 2026-12-10 |
| 11. Integration Testing & Docs | v3.0 | 4/4 | Complete | 2026-12-17 (D-10 smoke 19 PASS / 1 SKIP, `v3.0.0` tagged) |
