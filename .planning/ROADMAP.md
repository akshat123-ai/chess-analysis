# Chess Analysis Web App Upgrade - Roadmap

## Milestone 1: Core Engine & Analysis Foundation (Phases 1-3)

### Phase 1: Multi-PV + Cache + Opening Book (Track A Core)
**Goal**: Enable rich multi-line engine analysis (configurable MultiPV 1..5) with persistent SQLite/IndexedDB caching and offline ECO opening classification, all while preserving 100% backward compatibility and the architecture invariant of zero chess logic in `@chess/web`.
**Requirements**: [R1, R2, R4]
**Depends on:** (none - first phase)
**Plans:** 4 plans

Plans:
- [x] 01-01-PLAN.md — Tracer: End-to-end Multi-PV analysis flow (API → types → pool → native engine → SSE response with variations[])
- [x] 01-02-PLAN.md — Persistent Cache: SQLite backend (server, node:sqlite + WAL + async queue 5k cap) + IndexedDB backend (web) with unified PersistentCacheBackend interface; AnalysisCache hydration on startup
- [x] 01-03-PLAN.md — ECO Opening Book: Build-time script (Lichess TSV → generated TS prefix tree), lazy-loaded subpath export @chess/core/eco, getOpening/detectGameOpening with tie-break (fewer plies → first sorted ECO code)
- [x] 01-04-PLAN.md — Request Deduplication: In AnalysisOrchestrator keyed by `${normFen}|${engineId}|${multipv}` with ref-counted AbortSignal; duplicate requests share single engine job, last caller cancel aborts job

### Phase 2: Engine Power + Interactive UI (Track A Advanced + Track B Core)
**Goal**: Wire Phase 1 Multi-PV/Cache/ECO into the web UI with engine profiles, interactive board annotations, and review features — no cloud auth required.
**Canonical Refs**: REQUIREMENTS.md R3, R5, R6, R7, R8, R9
**Description**:
- **Web Integration (Phase 1 → Web)**: Multi-PV (1..5) selector in EngineControls & LinesPanel; live ECO opening code/name badge in game header; IndexedDB game-analysis persistence (full analysis state saved/restored per game)
- **Engine Profiles**: Named profiles (Quick / Standard / Deep / Max) with configurable depth, MultiPV, Hash, Threads; persisted settings; profile selector in UI defaulting to "Standard" for analysis
- **Multi-threaded WASM**: Evaluate COOP/COEP headers for SharedArrayBuffer (multi-threaded Stockfish WASM) with single-thread fallback
- **Interactive Board & Review**: On-board classification badges on destination squares (best/mistake/blunder); right-click arrows & square highlights (persisted to IndexedDB); "Retry Mistake" drill mode (play from mistake position vs engine); deterministic tactical Coach explanations (rule-based, no LLM); Web Audio move/capture/check sounds + smooth piece animations (Framer Motion / CSS transitions)

**Plans:** 4 plans

Plans:
- [x] 02-01-PLAN.md — Tracer + Foundation: engine profiles in `@chess/core`, COOP/COEP + CORP headers, pthread WASM with single-thread fallback, server env-floor Threads/Hash override + reset, coach.ts core module (PLANNER NOTE 1: multipv=1 degradation check)
- [x] 02-02-PLAN.md — Web wiring: MultiPV 1–5 selector (EngineControls + LinesPanel), lazy ECO badge, IndexedDB game-analysis store (PLANNER NOTE 2: bundle budget ≤ 610,092)
- [x] 02-03-PLAN.md — Interactivity: right-click annotations persisted to IndexedDB, Web Audio synthesis (gesture-gated), CSS piece animations with prefers-reduced-motion
- [ ] 02-04-PLAN.md — Drill + integration: Retry Mistake drill mode, coach surfaces + on-board badges, Playwright full-flow E2E, bundle-budget gate

### Phase 3: Cloud Engine Fallback + Streaming UX (Track A Advanced)
**Goal**: Optional cloud engine delegation with auth/fallback + robust SSE streaming
**Canonical Refs**: REQUIREMENTS.md R1, R3, R5
**Description**:
- Cloud engine adapter with auth + fallback logic (local → cloud on depth/time budget)
- Named engine profiles persist cloud preferences
- SSE endpoint with heartbeat, progress events, graceful cancellation
- Client-side streaming state machine with retry/backoff
- Visual progress indicator during deep analysis

## Milestone 2: Interactive Review Experience (Phases 5-6; Phase 4 deferred)

### Phase 4: Interactive Eval Graph + Tooltips (Track B Core) — **DEFERRED**
**Goal**: Transform static eval graph into explorable analysis surface
**Canonical Refs**: REQUIREMENTS.md R6, R7
**Description**:
- Pan/zoom SVG/Canvas graph with pointer events
- Hover tooltips on graph points and move list entries
- Click-to-navigate from graph to board position
- White-perspective eval display with win% conversion
**Status**: Deferred to Milestone 3 — R6/R7 not yet delivered; CoachCard (Phase 6) provides classification tooltips on move list entries, but EvalGraph pan/zoom and graph-point tooltips remain static.

### Phase 5: Annotation Layer + Side-by-Side Layout (Track B Layout)
**Goal**: Persistent drawing tools and responsive split-view layout
**Canonical Refs**: REQUIREMENTS.md R8, R9
**Description**:
- Arrow/circle/square drawing layer with right-drag UX
- Annotations saved to analysis session, exportable to PGN
- Desktop: board 70% | analysis panel 30%; Mobile: tabbed views
- Zero vertical scroll at 1280px+; container-query responsive

**Plans:** 3/3 plans executed

Plans:
- [x] 05-01-PLAN.md — Core Foundation: pure tree-mutation helpers in @chess/core, PGN annotation serialization/round-trip, per-FEN annotation store with comment/NAG actions and tree-mutation undo
- [x] 05-02-PLAN.md — Annotation Rendering + Layout + Threat: per-FEN AnnotationLayer with filled-square shape, ChessBoard Shift gesture, red Show Threat arrow + legend toggle, layout.css inspector strip + mobile growth
- [x] 05-03-PLAN.md — MoveList Interaction + PGN Actions: context menu / kebab / inspector / NAG chips, PGN Copy/Download in MoveList toolbar and header overflow menu

### Phase 6: Game Review Mode + Sharing (Track B Polish)
**Goal**: Structured review workflow with shareable URLs
**Canonical Refs**: REQUIREMENTS.md R10, R11
**Description**:
- "Review" mode: step-through with classification summary, key moments
- Accuracy %, blunder/mistake/inaccuracy counts, critical moments list
- Compressed shareable URLs (lz-string) encoding full analysis state
- URL < 2000 chars; loads in < 2s on 3G
- Phase accuracy (Opening/Middlegame/Endgame) + Performance Elo (White/Black)

**Plans:** 6/6 plans executed — **COMPLETE** (18/18 must-haves verified, 06-VERIFICATION.md)

Plans:
- [x] 06-01-PLAN.md — Tracer: Core share.ts + reviewMode store slice + ReviewPanel + SummaryPanel entry + page.tsx tab (end-to-end happy path, commit a2c07ce)
- [x] 06-02-PLAN.md — Phase Accuracy + Performance Elo in @chess/core (calculatePhaseAccuracy, calculatePerformanceElo with tests, commits 2967869, 05eab58)
- [x] 06-03-PLAN.md — Share payload degradation ladder + validation (summary → ann → PGN-only, safe error handling, commits 4519d0c, 74a7086)
- [x] 06-04-PLAN.md — ReviewPanel full + CoachCard sub-component + layout.css zero-scroll rules
- [x] 06-05-PLAN.md — SummaryPanel + page.tsx integration (Start Game Review, Share Link ×3, phase accuracy/perf Elo display, MoveList keyboard guard; commits e0c8ba4, c63b098, f66c8ad)
- [x] 06-06-PLAN.md — E2E test suites (review mode, sharing) + bundle budget gate + full verification

## Milestone 3: Cross-Cutting Polish (Phases 7-8)

### Phase 7: Theme Parity + Accessibility + Performance
**Goal**: Full dark/light theme support, WCAG 2.1 AA, performance budgets met
**Canonical Refs**: REQUIREMENTS.md NFR1, NFR2, NFR3, R12
**Description**:
- Visual regression tests for all new components in both themes
- Keyboard navigation for graph, drawing tools, review mode
- Screen reader announcements for dynamic content
- Bundle size audit; frame time profiling; 3G throttle testing

### Phase 8: Integration Testing + Documentation + Release
**Goal**: End-to-end verification, docs, production readiness
**Canonical Refs**: All requirements
**Description**:
- Full Playwright E2E suite covering both tracks
- User-facing documentation (analysis guide, keyboard shortcuts)
- Performance benchmark report
- Release notes and migration guide

## Phase Dependencies
```
Phase 1 ──► Phase 2 ──► Phase 3
   │          │          │
   ▼          ▼          ▼
Phase 4 ◄────────────────┘
   │  (deferred)
   ▼
Phase 5 ──► Phase 6
   │
   ▼
Phase 7 ──► Phase 8
```

## Success Criteria Per Phase
Each phase must pass:
- `pnpm typecheck` (zero errors)
- `pnpm lint` (zero warnings)
- `pnpm test` (all packages green)
- Playwright E2E + visual inspection (desktop 1280px+/mobile 360px, dark/light themes)
