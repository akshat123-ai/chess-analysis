---
gsd_state_version: "1.0"
status: in_progress
last_updated: "2026-11-27T11:53:00.000Z"
state_head: 55f7288
progress:
  total_phases: 8
  completed_phases: 1
  total_plans: 8
  completed_plans: 4
  percent: 50
---

Total Phases: 2

# Chess Analysis Web App Upgrade - Project State

## Current Phase
**Phase 0: Map & Spec** ✅ **COMPLETE**  
**Phase 1: Discuss** ✅ **COMPLETE** — CONTEXT.md locked  
**Phase 1: Plan 01 (Multi-PV Core)** ✅ **COMPLETE** — Multi-PV end-to-end flow wired, all test suites green  
**Phase 1: Plan 02 (Persistent Cache)** ✅ **COMPLETE** — SQLite + IndexedDB backends, write-through, hydration, graceful shutdown  
**Phase 1: Plan 03 (ECO Opening Book)** ✅ **COMPLETE** — Lichess TSV → generated TS tree, lazy subpath export, getOpening/detectGameOpening with tie-break  
**Phase 1: Plan 04 (Request Deduplication)** ✅ **COMPLETE** — In-flight deduplication keyed by `${normFen}|${engineId}|${multipv}` with ref-counted AbortSignal; duplicate requests share single engine job  
**Phase 2: Plan 01 (Engine Profiles + Coach + COOP/COEP/CORP + pthread WASM)** ✅ **COMPLETE** — Profile presets, deterministic coach, security headers, WASM thread detection + fallback, env floor override + reset

## Completed Work
- [x] Codebase exploration: README.md, ARCHITECTURE.md, package.json, test-baseline.json
- [x] Package structure inspection: `@chess/core`, `@chess/engine`, `@chess/server`, `@chess/web`
- [x] Core classification logic examined: rules.ts, types.ts, classify.ts, accuracy.ts, winPercent.ts, config.ts
- [x] Engine package examined: pool.ts, orchestrator.ts, native.ts, uci.ts
- [x] Web app components examined: ChessBoard.tsx, MoveArrows.tsx, EvalBar.tsx, EvalGraph.tsx, chessStore.ts
- [x] Full parallel codebase mapping via 4 gsd-codebase-mapper agents
- [x] 7 codebase documents written to `.planning/codebase/`:
  - ARCHITECTURE.md (483 lines)
  - STRUCTURE.md (374 lines)
  - CONVENTIONS.md (495 lines)
  - TESTING.md (538 lines)
  - INTEGRATIONS.md
  - STACK.md
  - CONCERNS.md
- [x] **Phase 1 SPEC.md created and committed** (4 requirements, ambiguity 0.0825, 6 edges resolved, 10 prohibitions locked)
- [x] **Phase 1 CONTEXT.md created and committed** (implementation decisions for R1-R4 locked)
- [x] **Phase 1 Plan 01 executed** — 3 commits (9c00d11, 8bd6ea7, 696b41a):
  - Tracer: Multi-PV through types → native → pool → orchestrator → server SSE
  - Unit tests: native + orchestrator (6 + 3 new tests, engine: 40→51)
  - Integration test: analyze-position + analyze-game SSE with mocked pool (11 tests, server: 131→142)
- [x] **Phase 1 Plan 02 executed** — Persistent Cache (SQLite + IndexedDB):
  - Core: `PersistentCacheBackend` interface, `hydrate()`, write-through `set()`, hydration guard
  - Server: `SqlitePersistentCache` (node:sqlite, WAL, 5k write queue, batch ~100ms)
  - Web: `IndexedDBPersistentCache` + `NoopPersistentCache` fallback
  - Orchestrator: hydration guard before processing
  - Graceful shutdown: write-queue flush + `db.close()` on SIGINT/SIGTERM
  - Tests: 10 new persistent cache tests (core: 174→184)
  - Bundle budget: 541.63 KB / 595.79 KB (under budget)
- [x] **Phase 1 Plan 03 executed** — ECO Opening Book (commit 4f27f89):
  - Build script: `scripts/build-eco.ts` downloads Lichess a–e TSV, PGN→UCI, prefix trie (3865 openings, 8802 nodes, max depth 36)
  - Generated tree: `src/eco/eco.ts` (committed source, 42k+ lines)
  - Public API: `src/eco/index.ts` — `getOpening(fen)`, `detectGameOpening(moves)` with lazy tree + FEN map cache
  - Subpath export: `package.json` `"exports": { "./eco": "./dist/eco/index.js" }` (lazy-loaded)
  - Tests: 28 tests in `eco.test.ts` (all passing)
  - Core suite: 212 tests green, typecheck clean
- [x] **Phase 1 Plan 04 executed** — Request Deduplication:
  - `AnalysisOrchestrator` deduplicates in-flight requests keyed by `${normFen}|${engineId}|${multipv}`
  - Ref-counted `AbortSignal` — last unsubscriber cancels underlying engine job
  - 11 server Multi-PV cache behavior tests pass (`analysis-multipv.test.ts`)
  - All orchestrator deduplication tests pass
  - Build script: `scripts/build-eco.ts` downloads Lichess a–e TSV, PGN→UCI, prefix trie (3865 openings, 8802 nodes, max depth 36)
  - Generated tree: `src/eco/eco.ts` (committed source, 42k+ lines)
  - Public API: `src/eco/index.ts` — `getOpening(fen)`, `detectGameOpening(moves)` with lazy tree + FEN map cache
  - Subpath export: `package.json` `"exports": { "./eco": "./dist/eco/index.js" }` (lazy-loaded)
  - Tests: 28 tests in `eco.test.ts` (all passing)
  - Core suite: 212 tests green, typecheck clean
- [x] **Phase 2 Plan 01 executed** — Engine Profiles + Coach + COOP/COEP/CORP + pthread WASM (commits c2ef7c0, 55f7288):
  - EngineProfile types with 4 presets (Quick/Standard/Deep/Max) + localStorage persistence
  - Deterministic rule-based coach (blunder/inaccuracy/missed-book/tactical-motif) with 15 fixture tests
  - COOP: same-origin + COEP: credentialless headers in next.config.ts (5 tests)
  - CORP: cross-origin header on server API responses (6 tests)
  - pthread Stockfish detection + single-thread fallback + thread clamping to profile T (9 tests)
  - Server env floor (STOCKFISH_THREADS=1, STOCKFISH_HASH=16) with per-job override + reset (7 tests)
  - multipv=1 (Quick profile) handled gracefully in coach/classification
  - Bundle budget: 541.66 KB / 595.79 KB (under budget)
  - All tests pass: core 246, engine 64, server 155, web 92

## Decisions Made
- Target repository: `D:\app\Chess App\chess engine` (main monorepo)
- Work follows phased plan: Map → Spec → Plan → Execute → Verify per phase
- Architecture invariants are non-negotiable (zero chess rules in web, White-perspective evals, design tokens, test suite green)
- Two parallel tracks: Track A (engine), Track B (interactivity)
- Inspiration: WintrChess, Lichess, Chess.com
- **multipv?: number on AnalysisLimits clamped 1..5 default 1** (CONTEXT.md D-01)
- **Backward compat: response uses existing AnalysisResult.variations[] — no new fields**
- **UCI allowlist only: MultiPV, Hash, Threads, UCI_LimitStrength, UCI_Elo, Skill Level**
- **Explicit setoption MultiPV per job + reset after completion (correctness)**
- **Cache key includes multipv: `${normalizedFen}|${engineId}|${multipv}`**
- **Game jobs default multipv=2 for classification rules (Great move, eval disagreement)**
- **ECO source: Lichess `chess-openings` (CC0), build-time TSV → generated TS prefix tree**
- **ECO subpath export: `@chess/core/eco` lazy-loaded via `exports` → `dist/eco/index.js`**
- **ECO tie-break (D-03): fewer plies → first sorted ECO code**
- **exports resolution: core `package.json` `"exports"` must point at `dist` (not `src`) — server vitest breaks otherwise**
- **ECO laziness: `dist/eco/index.js` treePromise is acceptable — subpath is lazily imported by consumers**

## Blockers
- None currently

## Next Actions
1. ~~Complete Phase 0 Spec via `gsd-spec-phase`~~ ✅ DONE
2. ~~Run `gsd-discuss-phase 1` to plan Phase 1 implementation approach~~ ✅ DONE
3. ~~Run `gsd-plan-phase 1` to create detailed PLAN.md~~ ✅ DONE
4. ~~Execute Phase 1 Plan 01 via `gsd-execute-phase 1`~~ ✅ DONE
5. ~~Execute Phase 1 Plan 02: Persistent Cache (SQLite + IndexedDB)~~ ✅ DONE
6. ~~Execute Phase 1 Plan 03: ECO Opening Book~~ ✅ DONE
7. ~~Execute Phase 1 Plan 04: Request Deduplication~~ ✅ DONE
8. ~~Phase 1 CLOSEOUT: Commit all changes, update ROADMAP.md, run `/gsd-verify-work 1`~~ ✅ DONE
9. ~~Run `/gsd-discuss-phase 2` for "Engine Power + Interactive UI" scope~~ ✅ DONE — `02-CONTEXT.md` locked
10. ~~Run `gsd-plan-phase 2` to create detailed PLAN.md~~ ✅ DONE
11. ~~Execute Phase 2 Plan 01~~ ✅ DONE
12. Execute Phase 2 Plan 02

## Key Technical Context
- **Classification system**: Lichess win-percent loss model in `@chess/core/src/classification/`
- **Engine orchestration**: Pool + orchestrator in `@chess/engine/src/` with UCI protocol
- **Analysis streaming**: SSE endpoint in `@chess/server` with quick/deep passes
- **Frontend state**: Zustand store in `@chess/web/src/store/chessStore.ts`
- **Board rendering**: React + CSS container queries, responsive down to 360px
- **Test baseline**: core:174, engine:51, server:142, web-unit:79, web-e2e:149

## Open Questions (Resolved in Phase 1 SPEC)
- ~~Cloud engine provider selection~~ → Phase 3 (Cloud Engine Fallback)
- ~~ECO opening book source~~ → **Resolved**: Bundled Lichess `chess-openings` dataset (CC0) in `@chess/core`
- Annotation persistence: localStorage vs server-side vs URL-only? → Phase 5 (Annotation Layer)
- Review mode: separate route or modal overlay? → Phase 6 (Game Review Mode)

## Open Questions (Phase 2 — Engine Power + Interactive UI) ✅ **ALL RESOLVED (discuss-phase, 2026-11-26)**
- ~~Multi-PV selector UX~~ → MultiPV 1–5 selector in `EngineControls` **and** `LinesPanel`; wired into server request param
- ~~ECO badge placement~~ → live `ECO code — Opening name` badge in the game header, via lazy `@chess/core/eco` `detectGameOpening`
- ~~IndexedDB game-analysis schema~~ → separate `game-analysis` DB / `games` store keyed by PGN hash; cap 200 games / 50 MB / 30-day TTL; autosave on completion + annotation changes
- ~~Engine profile defaults~~ → `Quick/Standard/Deep/Max` in `@chess/core` (R5 updated as source of truth): Quick d12/mpv1/H16/T1, Standard d16/mpv2/H32/T2, Deep d20/mpv3/H64/T4, Max d24/mpv5/H128/T4; `localStorage`-persisted; Standard = analysis default
- ~~COOP/COEP~~ → `credentialless` COEP + `same-origin` COOP in `next.config.ts` (cross-origin `:3000→:3001` fetch/SSE stays unblocked); pthread Stockfish build + runtime `SharedArrayBuffer` detect, single-thread fallback; E2E-verified; `Cross-Origin-Resource-Policy: cross-origin` on server responses
- ~~On-board badges~~ → classification badge on the moved piece's **destination square** on `ChessBoard` (generalizes existing `classBadge`)
- ~~Right-click arrows~~ → persisted to the `game-analysis` store (theme-token colors); circles/PGN/URL deferred to Ph5/6
- ~~Retry Mistake~~ → snappy move-drill: `fenBefore` sandbox (no `GameTree` mutation); Solved = Best/Excellent/Good or ≤30cp/≤5win%; else snap-back + **Hint** (`bestMove.from`) + **Show Solution**; optional **Play out from here** → `PlayModeState` vs Stockfish
- ~~Coach explanations~~ → deterministic rule-based `coach.ts` in `@chess/core` (blunder/inaccuracy/missed-book/tactical-motif), surfaced in R7 tooltips, Summary, drill feedback
- ~~Web Audio~~ → synthesized (zero files, bundle-safe), **enabled by default** (user-gesture start), header Mute persisted in `localStorage`
- ~~Piece animations~~ → CSS transform slide, `prefers-reduced-motion` respected, <17 ms ply-step budget; layout unchanged (R9 stays Phase 5)

→ **`02-CONTEXT.md` locked — ready for `/gsd-plan-phase 2`**
