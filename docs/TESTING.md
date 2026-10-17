# Testing Strategy & Engine Drills

This document describes the testing hierarchy, test targets, differential testing oracles, fuzz testing, and offline engine audit drills for the Chess Engine analysis system.

---

## 1. Fast CI Test Suite (Engine-Free & Mocked)

The standard test command executed during CI runs completely without spawning real engine processes, guaranteeing fast execution, determinism, and zero environment flakiness:

```bash
pnpm test
```

### Components Verified in CI:
1. **`@chess/core` Rules & Classification**:
   - **Unit Tests**: Full FIDE chess rules, terminal state detection (checkmate, stalemate, insufficient material, 50-move, 75-move, threefold repetition).
   - **Differential Oracle Test (`test/differential-chessops.test.ts`)**: 100 seeded random playouts up to 120 plies and 200 seeded endgame positions verified against `chessops` (GPL-3.0-or-later, devDependency only of `@chess/core`, not shipped in runtime releases; flagged for owner project-license decision). Asserts 100% agreement on legal UCI moves, SAN generation with check/mate suffixes, normalized FENs, and terminal state verdicts in under 60s.
   - **Fuzz Testing (`test/fuzz-pgn-fen.test.ts`)**: 300 mutated PGNs and 300 mutated FENs verifying parser resilience, roundtrip fidelity, and typed error handling with zero unhandled exceptions. Note: The 300-input Vitest versions are deterministic fast CI subsets of the full 2,000-input scripts (`scripts/s3-fuzz-pgn-fen.mjs`) that run through `pnpm audit:drills`.
   - **Fast Classification Drills (`test/classification-drills.test.ts`)**:
     - 100% color symmetry over all 9 golden analysis fixtures (D14, D18, D20).
     - Core invariant validation (monotonicity, accuracy between 0–100, non-negative win percentage loss, forced-mate guard against mover, Great never with eval disagreement, terminal plies never requiring deeper analysis).
     - Live configuration sensitivity over classification threshold overrides.
2. **`@chess/engine` Pool & Orchestration**:
   - Mocked UCI process communication, job queuing, round-robin pool allocation, and cancellation semantics.
3. **`@chess/server` API & Fastify Routes**:
   - HTTP route fuzz testing (`test/fuzz-pgn.test.ts`) ensuring 500 fuzzed payloads return stable status codes without hanging or crashing.
   - Health endpoints, SSE streaming robustness, client disconnection handling, metrics, and memory leak regression assertions.
   - **Play API Endpoint (`test/play.test.ts`)**: 12 tests verifying valid move generation, terminal FEN handling (checkmate/stalemate answered without engine), invalid FEN/options rejection, strict parameter caps, server busy rejection, and real-Stockfish 1320 Elo divergence test across 30 seeded positions proving 73.3% divergence (22/30) from top engine moves.
4. **`@chess/web` Unit & E2E Suites**:
   - Component rendering, store state machines, and Playwright workflows.
   - **Responsive Layout Verification (`test/ux-responsive.spec.ts`)**: 9 Playwright tests across 7 viewports (1920x1080 down to 390x844), scaling factors (1.0, 1.25, 1.5), and live continuous resize sequences. Asserts no horizontal scroll (`scrollWidth <= innerWidth`), zero vertical page scroll on desktop/laptop >= 1100x700 (`scrollHeight <= innerHeight + 1`), board squareness (aspect-ratio 1 within 1px), and panel bounding box non-overlap.
   - **Legal-Move Interactions & Game Feel (`test/ux-interactions.spec.ts`)**: 13 Playwright tests verifying exact dot and capture ring counts, castling destinations, pinned pieces, en passant markers, 4-choice promotion dialog, drag snapback, touch interactions (`hasTouch`), and 20 seeded positions matching `@chess/core` `legalTargets()`.
   - **Play Mode E2E Verification (`test/ux-play.spec.ts`)**: Playwright test that plays 10 full moves (20 plies: 10 user moves, 10 engine responses) against Stockfish at 1320 Elo, verifies board lock during engine thinking, clicks "Analyze this game" to transition into full analysis, and asserts zero leaked engine processes.
   - **Legal Targets Core Unit Tests (`packages/core/test/legal-targets.test.ts`)**: 8 tests covering start position, pinned pieces, check evasions, castling, en passant, promotion, zero moves, and union equality against `legalMoves()` across 5 perft reference FENs.

---

## 2. Real-Engine Audit Drills (`pnpm audit:drills`)

Long-running verification suites that interact directly with the real Stockfish engine binary (`engines/stockfish/stockfish.exe`) and WASM worker are separated into audit drills:

```bash
pnpm audit:drills
```

This command executes two comprehensive verification drills sequentially:

### Drill S4: Engine Drills (`scripts/s4-engine-drills.mjs`)
- **(a) Color Symmetry (Depth 12)**:
  - 100 seeded random positions analyzed against their color-mirrored equivalents.
  - Verifies exact opposite mate scores (`M-N` vs `MN`) and CP score symmetry within NNUE move-ordering tolerances.
- **(b) Native vs WASM Agreement (Depth 12)**:
  - Analyzes 30 positions on both native Stockfish (full NNUE network) and browser WASM worker (Lite NNUE network).
  - Asserts sign agreement (>= 96%) and reports best-move concordance, investigating divergences caused by network weight differences near zero.
- **(c) Engine Process Resilience & Failure Drills**:
  - Drill 1: Process killed mid-search (`kill('SIGKILL')`).
  - Drill 2: Process killed during `isready` handshake.
  - Drill 3: Garbage stdout injection into UCI client.
  - Drill 4: Engine search timeout handling.
  - Drill 5: 10 rapid cancel/start cycles followed by an immediate tactical checkmate search. Verifies clean recovery and zero stale `bestmove` emissions.
  - **Process Count Guarantee**: Queries `(Get-Process -Name stockfish).Count` after each drill and confirms 0 leaked orphan processes.

### Drill S5: Classification Invariants & Playouts (`scripts/s5-classification-drills.mjs`)
- **(a) Golden Fixture Symmetry**: Verifies 100% color-symmetry across all 9 golden fixtures (261 plies).
- **(b) Invariant Checks over 30 Real Games**: Plays out 30 seeded random games with real Stockfish at depth 10 (multipv 2, 511 total plies) asserting zero invariant violations.
- **(c) Configuration Parameter Sensitivity**: Asserts that overriding each classification threshold modifies at least one classification across reference fixtures.
- **(d) Playout Class Distribution**: Reports distribution across all 11 move categories (Book, Best, Great, Excellent, Good, Inaccuracy, Mistake, Blunder, Forced, Brilliant, Missed Win) and flags anomalies.

---

## 3. Test Baseline Guard

The repository enforces a strict test count regression guard in `scripts/check-test-counts.mjs` against `test-baseline.json`. Every test added raises the baseline permanently:

```json
{
  "@chess/core": { "testFiles": 21, "tests": 169 },
  "@chess/engine": { "testFiles": 6, "tests": 40 },
  "@chess/server": { "testFiles": 15, "tests": 131 },
  "@chess/web-unit": { "testFiles": 15, "tests": 79 },
  "@chess/web-e2e": { "testFiles": 12, "tests": 100 }
}
```
If actual test counts fall below these numbers in any package, `pnpm test` fails immediately.

---

## 4. Performance & Reference Test Suites

- **Fast Reference Test (`pnpm test:ref`)**: Runs `packages/core/test/ref.test.ts` (13 golden game fixtures) and `packages/core/test/perft.test.ts` (baseline Chess Programming Wiki positions at depths 1–4). Runs in **under 3 seconds** (well within the 15 s budget).
- **Deep Perft Suite (`pnpm test:perft-deep`)**: Dedicated offline suite (`packages/core/test/perft-deep.test.ts`) executing high-branching and depth-5 perfts (e.g. Start depth 5: 4,865,609 nodes; Kiwipete depth 4: 4,085,603 nodes). Excluded from default fast CI test runs to prevent timeout regressions.
- **W8 Concurrency & Real-Engine Memory Drill (`scripts/w8-concurrency-drill.mjs`)**:
  - 600 sequential cycles at engine pool size 3 with random 0–500 ms cancellations (depths 12 and 18).
  - Evaluates Stockfish working set plateau (~549 MB to 580 MB initial, plateauing at ~665 MB).
  - 20 concurrent jobs (10 cancelled mid-flight) with zero result FEN misattribution.
  - 50 SSE client connect/abort storms (registry returns cleanly to 0).
  - Graceful IPC/SIGTERM shutdown with active jobs leaving 0 orphan processes.

---

## 5. Browser Zoom Layout Verification & Manual Checklist

### Automated Emulation vs Real Browser Zoom
In automated Playwright suites (`apps/web/test/ux-responsive.spec.ts`), browser zoom is verified using scaled viewport CSS pixel dimensions (`width: baseWidth / zoom`, `height: baseHeight / zoom`) with matching `deviceScaleFactor`.

Programmatic Chromium DevTools Protocol methods were systematically audited:
1. `Emulation.setPageScaleFactor`: Modifies visual pinch-zoom viewport only; does not reflow layout or trigger CSS `@media` breakpoints.
2. `--force-device-scale-factor`: Alters physical device pixel ratio (DPR), but when Playwright sets fixed CSS viewport dimensions, `window.innerWidth` and CSS layout remain unchanged.
3. `document.body.style.zoom`: Modifies visual scaling of the DOM tree, but does not alter `window.innerWidth`/`window.innerHeight` and does not trigger CSS media query breakpoints (e.g. `@media (max-width: 899px)`).

Because synthetic automation APIs cannot fully replicate native browser rendering engine reflow driven by the browser's own UI zoom (which dynamically scales CSS viewport dimensions while reflowing media queries), real browser zoom must be validated manually using the checklist below.

### Manual Zoom Checklist

Open the web app in Google Chrome, Microsoft Edge, or Mozilla Firefox:

1. **Standard 1920x1080 Viewport**:
   - **Base (100%)**: Confirm two-column layout, board capped at 900x900 px, zero page vertical/horizontal scroll.
   - **125% Zoom (`Ctrl +`)**: Effective viewport 1536x864. Confirm two-column layout, board ~724 px, zero page scroll.
   - **150% Zoom (`Ctrl +`)**: Effective viewport 1280x720. Confirm two-column layout, board >= 560 px (580x580 px), zero page scroll.
   - **200% Zoom (`Ctrl +`)**: Effective viewport 960x540. Confirm stacked layout, board maintains minimum 320 px (330x330 px), document scrolls vertically, horizontal scroll is zero, tab bar is sticky/reachable, and first move-list rows are reachable.
   - **Zoom Out (`Ctrl -`)**: Return to 100%, 75%, 50%. Confirm board stays capped at 900x900 px without overflowing.

2. **Laptop 1366x768 Viewport**:
   - **Base (100%)**: Confirm two-column layout, board ~628 px, zero page scroll.
   - **125% Zoom (`Ctrl +`)**: Effective viewport 1093x614. Confirm two-column layout, board ~494 px, tab bar and move list reachable.
   - **150% Zoom (`Ctrl +`)**: Effective viewport 911x512. Confirm board stays at minimum 320 px, document scrolls vertically, horizontal scroll is zero, tab bar and move list reachable.
   - **200% Zoom (`Ctrl +`)**: Effective viewport 683x384. Confirm board stays at minimum 320 px (never shrinks to 174 px), document scrolls vertically, 0 horizontal scroll, tab bar and first move-list rows reachable.

---

## 6. Visual Regression & Screenshot Baseline Management

Visual regression snapshot tests are implemented in `apps/web/test/ux-visual.spec.ts` using Playwright's `toHaveScreenshot()`.

### Platform-Specific Baselines
To eliminate false-positive diffs caused by font rendering and anti-aliasing variations across operating systems, snapshot baselines are recorded per platform:
- Snapshot path template configured in `apps/web/playwright.config.ts`:
  ```ts
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{arg}{ext}',
  ```
- Windows baselines are stored in `apps/web/test/__screenshots__/win32/`.
- Linux baselines are stored in `apps/web/test/__screenshots__/linux/`.

### Regenerating Baselines
When board styles or visual themes are intentionally modified:
```bash
pnpm --filter @chess/web exec playwright test test/ux-visual.spec.ts --update-snapshots
```

### CI Execution
In CI environments, visual screenshot tests are marked as local-only (`test.skip(!!process.env.CI)`) until a complete set of Linux baseline screenshots is generated in CI. This guarantees that CI remains deterministic and unblocked while local developer workflows enforce full visual regression coverage.

