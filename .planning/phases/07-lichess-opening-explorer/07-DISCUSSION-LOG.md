# Phase 7: Lichess Opening Explorer - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-04
**Phase:** 7-Lichess Opening Explorer
**Areas discussed:** Panel Placement & Navigation, Lichess API Token & Server Proxy Strategy, Debounce Timing, Offline / Fallback UI, Attribution Display, Speed Filter UX, Panel State Persistence

---

## Panel Placement & Navigation

| Option | Description | Selected |
|--------|-------------|----------|
| New tab in main layout | Alongside Summary, Lines, Engine, Details, Play, Review, Import | |
| Add to MORE_TABS (… More menu) | Keeps PRIMARY_TABS uncrowded at 444px; existing tests intact | ✓ |
| Collapsible side panel | Contextual, appears when relevant | |
| Modal/drawer | On-demand, less intrusive | |

**User's choice:** Add `explorer` to `MORE_TABS` (… More menu alongside Engine, Details, Analysis). Only fetch explorer data when the Explorer panel is active (`isActive`), avoiding unnecessary background API calls.

**Notes:** This keeps the primary tab bar clean (6 tabs at 444px width) and preserves all existing tab-bar/responsive tests. The lazy-loading pattern for tabs already exists (`ReviewPanel`, `ImportTab`).

---

## Lichess API Token & Server Proxy Strategy

| Option | Description | Selected |
|--------|-------------|----------|
| Shared server-env token only (MVP) | Single `LICHESS_TOKEN` in server env; panel shows same data to everyone | ✓ |
| Token optional — Masters-only fallback | If no token, panel works with Masters DB; `/lichess` fails gracefully | ✓ |
| Per-user token in settings UI | Deferred to P14-F02 | |

**User's choice:** Reuse existing optional `LICHESS_TOKEN` env var (never leaked to client/logs, redacted via `SECRET_ENV_VARS`). Work unauthenticated otherwise (Masters DB still works). Add `EXPLORER_BASE_URL` env override (default `https://explorer.lichess.ovh`) in `config.ts` for testability. Proxy `/api/explorer` through server reusing `SafeFetcher` (serial queue, byte cap, SSRF, 429 backoff, 7-day SQLite/in-memory cache keyed by `db|normalizedFen|speeds`).

**Notes:** The `SafeFetcher` already handles all the hard parts (SSRF, byte cap, 429 retry, serial queue per upstream, in-flight deduplication). The `LICHESS_TOKEN` is already wired in `config.ts` and used by `LichessSource`. This is a pure reuse/extension, not new infrastructure.

---

## Debounce Timing

| Option | Description | Selected |
|--------|-------------|----------|
| 300 ms | Pitfalls research suggestion | |
| 350 ms | Slightly more conservative, good balance | ✓ |
| 500 ms | More conservative, standard UX debounce | |
| Configurable via env | `OPENING_EXPLORER_DEBOUNCE_MS` for production tuning | |

**User's choice:** `350 ms` client-side debounce on position changes + `AbortController` cancellation for in-flight requests so rapid arrow-key stepping never causes a request storm.

**Notes:** The `AbortController` cancellation is critical — without it, debounce alone still queues requests that complete out of order. The combination ensures only the latest position's request proceeds.

---

## Offline / Fallback UI

| Option | Description | Selected |
|--------|-------------|----------|
| Stale-while-revalidate | Show cached data with "cached X min ago" badge; refresh in background | Partial |
| Empty state + retry button | "Unable to load" with Retry; no stale data | Partial |
| Local ECO fallback | When both DBs fail, fall back to `@chess/core/eco` prefix tree | ✓ |

**User's choice:** Serve 7-day cached SQLite/memory responses seamlessly when offline/429. If uncached and Lichess is unreachable (offline, 429, 401/5xx), show a calm inline fallback banner (`"Explorer unavailable — using local ECO book"` + **Retry** button) alongside local `@chess/core/eco` opening name/book continuations — never crash or trigger a global error banner.

**Notes:** This is a hybrid: cached = seamless; uncached failure = local ECO fallback + retry. The local ECO book (`packages/core/src/eco.ts`) already provides opening name + book continuations from the generated prefix tree.

---

## Attribution Display

| Option | Description | Selected |
|--------|-------------|----------|
| Footer badge in panel | "Powered by Lichess" with link to lichess.org | |
| Inline near database selector | Small text "Data from Lichess Masters / Online databases" | |
| Compact line at panel bottom | "Opening stats via Lichess Explorer" linking to lichess.org/opening | ✓ |

**User's choice:** Compact subtle attribution line inside the bottom of `OpeningExplorerPanel` (`"Opening stats via Lichess Explorer"` linking to `https://lichess.org/opening`), keeping the main app footer unchanged.

**Notes:** Per Lichess ToS, attribution required. This placement is visible but unobtrusive.

---

## Speed Filter UX

| Option | Description | Selected |
|--------|-------------|----------|
| Checkbox group (4 checkboxes) | Multi-select, explicit | |
| Dropdown with multi-select | Space-saving, familiar pattern | |
| Pill toggle group | Visual, quick to scan | ✓ |

**User's choice:** Compact pill toggle group (`Bullet`, `Blitz`, `Rapid`, `Classical`, default `Blitz + Rapid + Classical`) shown only when `Lichess Online` is selected, hidden when `Masters` is selected.

**Notes:** The `/masters` endpoint doesn't support speed filters; `/lichess` does. Conditional render avoids confusing UI.

---

## Panel State Persistence

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, in localStorage | Remember selected DB, speed pills, open/closed | ✓ |
| No, reset each session | Always starts at defaults (Masters + all speeds) | |

**User's choice:** Persist selected database (`masters` | `lichess`) and speed pills in `localStorage` (`chess.explorerPrefs`).

**Notes:** Uses existing `localStorage` pattern (engine profiles persisted at `chess.engineProfile`). Simple key, no versioning needed for MVP.

---

## the agent's Discretion

None — all decisions were explicitly specified by the user.

## Deferred Ideas

- **P14-F01**: Rating-band and date-range (since/until) filters for the Lichess online database
- **P14-F02**: Per-user Lichess token in a settings UI (v3.0 uses shared server-env token)
- **Panel history/back navigation**: Browser back button inside explorer
- **Explorer move preview on hover**: Show resulting position on board without committing

These were noted in REQUIREMENTS.md as Future Requirements and explicitly deferred.