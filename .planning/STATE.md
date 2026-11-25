# Chess Analysis Web App Upgrade - Project State

## Current Phase
**Phase 0: Map & Spec** ✅ **COMPLETE**  
**Phase 1: Discuss** ✅ **COMPLETE** — CONTEXT.md locked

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

## Decisions Made
- Target repository: `D:\app\Chess App\chess engine` (main monorepo)
- Work follows phased plan: Map → Spec → Plan → Execute → Verify per phase
- Architecture invariants are non-negotiable (zero chess rules in web, White-perspective evals, design tokens, test suite green)
- Two parallel tracks: Track A (engine), Track B (interactivity)
- Inspiration: WintrChess, Lichess, Chess.com

## Blockers
- None currently

## Next Actions
1. ~~Complete Phase 0 Spec via `gsd-spec-phase`~~ ✅ DONE
2. ~~Run `gsd-discuss-phase 1` to plan Phase 1 implementation approach~~ ✅ DONE
3. Run `gsd-plan-phase 1` to create detailed PLAN.md
4. Execute Phase 1 via `gsd-execute-phase 1`

## Key Technical Context
- **Classification system**: Lichess win-percent loss model in `@chess/core/src/classification/`
- **Engine orchestration**: Pool + orchestrator in `@chess/engine/src/` with UCI protocol
- **Analysis streaming**: SSE endpoint in `@chess/server` with quick/deep passes
- **Frontend state**: Zustand store in `@chess/web/src/store/chessStore.ts`
- **Board rendering**: React + CSS container queries, responsive down to 360px
- **Test baseline**: core:174, engine:40, server:131, web-unit:79, web-e2e:149

## Open Questions (Resolved in Phase 1 SPEC)
- ~~Cloud engine provider selection~~ → Phase 2 (Cloud Engine Fallback)
- ~~ECO opening book source~~ → **Resolved**: Bundled Lichess `chess-openings` dataset (CC0) in `@chess/core`
- Annotation persistence: localStorage vs server-side vs URL-only? → Phase 5 (Annotation Layer)
- Review mode: separate route or modal overlay? → Phase 6 (Game Review Mode)