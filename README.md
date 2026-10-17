# Chess Analysis

A web-based chess analysis product.

## Prerequisites
- Node.js >= 20
- pnpm

## Setup

### Local Development
1. `pnpm install`
2. `pnpm dev`

### Production with Docker Compose
> **Note**: Docker and Docker Compose files are written but NOT built or run; untested until someone builds them in an environment with Docker installed.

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

## Documentation
- [Deployment Guide](docs/DEPLOYMENT.md): Production run, Docker & Compose, complete env table, sizing for 6 cores / 16 GB, proxy/TLS/SSE.
- [Operations Runbook](docs/OPERATIONS.md): Alerting thresholds, runbooks for common failures, metrics & logs indicators.
- [Engine Performance & Load Tests](docs/ENGINE_PERFORMANCE.md): Load benchmarks (1,300+ jobs/min), hardware tuning matrix, sizing recommendations.
- [Architecture](docs/ARCHITECTURE.md): System components, data flow, error hierarchy, terminal state model.
- [Security Policy](docs/SECURITY.md): Threat modeling, input hardening, audit status, container security.

## Features
- **Interactive Chessboard**: Fully responsive, high-performance chessboard with click-to-move, drag-and-drop with illegal move snapback, board flipping (`f`), Lichess/Chess.com style legal move dots (empty squares) and capture rings, check highlights, promotion dialogs, and SVG pieces.
- **Responsive Layout & Viewport Fitting**: Centralized layout system defined in `apps/web/src/styles/layout.css`:
  - **Unified Board Sizing Formula**: The board aspect container uses a single CSS definition: `min(var(--board-avail-w), var(--board-avail-h), 90dvh, 900px)` (replacing any fixed 560px caps). The board dynamically maximizes available width and height up to 90% dvh or 900px maximum.
  - **Desktop (`>= 1100px`)**: Side-by-side two-column grid layout where board, player strip, and eval bar fit within viewport height without vertical page scrolling.
  - **Mid-size Screens (`900px - 1099px`, height `>= 700px`)**: Compact two-column layout (`board-col` plus narrower `panel-col` with tabs and move list) sized so the board, eval bar, player strips, and tab bar all fit inside the viewport without page scroll (`overflow: hidden`), with panels scrolling internally.
  - **Stacked Layout (`< 900px` or portrait orientations `aspect-ratio < 1`)**: Single-column vertical stack with board first (at most `100vw - 2rem`, at most `62dvh`), followed by a sticky tab bar, and the active panel scrolling internally within the remaining height (`100dvh` container with `min-height: 0`). Move navigation buttons remain accessible within a compact container.
- **Game Feel & Accessible Controls**:
  - Selection states announced dynamically via an accessible `aria-live="polite"` region.
  - Undo (`Ctrl+Z`) and Redo (`Ctrl+Y`) moves, Flip board (`f`), New Game, Resign, soft claimable draw notifications, and game-over banners.
  - Full keyboard accessibility (Arrow keys navigate square cursor, Enter/Space selects/moves, Escape deselects).
  - Touch support (`hasTouch`) for tap-to-select, tap-to-move, and mobile drag interactions with minimum 44px hit targets.
- **Game Notation Move List**: Purely memoized (not virtualized) move list rendering with custom prop equality; only the 2 affected move spans re-render on navigation, preserving full DOM stability and native scrolling.
- **Full Game Analysis UI**:
  - **Evaluation Bar**: Real-time White-perspective eval bar with winning percentage height fill, numeric display (`+1.4`, `-0.8`), and checkmate formatting (`M1`, `M2`, `1-0`, `0-1`).
  - **Interactive Evaluation Graph**: SVG eval chart with hover tooltips, turn-based white/black filled segments, clickable ply markers, mistake/blunder highlight dots, and full keyboard seeking support.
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
- **Zero Chess Logic in Web**: All move legality, SAN formatting, FEN serialization, material counting, and arrow coordinates originate purely from `@chess/core`.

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
- **No opening-book labels**: Moves in opening theory are evaluated by engine search heuristics without named opening-book ECO labels.
- **Brilliant is a heuristic**: Brilliant move classification is an algorithmic heuristic combining material sacrifice checks, minimal win-rate loss, and high winning prospects.
- **Classification follows Lichess (not Chess.com)**: Move quality classification methodology is derived from Lichess's open win-percent loss model rather than proprietary Chess.com algorithms.
- **Jobs and cache are in memory and lost on restart**: Analysis job queue and LRU position cache are resident in process memory; restarts clear active jobs and cache entries.
- **Project license pending**: Open-source license selection is currently pending.
- **Docker and compose files written but never built or run**: Dockerfiles and `docker-compose.yml` configurations have been authored according to specifications but have never been built or executed in a production container runtime.
- **Browser WASM uses the lite network (evals differ from native)**: The in-browser WebAssembly Stockfish engine uses the lightweight embedded NNUE network (`nn-lite`), which may produce slightly different centipawn evaluations compared to the full 60MB+ native Stockfish NNUE network.
- **Real-signal graceful shutdown untested on Windows**: Production signal handling (`SIGTERM`/`SIGINT`) relies on POSIX signal semantics; Windows environments terminate processes abruptly, leaving real OS signal propagation untested on Windows.

## Repo Layout
- `apps/web`: Next.js frontend
- `apps/server`: Fastify backend
- `packages/core`: Shared chess and engine types/logic
- `packages/engine`: Engine wrappers


