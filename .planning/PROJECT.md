# Chess Analysis Web App Upgrade

## Current Milestone: v3.0 Full Release ✅ SHIPPED 2026-12-17

**Goal:** Complete the interactive experience — explorable eval graph, play-mode premoves, Lichess opening explorer — and bring the whole app to full release polish: theme parity, WCAG 2.1 AA accessibility, performance budgets, full E2E coverage, and updated docs.

**Target features:**
- Interactive Eval Graph + Tooltips: pan/zoom SVG `EvalGraph`, hover tooltips (move SAN, eval, win%, classification/coach summary), click-to-navigate to board position
- Play-Mode Premoves: single/queued premoves on `ChessBoard`/`PlayPanel` with visual highlight, cancelable (right-click/Escape), executed on Stockfish reply via `@chess/core`
- Lichess Opening Explorer / Masters stats: panel proxied through `@chess/server` (reusing `importers/fetcher.ts` SSRF + byte-cap + 429 protections), graceful offline fallback
- Theme parity (dark/light) across all v2.0 + v3.0 components; WCAG 2.1 AA axe + keyboard pass; <17 ms ply-step render budget; <610,092 B initial bundle budget
- Full integration testing (root typecheck/lint/test + `check-test-counts.mjs` + Playwright E2E) and updated `README.md`, `ARCHITECTURE.md`, `PROGRESS.md`

**Status:** ✅ **ALL COMPLETE** — v3.0.0 tagged on `master` (2026-12-17)

---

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
- ✓ R6 Interactive Eval Graph — pan/zoom on SVG `EvalGraph`, graph-point tooltips (v3.0)
- ✓ R7 Move Classification Tooltips on graph points — richer hover tooltip: SAN, eval, win%, classification/coach summary (v3.0)
- ✓ R8 Arrow/Annotation Layer (right-drag arrows, per-FEN store, PGN export round-trip, Show Threat) — v2.0
- ✓ R9 Side-by-Side Board + Analysis (70/30 desktop split, mobile tabs, zero vertical scroll 1280px+, 4-viewport E2E) — v2.0
- ✓ R10 Game Review Mode (CoachCard, critical-moment jumps m/]/Shift+M/[, auto-play 1x/1.5x/2x with auto-pause, phase accuracy + Performance Elo; 19 E2E scenarios) — v2.0
- ✓ R11 Shareable Analysis URLs (`#s=` lz-string payload with degradation ladder summary→annotations→PGN-only→TOO_LONG+.pgn fallback, < 2000 chars, 3 entry points, 9 E2E scenarios) — v2.0
- ✓ R12 Dark/Light Theme Parity across all v2.0 + v3.0 components (v3.0)
- ✓ P13 Play-Mode Premoves — single premove with highlight, cancelable, executed on Stockfish reply (v3.0)
- ✓ P14 Lichess Opening Explorer — server-proxied explorer/Masters stats with offline fallback (v3.0)
- ✓ NFR1 Performance Budgets (first-load JS 542.75 KB < 610,092 B budget; ply-step < 17 ms; lz-string + ECO book verified out of first-load chunks) — v2.0/v3.0
- ✓ NFR2 Accessibility WCAG 2.1 AA — axe + full keyboard navigation pass (v3.0)
- ✓ NFR3 Browser Support matrix + full integration testing + docs (v3.0)
- ✓ DOC-01 README.md updated for v3.0 features (v3.0)
- ✓ DOC-02 ARCHITECTURE.md updated for v3.0 features (v3.0)
- ✓ DOC-03 PROGRESS.md updated for v2.0 + v3.0 (v3.0)

### Out of Scope

- R3 Cloud Engine Fallback — external auth + cloud engine delegation explicitly excluded from v3.0; local Stockfish WASM is the core value
- Multiplayer / real-time play
- Puzzle generation / training modes
- Mobile app (React Native)
- Endgame tablebase integration
- Custom engine development (Stockfish only)
- Tournament / club management features

## Context

Shipped Milestone 2 (v2.0): ~62,000 LOC TypeScript across 168 commits (2026-09-29 → 2026-12-04).
Test posture at close: 605 unit tests green (core/engine/server/web), 35 Phase 6 E2E green (21 review-mode + 9 sharing + zero-scroll), `pnpm typecheck` and `pnpm lint` clean across all 4 packages.

Shipped Milestone 3 (v3.0): ~160 commits (2026-12-04 → 2026-12-17), 5 phases (7-11), 26 plans.
Test posture at close: 1306 total tests green (core 336, engine 64, server 198, web-unit 418, web-e2e 290), `pnpm typecheck`/`pnpm lint` clean, bundle 542.75 KB < 610,092 B budget, ply-step < 17 ms.
Known debt: 6 pre-existing E2E specs in `e2e/` fail with connection/port issues (Phase 6 specs, analysis spec, import spec, ux-play spec) — unrelated to v3.0 features; Phase 2 Plan 04 (drill integration E2E) never executed as a plan — drill functionality shipped via Phase 6 CoachCard; Phases 1-2 predate the verification gate (no VERIFICATION.md); Phase 5 verification superseded by Phase 6's passed report.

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
| R3 Cloud Engine Fallback moved to Out of Scope by user decision | Local Stockfish WASM is the core value | ✓ Good |
| Reused SafeFetcher for explorer proxy (serial queue, byte cap, SSRF, 429 backoff) | Avoid duplicating fetcher logic | ✓ Good |
| Separate `explorer_cache` table with 7-day TTL | Independent cache lifecycle from analysis | ✓ Good |
| Explorer tab in `MORE_TABS` not `PRIMARY_TABS` | Keeps primary tab bar at 444px width | ✓ Good |
| Panel fetches only when active (`isActive` prop) | No background API calls | ✓ Good |
| 350ms debounce + AbortController on position changes | Prevents request storm (P14-06) | ✓ Good |
| Local ECO fallback via dynamic import `@chess/core/eco` | Keeps 2.3MB eco tree out of first-load bundle | ✓ Good |
| Live transform in refs (scaleRef/translateXRef); React state on gesture end | NFR1-03: 0 React commits mid-gesture | ✓ Good |
| Pinch zoom via ref-driven applyTransform/commitTransform | No React re-render per pointer move | ✓ Good |
| Class name to token suffix: "Missed Win" → "missed-win" | Consistent token naming | ✓ Good |
| Violet premove tokens in all 3 theme blocks | Distinct from amber/yellow last-move/selection | ✓ Good |
| Axe-core contrast parsing with alpha compositing | Proper WCAG AA for rgba tokens | ✓ Good |
| Central polite announcer + assertive game-result queue | Dynamic content announced via ARIA | ✓ Good |
| Test baseline raised to actual passing counts (D-08) | Guard re-verified against real counts | ✓ Good |
| Blocking human smoke gate (D-10) for 3 key flows | Release gate before v3.0.0 tag | ✓ Good |

## Tech Stack

TypeScript, React 18, Zustand, Vite, Express, Stockfish WASM (pthread + single-thread fallback), node:sqlite, IndexedDB, lz-string, Vitest, Playwright, pnpm workspaces

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---

*Last updated: 2026-12-17 — v3.0 Full Release shipped, v3.0.0 tagged on master*