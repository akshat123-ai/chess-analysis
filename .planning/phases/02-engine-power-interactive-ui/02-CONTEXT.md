# Phase 2: Engine Power + Interactive UI (Track A Advanced + Track B Core) — Implementation Context

**Created:** 2026-11-26
**Phase:** 02
**Status:** Decisions locked — ready for planning

---

## Overview

This document captures the implementation decisions ("how") for Phase 2, derived from discuss-phase. Downstream agents (researcher, planner, executor) will use this to understand what is decided vs. what still needs exploration.

**SPEC.md** locks *what* and *why* (requirements, boundaries, acceptance criteria).
**CONTEXT.md** locks *how* (architecture, patterns, integration points).

Phase 2 wires Phase 1's Multi-PV/Cache/ECO into `@chess/web`, adds engine profiles + multi-threaded WASM evaluation, and delivers interactive board annotations, a Retry-Mistake drill mode, rule-based coach, and audio/motion polish. **No cloud auth in this phase** (deferred to Phase 3).

---

## Decision Summary

| # | Area | Decision |
|---|------|----------|
| 1 | **Engine Profiles** | `Quick / Standard / Deep / Max` named profiles defined in `@chess/core`, persisted in `localStorage`; drive `depth`/`multipv` on server requests and `Hash`/`Threads`/`movetime` on WASM. Analysis defaults to **Standard** |
| 2 | **Multi-threaded WASM** | COOP/COEP headers in `next.config.ts` (`credentialless` COEP + `same-origin` COOP) so cross-origin `:3000 → :3001` fetch/SSE keeps working; ship pthread Stockfish build alongside single-thread; runtime `SharedArrayBuffer` feature-detect with graceful fallback. Verified in Playwright E2E |
| 3 | **Multi-PV + ECO web wiring** | MultiPV (1–5) selector in `EngineControls` **and** `LinesPanel`; request param wired to server API. ECO opening badge in the game header via lazy `@chess/core/eco` `detectGameOpening(currentPath)` |
| 4 | **IndexedDB game-analysis** | Separate `game-analysis` store keyed by PGN hash (cap: 200 games / 50 MB / 30-day TTL); autosave on analysis completion + annotation changes; hydrate on game load. Distinct from the Phase 1 engine-result cache store |
| 5 | **Annotation scope (Ph2 vs Ph5)** | Phase 2 = right-click arrows + square highlights, theme-token colors, persisted to `game-analysis` store. Circles / PGN export / URL sharing stay in Phases 5/6 |
| 6 | **Retry Mistake drill** | Snappy move-drill: load `fenBefore`, user plays the blundering side without mutating `GameTree`. Solved = Best/Excellent/Good or within ≤30cp / ≤5 win% of best. Worse = "Try again" + snap back + **Hint** (highlight `bestMove.from`) + **Show Solution**. Optional **"Play out from here"** hands off to `PlayModeState` vs Stockfish |
| 7 | **Coach + on-board badges** | Deterministic rule-based `coach.ts` in `@chess/core` (zero chess logic in web); surfaced in R7 tooltips, SummaryPanel, and Retry feedback. Classification badge rendered on the moved piece's **destination square** on `ChessBoard` |
| 8 | **Audio & motion** | Synthesized Web Audio (zero audio files, bundle-safe) **enabled by default** (plays on user gesture, 1-click header Mute persisted in `localStorage`). CSS transform slide animations, `prefers-reduced-motion` respected, <17 ms ply-step render budget honored. No Framer Motion. Layout unchanged (R9 70/30 stays Phase 5) |

---

## Item 1: Engine Profiles — Quick / Standard / Deep / Max

### Profile Set & Naming

**Locked naming (user decision, overrides R5's original time-control names):**
`Quick / Standard / Deep / Max` — analysis presets, not time controls.
`REQUIREMENTS.md` R5 has been updated accordingly (single source of truth).

### Type Definition (in `@chess/core` — settings, not chess rules; invariant-safe)

```typescript
// packages/core/src/profiles.ts
export interface EngineProfile {
  id: 'quick' | 'standard' | 'deep' | 'max';
  name: string;
  depth: number;        // server analysis depth target
  multipv: number;      // 1..5
  hashMb: number;       // UCI Hash
  threads: number;      // UCI Threads
  movetimeMs: number;   // live-play / drill movetime
}

export const ENGINE_PROFILES: Record<EngineProfile['id'], EngineProfile> = {
  quick:    { id: 'quick',    name: 'Quick',    depth: 12, multipv: 1, hashMb: 16,  threads: 1, movetimeMs: 100 },
  standard: { id: 'standard', name: 'Standard', depth: 16, multipv: 2, hashMb: 32,  threads: 2, movetimeMs: 250 },
  deep:     { id: 'deep',     name: 'Deep',     depth: 20, multipv: 3, hashMb: 64,  threads: 4, movetimeMs: 500 },
  max:      { id: 'max',      name: 'Max',      depth: 24, multipv: 5, hashMb: 128, threads: 4, movetimeMs: 1000 },
};

export const DEFAULT_ANALYSIS_PROFILE: EngineProfile['id'] = 'standard';
```

### Wiring

- **Web → server analysis:** profile contributes `depth` + `multipv` into the analysis request (alongside the manual MultiPV selector; selector overrides profile value).
- **Web → live WASM (`WasmStockfishEngine`):** `Hash`, `Threads` (clamped to the build's thread cap), `movetime` (play mode / drill).
- **Persistence:** `localStorage` key `chess.engineProfile` (`EngineProfile['id]` or custom overrides). Custom values editable within clamped ranges.
- **Defaults:** analysis mode → `standard`; play/drill mode → active profile's `movetimeMs`/strength.
- **Server env interplay:** server env defaults (`STOCKFISH_THREADS=1`, `STOCKFISH_HASH=16`) remain the floor; per-job `setoption` from the profile overrides per job, reset after (mirrors Phase 1 MultiPV reset discipline — correctness invariant).

---

## Item 2: Multi-threaded WASM & COOP/COEP

### Header Strategy

Cross-origin is the key constraint: `apps/web` on `:3000` fetches/SSE-subscribes to `apps/server` on `:3001`. `require-corp` COEP would block those responses unless the server sets `Cross-Origin-Resource-Policy` on every response — brittle for SSE streams.

**Locked:**
- `next.config.ts` headers on the web app:
  - `Cross-Origin-Opener-Policy: same-origin`
  - `Cross-Origin-Embedder-Policy: credentialless` ← `credentialless` does **not** require CORP on cross-origin responses, so `:3001` fetch + SSE keep working without server changes
- Belt-and-suspenders: `apps/server` sends `Cross-Origin-Resource-Policy: cross-origin` on API responses (harmless, future-proofs a move to `require-corp`)

### Build & Fallback

- Ship a **pthread-enabled Stockfish WASM build** alongside the existing single-thread `stockfish.wasm`/`/stockfish.js` worker.
- Runtime detection: `typeof SharedArrayBuffer !== 'undefined'` (plus `Cross-Origin-Isolated` check when available) → use pthread build; else fall back to the existing single-thread build with `Threads=1` clamped.
- Profile `threads` clamped to the active build's max.
- **Verification:** Playwright E2E asserts (a) `:3001` analysis + SSE complete under the new headers, (b) `SharedArrayBuffer`-enabled vs disabled scenarios (e.g., via context option stripping headers) both pass.

---

## Item 3: Multi-PV & ECO Web Wiring

### MultiPV Selector

- `EngineControls`: MultiPV 1–5 selector (segmented buttons or stepper, design tokens).
- `LinesPanel`: mirror selector chip so the user can adjust line count where results are visible.
- Web analysis requests **currently don't send `multipv`** — wire it into the request body (server schema already caps at 5; clamp UI to 1–5).
- `LinesPanel` already renders `variations[]` (MultiPV-2 fixtures) — no result-side changes needed.

### ECO Badge

- Game header: live badge `ECO code — Opening name` (e.g., `C41 — Philidor Defense`).
- Computed from the current path via `detectGameOpening(moves)` from lazy `import('@chess/core/eco')` (subpath export — bundle-safe, verified pattern from Phase 1).
- Recompute on path change; badge hidden when no match or game has moved past opening depth.

---

## Item 4: IndexedDB `game-analysis` Store

- **New store**, separate from the Phase 1 `chess-analysis-cache` (engine-result) DB:
  ```typescript
  // dbName: 'chess-game-analysis', store: 'games'
  interface GameAnalysisRecord {
    key: string;                    // SHA-1/xxHash of normalized PGN
    pgn: string;
    analysis?: { results: AnalysisResult[]; classifications: MoveClassification[] };
    annotations: { arrows: Arrow[]; highlights: Square[] };
    savedAt: number;
  }
  ```
- **Caps:** 200 games / 50 MB / 30-day TTL (same eviction envelope as Phase 1 cache store: oldest-first on `QuotaExceededError`).
- **Autosave:** on analysis completion and on any annotation change (debounced ~1s).
- **Hydrate** on game load when PGN hash matches.
- Native IndexedDB wrapper, no external deps (Phase 1 `cache-backend-web.ts` pattern).

---

## Item 5: Annotations — Phase 2 Scope Boundary

- **In Phase 2:** right-click drawn arrows + square highlights (color fixed to design-token set), persisted to the `game-analysis` store (Item 4).
- **Deferred to Phase 5/6:** circles/squares shapes, PGN-comment export, URL-encoded share persistence.
- Reuse `MoveArrows.tsx` overlay infra and `BoardEditor` (which exists today).

---

## Item 6: Retry Mistake — Move-Drill Mode

- Entry: per misclassified move in the classification flow (reuses `mistakePlies` nav logic from `AnalysisPanel`).
- Mechanics: load `fenBefore` (position *before* the mistake) into a **drill sandbox** — user plays the blundering side; **`GameTree` is not mutated** (sandbox overlay on `ChessBoard`).
- Judgment (deterministic, from the position's existing classification data — no new engine work):
  - User's move ∈ {Best, Excellent, Good} **or** within **≤30cp / ≤5 win%** of best line → **"Solved!"**
  - Worse → **"Try again"** + snap pieces back to `fenBefore`, offering:
    - **Hint** — highlight `bestMove`'s `from` square
    - **Show Solution** — animate/step the best move
  - Optional **"Play out from here"** — hand off to `PlayModeState` (existing strength/movetime infra) against Stockfish from that position.
- Exit returns to analysis at the same ply.

---

## Item 7: Coach Explanations + On-Board Badges

### `coach.ts` in `@chess/core` (invariant: zero chess rules in `@chess/web`)

- Categories (deterministic, rule-based, no LLM):
  - **Blunder** — large eval swing / missed capture with refutation (from `classification[]` `cpLoss`/flags)
  - **Inaccuracy** — eval drop vs best line
  - **Missed book move** — ECO entry exists and played move deviates
  - **Tactical motif** — simple pattern checks (fork/pin/skew detection on the critical position)
- Output: structured, human-readable text per move, unit-tested.
- Surfaces: R7 hover tooltips, SummaryPanel, Retry-Mistake feedback (Item 6).

### On-board classification badge

- Rendered on the **moved piece's destination square** on `ChessBoard` (extends the existing `classBadge`/`CLASS_SYMBOLS` rendering — today only for the current classification; generalize to per-selected-movelinear destination).

---

## Item 8: Audio & Motion

- **Web Audio synthesized** — oscillator/noise envelopes for move / capture / check (+ blunder buzz in drill). **Zero audio files** (bundle-safe, NFR1).
- **Enabled by default**; first playback gated on a user gesture (autoplay policy); 1-click **Mute** toggle in the header, persisted in `localStorage`.
- **Piece animation:** CSS transform-based slide (from → destination), no Framer Motion. Respects `prefers-reduced-motion` (disables slides) and the **<17 ms ply-step render budget**.
- **Layout:** unchanged this phase — R9's 70/30 split remains Phase 5's. New components must be layout-agnostic.

---

## Cross-Cutting Concerns

### Invariants (from Phase 1, still binding)

- Zero chess rules in `@chess/web` (profiles, coach, ECO, drill judgment data all live in `@chess/core`).
- White-perspective evals everywhere.
- Design tokens only; no new visual language.
- Test suites stay green: core 212, engine 55, server 142(+1 skipped), web-unit 79, web-e2e 133–149 (2 known pre-existing flaky: board-perf timing budget, import "Job cancelled" mock).
- Bundle budget: 595.79 KB cap — lazy ECO, no audio files, no Framer Motion, no IndexedDB deps.

### Testing Strategy

- **Unit:** profiles (clamping, persistence), coach rules (deterministic fixtures), drill judgment (cp/win% thresholds), game-analysis store (caps, eviction).
- **Integration:** multi-thread vs single-thread WASM selection; COOP/COEP header effects on cross-origin fetch/SSE.
- **E2E:** Playwright — analysis under new headers; drill-mode happy/try-again/hint/solution paths; annotation persistence across reload; MultiPV selector end-to-end.

### Files to Create / Modify (Preview for Planner)

**New:**
- `packages/core/src/profiles.ts` — profile types, constants, clamps
- `packages/core/src/coach.ts` — rule-based coach module + tests
- `apps/web/src/features/drill/` — Retry-Mistake drill sandbox (board overlay, judgment UI)
- `apps/web/src/features/annotations/` — right-click arrows/highlights + `game-analysis` store
- `apps/web/src/features/audio/` — Web Audio synth + mute toggle
- `apps/web/src/features/opening/` — ECO header badge (lazy `@chess/core/eco`)
- `apps/web/src/features/profiles/` — profile selector UI + `localStorage` persistence
- `apps/server` — CORP header on API responses

**Modified:**
- `packages/core/src/index.ts` — export profiles/coach (NOT eco)
- `apps/web/next.config.ts` — COOP/COEP headers
- `apps/web` `EngineControls`, `LinesPanel`, `ChessBoard`, `AnalysisPanel`, `SummaryPanel`, `MoveList` — selectors, badge, drill entry, coach surfaces
- `packages/engine/src/wasm.ts` — pthread build selection + `Threads` clamp + COI detection
- `apps/web` piece-move animation (CSS transforms, `prefers-reduced-motion`)
- `.planning/REQUIREMENTS.md` R5 — already updated to Quick/Standard/Deep/Max

---

## Deferred / Out of Scope

- Cloud engine adapter + auth + fallback → **Phase 3** (renamed "Cloud Engine Fallback + Streaming UX")
- R9 70/30 side-by-side layout → **Phase 5**
- Circles/squares, PGN export, URL sharing of annotations → **Phases 5/6**
- SSE hardening (heartbeat/progress/retry state machine) → **Phase 3**

---

## Next Steps

1. **`/gsd-plan-phase 2`** — detailed PLANs with wave parallelization
2. **`/gsd-execute-phase 2`**
3. **`/gsd-verify-work 2`**

---

*CONTEXT.md locked — downstream agents can proceed without further user clarification.*
