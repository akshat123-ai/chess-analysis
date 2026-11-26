# Phase 2 Validation Strategy (Nyquist)

**Generated:** 2026-11-26
**Phase:** 02
**Slug:** engine-power-interactive-ui

---

## Overview

This validation strategy maps each Phase 2 requirement to automated verification that will run during and after implementation. The goal is to achieve ≥2× Nyquist sampling — verifying at least twice as frequently as the rate at which regressions could be introduced.

---

## Nyquist Dimensions

### Dimension 1: Functional Correctness (R5 — Engine Profiles + Multi-threaded WASM)

| Check | Description | Automated Command | Frequency |
|-------|-------------|-------------------|-----------|
| Profile selector renders | `EngineControls` shows Quick/Standard/Deep/Max, selection persists in `localStorage` | `pnpm --filter @chess/web test:unit --run -t "EngineControls"` | Per task commit |
| Profile drives WASM config | Active profile's `hash`/`threads`/`movetime` applied to `WasmStockfishEngine` | `pnpm --filter @chess/engine test:unit --run -t "WasmStockfishEngine"` | Per task commit |
| Multi-threaded WASM loads | Pthread worker initializes with `SharedArrayBuffer` when COOP/COEP present; falls back single-thread otherwise | `pnpm --filter @chess/web test:unit --run -t "multi-thread"` | Per task commit |
| COOP/COEP headers served | Next.js responds with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless` | `pnpm --filter @chess/web test:e2e --run -t "headers"` | Per wave merge |
| SSE works under COEP | Cross-origin `EventSource` to `:3001` connects and streams analysis events | `pnpm --filter @chess/server test:unit --run -t "SSE"` | Per wave merge |

**Nyquist criterion:** Each profile/WASM/COEP integration point tested at commit + wave + phase gate.

---

### Dimension 2: Multi-PV & ECO Web Wiring (R6)

| Check | Description | Automated Command | Frequency |
|-------|-------------|-------------------|-----------|
| MultiPV selector → server | UI MultiPV (1–5) value sent in analysis request body; server `variations[]` length matches | `pnpm --filter @chess/server test:unit --run -t "multipv"` | Per task commit |
| LinesPanel reflects MultiPV | `LinesPanel` renders `variations.length` lines, updates when selector changes | `pnpm --filter @chess/web test:unit --run -t "LinesPanel"` | Per task commit |
| ECO badge lazy-loads | `import('@chess/core/eco')` only when game header renders; bundle size unchanged | `pnpm --filter @chess/web test:unit --run -t "ECO"` + `pnpm --filter @chess/web test:bundle-budget` | Per task commit |
| ECO badge accuracy | Known positions (C41, C52, B90) return correct `code` + `name` | `pnpm --filter @chess/core test --run -t "ECO"` | Per task commit |

**Nyquist criterion:** ECO lazy-load + bundle budget verified at every commit touching the import path.

---

### Dimension 3: IndexedDB Game-Analysis Store (R7)

| Check | Description | Automated Command | Frequency |
|-------|-------------|-------------------|-----------|
| Store init/upgrade | `chess-game-analysis` DB + `analyses` store created with correct schema | `pnpm --filter @chess/core test --run -t "IndexedDBGameAnalysisStore"` | Per task commit |
| Write/read round-trip | Game analysis object (FEN tree, classifications, annotations) persists and hydrates | `pnpm --filter @chess/core test --run -t "GameAnalysisStore"` | Per task commit |
| Capacity eviction | >200 games or >50 MB or >30d TTL → LRU eviction fires, no crash | `pnpm --filter @chess/core test --run -t "GameAnalysisStore eviction"` | Per wave merge |
| Private browsing fallback | `QuotaExceededError` / no `indexedDB` → noop implementation, UI functional | `pnpm --filter @chess/core test --run -t "noop fallback"` | Per wave merge |

**Nyquist criterion:** Follows Phase 1 `cache-backend-web.ts` test pattern exactly.

---

### Dimension 4: Interactive Drills & Coach (R8)

| Check | Description | Automated Command | Frequency |
|-------|-------------|-------------------|-----------|
| Drill entry from classification | "Retry Mistake" button appears on misclassified moves; loads `fenBefore` | `pnpm --filter @chess/web test:unit --run -t "RetryMistake"` | Per task commit |
| Drill judgment logic | User move ∈ {Best/Excellent/Good} or ≤30cp/≤5win% → "Solved!"; else snap-back + Hint + Show Solution | `pnpm --filter @chess/core test --run -t "coach"` | Per task commit |
| Hint highlights `bestMove.from` | Drill UI highlights from-square of engine's best move | `pnpm --filter @chess/web test:unit --run -t "drill Hint"` | Per task commit |
| Coach rule coverage | Blunder / inaccuracy / missed-book / tactical-motif rules each fire on fixture positions | `pnpm --filter @chess/core test --run -t "coach rules"` | Per task commit |
| Coach surfaces | Tooltip in `MoveList`, entry in `SummaryPanel`, text in drill feedback | `pnpm --filter @chess/web test:unit --run -t "coach UI"` | Per task commit |
| Classification badge on destination | `ChessBoard` renders `classBadge` on moved piece's destination square per selected move | `pnpm --filter @chess/web test:unit --run -t "classBadge"` | Per task commit |

**Nyquist criterion:** Coach logic (core) tested at every commit; UI surfaces tested at wave merge.

---

### Dimension 5: Web Audio & CSS Animations (R9)

| Check | Description | Automated Command | Frequency |
|-------|-------------|-------------------|-----------|
| Audio context created on gesture | First move after load triggers `AudioContext` creation (autoplay policy) | `pnpm --filter @chess/web test:unit --run -t "audio gesture"` | Per wave merge |
| Four sound types distinguishable | `move` / `capture` / `check` / `win` produce different oscillator configs | `pnpm --filter @chess/web test:unit --run -t "audio types"` | Per wave merge |
| Mute toggle persists | Header mute button toggles audio, state saved to `localStorage` | `pnpm --filter @chess/web test:unit --run -t "audio mute"` | Per wave merge |
| Piece slide animation | CSS `transform: translate()` transition on piece move; duration <17ms frame budget | `pnpm --filter @chess/web test:unit --run -t "piece animation"` | Per wave merge |
| `prefers-reduced-motion` | Animation disabled when media query matches | `pnpm --filter @chess/web test:unit --run -t "reduced motion"` | Per wave merge |
| Bundle budget | `pnpm --filter @chess/web test:bundle-budget` ≤ 610,092 bytes | `pnpm --filter @chess/web test:bundle-budget` | Per task commit |

**Nyquist criterion:** Bundle budget on every commit; audio/animation at wave + phase gate.

---

### Dimension 6: Non-Functional (Performance / Reliability)

| Check | Description | Automated Command | Frequency |
|-------|-------------|-------------------|-----------|
| Bundle size | `apps/web/test/bundle-budget.test.ts` ≤ 610,092 bytes | `pnpm --filter @chess/web test:bundle-budget` | Per task commit |
| WASM asset serving | `stockfish-nnue-16.js` / `.wasm` served from `/public` (not bundled) | `pnpm --filter @chess/web test:e2e --run -t "WASM assets"` | Per wave merge |
| SSE latency | First analysis frame < 500ms on local server | `pnpm --filter @chess/server test:unit --run -t "SSE latency"` | Per wave merge |
| E2E suite | Full Playwright suite green (149 tests) | `pnpm --filter @chess/web test:e2e` | Phase gate |
| Cross-origin SSE | `:3000` web app → `:3001` server SSE completes under COEP | `pnpm --filter @chess/web test:e2e --run -t "SSE cross-origin"` | Phase gate |

---

### Dimension 7: Security (ASVS L1)

| Check | Description | Automated Command | Frequency |
|-------|-------------|-------------------|-----------|
| FEN/PGN validation | Malformed FEN/PGN rejected by `@chess/core` parsers, no crash | `pnpm --filter @chess/core test --run -t "validation"` | Per task commit |
| Engine timeout | Search depth/movetime limits enforced, no infinite worker loops | `pnpm --filter @chess/engine test --run -t "timeout"` | Per wave merge |
| COOP/COEP headers | Security headers present on all web responses | `pnpm --filter @chess/web test:e2e --run -t "security headers"` | Per wave merge |

---

### Dimension 8: Integration / E2E

| Check | Description | Automated Command | Frequency |
|-------|-------------|-------------------|-----------|
| Full analysis flow | Load PGN → analyze game → see MultiPV lines + ECO badge + classifications + drill + audio | `pnpm --filter @chess/web test:e2e --run -t "full flow"` | Phase gate |
| Profile persistence | Reload → profile selection restored; re-analyze uses restored profile | `pnpm --filter @chess/web test:e2e --run -t "profile persist"` | Phase gate |
| Annotation persistence | Draw arrow → reload → arrow still there (IndexedDB game-analysis) | `pnpm --filter @chess/web test:e2e --run -t "annotation persist"` | Phase gate |

---

## Sampling Schedule

| Trigger | Command |
|---------|---------|
| **Every task commit** (auto via Husky or manual) | `pnpm --filter @chess/web test:unit && pnpm --filter @chess/core test` |
| **Every wave merge** (PR to main) | `pnpm test` (full suite) |
| **Phase gate** (before `/gsd-verify-work`) | `pnpm test && pnpm --filter @chess/web test:e2e && pnpm --filter @chess/web test:bundle-budget` |

---

## Thresholds & Stop Criteria

| Metric | Threshold | Action if Exceeded |
|--------|-----------|---------------------|
| Unit test failure | 0 | Block merge; fix before continuing |
| Bundle size | ≤ 610,092 bytes | Block merge; audit imports / lazy-load |
| E2E failure | 0 (except 2 known pre-existing flaky: board-perf timing, import "Job cancelled" mock) | Block phase gate; investigate |
| COEP/SSE regression | SSE connects & streams under `credentialless` | Block merge; check Next.js headers + server CORP |
| SharedArrayBuffer | `crossOriginIsolated === true` in browser console | Fallback to single-thread; log warning |

---

## Verification Commands (from prior phase for continuity)

```bash
# Core
pnpm --filter @chess/core test --reporter=verbose

# Engine
pnpm --filter @chess/engine test --reporter=verbose

# Server
pnpm --filter @chess/server test --reporter=verbose

# Web unit
pnpm --filter @chess/web test:unit --reporter=verbose

# Web E2E
pnpm --filter @chess/web test:e2e --reporter=verbose

# Bundle budget
pnpm --filter @chess/web test:bundle-budget
```

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| `credentialless` COEP not enabling `SharedArrayBuffer` in some enterprise browsers | Fallback to single-thread WASM; detect `crossOriginIsolated` at runtime |
| Pthread Stockfish build incompatible with current Emscripten toolchain | Vendor pre-built `stockfish-nnue-16.js` / `.wasm` from official Stockfish releases |
| Mobile 4-thread request causes jank | Cap threads at `Math.min(4, navigator.hardwareConcurrency || 1)` |
| IndexedDB private browsing throws | `noop` fallback implementation already validated in Phase 1 |
| Bundle budget regression from new UI code | Enforce lazy `@chess/core/eco` import; keep WASM in `/public` |

---

## Validation Complete

All 8 Nyquist dimensions mapped to automated commands. Ready for planner consumption.

---

*VALIDATION.md generated from RESEARCH.md Validation Architecture section.*