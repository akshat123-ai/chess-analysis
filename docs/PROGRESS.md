# Progress

## Stage 1: Repository Foundation
- **What changed**: Initialized pnpm workspace, created packages (core, engine) and apps (server, web), set up TypeScript, Vite, Fastify, Next.js.
- **Why**: To establish a solid, scalable, and strictly typed monorepo foundation.
- **What was tested**: Basic Vitest setup, Fastify health endpoint, and Next.js rendering.
- **What remains**: Chess logic, engine integration, real UI.
- **Known limitations**: No actual chess logic exists yet.

## Stage 2: Chess Core
- **What changed**: Implemented `Position` wrapper around `chess.js`, multi-game `GameTree`, robust PGN parser (supporting comments, variations, multiple games), and terminal state logic (separating claimable draws from game-over conditions). Added perft testing and a reference test suite.
- **Why**: To have a single source of truth for chess state that is correct, performant, and resilient.
- **What was tested**: Perft correctness (all depths passed), rule edge cases (castling, en passant, promotion), threefold repetition vs 50-move rule, PGN parsing, GameTree traversal, immutability guarantees.
- **What remains**: Stockfish engine wrapper.
- **Known limitations**: Repetition logic currently correctly distinguishes claimable draw vs game over, but engine integration is needed for evaluation.

## Stage 3: Board UI and Input Methods
- **What changed**: Built a dynamic, responsive `ChessBoard` component in `apps/web` with drag-and-drop, valid move highlighting, check highlights, promotion dialogs, board flipping, and SVG pieces (Cburnett). Added `GameInputs` for PGN/FEN loading with a 5MB size limit and `MultiGamePicker` for files containing multiple games. Added `BoardEditor` for custom FEN creation. Added keyboard navigation to `MoveList`.
- **Why**: To provide a fully featured, interactive browser environment for chess analysis.
- **What was tested**: Playwright E2E tests for navigation performance (1000 plies), UI interactions (promotion, drag drop), and component rendering.
- **What remains**: Stockfish evaluation UI, mistake navigation, engine websocket integration.
- **Known limitations**: No engine evaluation features yet.

## Stage 4: Engine Integration & Web Workers (Completed)
- **What changed**: Downloaded and integrated official Stockfish 19 WASM (NNUE) for browser evaluation and Stockfish 19 native. Unified Native and WASM engines behind a robust `ChessEngine` interface. Implemented `EnginePool` for the server with crash recovery and retry logic. Moved all engine evaluation parsing to White-perspective in the shared `@chess/core` library. Server acts as a pure proxy (`/api/analyze`) for the engine pool without game logic. Created a debug panel component in the web app for visual engine analysis.
- **Why**: Ensures fair cross-environment evaluation analysis logic. Improves server robustness and concurrency handling for backend-driven analysis. Protects the web UI from heavy synchronous computation blocks.
- **What was tested**: Engine pool recovery and concurrency tested rigorously. Cross-environment engine agreement verified with FEN suites. Component tests fixed and stable (`Playwright` & `Vitest`). Memory leaks and performance validated.
- **What remains**: Stage 5 (Live game analysis pipeline).
- **Known limitations**: Cross-Origin Isolation (COOP/COEP) limitations on WASM concurrency (threads) mean single-thread WASM is used.

## Stage 5: Game Analysis Pipeline & Server Orchestration (Completed)
- **What changed**: Implemented two-pass full game analysis (quick pass + deep pass) with SSE streaming, job store, rate limits, LRU caching, and error recovery. Handled claimable draws vs true terminals. Added comprehensive E2E tests and test count guards.
- **Why**: Deliver fast, reliable full-game analysis with real-time feedback without overloading server resources.
- **What was tested**: Server SSE reconnect, cancellation on client disconnect, job TTL, pool concurrency, claimable draw engine calls, and Playwright UI tests.

## Stage 6: Move Classification, Accuracy, and Game Summary (Completed)
- **What changed**:
  - Implemented pure classification engine in `@chess/core` (`packages/core/src/classification/*`), including Lichess-derived win percent (`winPercent(cp) = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)`), per-move accuracy (`103.1668 * exp(-0.04354 * diff) - 3.1669`), and volatility-weighted harmonic game accuracy.
  - Implemented configurable context rules: Forced, Great (second-best >= 15 win% worse), Equivalent moves (<= 1 pt loss counts as Best), Decided positions (cap at Inaccuracy), Missed Win (dropped >= 20 win%), Brilliant (real material sacrifice with 3-ply PV replay), and Low Depth guard.
  - White-to-mover perspective handled in exactly one helper (`toMoverPerspective`).
  - Added MultiPV 2 support across native engine, pool, and server job store. Server computes classifications and summary and includes them in job snapshot and SSE events (`classification`, `summary`).
  - Web UI displays class labels with text + symbol (never color only), per-player accuracy, class breakdown counts, and next/previous mistake buttons navigating through store without chess logic in the web app.
  - Generated Stockfish 19 reference analysis fixtures (depth 14, MultiPV 2) for Opera Game, Evergreen Game, and a short blunder game; verified against golden tests.
  - Performance: 200-ply classification executes in ~1.35 ms (well below 50 ms budget).
  - P0 carry-overs resolved: keyboard regression suite, Playwright browser console/error guard, strengthened server tests, ref test filter, engine documentation & provenance with SHA-256, mate-in-2 fixture & test, render timing profiling on 1000-ply game, live dev reload, and licensing documentation.
- **What was tested**: 107 core tests, 39 engine tests, 27 server tests, 22 web unit tests, 19 Playwright tests. All passing.
- **What remains**: Stage 7 (Full analysis report UI, charts, and interactive review).

## Stage 7: Full Analysis UI & Interactive Review (Completed)
- **What changed**:
  - Built full interactive analysis UI components in `apps/web`:
    - `EvalBar`: Dynamic White-perspective winning percentage height and checkmate labels (`M1`, `1-0`).
    - `EvalGraph`: Interactive SVG chart with turn-based fills, hover tooltips, blunder markers, and clickable plies.
    - `MoveArrows`: SVG board overlay displaying engine best-move arrows with classification styling.
    - `LinesPanel`: Multi-PV variations list with clickable moves triggering ephemeral board preview and restore actions.
    - Classification marks: Color + text + symbol accessible badges.
    - `SummaryPanel`: Accuracy, ACPL, classification breakdown table, and critical moments.
    - `EngineControls`: Depth selector, analysis status line, start/cancel buttons, and WASM live analysis toggle.
    - `PositionDetailsPanel`: Live FEN with copy button, active color, castling rights, en passant target, and material count difference.
  - Zero chess logic in `@chess/web`: all move legality, SAN formatting, arrow coordinates, material calculations, and FEN formatting originate from `@chess/core`.
  - Comprehensive responsive styling supporting viewports down to 360px without horizontal scroll.
  - Performance: Measured medians across 3 runs: 1000-ply single-ply step CPU p50 0.10ms (p95 0.30ms), paint p50 16.60ms (p95 18.20ms); Opera single-ply step CPU p50 0.10ms (p95 0.20ms), paint p50 16.70ms (p95 17.90ms); zero long tasks (>50ms).
- **What was tested**:
  - 137 core tests (17 files)
  - 40 engine tests (6 files)
  - 36 server tests (3 files)
  - 57 web unit tests (13 files)
  - 22 Playwright E2E tests (4 files), including real Stockfish Opera Game analysis, live WASM engine analysis, and performance benchmarks.
  - Total test count: 292 passing tests. All test baseline requirements met.

## Stage 8 Part 0: Stage 7 Follow-ups & Reconciliation (Completed)
- **What changed**:
  - Reconciled depth-14 fixture classifications with Stage 6D: confirmed fixtures and engine logic are 100% identical between `e2f562f` and HEAD; corrected Stage 7 evidence reporting anomalies.
  - Documented depth sensitivity across depth 14 and 20 in `docs/CLASSIFICATION.md` with explicit golden tests and invariant checks.
  - Component re-render optimization: memoized panel components, split Zustand store selectors, windowed eval graph SVG points.
  - Extended 360px viewport test (no horizontal scroll, panel visibility, keyboard tab opening, eval graph keyboard seeking).
  - Strengthened Next Mistake shortcut tests using `findCriticalPlies` and gated `window.useChessStore` behind `NEXT_PUBLIC_E2E === '1'` (0 production leaks verified).
  - Added live analysis test asserting depth increases, M2 eval, best move display, and Stop action halting worker updates.
  - Documented UI data flow and memoized move list architecture in `README.md` and `docs/ARCHITECTURE.md`.
  - Note on Render-Time Measurements: The Stage 7 render-time regression (36.5 ms and 54.6 ms) did not reproduce when re-running commit `b488e1f` three times (paint p95 about 19 ms), so paint timings are noise-dominated by the display refresh and the render counters and long-task counts are the real signals. Raw outputs of the three runs for both commits are preserved under `docs/history/perf/`.
- **What was tested**:
  - 137 core tests, 40 engine tests, 36 server tests, 57 web unit tests, 22 Playwright tests (292 total). All passing.

## Stage 8B: Game Import (Lichess & Chess.com) & Security Hardening (Completed)
- **What changed**:
  - Implemented Part 1: Game import from Lichess and Chess.com with safe fetching pipeline (`apps/server/src/importers/`):
    - Pluggable `GameSource` interface with `LichessSource`, `ChesscomSource`, and `ImporterRegistry`.
    - Env configuration for upstream endpoints (`LICHESS_BASE_URL`, `CHESSCOM_BASE_URL`), timeout, body and streaming size caps (`IMPORT_MAX_BYTES`), and LRU cache TTL.
    - Zod-validated endpoints for Lichess user games, Chess.com archives and monthly games, single Lichess game exports by ID/URL, and manual PGN parsing.
    - Safe streaming fetcher with upstream serial request queues, redirect rejection (SSRF prevention), 429 `Retry-After` backoff, in-flight deduplication, and in-memory caching.
    - Dedicated Web UI `ImportTab` with platform selection, username search, speed/archive filters, results table with "Load" and "Analyze", rate-limit countdown banner, and always-visible fallback manual upload panel.
  - Implemented Part 2: Security hardening:
    - `@fastify/helmet` and `@fastify/rate-limit` per client IP with route-specific limits and Retry-After headers.
    - Input hardening in `@chess/core` (`parsePgn`): PGN caps for max games (200), max headers (100), max comment length (10,000 chars), and variation nesting depth (50 plies); BOM stripping and null byte rejection.
    - 500-input deterministic seeded fuzz test for PGN route ensuring no crashes, hangs, or 500 status codes.
    - Engine process isolation: native Stockfish spawned strictly with fixed empty argument array from environment path without shell execution.
    - Secrets audit and dependency vulnerability documentation in `docs/SECURITY.md`.
- **What was tested**:
  - 139 core tests (17 files)
  - 40 engine tests (6 files)
  - 61 server tests (5 files), including 24 local fake upstream import tests and 500-case fuzzing test
  - 78 web unit tests (14 files), including 19 ImportTab component tests
  - 24 Playwright E2E tests (5 files), including comprehensive import flow with fake upstream
  - Total test count: 342 passing tests across all workspaces.

## Stage 9: Production Readiness, Containers, Metrics, Load Tests (Completed)
- **What changed**:
  - Implemented Part 1: Production server configuration with Zod validation, `/health` and `/ready` endpoints, structured Pino logging with automatic redaction, Prometheus metrics exporter (`GET /metrics`), graceful shutdown on SIGINT/SIGTERM/IPC, SSE robustness (heartbeats, connection cap, disconnect cleanup), and pluggable error reporter.
  - Implemented Part 2: Multi-stage Dockerfiles for `@chess/server` and `@chess/web`, `docker-compose.yml`, `docker/nginx.conf` (with SSE anti-buffering), and CI workflow `.github/workflows/ci.yml`.
    - **Container Status**: Docker and compose configs are written but NOT built or run; untested until someone builds them in an environment with Docker installed. There is no git remote, so CI has never run, and Docker is not installed, so no image was ever built.
  - Implemented Part 3: Sizing benchmarks, load test suite (`scripts/load-test.mjs`), engine pool performance matrix, and operational documentation in `docs/DEPLOYMENT.md`, `docs/OPERATIONS.md`, and `docs/ENGINE_PERFORMANCE.md`.
  - Implemented Web bundle budget verification and WASM lazy-load assertions.
- **What was tested**:
  - 145 core tests, 40 engine tests, 109 server tests, 79 web unit tests, 24 Playwright E2E tests (407 passing total).
  - All load testing scenarios (Sequential 100 jobs, 10 concurrent jobs, 20 SSE clients on one job, Cancel storm).
- **Known limitations**: Docker daemon is not installed on the local Windows host and no git remote exists, so Docker containers and CI workflows have not been built or executed in an active container runtime.

## Stage 10: Full System Audit & Review Hardening (Completed)
- **What changed**:
  - Part A (W1-W8 Review Findings):
    - W1: Axe scans across all tabs at 1280px and 360px (0 serious/critical violations) and keyboard-only navigation.
    - W2: Slow-body timeout protection with clean 408 responses.
    - W3: Uniform error envelope (`{ error, message, statusCode }`) and standardized security headers across Fastify and Next.js.
    - W4: Prometheus engine process metric instrumentation and leak recovery.
    - W5: Reconciled `any` usage; 0 `any` in production source (66 files); ESLint configured to `error`.
    - W6: Pure dependency isolation of chess core libraries; removed external chess dependencies from root and web apps.
    - W7: Stripped test hooks and pages from production builds (`NODE_ENV=production`).
    - W8: 200-cycle concurrency and leak drills (heap growth < 50MB, RSS < 80MB, 0 orphan processes).
  - Part B (Audit Steps S1-S5):
    - S2: CPW Perft suite verified; 2,000 games differential test against `chessops` (236,367 positions compared, 0 mismatches).
    - S3: 2,000 mutated PGNs and 2,000 mutated FENs fuzz drills (0 crashes, 0 hangs, 100% typed errors, 100% roundtrip fidelity).
    - S4: Real Stockfish native & WASM engine drills; 100 color-mirrored pairs at depth 12 (exact opposite mates, 98% sign agreement); Native vs WASM agreement; 5 failure drills with 0 leaked processes.
    - S5: Classification symmetry on 9 golden fixtures; 30 real-engine games at depth 10 with multipv 2 (0 invariant violations); 11 live threshold variations verified; class distribution reported.
- **What was tested**:
  - Core: 149 tests (17 files)
  - Engine: 40 tests (6 files)
  - Server: 116 tests (13 files)
  - Web unit: 79 tests (15 files)
  - Web e2e: 51 Playwright tests (6 files)
  - Total: 435 passing tests across all workspaces (exceeds all baseline metrics).

## Current Status
- Stage 1 (Foundation): **Completed**
- Stage 2 (Core Rules & PGN): **Completed**
- Stage 3 (Board UI & Interactivity): **Completed**
- Stage 4 (Engine Layer): **Completed**
- Stage 5 (Game Analysis Pipeline): **Completed**
- Stage 6 (Move Classification, Accuracy, and Summary): **Completed**
- Stage 7 (Full Analysis UI & Interactive Review): **Completed**
- Stage 8 Part 0 (Stage 7 Follow-ups): **Completed**
- Stage 8B (Game Import & Security Hardening): **Completed**
- Stage 9 (Production Readiness & Sizing): **Completed**
- Stage 10 (Full System Audit & Review Hardening): **Completed**
- Stage 10D (Hygiene, Independent Oracle, Sizing & Clean Clone Gate): **Completed**
  - **Type Hygiene**: Zero explicit any (`: any`, `as any`, `<any>`, `any[]`) or suppression directives (`@ts-ignore`, `@ts-expect-error`) in production source; enforced by `@typescript-eslint/no-explicit-any: error`.
  - **Bundle Hygiene & Test Hook Gating**: Gated all test hooks (`window.__*`, `window.useChessStore`) behind `process.env.NEXT_PUBLIC_E2E === '1'`; eliminated `/test-engine` route from production build; source maps stripped in production builds via `clean-maps.mjs`.
  - **Independent Rules Oracle**: Rewrote differential testing to use `chessops` independently without `chess.js` wrappers; verified 100 random games + 200 endgame positions; added 4 targeted en-passant tests.
  - **Engine Concurrency & Memory Sizing**: Ran 600-cycle drill with real Stockfish, verified memory plateau at 664MB Stockfish working set + 84MB Node RSS; updated documentation from early <250MB estimate.
  - **Reference Test Optimization**: Separated deep perft (depth 5+) into `packages/core/test/perft-deep.test.ts` (`pnpm test:perft-deep`), keeping `pnpm test:ref` under 3 seconds.
  - **Clean Clone Verification**: 100% clean clone gate passed across lint, typecheck, tests (count guard: 446 passing tests), build, and Playwright E2E suites.
- Stage 11: UX Fix (Responsive Layout, Legal-Move Indicators, & Play Mode) - **Completed**:
  - **Part 0 (Diagnostics)**: Evaluated before-fix states across 7 viewports (1920x1080 down to 390x844). Identified unconstrained vertical board explosion (1350x1526 on 1366x768 laptop) and 0px transparent indicators due to uncompiled Tailwind classes.
  - **Part 1 (Responsive Layout)**: Engineered fluid CSS layout (`apps/web/src/styles/layout.css`) with CSS `min()`, `clamp()`, `100dvh`, and breakpoints (<768px, 768-1099px, >=1100px). Desktop and laptop viewports (1366x768, 1536x864, 1920x1080) completely eliminate vertical page scrolling (`scrollHeight <= innerHeight + 1`).
  - **Part 2 (Move Interaction)**: Implemented `legalTargets(fen, fromSquare)` in `@chess/core`. Built Lichess/Chess.com style dots for empty targets and rings for capture/en-passant targets with high contrast WCAG colors. Added drag snapback, touch support, roving keyboard cursor, accessible `aria-live` announcer, and game feel controls (Undo, Redo, New Game, Resign).
  - **Part 3 (Play Mode Against Stockfish)**:
    - Added `POST /api/play/move` Fastify route with Zod schema validation, queue cap, rate limit, instant non-engine terminal resolution, and client abort cancellation.
    - Verified Stockfish 19 UCI options `UCI_LimitStrength` (check) and `UCI_Elo` (spin, min 1320 max 3190).
    - Demonstrated 73.3% divergence (22/30) from top engine moves at 1320 Elo across 30 seeded positions.
    - Integrated interactive `PlayPanel` with color choice, strength slider, movetime input, engine thinking state, undo move pair, and seamless handoff to analysis ("Analyze this game").
    - Added Playwright test playing 10 full moves (20 plies) against Stockfish at 1320 Elo with 0 leaked engine processes.
  - **Quality Gates**: 494 total passing tests (Core: 169, Engine: 40, Server: 130, Web Unit: 79, Web E2E: 76); zero axe accessibility violations across 1280px & 360px viewports; 100% typecheck and lint clean.
- Stage 12: UX Fix 2 (Mid-size & Stacked Layout, Board Sizing, Zoom, Visual Regression, & Details Audit) - **Completed**:
  - **B1 (Mid-size & Stacked Layout)**:
    - At widths 900px–1099px with heights >= 700px, implemented a compact two-column layout (`board-col` plus narrower `panel-col` with tabs and move list) sized so the board, eval bar, player strips, and tab bar all fit inside the viewport without page scroll (`scrollHeight <= clientHeight + 1`), with panels scrolling internally.
    - Below 900px or in portrait orientations (`aspect-ratio < 1`), implemented a stacked layout with board first (<= 100vw - 2rem, <= 62dvh), sticky tab bar, and active panel scrolling internally within the remaining height (`100dvh`, `min-height: 0`).
    - Tested across all 9 required viewports (1100x700, 1024x768, 900x700, 820x1180, 768x1024, 600x900, 390x844, 360x640, 320x568) with 0 page scroll, square boards, and visible tab bars and panel rows.
  - **B2 (Board Sizing Single Formula)**:
    - Replaced fixed 560px cap with a single CSS sizing rule in `.chess-board-aspect`: `min(var(--board-avail-w), var(--board-avail-h), 90dvh, 900px)`.
    - Measured board sizes across 1920x1080 (900px), 2560x1440 (900px), 1536x864 (739px), 1366x768 (643px), 1280x720 (595px). All <= 90dvh and <= 900px.
  - **B3 (Browser Zoom Emulation)**:
    - Emulated zoom factors 0.5, 0.75, 1, 1.25, 1.5, 2 using `round(base / zoom)` and `deviceScaleFactor` on 1920x1080 and 1366x768. Verified 0 page scroll and 0 horizontal overflow across all configurations.
  - **B4 (Visual Regression Suite & Baseline Screenshots)**:
    - Created `apps/web/test/ux-visual.spec.ts` covering 9 visual states: start position at 1366x768, 1024x768, 390x844; selected e2 pawn with dots; selected e4 pawn after 1.e4 d5 with one dot and a ring; king in check with red glow; castling destinations; promotion dialog; last-move highlight.
    - Committed baseline PNG images under `apps/web/test/__screenshots__/`.
    - Demonstrated deliberate mutation failure (changing dot color to `#ff00ff` caused 686 pixels diff), reverted, and verified passing.
  - **B5 (Visual Details Audit)**:
    - Added `apps/web/test/ux-details.spec.ts` covering: (a) last-move highlight on both from/to squares, (b) check glow (`radial-gradient` + `box-shadow`), (c) inner-board coordinates adapting to flip (`f`), (d) 150ms piece animation disabled under `prefers-reduced-motion: reduce`, (e) dragged piece follows pointer transform during move, (f) `aria-live` announcement, (g) contrast ratio: Dot vs Light 7.43:1 (>= 3:1), Dot vs Dark 3.74:1 (>= 3:1). All 7 passed.
  - **B6 (Play Mode Review & Engine Strength)**:
    - `play.test.ts`: Verified depth-12 eval on fixed position right after a 1320 Elo limited-strength play move equals depth-12 eval of a fresh run (+0.37 vs +0.37).
    - `ux-play.spec.ts`: Verified mock server returning illegal move string `e7e8q` is rejected by `@chess/core` with visible error banner and board FEN unchanged.
  - **B7 (Fresh-Clone Gate & Quality Checks)**:
    - Full suite clean: lint, typecheck, test count guards, fast ref test (<3s), production build, Playwright (100/100 passed), 0 orphan Stockfish processes.
- Stage 13: UX Fix 3 (Minimum Board Size, Stronger Play Tests, & Zoom Audit) - **Completed**:
  - **C1 (Minimum Usable Board)**:
    - Updated single CSS board sizing formula in `.chess-board-aspect`: `min(var(--board-avail-w), max(320px, min(var(--board-avail-h), 90dvh, 900px)))`.
    - When available height is constrained (<= 540px, e.g. at 1.5x/2x zoom), `@media (max-height: 540px)` enables document vertical scroll (`overflow-y: auto !important`) while strictly keeping horizontal scroll at zero (`overflow-x: hidden !important`).
    - Adjusted two-column breakpoint to `min-height: 600px`, enabling 1093x614 (1366x768 @ 1.25x) to use two columns with 494px board, and expanding movelist in compact viewports.
    - Verified zoom table across 12 configurations on 1920x1080 and 1366x768: board >= 320 px in every row, 0 horizontal scroll blowout, tab bar reachable, and move list reachable.
  - **C2 (Browser Zoom Layout Reflow Evaluation)**:
    - Programmatically tested CDP `Emulation.setPageScaleFactor`, `--force-device-scale-factor`, and `document.body.style.zoom`. Confirmed synthetic automation APIs do not trigger CSS `@media` reflow without native browser UI zoom.
    - Added complete manual zoom checklist to `docs/TESTING.md` with explicit Ctrl+ and Ctrl- steps and expected board sizes.
  - **C3 (Play API Engine Strength & Process Pool Verification)**:
    - Added divergence rate assertion over 30 seeded positions at 1320 Elo: 70.0% divergence (21/30), verified within required 20%–95% range.
    - Added 3190 Elo agreement assertion: 100.0% (30/30) best-move concordance against fresh depth-12 analysis (exceeds >= 80% requirement). Fixed Stockfish strength limiter by disabling `UCI_LimitStrength` for max strength (`>= 3190`) and passing explicit `depth: 12`.
    - Process count guard in `play.test.ts`: Asserts exact count of active Stockfish processes equals pool size (2) during operation and returns to 0 after `disposePool()`.
  - **C4 (Visual Regression Per-Platform Baselines)**:
    - Configured `{testDir}/__screenshots__/{platform}/{arg}{ext}` in `apps/web/playwright.config.ts`.
    - Migrated and regenerated 9 Windows baseline screenshots under `apps/web/test/__screenshots__/win32/` via `--update-snapshots`.
    - Marked visual screenshot tests local-only in CI (`test.skip(!!process.env.CI)`).
    - Documented snapshot maintenance and regeneration in `docs/TESTING.md`.
  - **C5 (Play E2E Server Port Resilience)**:
    - Updated `apps/web/test/ux-play.spec.ts` to dynamically inspect `process.env.NEXT_PUBLIC_API_URL` for backend port allocation (defaulting to 3001) and throw an explicit diagnostic error if the target port is bound by `EADDRINUSE`.
  - **C6 (Fresh-Clone Quality Gate)**:
    - Clean clone verification passed: `pnpm install`, `pnpm engine:download`, `pnpm lint` (0 errors), `pnpm typecheck` (0 errors), `pnpm test` (519 tests passed, test count guard satisfied), `pnpm test:ref` (2.57s < 3s budget), `pnpm build` (all 4 packages compiled), and Playwright E2E (100/100 passed).
    - Engine process check: `Get-Process *stockfish*` verified 0 orphan processes.
- Stage 14: UI Redesign (Design System, Responsive Shell, Board and Piece Themes) - **Completed**:
  - **A0 (Styling Pipeline Diagnosis & Repair)**:
    - Diagnosed broken Tailwind v4 PostCSS build pipeline under both `pnpm dev` and `pnpm build + start`.
    - Identified root causes: Tailwind v4 deprecation of `@tailwind` directives in favor of `@import "tailwindcss";`, missing `@tailwindcss/postcss` plugin in Next.js PostCSS config, and lack of monorepo `@source` directives.
    - Repaired `apps/web/postcss.config.mjs`, `apps/web/src/app/globals.css`, and removed compensating inline hacks (`!important` overrides, hand-written utilities, 245px magic offsets).
    - Created guard test `apps/web/test/styling-pipeline.spec.ts` verifying body font is not browser serif, `.flex` computes to `display: flex`, primary button has non-default background, >50 CSS rules loaded, and CSS returns HTTP 200. Proved failure when PostCSS plugin removed, then restored.
  - **A1 (Design Tokens & Semantic Theme)**:
    - Authored centralized token system in `apps/web/src/styles/tokens.css` with 4px spacing scale (`--space-0` through `--space-12`), 1.25 typography ratio, surface elevations 0 to 3, and full WCAG AA contrast (4.5:1 body, 3:1 large text and UI).
    - Integrated self-hosted Inter variable font via `@fontsource-variable/inter` with tabular numerals (`tabular-nums`) and `font-display: swap` (0 external runtime requests). Recorded license in `docs/LICENSING.md`.
    - Incorporated accessible `lucide-react` icons across tabs, toolbar, and controls.
    - Implemented Dark (default) and Light themes respecting `prefers-color-scheme` with visible toggle and error-handled `localStorage` persistence.
  - **A2 (App Shell & Responsive Layout)**:
    - Created slim 48px header with original SVG wordmark, theme toggle, board theme selector, piece set selector, and fixture menu (recovering ~200px of board height).
    - Implemented CSS Container Queries (`container-type: size`) for board sizing: `min(100cqw - eval_bar - gaps, 100cqh - strips - gaps)` bounded by 320px floor and 900px/960px cap, fitting all heights >= 560px with zero vertical page scroll.
    - Unified two-column centered layout at >= 1100px with panel width 360-520px and board-to-panel gap <= 64px at 1920px (measured 32px–35px). Compact layout at 700-1099px, stacked layout below 700px.
    - Centralized responsive breakpoints in `apps/web/src/styles/breakpoints.css`.
  - **A3 (Component Polish & Aesthetics)**:
    - Redesigned tabs (segmented control with icons and keyboard arrow navigation), card surfaces, styled buttons (primary, secondary, ghost, danger), inputs/selects, player strips with material counters, slim eval bar, two-column move list with alternating tint and spaced classification legend, eval graph, empty states, toasts/error banners, skeleton loaders, and about/settings modals.
  - **A4 (Board & Pieces)**:
    - Provenance verification: verified and installed genuine Cburnett SVGs from Wikimedia Commons (CC BY-SA 3.0 / GFDL).
    - Added Merida vector piece set (GPL-2.0-or-later) and piece set selector.
    - Added 3 board color themes (Green, Walnut/Brown, Ocean/Blue) with coordinates inside squares in contrasting tones. Restyled legal move indicators meeting >= 3:1 contrast against both light and dark squares.
  - **A5 (Tests & Quality Gate)**:
    - Regenerated baseline screenshot suite under `apps/web/test/__screenshots__/win32/` at 1920x876, 1366x600, 1024x700, 820x1100, 390x700 in dark and light themes, plus selected-piece and Opera Game analysed states. Demonstrated deliberate mutation failure and reverted.
    - Verified real-window layout assertions across 9 viewports (1920x876, 1536x650, 1366x590, 1280x600, 1100x650, 1024x700, 820x1100, 390x700, 360x600): zero horizontal scroll, zero vertical page scroll for widths >= 1100px and heights >= 560px, board and panels never overlap, board-to-panel gap <= 64px at 1920px.
    - All 122 Playwright tests passing, 79 web unit tests passing, total test count guard satisfied.
- Stage 15: UI Redesign Critique Loop & Audit Tooling (Prompt B) - **Completed**:
  - **B0 (Real-Window Chromium Audit Tool)**:
    - Authored `scripts/ui-audit.mjs` running real Chromium against the production Next.js build.
    - Matrix: 9 real-window viewports (`1920x876`, `1536x650`, `1366x590`, `1280x600`, `1100x650`, `1024x700`, `820x1100`, `390x700`, `360x600`), 2 themes (dark, light), and 8 states (`initial`, `piece_selected`, `analysed`, `import`, `play`, `board_editor`, `promotion`, `error`) producing 144 screenshots per run.
    - Programmatic checks: Styling active, clipping (zero squares or buttons leaving viewport on >=1100x560), overlap detection, horizontal/vertical scroll, WCAG AA contrast calculation, touch targets (>=44px on <=820px), whitespace balance (symmetrical margins within 24px, board-to-panel gap <=64px), font loading, and zero console errors.
  - **B1 (Honest Critique & Iteration Loop)**:
    - Executed 4 systematic critique cycles (`docs/ui/iter-1/` through `docs/ui/iter-4/`).
    - Fixed mobile 8x8 grid collapse under container queries, short-screen modal clipping, unstyled dark-mode dialogs, chrome misalignment, square selection prominence (amber inset ring), tab theme inversions, duplicate testids, and light-mode EvalGraph container surfaces.
    - Met the stopping condition across two consecutive iterations (Iteration 3 and 4) with zero blocking findings, rubric average >= 4.3 (Iter 3: 4.53, Iter 4: 4.63; no category < 4.0), and zero repeated mistakes.
  - **B2 (Permanent Quality Guards)**:
    - Integrated styling, clipping, 8x8 grid topology, whitespace balance, and contrast assertions as permanent Playwright tests across 5 key viewports (`1920x876`, `1366x590`, `1024x700`, `820x1100`, `390x700`) in `apps/web/test/a5-layout-and-visual.spec.ts`.
    - Regenerated screenshot baselines for dark and light modes, masked for dynamic evaluation components.
  - **B3 (Final Report & Quality Gate)**:
    - Authored comprehensive final report in `docs/ui/FINAL_REPORT.md`.
    - Full quality gate passed: `pnpm lint`, `pnpm typecheck`, `pnpm test:ref`, `pnpm build`, `pnpm test` (546 tests passed across all packages, test count guard satisfied).
    - Verified 0 dangling Stockfish processes.
- Stage 16: UI Defect Fixes & Quality Gate (Prompt D) - **Completed**:
  - **E1 (Dark Theme Luminance Compliance)**:
    - Converted `GameInputs`, all panels, dialogs, inputs, selects, and textareas strictly to semantic design tokens (`var(--surface-1)`, `var(--surface-2)`, `var(--surface-border)`).
    - Added automated check in `apps/web/test/d-fixes.spec.ts` asserting no non-board/non-piece element in the app has luminance > 0.5 in dark mode.
  - **E2 (Tab Body Scrolling & Visible Controls)**:
    - Tab bodies configure `[data-scroll-region="true"]` with visible scrollbar styles (`scrollbar-thin`, custom scrollbar thumb/track), ensuring bottom controls (like "Load PGN" and "Load FEN") are fully visible and reachable without clipping.
  - **E3 (FEN & PGN Field Decoupling & Error Display)**:
    - Decoupled FEN and PGN input states completely in `GameInputs.tsx`. Typing in PGN does not mutate FEN. Full FEN wraps with dedicated copy button. Bad FEN/PGN inputs preserve text and display clear inline error messages (`[data-testid="fen-error-msg"]`, `[data-testid="pgn-error-msg"]`).
  - **E4 (Move Counting Consistency)**:
    - Standardized move counting: move-list header displays "N plies" and navigation counter displays "ply X / N" across `MoveList.tsx` and all UI legends.
  - **E5 (Content Group Centering & Free-Height Board Sizing)**:
    - Sized board column from actual free height via CSS Container Queries (`--board-chrome-h: 114px`, 36px player strips, 36px toolbar).
    - Group horizontally centered with 0px margin diff across all viewports: 1916x877 (681px board, 358px margins), 1536x700 (504px board, 276px margins), 1366x590 (394px board, 246px margins), 1280x620 (424px board, 188px margins).
  - **E6 (Eval Graph State Dimensions & Contrast)**:
    - Empty state renders compact 72px card; analyzed state expands to 140px chart. Dashed baseline and 50% win rate label evaluated at >= 3:1 contrast in both dark and light modes.
  - **E7 (Fixed-Width Tab Bar & Accessible Navigation)**:
    - Uniform tab button slots (`flex-1 min-w-[36px] max-w-[76px] h-8`) with active label only inside the slot. Replaced double chevrons with labelled "More" button opening full panel dropdown menu. Roving keyboard navigation across all 8 panels.
  - **E8 (Rating Chip Display Logic)**:
    - Omitted "1500" placeholder rating chip during standard analysis; displayed strictly in Play mode with strength indicator ("Elo 1500").
  - **E9 (Board Themes Contrast & Highlight Tokens)**:
    - Defined crisp, accessible from/to highlight tokens for Green (`#66bb6a` / `#2e7d32`), Walnut/Brown (`#c8963e` / `#7a4816`), and Ocean/Blue (`#4fc3f7` / `#0277bd`) board themes meeting >= 1.5:1 contrast against light and dark squares, plus 3px selected outline.
  - **E10 (Visual Quality Pass & Screenshot Matrix)**:
    - Captured full screenshot matrix across 12 viewports (including 1916x877, 1536x700, 1366x590, 1280x620) in dark and light modes, covering all 8 states in `docs/ui/D/` and `docs/ui/iter-7/`.
  - **E11 (Contrast Triage)**:
    - Audited in `docs/ui/contrast-triage.md`. Zero blocking and zero major contrast findings for non-disabled elements.
  - **E12 (Fresh-Clone Quality Gate & Baseline Verification)**:
    - Verified all clean clone checks: `pnpm install`, `pnpm engine:download` (SHA256 verified), `pnpm lint` (0 errors), `pnpm typecheck` (0 errors), `pnpm test` (559/559 passed, count guard satisfied), `pnpm test:ref` (2.95s < 3s), `pnpm --filter web build`.
    - Regenerated platform snapshot baselines for dark, light, and board themes (green, brown, blue).
    - Verified zero orphan Node or Stockfish processes.
- Stage 17: UI Defect Fixes & Evidence Gate (Prompt E) - **Completed**:
  - **F1 (Active Tab Label Sizing & Zero Truncation)**:
    - Removed `text-overflow: ellipsis` and rigid min/max widths from tab buttons.
    - Used CSS container queries on `.side-panel-tab-bar` with flex expansion so the active tab slot always fits its full label and icon (`scrollWidth <= clientWidth`) across panel widths 360, 420, 480, and 525 px for all 8 tabs.
  - **F2 (Tab Bar Discoverability & Desktop Text Labels)**:
    - At panel widths >= 440px, primary tabs (Summary, Lines, Play, Import, Inputs) display full icon + text labels.
    - Secondary tabs (Engine, Details, Full Analysis) are grouped in an accessible "... More" dropdown with roving keyboard navigation.
    - When an item in the More menu is active, the More button reflects the active tab's name.
    - Below 440px, tabs transition to icon-only buttons with accessible `aria-label`s and tooltips.
  - **F3 (Move List Room, Structured Table & Collapsible Legend)**:
    - Sized right column cards: invariant 120px eval card, tabs card (`flex: 1 1 50%`), and move list card (`flex: 1 1 50%`, min-height 240px at viewport heights >= 700px).
    - Rendered moves as a semantic 3-column table (`#`, White, Black) with class badges, active move highlighting, and bounded auto-scroll into view.
    - Hidden verbose classification descriptions behind a collapsible "Legend" popover button.
    - Verified >= 8 visible rows without scrolling at 1912x877 with a 40-ply game, board click-to-move, and keyboard navigation.
  - **F4 (Visual Hierarchy & Header Consistency)**:
    - Standardized top header to 48px height (<= 56px).
    - Restyled "Open Board Editor" as a secondary ghost button with Lucide `Pencil` icon and `shadow-none`.
    - Established exactly one primary blue button per view ("Start analysis" in Summary, "Start Game" in Play, "Load" in Inputs).
  - **F5 (Player Strips - 32px Height, @chess/core Material Helper & PGN Headers)**:
    - Fixed player strips to 32px height.
    - Extracted pure `calculateMaterial` and `getMaterialDifference` helpers into `@chess/core` with unit tests.
    - Rendered captured pieces and material difference badge (+N) on player strips.
    - Dynamically extracted player names from PGN `White`/`Black` headers.
    - Added accessible pulsating turn indicator with `role="status"` and `aria-label`. Rating badge hidden in analysis mode.
  - **F6 (Eval Graph Card - Constant 120px Height & Zero Layout Shift)**:
    - Locked eval graph container to invariant 120px height in empty, loading, and analysed states.
    - Rendered faint SVG frame with 50% baseline and guidance text in empty state.
    - Measured CLS during analysis start: 0.00036 (well below 0.02); verified tabs card vertical position is 100% stable (delta 0px).
  - **F7 (Permissive Piece Sets - Spatial & Chessnut Added)**:
    - Audited piece set licenses at source; rejected all Non-Commercial (NC) sets.
    - Added Spatial (MIT, Maurizio Monge) and Chessnut (Apache 2.0, Alexis Luengas); confirmed 12/12 SVG files byte-identical to upstream.
    - Recorded author, URL, license, and attribution in `docs/LICENSING.md` and About dialog.
    - Produced comparison image of all 4 sets at 64px and 78px board size (`docs/ui/E/piece_comparison.png`). Cburnett retained as default for superior silhouette contrast.
  - **F8 (Footer Attribution & Height Guard)**:
    - Cleaned attribution string to `"Pieces: Cburnett (CC BY-SA 3.0) · About & Licenses"` with zero stray spaces.
    - Fixed footer height to 24px (<= 28px).
  - **F9 (Visual Review Pass Without Self-Scoring)**:
    - Captured 144 screenshots across 6 viewports and 12 states into `docs/ui/E/`.
    - Documented 10 detailed visual observations with measured pass conditions.
    - Generated before/after comparisons and closeups for F1 through F8.
  - **F10 (Regression Guards & Baseline Regeneration)**:
    - Automated UI audit across 13 viewports: 208 screenshots, 0 blocking, 0 major findings.
    - Aligned container query content-box breakpoints to resolve 1024x768 board squareness (`Math.abs(width - height) <= 1.5px`).
    - Added Lesson 6.9 to `docs/ui/LESSONS.md`.
    - Regenerated screenshot baselines for dark, light, and board themes.
  - **F11 (Gate Verification & Clean State)**:
    - All 5 packages verified against `test-baseline.json` count guards: 572 total tests passing.
    - `pnpm test:ref`: 14/14 tests passing.
    - `pnpm lint` and `pnpm typecheck`: 0 errors.
    - Confirmed 0 background Node or Stockfish processes.

## v3.0 Milestone — Phases 7-10 (and the Phase 11 integration run)

v3.0 layered four pillars on top of the v2.0 interactive review experience: the **Lichess Opening Explorer** (Phase 7), the **Interactive Eval Graph + Tooltips** (Phase 8), **Play-Mode Premoves** (Phase 9), and cross-cutting **Theme Parity / Accessibility / Performance** (Phase 10). Phase 11 (Integration Testing, Docs & Release) is the final wave.

### Test counts — final Phase 11 run (2026-12-17)
Package- and suite-scoped counts from the full green `pnpm test` run (all 5 packages + the `check-test-counts.mjs` floor guard PASS). These are per-suite counts, not a single aggregate:

| Package | Test files | Passing tests |
|---|---|---|
| `@chess/core` | 31 | 336 |
| `@chess/engine` | 7 | 64 |
| `@chess/server` | 20 | 198 |
| `@chess/web-unit` (Vitest) | 44 | 418 |
| `@chess/web-e2e` (Playwright, Chromium) | 26 | 290 |
| **Total** | **128** | **1306** |

### Performance & quality metrics (v3.0)
- **First-load JS**: 542.75 KB — under the 610,092-byte / 595.79 KB budget (`apps/web/test/bundle-budget.test.ts`).
- **Ply-step (arrow-key) p50 < 17 ms** with the interactive eval graph + tooltip mounted, verified at 1280×720, 1366×768, 1440×900, and 360×640 (Phase 10-05 performance proof).
- **Graph pan/zoom is CSS-transform driven** — no per-pointer-move React re-render storm (NFR1-03).
- **WCAG 2.1 AA**: axe-core matrix of 12 runs (2 viewports × 2 themes × 3 v3.0 states) with zero critical/serious violations; full keyboard navigation; ARIA live announcements; design-token-only colors (no hardcoded hex in v3.0 components).

### Phase 7: Lichess Opening Explorer — Complete (2026-12-05)
| Req | Status | Evidence |
|---|---|---|
| P14-01 | Complete | `GET /api/explorer` proxy + `OpeningExplorerPanel`; `apps/web/test/opening-explorer.spec.ts` (14 tests × 2 viewports) |
| P14-02 | Complete | Masters/Online DB switch + speed filter; `apps/web/test/e2e/explorer.spec.ts` |
| P14-03 | Complete | move-click navigation (Analysis routes, Play plays); `opening-explorer.spec.ts` |
| P14-04 | Complete | `SafeFetcher` proxy, `LICHESS_TOKEN` server-only (never exposed to client); `apps/server/test/explorer.test.ts` (22 tests) |
| P14-05 | Complete | SQLite persistent cache (7-day TTL) + offline/graceful fallback; `apps/server/test/explorer.test.ts` |
| P14-06 | Complete | ~350 ms debounce + AbortController (no request storm); `apps/server/test/explorer.test.ts` |
| P14-07 | Complete | Lichess attribution link (ToS); `opening-explorer.spec.ts` |

### Phase 8: Interactive Eval Graph + Tooltips — Complete (2026-12-06)
| Req | Status | Evidence |
|---|---|---|
| R6-01 | Complete | horizontal drag pan; `apps/web/test/EvalGraph.zoom.test.tsx` + `apps/web/test/eval-graph.spec.ts` |
| R6-02 | Complete | wheel + touch pinch zoom (0.5x–4x clamped); `08-GAP-SUMMARY.md` `status: complete` (`8295a37`) |
| R6-03 | Complete | click-to-jump ply (Analysis/Review; disabled in Play); `eval-graph.spec.ts` |
| R6-04 | Complete | critical markers visible + clickable at all zooms; `eval-graph.spec.ts` |
| R7-01 | Complete | tooltip SAN/eval/win%; `apps/web/test/EvalGraphTooltip.test.tsx` |
| R7-02 | Complete | classification badge + coach summary rows; `EvalGraphTooltip.tsx` (`c6bb9fc`), `EvalGraphTooltip.test.tsx` |
| R7-03 | Complete | <100 ms show + collision-aware flip; `apps/web/test/EvalGraphTooltip.collision.test.tsx` (`af15798`) |

### Phase 9: Play-Mode Premoves — Complete (2026-12-08)
| Req | Status | Evidence |
|---|---|---|
| P13-01 | Complete | ghost + auto-execution on engine reply; `3fcd373`; `apps/web/test/premoves.spec.ts` (11 tests) |
| P13-02 | Complete | ghost piece + origin highlight (`premove-ghost`); `premoves.spec.ts` |
| P13-03 | Complete | right-click / Escape cancel (preserves annotation gestures); `premoves.spec.ts` |
| P13-04 | Complete | in-check gate (no ghost, no queue while in check); `premoves.spec.ts` |
| P13-05 | Complete | illegal premove discarded with `premove-notice` banner; `premoves.spec.ts` + `PlayPanel.tsx` |

### Phase 10: Theme Parity, Accessibility & Performance — Complete (2026-12-10)
| Req | Status | Evidence |
|---|---|---|
| R12-01 | Complete | dark/light token parity for all v3.0 surfaces; Phase 10-01/10-02 token migration |
| R12-02 | Complete | design-token-only colors, no hardcoded hex; `apps/web/test/tokens.no-hex.test.ts` |
| NFR1-01 | Complete | ply-step < 17 ms at 4 viewports; Phase 10-05 performance proof |
| NFR1-02 | Complete | first-load JS 542.75 KB < 610,092 B; `apps/web/test/bundle-budget.test.ts` |
| NFR1-03 | Complete | CSS-transform-driven pan/zoom (no re-render storm); `EvalGraph.zoom.test.tsx` |
| NFR2-01 | Complete | axe-core matrix, zero critical/serious; `apps/web/test/accessibility.spec.ts` |
| NFR2-02 | Complete | keyboard nav for v3.0 surfaces (roving tabindex on graph); `accessibility.spec.ts` D-06 (`dc82415`), `EvalGraph.tsx` tabindex fix (`811fd90`) |
| NFR2-03 | Complete | ARIA live announcers (`central-live-announcer`, `game-result-announcer`); `accessibility.spec.ts` D-15 (`ac6aa59`), `apps/web/test/announcer-queue.test.ts` |

> **Phase 11** (this wave): NFR3-01 / NFR3-02 / DOC-01 / DOC-02 / DOC-03 — full integration suite green, docs updated, and the release gate. See `11-02-SUMMARY.md`, `11-03-SUMMARY.md`, and `11-04-SUMMARY.md`.









