# Chess Analysis

[![CI](https://github.com/akshat123-ai/chess-analysis/actions/workflows/ci.yml/badge.svg)](https://github.com/akshat123-ai/chess-analysis/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/demo-live-success)](https://chess-analysis-wine.vercel.app)
[![Release](https://img.shields.io/github/v/tag/akshat123-ai/chess-analysis?label=release)](https://github.com/akshat123-ai/chess-analysis/releases)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org)

A Lichess-quality, open-source chess analysis & play web app powered by **Stockfish 19** (native server pool + in-browser WASM fallback), built with Next.js 16, React 19, Fastify, and TypeScript.

**Live Demo:** [chess-analysis-wine.vercel.app](https://chess-analysis-wine.vercel.app) · **API Health:** [chess-analysis-server.onrender.com/health](https://chess-analysis-server.onrender.com/health)

## v3.0 Release Highlights

The v3.0 milestone layers four pillars on top of the v2.0 interactive review experience:

- **Interactive Eval Graph** — pan the graph by dragging, zoom with the mouse wheel or a touch pinch (0.5x–4x, clamped), and click any point to jump the board and panels to that ply. Critical-moment markers stay visible and clickable at every zoom. Hovering a point shows a rich, collision-aware tooltip (move SAN, White-perspective eval, win%, classification badge, coach summary) within 100 ms. Documented in **Features → Full Game Analysis UI** and **Keyboard Shortcuts**.
- **Play-Mode Premoves** — queue a single premove during the engine's turn; it executes automatically when the engine replies, with a ghost-piece visual and origin highlight. Cancel via right-click or Escape; input is gated while in check and illegal premoves are discarded with a visible notice. Documented in **Play Against Stockfish Engine → Premoves**.
- **Opening Explorer** — a panel (More menu → Explorer) backed by the Lichess Masters and Online databases with a speed filter, ECO/opening names, move-click navigation, ~350 ms request debounce, SQLite-cached responses, an offline/graceful fallback, and Lichess attribution per ToS. Documented in **Opening Explorer (Lichess)**.
- **Theme Parity & Accessibility** — every v3.0 surface renders in both dark and light themes via design tokens (no hardcoded hex), passes WCAG 2.1 AA via axe-core with zero critical/serious violations, supports full keyboard navigation with visible focus, and announces dynamic content through ARIA live regions. Documented in **Accessibility & Theme Parity (WCAG 2.1 AA)**.

## Prerequisites
- Node.js >= 20
- pnpm

## Setup

### Local Development
1. `pnpm install`
2. `pnpm dev`

### Production with Docker Compose
> **Note**: Both Dockerfiles are validated in GitHub Actions (`docker-build`) and `apps/server/Dockerfile` is deployed live on Render. Full local `docker compose up -d` requires Docker installed.

```bash
docker compose up -d
# App accessible at http://localhost (via Nginx reverse proxy)
```

## Scripts
- `dev`: Run all apps locally
- `build`: Build all workspaces
- `test`: Run all unit and integration tests
- `test:e2e`: Run Playwright E2E browser tests
- `lint`: Run linting across all packages
- `typecheck`: Typecheck all TypeScript workspaces
- `ui:audit`: Run the real-window Playwright Chromium audit tool (`node scripts/ui-audit.mjs <iteration>`)

## Documentation
- [UI Defect Fixes Report (Prompt E)](docs/ui/E_FINAL.md): F1–F11 defect fixes, evidence packet, piece set licenses, and verification results.
- [UI Evidence Packet (Prompt E)](docs/ui/E_EVIDENCE.md): Raw automated test outputs, visual observations, and before/after comparisons.
- [UI Defect Fixes Report (Prompt D)](docs/ui/D_FINAL.md): E1–E12 defect fixes, contrast triage, and before/after verification evidence.
- [UI Final Audit Report](docs/ui/FINAL_REPORT.md): Visual redesign audit, iteration rubric scores, before/after evidence, and verification checklist.
- [UI Lessons Learned](docs/ui/LESSONS.md): Architectural, styling, and layout lessons with permanent automated checks.
- [Deployment Guide](docs/DEPLOYMENT.md): Production run, Docker & Compose, complete env table, sizing for 6 cores / 16 GB, proxy/TLS/SSE.
- [Operations Runbook](docs/OPERATIONS.md): Alerting thresholds, runbooks for common failures, metrics & logs indicators.
- [Engine Performance & Load Tests](docs/ENGINE_PERFORMANCE.md): Load benchmarks (1,300+ jobs/min), hardware tuning matrix, sizing recommendations.
- [Architecture](docs/ARCHITECTURE.md): System components, data flow, error hierarchy, terminal state model.
- [Security Policy](docs/SECURITY.md): Threat modeling, input hardening, audit status, container security.

## Design System & Tokens
All styling primitives are centralized in [`apps/web/src/styles/tokens.css`](apps/web/src/styles/tokens.css) with strict WCAG AA compliance (4.5:1 for body text, 3:1 for large text and UI elements):
- **Surfaces**: Hierarchical card elevations `surface-0` (page canvas: dark `#161512` / light `#f1f2f4`) through `surface-3` (active selections/popovers), matching board panel and page background tones.
- **Typography**: Self-hosted variable font Inter (`@fontsource-variable/inter`) loaded locally with `font-display: swap` (zero runtime external network requests). Uses a 1.25 modular ratio scale (`--font-xs` 12px to `--font-xl` 31.25px) and tabular numerals (`tabular-nums`) for clocks, evaluations, move numbers, and plies.
- **Spacing Scale**: 4px base scale (`--space-0` through `--space-12`), ensuring consistent 8px component rhythm without orphaned text or magic pixel offsets.
- **Radii & Shadows**: Curated subtle corner radii (`--radius-sm: 4px` to `--radius-xl: 16px`) and multi-layer drop shadows (`--shadow-sm` through `--shadow-xl`).
- **Board Indicators & Contrast**:
  - Legal move dots: `rgba(15, 23, 42, 0.76)` (7.43:1 vs light square, 3.77:1 vs dark square).
  - Capture rings: `rgba(15, 23, 42, 0.78)` with subtle contrast stroke.
  - Selected square, check glow, last-move highlights, and hover indicators styled with semantic tokens.
- **Icons**: Accessible `lucide-react` icons throughout tabs, header buttons, and toolbar controls with explicit `aria-label`s.

## Responsive Breakpoints & Sizing
Defined in [`apps/web/src/styles/breakpoints.css`](apps/web/src/styles/breakpoints.css) as the single source of truth for viewport layout:
- **Wide Desktop (`>= 1100px`)**: Two-column layout with the panel column constrained between 360px and 520px (default 420px). The board column and panel column are centered together as a unified group, keeping the gap between board and panel under 64px (measures 32px–35px) at 1920px viewports.
- **Compact Two-Column / Tablet (`700px` to `1099px`)**: Side-by-side compact layout where board and panels share horizontal space without page scrolling down to 560px window height.
- **Stacked / Mobile (`< 700px` or portrait orientations `aspect-ratio < 1`)**: Single-column vertical layout with board first, sticky bottom tab navigation, and internal panel scrolling within `100dvh`.
- **Container-Query Board Sizing**: The board container uses CSS Container Queries (`container-type: size`). Board dimensions are computed strictly from available container dimensions: `min(100cqw - eval_bar - gaps, 100cqh - strips - gaps)` bounded by a minimum floor of 320px and an upper cap of 900px/960px, eliminating magic constants and viewport arithmetic. All 64 squares, player strips, and toolbar fit inside viewport heights >= 560px with zero vertical page scroll.

## Board Themes & Piece Sets
- **Board Themes**: Switchable via header dropdown:
  - **Green** (Default): Light `#ebecd0`, Dark `#779556`.
  - **Brown / Walnut**: Light `#f0d9b5`, Dark `#b58863`.
  - **Blue / Ocean**: Light `#dee3e6`, Dark `#8ca2ad`.
  Coordinates render inside board squares in contrasting tones.
- **Piece Sets**: Switchable via header dropdown:
  - **Cburnett** (Default): Genuine Wikimedia Commons vector piece art by Colin M. Burnett (CC BY-SA 3.0 / GFDL). Verified against official Wikimedia Commons release.
  - **Merida**: Authentic high-detail vector piece art by Armando Hernandez Marroquin (GPL-2.0-or-later).
  - **Spatial**: Permissive modern vector piece art by Maurizio Monge (MIT License). 100% byte-identical to upstream.
  - **Chessnut**: Clean high-contrast vector piece art by Alexis Luengas (Apache 2.0). 100% byte-identical to upstream.
  Full licensing and provenance recorded in [`docs/LICENSING.md`](docs/LICENSING.md) and the in-app About dialog.

## Features
- **Interactive Chessboard**: Fully responsive, high-performance chessboard with click-to-move, drag-and-drop with illegal move snapback, board flipping (`f`), Lichess/Chess.com style legal move dots (empty squares) and capture rings, check highlights, promotion dialogs, and SVG pieces.
- **App Shell**: Slim 48px header with original SVG wordmark, theme toggle (Dark/Light with `prefers-color-scheme` support and `localStorage` persistence), piece set selector, board theme selector, and fixture game menu. Moving fixture controls and header titles into the top bar frees ~200px of board height.
- **Game Feel & Accessible Controls**:
  - Selection states announced dynamically via an accessible `aria-live="polite"` region.
  - Undo (`Ctrl+Z`) and Redo (`Ctrl+Y`) moves, Flip board (`f`), New Game, Resign, soft claimable draw notifications, and game-over banners.
  - Full keyboard accessibility (Arrow keys navigate square cursor, Enter/Space selects/moves, Escape deselects).
  - Touch support (`hasTouch`) for tap-to-select, tap-to-move, and mobile drag interactions with minimum 44px hit targets.
- **Game Notation Move List**: Purely memoized (not virtualized) move list rendering with custom prop equality; only the 2 affected move spans re-render on navigation, preserving full DOM stability and native scrolling.
- **Full Game Analysis UI**:
  - **Evaluation Bar**: Real-time White-perspective eval bar with winning percentage height fill, numeric display (`+1.4`, `-0.8`), and checkmate formatting (`M1`, `M2`, `1-0`, `0-1`).
  - **Interactive Evaluation Graph**: SVG eval chart with turn-based white/black filled segments, clickable ply markers, mistake/blunder highlight dots, and full keyboard seeking support. In v3.0 the graph is fully interactive: pan horizontally by dragging when the game is longer than the viewport, zoom with the mouse wheel or a touch pinch (0.5x–4x, clamped), and click any point to jump the board and panels to that ply (enabled in Analysis and Review modes, disabled in Play mode). Hovering a point shows a portal-rendered, collision-aware tooltip (move SAN, White-perspective eval cp/mate, win%, classification badge, and coach summary) within 100 ms. Critical-moment markers stay visible and clickable at every zoom level.
  - **Dynamic Best-Move Arrows**: Board overlay showing engine-recommended best moves with curved arrowhead rendering and classification color coding.
  - **Engine Lines Panel (Multi-PV)**: Displays top engine variations with depth, score, and clickable PV moves that provide ephemeral board previews with a "Back to Game" restore action.
  - **Move Classification & Marks**: Accessible badges showing classification symbols and text (Brilliant `!!`, Great `!`, Best `★`, Excellent `✓`, Good `+`, Inaccuracy `⁈`, Mistake `?`, Missed Win `✕`, Blunder `⁇`, Forced `□`, Book `📖`).
  - **Game Summary Panel**: Volatility-weighted game accuracy for both White and Black, average centipawn loss (ACPL), classification count breakdown tables, and critical moments list.
  - **Engine Controls**: Target depth selector (10–30), live status indicators, Start/Cancel full analysis buttons, and in-browser WASM live engine analysis toggle.
  - **Position Details**: Live FEN display with copy-to-clipboard, active color indicator, castling rights, en passant target, halfmove clock, and material balance difference.
- **PGN & FEN Support**: Fast parsing of games with variations, comments, NAGs, and clocks. Built-in Game Picker with famous historical games (Opera Game, Evergreen Game, Kasparov vs Topalov, Byrne vs Fischer).
- **Play Against Stockfish Engine**:
  - **Color & Strength Selection**: Choose playing color (White, Black, or Random), engine Elo strength (1320 to 3190 via Stockfish 19 `UCI_LimitStrength` and `UCI_Elo`), and engine move thinking time (0.2s to 3.0s).
  - **Live Gameplay**: Seamless interactive board interaction with legal move indicators, engine thinking banner (`data-testid="engine-thinking"`), user input lock during engine computation, and automatic engine reply.
  - **Game Controls**: "Undo Move Pair" (`data-testid="undo-pair-btn"`) reverting both user move and engine response, Resign, and automatic game over banners for checkmate, stalemate, and draw conditions.
  - **Seamless Analysis Handoff**: "Analyze this game" (`data-testid="analyze-game-btn"`) immediately hands off the played game notation to the full multi-pass analysis pipeline.
  - **Server Endpoint (`POST /api/play/move`)**: Dedicated Fastify route with Zod schema validation, queue cap, rate limit, instant non-engine terminal resolution, and client abort cancellation.
  - **Premoves**: While the engine is "thinking" you can queue a single premove by selecting a legal move for the side to move. A ghost piece (`data-testid="premove-ghost"`) previews the destination square and the origin is highlighted. The queued premove executes automatically the instant the engine replies. Cancel it by right-clicking or pressing `Escape`; it is gated off (no ghost, no queue) while you are in check, and an illegal premove is discarded on the engine's reply. The `premove-notice` banner in the Play panel surfaces the outcome (executed / cancelled / illegal / check-blocked / check-discarded), and a central ARIA live region announces it. The game always continues from a consistent state.
- **Zero Chess Logic in Web**: All move legality, SAN formatting, FEN serialization, material counting, and arrow coordinates originate purely from `@chess/core`.

## Opening Explorer (Lichess)
- **Panel Access**: Open via the **More** menu → **Explorer**. The panel is lazily loaded and registered in the web tab system.
- **Dual Databases**: Switch between the **Lichess Masters** database and the **Lichess Online** database. Each shows the next-move win/draw/loss distribution for the current position.
- **Speed Filter**: For the Online database, filter by speed (Bullet / Blitz / Rapid / Classical).
- **ECO & Opening Names**: ECO codes and opening names are shown when Lichess returns them for the position.
- **Move-Click Navigation**: Clicking a move in the explorer navigates the board to that move in Analysis mode, or plays it in Play mode.
- **Debounced Requests**: Rapid position changes (arrow-key stepping) debounce explorer requests (~350 ms) so no request storm occurs. Requests are proxied through `@chess/server` (`GET /api/explorer`), which reuses the importer's SSRF-safe fetcher.
- **Offline / Graceful Fallback**: Responses are cached in SQLite (7-day TTL). When Lichess is unreachable (offline, 429, auth failure), the panel shows cached results or a graceful empty state and never breaks the page.
- **Lichess Attribution**: Per Lichess Terms of Service, the panel displays Lichess attribution with a link for all database data.
- **Zero Chess Logic in Web**: Explorer move legality still derives purely from `@chess/core`; the panel only displays Lichess statistics.

## Keyboard Shortcuts
| Key / Shortcut | Action |
| --- | --- |
| `Ctrl+Z` | Undo move (or move pair in Play mode) |
| `Ctrl+Y` | Redo move |
| `ArrowLeft` | Go to previous ply |
| `ArrowRight` | Go to next ply |
| `ArrowUp` | Cycle to previous variation branch |
| `ArrowDown` | Cycle to next variation branch |
| `Home` | Jump to game start (ply 0) |
| `End` | Jump to game end |
| `f` | Flip board orientation (White / Black) |
| `m` or `]` | Jump to next critical mistake / blunder / inaccuracy |
| `Shift+M` or `[` | Jump to previous critical mistake / blunder / inaccuracy |
| `ArrowLeft` / `ArrowRight` (in Eval Graph) | Seek evaluation marker across plies without jumping |
| `Enter` (in Eval Graph) | Jump board to focused ply on evaluation graph |
| `Escape` | Clear engine line preview and restore current position |

## Dev Workflow
During `pnpm dev`, `apps/web` automatically picks up source changes in `@chess/core` without needing a manual rebuild via:
1. `transpilePackages: ['@chess/core']` in `apps/web/next.config.ts`
2. Continuous watch compilation (`tsc --watch`) run concurrently via `pnpm dev` for `@chess/core`
Any edits in `packages/core/src` trigger immediate recompilation and Fast Refresh in the web development server.

## Game Import (Lichess & Chess.com)
- **Direct Platform Import**: Fetch public match histories directly from Lichess and Chess.com via official published-data APIs.
- **Search & Filters**: Filter by username, game counts (up to 200), speed / performance type (Blitz, Rapid, Classical, Bullet, Correspondence), or archive months.
- **Single Game Ingestion**: Ingest via Lichess game ID or full lichess.org URL with server-side extraction.
- **Variant Safeguards**: Non-standard variants (e.g. Chess960, Crazyhouse) are identified and marked with an `Unsupported Variant` badge.
- **Safe Fetching & Fallbacks**:
  - Response size capping (5MB stream cutoff).
  - Serial request queues per upstream domain with automatic 429 backoff and countdown timer.
  - In-flight deduplication and short-TTL in-memory caching.
  - Always-visible manual PGN fallback with platform export guides and file upload.

## Accessibility & Theme Parity (WCAG 2.1 AA)
- **WCAG 2.1 AA via axe-core**: A 12-run axe-core matrix in Playwright (4 whole-page runs at `1280×720` and `360×640` in dark/light + 8 v3.0 region runs across 4 viewports in dark/light) passes with **zero critical or serious violations**.
- **Full Keyboard Navigation**: Graph pan/zoom/navigate, tooltip, premove cancel, and the explorer panel are all operable by keyboard with visible focus and a sane tab order (the eval graph uses a WAI-ARIA roving tabindex — the `role="region"` container owns arrow-key navigation).
- **ARIA Live Announcements**: Dynamic content is announced via polite and assertive live regions — `central-live-announcer` (polite) for engine moves and user-initiated graph navigation ("Jumped to move N"), `board-live-announcer` (polite) for premove status/cancellations, and `game-result-announcer` (assertive) for checkmate/draw/resignation.
- **Design-Token-Only Colors**: All v3.0 component colors are CSS design tokens (no hardcoded hex), with verified contrast in both dark and light themes. Enforced by `apps/web/test/tokens.no-hex.test.ts` and the axe matrix contrast gate.
- **Performance Budgets**: Ply-step (arrow-key) interaction stays < 17 ms with the graph and tooltip mounted at 1280×720, 1366×768, 1440×900, and 360×640; first-load JS stays under the 610,092-byte budget; graph pan/zoom is CSS-transform driven with no per-pointer-move React re-render.

## Environment Variables
Configured in `.env` (refer to `.env.example`):
- `PORT`: Server port (default `3001`).
- `WEB_URL` / `CORS_ORIGINS`: Strict CORS allowed origin list.
- `STOCKFISH_PATH`: Local path to Stockfish binary executable.
- `LICHESS_BASE_URL`: Base URL for Lichess API (default `https://lichess.org`, overridable for testing).
- `CHESSCOM_BASE_URL`: Base URL for Chess.com API (default `https://api.chess.com`, overridable for testing).
- `LICHESS_TOKEN`: Optional server-side personal token (never leaked or logged).
- `IMPORT_USER_AGENT`: Descriptive HTTP user-agent with contact info.
- `IMPORT_MAX_GAMES`: Maximum games returned per request (default `50`, capped at `200`).
- `IMPORT_TIMEOUT_MS`: Upstream request timeout in milliseconds (default `10000`).
- `IMPORT_MAX_BYTES`: Response streaming size cap in bytes (default `5242880`).
- `IMPORT_CACHE_TTL_MS`: In-memory cache TTL in milliseconds (default `600000`).
- `RATE_LIMIT_GLOBAL_MAX`: Global requests per minute per IP (default `1000`).
- `RATE_LIMIT_IMPORT_MAX`: Importer requests per minute per IP (default `120`).
- `RATE_LIMIT_ANALYSIS_MAX`: Analysis requests per minute per IP (default `60`).

## Security Hardening
See [`docs/SECURITY.md`](docs/SECURITY.md) for full threat modeling and mitigations:
- **Strict Headers & CORS**: `@fastify/helmet` security headers and origin-checked CORS allowlists on all routes.
- **Process Isolation**: Native engine process spawned with fixed argument array and verified binary path; no shell execution.
- **Rate Limiting**: Per-client IP rate limiting on Fastify returning standard `Retry-After` headers.
- **Input Hardening**: PGN parser enforces caps on games count (200), header tags (100), comment lengths (10,000 chars), and variation nesting depth (50 plies).
- **Log Redaction**: Pino structured logger automatically redacts authorization tokens, cookies, and secrets.
- **Safe Error Responses**: Internal stack traces stripped in production mode.

## Known Limitations
- **No Chess960 or other variants**: Only standard chess (classical FEN/PGN) is supported. Non-standard variants (Chess960, Crazyhouse, Antichess, etc.) are detected and rejected.
- **Opening names come from the Lichess Explorer, not the engine**: Engine move classification still uses Lichess-style heuristics; named opening/ECO labels are supplied by the Lichess Opening Explorer databases (Masters/Online) when available, not by a built-in opening book.
- **Brilliant is a heuristic**: Brilliant move classification is an algorithmic heuristic combining material sacrifice checks, minimal win-rate loss, and high winning prospects.
- **Classification follows Lichess (not Chess.com)**: Move quality classification methodology is derived from Lichess's open win-percent loss model rather than proprietary Chess.com algorithms.
- **Jobs and cache are in memory and lost on restart**: Analysis job queue and LRU position cache are resident in process memory; restarts clear active jobs and cache entries.
- **License**: See [`LICENSE`](LICENSE) (`GPL-3.0-or-later`) and [`docs/LICENSING.md`](docs/LICENSING.md) for Stockfish 19 and SVG piece-set attribution details.
- **Docker and compose files validated via CI**: Dockerfiles and `docker-compose.yml` are validated in GitHub Actions (`docker-build` job); local host testing requires Docker installed.
- **Browser WASM uses the lite network (evals differ from native)**: The in-browser WebAssembly Stockfish engine uses the lightweight embedded NNUE network (`nn-lite`), which may produce slightly different centipawn evaluations compared to the full 60MB+ native Stockfish NNUE network.
- **Real-signal graceful shutdown untested on Windows**: Production signal handling (`SIGTERM`/`SIGINT`) relies on POSIX signal semantics; Windows environments terminate processes abruptly, leaving real OS signal propagation untested on Windows.

## Deployment

Because `@chess/server` spawns native **Stockfish 19** Linux child processes, maintains an analysis cache, and streams **SSE** events, deploy it on a container host rather than serverless functions:

- **Recommended (Split — Free Tier Friendly):**
  - **Backend (`@chess/server`) on [Render](https://render.com):** Deployed at [`chess-analysis-server.onrender.com`](https://chess-analysis-server.onrender.com) using the included [`render.yaml`](render.yaml) Blueprint (Docker runtime, `/health` check, memory-safe defaults `ENGINE_POOL_SIZE=1`, `STOCKFISH_HASH=16`).
  - **Frontend (`@chess/web`) on [Vercel](https://vercel.com):** Deployed at [`chess-analysis-wine.vercel.app`](https://chess-analysis-wine.vercel.app) with Root Directory `apps/web`, `NEXT_PUBLIC_API_URL` pointing to Render, and `CORS_ORIGINS` on Render set to the Vercel domain.
- **Self-Hosted / Single-Platform Docker:** Run `docker compose up -d` using `docker-compose.yml` + `apps/server/Dockerfile` + `apps/web/Dockerfile` (with Nginx reverse proxy preserving SSE and COOP/COEP headers).

## Contributing & License
- Contributions welcome — see [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Licensed under [`GPL-3.0-or-later`](LICENSE). Third-party asset attributions (Stockfish 19, Cburnett/Merida/Spatial/Chessnut piece sets, Inter font) are documented in [`docs/LICENSING.md`](docs/LICENSING.md).

## Repo Layout
- `apps/web`: Next.js frontend
- `apps/server`: Fastify backend
- `packages/core`: Shared chess and engine types/logic
- `packages/engine`: Engine wrappers


