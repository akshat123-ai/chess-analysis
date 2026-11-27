# Chess Analysis Web App Upgrade - Requirements

## Scope
Upgrade the chess analysis web app and engine with two parallel tracks:
- **Track A**: More powerful engine capabilities
- **Track B**: Richer board/review interactivity

## Requirements

### Track A: Engine Capabilities

#### R1: Multi-PV Analysis Support ✅ **COMPLETE** (Phase 1 Plan 01)
- **Current**: Single PV (principal variation) returned from engine
- **Target**: Engine returns top N lines (configurable, default 3) with scores
- **Acceptance**: Analysis API returns `multipv: [{move, score, depth, mate?, pv[]}, ...]` for each position
- **Delivered**: End-to-end Multi-PV flow (types → native engine → pool → orchestrator → SSE), `multipv` clamped 1..5 default 1, `AnalysisResult.variations[]` populated with `multipv`, `depth`, `score`, `pv` per line. Backward compatible: `multipv=1` default identical to prior behavior.

#### R2: Persistent Analysis Cache
- **Current**: No caching - every analysis request hits Stockfish fresh
- **Target**: SQLite/IndexedDB cache keyed by FEN + depth + multipv; TTL configurable
- **Acceptance**: Repeat analysis of same position at same depth returns cached result < 50ms

#### R3: Cloud Engine Fallback
- **Current**: Only local Stockfish WASM
- **Target**: Optional remote engine endpoint (configurable URL + auth) for deeper analysis
- **Acceptance**: When local depth < target, automatically delegates to cloud; merges results seamlessly

#### R4: Opening Book Integration (ECO)
- **Current**: No opening classification
- **Target**: ECO codes + names from local SQLite DB; shows in move list and review
- **Acceptance**: First 15 moves classified with ECO code + variation name; works offline

#### R5: Configurable Engine Profiles ✅ **COMPLETE** (Phase 2 Plan 01)
- **Current**: Single UCI_LimitStrength for play mode
- **Target**: Named profiles (**Quick / Standard / Deep / Max**) with depth/multipv/Hash/Threads/movetime — single source of truth in `@chess/core`, persisted in `localStorage`
- **Acceptance**: Profile switchable via UI; persists per user; analysis defaults to **Standard** profile; profiles drive `depth`/`multipv` on server analysis requests and `Hash`/`Threads`/`movetime` on live WASM
- **Profile defaults (locked)**: Quick `depth 12 / MultiPV 1 / Hash 16 / Threads 1`; Standard `depth 16 / MultiPV 2 / Hash 32 / Threads 2`; Deep `depth 20 / MultiPV 3 / Hash 64 / Threads 4`; Max `depth 24 / MultiPV 5 / Hash 128 / Threads 4`
- **Note**: Supersedes original R5 time-control naming (bullet/blitz/rapid/classical/analysis); naming updated 2026-11-26 during Phase 2 discuss
- **Delivered**: EngineProfile types in `packages/core/src/profiles.ts` with clampProfile(); localStorage persistence via `chess.engineProfile` key; COOP/COEP headers enable pthread WASM; CORP cross-origin on server; server env floor (STOCKFISH_THREADS=1, STOCKFISH_HASH=16) with per-job override + reset; deterministic coach with 4 rule categories; all tests pass (core 246, engine 64, server 155, web 92)

### Track B: Board/Review Interactivity

#### R6: Interactive Eval Graph
- **Current**: Static SVG eval graph rendered once
- **Target**: Pan/zoom, hover tooltip with move + eval + classification, click to jump to move
- **Acceptance**: Graph responds to pointer events; tooltip shows White-perspective cp + win%; click navigates board

#### R7: Move Classification Tooltips
- **Current**: Classification badges only in move list
- **Target**: Hover any move in list or graph → tooltip with classification, eval delta, best move(s), refutation
- **Acceptance**: Tooltip appears < 100ms; shows human-readable explanation (e.g., "Inaccuracy: -45cp, best was Nf3")

#### R8: Arrow/Annotation Layer
- **Current**: MoveArrows component shows only last move arrows
- **Target**: Persistent drawing layer: arrows, circles, squares; saved with analysis; toggleable
- **Acceptance**: Draw with right-drag; colors configurable; persists in URL/share; exports to PGN comments

#### R9: Side-by-Side Board + Analysis
- **Current**: Single board, eval bar below, graph below that
- **Target**: Responsive split view: board left (70%), analysis panel right (30%) on desktop; tabs on mobile
- **Acceptance**: No vertical scroll at 1280px+; mobile stacks with tab bar; state syncs between views

#### R10: Game Review Mode
- **Current**: Analysis mode streams evals; no structured review
- **Target**: "Review" button → step-through with classification summary, key moments, blunder check
- **Acceptance**: Generates review summary: accuracy %, blunders/mistakes/inaccuracies count, critical moments list

### Cross-Cutting

#### R11: Shareable Analysis URLs
- **Current**: No sharing
- **Target**: URL encodes FEN + move list + annotations + engine params; compress via lz-string
- **Acceptance**: URL < 2000 chars for typical game; loads in < 2s on 3G

#### R12: Dark/Light Theme Parity
- **Current**: Basic theme support
- **Target**: All new components (graph, tooltips, drawing layer, review panel) fully themed
- **Acceptance**: Zero visual regressions in Playwright visual tests across both themes

## Non-Functional Requirements

#### NFR1: Performance Budgets
- Initial page load < 2s (desktop), < 3s (mobile 3G)
- Board interaction (move, flip, draw) < 16ms frame time
- Analysis streaming first frame < 500ms

#### NFR2: Accessibility
- WCAG 2.1 AA for all new interactive elements
- Keyboard navigation for graph, drawing tools, review mode
- Screen reader announcements for classification changes

#### NFR3: Browser Support
- Chrome 100+, Firefox 100+, Safari 15+, Edge 100+
- WASM fallback for older browsers (asm.js)

## Out of Scope (This Milestone)
- Multiplayer / real-time play
- Puzzle generation / training modes
- Mobile app (React Native)
- Endgame tablebase integration
- Custom engine development (Stockfish only)
- Tournament / club management features