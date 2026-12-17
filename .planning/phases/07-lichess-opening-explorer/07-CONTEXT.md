# Phase 7: Lichess Opening Explorer - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase delivers the Lichess Opening Explorer panel: users can explore next-move win/draw/loss percentages for the current position from Lichess Masters and Online databases, with speed filtering, ECO/opening names, click-to-navigate, offline resilience (7-day SQLite cache), and Lichess attribution. All API calls are proxied through `@chess/server` reusing the existing `SafeFetcher` (SSRF guard, byte cap, 429 handling) with the Lichess token supplied via server env (never exposed to client). The panel is accessible via the "More" tab menu alongside Engine, Details, Analysis.

Requirements covered: P14-01 through P14-07.
</domain>

<decisions>
## Implementation Decisions

### Panel Placement & Navigation
- **D-01:** Add `explorer` tab (`Opening Explorer`, `data-testid="tab-explorer"`) to `MORE_TABS` (the `... More` menu alongside `Engine`, `Details`, `Analysis`) so `PRIMARY_TABS` (`Summary`, `Lines`, `Play`, `Import`, `Inputs`, `Review`) stays uncrowded at 444px width and all existing tab-bar/responsive tests stay intact. — **Reversibility:** reversible — only a constant array change in the tab definition file; no component API changes.
- **D-02:** Only fetch explorer data when the Explorer panel is active (`isActive`), avoiding unnecessary background API calls during normal game navigation. — **Reversibility:** reversible — a simple guard in the component's effect.

### Lichess API Token & Server Proxy Strategy
- **D-03:** Reuse the server's existing optional `LICHESS_TOKEN` env var (never leaked to client or logs, redacted as already configured in `config.ts` `SECRET_ENV_VARS`) when present; work unauthenticated otherwise (Masters DB still works). — **Reversibility:** reversible — token is optional; removing it only degrades `/lichess` endpoint to 429/401, which the fallback handles.
- **D-04:** Add `EXPLORER_BASE_URL` env override (default `https://explorer.lichess.ovh`) in `apps/server/src/config.ts` (matching `LICHESS_BASE_URL` pattern) so E2E/unit tests use a local fake upstream with zero live network calls. — **Reversibility:** reversible — config change only.
- **D-05:** Proxy `/api/explorer` through `apps/server` reusing `importers/fetcher.ts` serial queue, streaming byte cap, SSRF safeguards, 429 `Retry-After` backoff, and a 7-day SQLite/in-memory cache keyed by `db|normalizedFen|speeds`. — **Reversibility:** costly — touches new route file, cache layer, and fetcher reuse; but all within server package and follows existing patterns.

### Debounce Timing
- **D-06:** `350 ms` client-side debounce on position changes + `AbortController` cancellation for in-flight requests so rapid arrow-key stepping never causes a request storm. — **Reversibility:** reversible — constant in component hook.

### Offline / Fallback UI
- **D-07:** Serve 7-day cached SQLite/memory responses seamlessly when offline/429.
- **D-08:** If uncached and Lichess is unreachable (offline, 429, 401/5xx), show a calm inline fallback banner (`"Explorer unavailable — using local ECO book"` + **Retry** button) alongside local `@chess/core/eco` opening name/book continuations — never crash or trigger a global error banner. — **Reversibility:** reversible — component UI logic only.

### Attribution Display
- **D-09:** Compact subtle attribution line inside the bottom of `OpeningExplorerPanel` (`"Opening stats via Lichess Explorer"` linking to `https://lichess.org/opening`), keeping the main app footer unchanged. — **Reversibility:** reversible — JSX change.

### Speed Filter UX
- **D-10:** Compact pill toggle group (`Bullet`, `Blitz`, `Rapid`, `Classical`, default `Blitz + Rapid + Classical`) shown only when `Lichess Online` is selected, hidden when `Masters` is selected. — **Reversibility:** reversible — component state + conditional render.

### Panel State Persistence
- **D-11:** Persist selected database (`masters` | `lichess`) and speed pills in `localStorage` (`chess.explorerPrefs`). — **Reversibility:** reversible — `localStorage` key only.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Lichess Opening Explorer API
- `https://github.com/lichess-org/api/blob/master/doc/specs/tags/openingexplorer/lichess.yaml` — Official spec for `/lichess` endpoint (params: fen, play, variant, speeds, ratings, since, until, topGames, recentGames, moves, history)
- `https://github.com/lichess-org/api/blob/master/doc/specs/tags/openingexplorer/masters.yaml` — Official spec for `/masters` endpoint (params: fen, play, topGames, recentGames, moves)
- `https://github.com/lichess-org/api/blob/master/doc/specs/schemas/OpeningExplorerLichess.yaml` — Response schema for `/lichess` (white/draws/black totals, moves array with uci, san, averageRating, white/draws/black, opening{eco,name}, topGames, recentGames)
- `https://github.com/lichess-org/api/blob/master/doc/specs/schemas/OpeningExplorerMasters.yaml` — Response schema for `/masters` (white/draws/black totals, moves array with uci, san, averageRating, white/draws/black, opening{eco,name}, topGames)

### Server-Side Integration Points
- `apps/server/src/importers/fetcher.ts` — `SafeFetcher` class (serial queue per upstream, in-flight deduplication, byte cap, 429 retry with `Retry-After`, SSRF redirect validation, in-memory cache with TTL) — **reuse for `/api/explorer` proxy**
- `apps/server/src/importers/lichess.ts` — `LichessSource` pattern (Bearer token via `LICHESS_TOKEN`, `SafeFetcher` usage, PGN streaming) — **reference for auth + fetch pattern**
- `apps/server/src/config.ts` — `getServerConfig()` / `SECRET_ENV_VARS` / `LICHESS_TOKEN` / `LICHESS_BASE_URL` — **add `EXPLORER_BASE_URL` here**
- `apps/server/src/routes/play.ts` — Route pattern (Zod schema, `getPool()`, `getErrorReporter()`, `AbortController` on connection close) — **template for new `explorer.ts` route**

### Client-Side Integration Points
- `apps/web/src/store/chessStore.ts` — Zustand store pattern; new `explorer` slice or component-local state
- `apps/web/src/app/page.tsx` — Tab definitions (`PRIMARY_TABS`, `MORE_TABS`); add `explorer` to `MORE_TABS`
- `apps/web/src/components/ChessBoard.tsx` — Board click handling; Explorer move click should call `goToPath` or `makeMove` depending on mode
- `apps/web/src/utils/apiUrl.ts` — `getApiBaseUrl()` for client → server calls

### Existing Code Patterns
- `packages/core/src/eco.ts` — Local ECO prefix tree (lazy `@chess/core/eco`); **fallback when Lichess unreachable**
- `apps/web/src/styles/tokens.css` — Design tokens (`--surface-1`, `--surface-border`, `--text-primary`, `--primary`, etc.); **no hardcoded hex in v3.0 components**

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `SafeFetcher` (`apps/server/src/importers/fetcher.ts`): Handles serial queue, in-flight deduplication, byte cap, 429 retry, SSRF guard, in-memory cache — **use directly for `/api/explorer` proxy without modification**
- `LichessSource` (`apps/server/src/importers/lichess.ts`): Shows Bearer token injection pattern, PGN/JSON response handling — **adapt for explorer JSON endpoints**
- `getServerConfig()` + `SECRET_ENV_VARS` (`apps/server/src/config.ts`): Token redaction already configured — **add `EXPLORER_BASE_URL` alongside `LICHESS_BASE_URL`**
- `play.ts` route pattern: Zod validation, `getPool()`, `AbortController` on `reply.raw.on('close')`, structured error replies — **copy for `explorer.ts`**
- Zustand store (`apps/web/src/store/chessStore.ts`): Slice-based state; **Explorer can be component-local state (no store slice needed) unless cross-tab sync required**
- Tab system (`apps/web/src/app/page.tsx`): `PRIMARY_TABS` / `MORE_TABS` arrays with `data-testid="tab-<name>"` — **add `explorer` to `MORE_TABS`**
- ECO book (`packages/core/src/eco.ts`): Lazy subpath export, tie-break by fewer plies — **use for offline fallback: `detectGameOpening(fen)` + prefix tree traversal for book continuations**

### Established Patterns
- **Server routes**: Fastify plugin async, Zod schema, `getPool()`/`getErrorReporter()`, AbortController tied to response close, structured error codes (`INVALID_REQUEST`, `ENGINE_UNAVAILABLE`, `UPSTREAM_RATE_LIMITED`, etc.)
- **Client fetch**: `getApiBaseUrl()` + `fetch` + JSON, errors surfaced via Zustand `error` state → `ErrorBanner`
- **Design tokens**: All colors via CSS variables (`var(--surface-1)`, `var(--primary)`, etc.) — no hardcoded hex
- **Lazy loading**: Dynamic `import()` for heavy components (`ReviewPanel`, `ImportTab`); **Explorer panel should be lazy-loaded**
- **Cache keys**: Normalized FEN (remove move counters, standardize en passant) — `normalizeFenKey` in `@chess/core` or replicate

### Integration Points
- **Server**: New route `apps/server/src/routes/explorer.ts` → registered in `apps/server/src/app.ts`
- **Client**: New component `apps/web/src/components/OpeningExplorerPanel.tsx` → lazy-loaded in `page.tsx` → mounted when `activeTab === 'explorer'`
- **Store**: No new slice needed; panel fetches via `fetch('/api/explorer?fen=...')` and manages its own local state (database selector, speed pills, data, loading/error)
- **Board navigation**: Explorer move click → `chessStore.goToPath(path)` (analysis/review) or `chessStore.makeMove(san)` (play mode)

</code_context>

<specifics>
## Specific Ideas

- **Explorer panel layout**: Two-column on desktop (database selector + speed pills left, moves table right), stacked on mobile. Moves table shows: SAN, Win% bar (green/gray/red for W/D/L), average rating, ECO badge.
- **Win% bar**: Reuse existing eval bar pattern — horizontal bar with three segments (white/draw/black) proportional to totals; tooltip on hover shows exact counts.
- **ECO badge**: Small pill with ECO code + name (from Lichess response `opening.eco` / `opening.name`); click → filter? (deferred)
- **Retry button**: In fallback banner, triggers a fresh fetch with current FEN + selected filters.
- **Loading state**: Skeleton rows (3-4) while fetching; debounce indicator (subtle spinner) when rapid navigation detected.
- **Tests**: Unit tests for server route (mock SafeFetcher), component tests for panel (mock `/api/explorer`), E2E for happy path (open panel, switch DB, click move → board updates).

</specifics>

<deferred>
## Deferred Ideas

- **P14-F01**: Rating-band and date-range (since/until) filters for the Lichess online database — future phase
- **P14-F02**: Per-user Lichess token in a settings UI (v3.0 uses shared server-env token) — future phase
- **Panel history/back navigation**: Browser back button inside explorer — deferred
- **Explorer move preview on hover**: Show resulting position on board without committing — deferred

None — discussion stayed within phase scope
</deferred>

---

*Phase: 7-Lichess Opening Explorer*
*Context gathered: 2026-12-04*