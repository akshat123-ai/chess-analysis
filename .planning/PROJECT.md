# Chess Analysis Web App Upgrade

## What This Is

A local-first chess analysis platform: Stockfish WASM engine with Multi-PV lines, Lichess-grade move classification, persistent analysis caching, ECO opening detection, an annotation drawing layer, a zero-scroll side-by-side layout, and a structured Game Review Mode with compressed shareable analysis URLs.

## Core Value

Lichess-quality game review — accuracy %, phase accuracy, Performance Elo, critical-moment coaching — running fully in the browser with no cloud dependency.

## Repository Structure

Monorepo using pnpm workspaces with 4 packages:
- `@chess/core` - Chess rules, classification, evaluation, ECO book, share codec (zero UI logic)
- `@chess/engine` - Stockfish UCI wrapper, engine pool, orchestration
- `@chess/server` - Express API, SSE streaming, SQLite cache, auth
- `@chess/web` - React + Zustand frontend (zero chess logic)

## Architecture Invariants (MUST PRESERVE)
1. **Zero chess rules in `@chess/web`** - All chess logic lives in `@chess/core`
2. **Single-source White-perspective evaluations** - Conversion at engine adapter boundary only
3. **Design tokens & perf budgets preserved** - CSS container queries for board sizing, zero vertical page scroll
4. **Test suite stays green** - `pnpm typecheck`, `pnpm lint`, `pnpm test`, Playwright E2E + visual inspection

## Requirements

### Validated

- ✓ R1 Multi-PV Analysis Support (1..5 lines via SSE `variations[]`) — v2.0
- ✓ R2 Persistent Analysis Cache (server SQLite WAL + web IndexedDB, unified backend interface) — v2.0
- ✓ R4 ECO Opening Book (Lichess TSV → generated prefix tree, lazy `@chess/core/eco`, tie-break by fewer plies) — v2.0
- ✓ R5 Configurable Engine Profiles (Quick/Standard/Deep/Max, `@chess/core` single source, localStorage) — v2.0
- ✓ R8 Arrow/Annotation Layer (right-drag arrows, per-FEN store, PGN export round-trip, Show Threat) — v2.0
- ✓ R9 Side-by-Side Board + Analysis (70/30 desktop split, mobile tabs, zero vertical scroll 1280px+, 4-viewport E2E) — v2.0
- ✓ R10 Game Review Mode (CoachCard, critical-moment jumps m/]/Shift+M/[, auto-play 1x/1.5x/2x with auto-pause, phase accuracy + Performance Elo; 19 E2E scenarios) — v2.0
- ✓ R11 Shareable Analysis URLs (`#s=` lz-string payload with degradation ladder summary→annotations→PGN-only→TOO_LONG+.pgn fallback, < 2000 chars, 3 entry points, 9 E2E scenarios) — v2.0
- ✓ NFR1 Performance Budgets (first-load JS 443 KB < 610,092 B budget; lz-string + ECO book verified out of first-load chunks) — v2.0

### Active

- [ ] R3 Cloud Engine Fallback (Phase 3, never started)
- [ ] R6 Interactive Eval Graph — pan/zoom + graph-point tooltips (Phase 4, deferred from Milestone 2)
- [ ] R7 Move Classification Tooltips on graph points (move-list coverage shipped via CoachCard; graph tooltips pending with R6)
- [ ] R12 Dark/Light Theme Parity (Phase 7)
- [ ] NFR2 Accessibility WCAG 2.1 AA (Phase 7)
- [ ] NFR3 Browser Support matrix (Phase 8)

### Out of Scope

- Multiplayer / real-time play
- Puzzle generation / training modes
- Mobile app (React Native)
- Endgame tablebase integration
- Custom engine development (Stockfish only)
- Tournament / club management features

## Context

Shipped Milestone 2 (v2.0): ~62,000 LOC TypeScript across 168 commits (2026-09-29 → 2026-12-04).
Test posture at close: 605 unit tests green (core/engine/server/web), 35 Phase 6 E2E green (21 review-mode + 9 sharing + zero-scroll), `pnpm typecheck` and `pnpm lint` clean across all 4 packages.
Known debt: 6 legacy E2E specs fail with port-3001 engine-server EADDRINUSE flakes (pre-existing, documented non-regression); Phase 2 Plan 04 (drill integration E2E) never executed as a plan — drill functionality shipped via Phase 6 CoachCard; Phases 1-2 lack formal VERIFICATION.md (delivered before the verification gate existed); Phase 5 verification superseded by Phase 6's passed report covering the same source files.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| MultiPV clamped 1..5, `multipv=1` backward-compatible default | Preserve pre-existing single-PV behavior | ✓ Good |
| SQLite (node:sqlite + WAL, async 5k queue) server-side; IndexedDB client-side; unified `PersistentCacheBackend` | One interface, two storage engines | ✓ Good |
| ECO book as generated TS prefix tree, lazy subpath export | Offline, bundle-safe (kept out of first-load) | ✓ Good |
| Engine profiles single source of truth in `@chess/core`, persisted `localStorage` | Server + WASM + UI share one clamp/validation path | ✓ Good |
| COOP/COEP headers for pthread WASM with single-thread fallback | Multi-threaded Stockfish where available, graceful degradation | ✓ Good |
| Phase accuracy boundaries: opening = ply ≤ 15 OR pieceCount > 32; endgame = pieceCount ≤ 16 (D-11) | Matches Lichess-style phase split | ✓ Good |
| Performance Elo: `1500 + (acc-50)*20 - ACPL*2 ± (oppAcc-50)*5`, clamped [100, 3000] (D-12) | Lichess-style estimate, cheap to compute | ✓ Good |
| Share degradation ladder summary→annotations→PGN-only→TOO_LONG, URL < 2000 chars | Graceful degradation instead of failure | ✓ Good |
| lz-string lazy-loaded behind dynamic import | Protects first-load bundle budget | ✓ Good |
| Zero-scroll height-first layout with container queries; height budgets per breakpoint | R9 acceptance: no vertical scroll at 1280px+ | ✓ Good |
| Per-FEN annotation store with tree-mutation undo + PGN round-trip | Annotations survive selection changes and export | ✓ Good |
| Parallel plan execution on shared worktrees: never `git reset HEAD~1`; orphaned commits re-landed preserving RED→GREEN ancestry | Wave executors share one branch | ⚠️ Revisit (process, not code) |
| PGN-menu toasts use dedicated testids `pgn-share-toast`/`pgn-share-toast-action`; TOO_LONG toast persists until action | Matches SummaryPanel contract, E2E-testable | ✓ Good |

## Tech Stack

TypeScript, React 18, Zustand, Vite, Express, Stockfish WASM (pthread + single-thread fallback), node:sqlite, IndexedDB, lz-string, Vitest, Playwright, pnpm workspaces

---
*Last updated: 2026-12-04 after v2.0 milestone*
