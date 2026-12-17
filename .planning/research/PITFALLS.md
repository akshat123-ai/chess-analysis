# Pitfalls Research

**Domain:** Chess Analysis Web App — v3.0 Interactive Features  
**Researched:** 2026-12-04  
**Confidence:** HIGH

---

## Critical Pitfalls

### Pitfall 1: SVG EvalGraph Pan/Zoom — Coordinate Space Mismatch

**What goes wrong:**
Pan/zoom transformations applied via `transform="matrix(...)"` on a `<g>` wrapper break all existing coordinate math in `EvalGraph.tsx` (`getX()`, `getY()`, `handlePointerDown` click-to-navigate, hover hit-testing circles, current-ply marker, critical-marker symbols). The graph renders correctly but interactions map to wrong ply indices; tooltips appear at wrong positions; click-to-navigate jumps to wrong moves.

**Why it happens:**
The current code assumes **identity transform** between SVG user space (viewBox 0–600 × 120) and the plot coordinate system (`getX(index) = paddingX + (index/maxPly) * plotWidth`). Adding pan/zoom via a transform on the plot `<g>` introduces a second coordinate space (screen → viewBox → transformed plot). Existing `clientX → viewBox X → data index` math ignores the transform. `getScreenCTM()` on the inner `<g>` returns the combined matrix, but callers must invert it to map pointer events back to data space.

**How to avoid:**
1. **Single source of truth for transform** — Store pan/zoom state as `{ scale, translateX, translateY }` in React state. Derive the `<g transform="matrix(...)">` from it; never read back from DOM.
2. **Coordinate helpers** — Add `screenToData(clientX, clientY)` and `dataToScreen(dataX, dataY)` that use the authoritative state (or `svg.getScreenCTM().inverse()` on the transformed `<g>`).
3. **Refactor ALL callers** — `getX()`, `getY()`, `handlePointerDown`, hover circles (`cx={getX(idx)}`), current-ply marker, critical markers, and tooltip positioning must route through `dataToScreen`. Tooltip `top/left` in the outer `div` (not SVG) needs `dataToScreen` + container rect.
4. **Wheel zoom anchored to cursor** — On wheel, compute `dataX = screenToData(e.clientX, e.clientY).x`, update `scale`, then set `translateX = e.clientX - dataX * scale - svgRect.left`. This keeps the data point under the cursor fixed.
5. **Pan via pointer capture** — On `pointerdown` (left drag on background), `setPointerCapture`, track delta in data space: `translateX += dx / scale`. Release on `pointerup` / `pointercancel`.

**Warning signs:**
- Tooltip appears offset from hover target after first zoom
- Click near left edge jumps to ply 0; click near right edge jumps to last ply regardless of zoom
- Critical markers (?, ⁇, ✕) drift from their data points when panned
- Current-ply vertical line doesn't align with the hovered point

**Phase to address:** Phase 7 (R6 Interactive EvalGraph) — Tracer plan must establish transform state + coordinate helpers BEFORE any interaction work.

---

### Pitfall 2: SVG EvalGraph — Wheel Zoom vs. Drag Pan vs. Page Scroll Conflict

**What goes wrong:**
- Wheel over graph scrolls the page *and* zooms the graph (or neither, depending on `passive` listener).
- Drag-to-pan steals pointer events from click-to-navigate, hover tooltips, and right-click annotation gestures on the board (if graph overlaps board on mobile).
- Touch pan on mobile scrolls the page instead of panning the graph.

**Why it happens:**
- Default `wheel` listener on `<svg>` or wrapper `div` without `{ passive: false }` → browser may treat it as passive, `preventDefault()` ignored → page scrolls.
- Using React synthetic `onWheel` / `onPointerDown` attaches listeners that can't reliably call `preventDefault()` on the native event in time (React 18+ uses passive by default for wheel/touch).
- No gesture classification: Ctrl/Cmd+wheel should zoom, bare wheel should pan (or vice versa), trackpad two-finger scroll should pan, pinch should zoom.
- Pointer capture on drag pan not released on `pointercancel` (touch interrupted by system gesture) → subsequent clicks misbehave.

**How to avoid:**
1. **Attach raw listeners with `{ passive: false }`** — In a `useEffect`, `svgRef.current.addEventListener('wheel', onWheel, { passive: false })`; same for `pointerdown`/`pointermove`/`pointerup`/`pointercancel`.
2. **Classify wheel intent** — Mirror `react-svg-canvas` / `obsidian-ink` logic: `ctrlKey || metaKey` → zoom; `shiftKey` → horizontal pan; trackpad (`deltaMode === 1`, `Math.abs(deltaY) < 5`, high frequency) → pan; mouse notch (`deltaY % 120 === 0`) → zoom.
3. **Only `preventDefault()` when consuming** — If zoom at min/max scale, or pan at bounds, *don't* preventDefault → let page scroll.
4. **Space+drag or right-drag for pan** — Reserve bare left-drag for click-to-navigate / hover. Space+drag (like Obsidian, Figma) or right-drag (like Lichess analysis board) avoids stealing click/hover.
5. **Pointer capture cleanup** — Always `releasePointerCapture` in `pointerup` AND `pointercancel`; store `pointerId` per interaction.

**Warning signs:**
- Page scrolls while zooming graph with mouse wheel
- Graph pans but page also scrolls (jitter)
- Touch drag on mobile scrolls page, graph doesn't move
- After interrupted touch drag, clicks on graph misbehave

**Phase to address:** Phase 7 (R6 Interactive EvalGraph) — Interaction tracer plan.

---

### Pitfall 3: SVG EvalGraph — Tooltip Positioning & Clipping at Edges

**What goes wrong:**
Tooltip (currently `absolute top-2 right-3` in the card) clips at right/bottom edges of the card when hovered point is near edge. On zoom, tooltip position doesn't track the data point (fixed `top-2 right-3`). Tooltip may overlap the current-ply marker or critical markers.

**Why it happens:**
Tooltip position is hardcoded in CSS, not computed from the hovered data point's screen position. The current tooltip is a sibling of the SVG, positioned relative to the card, not the data point. No flip/shift logic for viewport edges.

**How to avoid:**
1. **Compute tooltip anchor in screen space** — Use `dataToScreen(hoveredPoint.x, hoveredPoint.y)` + card rect to get `clientX, clientY`.
2. **Flip logic** — If `clientX + tooltipWidth > cardRight`, anchor right; else left. If `clientY + tooltipHeight > cardBottom`, anchor bottom; else top.
3. **Render tooltip in a portal or fixed-position overlay** — Append to `document.body` or a fixed-position container to avoid `overflow: hidden` on ancestors (the card has `overflow-visible` on SVG but tooltip is in card flow).
4. **Debounce reposition on zoom/pan** — Tooltip must reposition on every transform change; use `requestAnimationFrame` or CSS `transform: translate()` on the tooltip for smooth tracking.
5. **Arrow pointer** — Add a small triangle pointing to the data point (CSS border trick or SVG `<path>` in tooltip).

**Warning signs:**
- Tooltip cut off at right edge on wide graphs
- Tooltip jumps to fixed corner on zoom
- Tooltip overlaps the point it describes

**Phase to address:** Phase 7 (R6/R7 EvalGraph + Tooltips) — Tooltip tracer plan.

---

### Pitfall 4: SVG EvalGraph — Click vs. Drag Disambiguation

**What goes wrong:**
- Click-to-navigate fires after a drag-pan (drag ends, `pointerup` triggers click handler).
- Right-click for annotation (on board) fires when right-clicking graph background (if context menu not prevented).
- Double-click zooms in but also triggers two click-to-navigate events.

**Why it happens:**
- Current `handlePointerDown` on SVG does `onSelect` immediately on `pointerdown` (line 404-416). No drag threshold.
- Right-click (`button === 2`) not handled → browser context menu appears.
- No `pointermove` threshold to distinguish click from drag.

**How to avoid:**
1. **Drag threshold** — On `pointerdown`, record `startX, startY, startTime`. On `pointerup`, if `distance < 5px` AND `time < 200ms` → treat as click; else ignore click.
2. **Right-click handling** — Add `onContextMenu={e => e.preventDefault()}` on SVG wrapper. Right-drag on graph background = pan (if implemented). Right-click on point = could show context menu (copy FEN, jump to move, etc.).
3. **Double-click** — Track `lastClickTime`; if `< 300ms` → zoom in anchored to point; suppress single-click navigation.

**Warning signs:**
- Navigation jumps after panning
- Context menu appears on graph right-click
- Double-click zooms but also navigates

**Phase to address:** Phase 7 (R6 Interactive EvalGraph) — Interaction tracer plan.

---

### Pitfall 5: Play-Mode Premoves — Race Condition: Premove Execution vs. Engine Reply

**What goes wrong:**
User queues a premove while `isThinking: true` (engine computing). Engine reply arrives *after* user's premove is executed. Two outcomes:
- **Case A:** Engine move applied first → position changes → premove now illegal (wrong turn, piece moved, in check) → premove discarded silently or throws.
- **Case B:** Premove applied first → engine replies to *old* position → engine move illegal in new position → server returns error or applies to wrong position → game state desync.

**Why it happens:**
`requestEnginePlayMove` (chessStore.ts:1339) sets `isThinking: true`, POSTs to `/api/play/move`, awaits response, then calls `makeMove(data.move)`. There is **no premove queue** in the store. If a premove is added to the tree during `isThinking: true`, the subsequent `makeMove` from engine reply operates on a tree that already has the premove node — but the engine computed its move from the *pre-premove* FEN.

**How to avoid:**
1. **Premove queue in store** — Add `playMode.premoveQueue: string[]` (UCI moves). UI enqueues on premove gesture; `requestEnginePlayMove` checks queue *before* POSTing.
2. **Engine reply validates against current position** — Server `/api/play/move` already validates FEN (line 37-42). Client must send *current* FEN (after any premoves) with the request. But: engine already computed from old FEN → stale computation.
3. **Better: Cancel engine request on premove** — When user adds premove while `isThinking: true`, abort the in-flight fetch (`AbortController` from reply raw `close` handler at line 75-79). Re-request with new FEN *after* premove applied. This wastes one engine think but guarantees consistency.
4. **Or: Defer engine request until premove resolved** — If `premoveQueue.length > 0`, don't request engine move. After user's turn (premove executes), then request engine. But this changes turn order: user premove → engine → user → engine... which is correct for premove semantics.
5. **Legality via `@chess/core`** — Before executing premove, call `pos.applyMove(premoveUci)` (returns `{ position, san }` or throws). If illegal, discard premove, show toast.

**Warning signs:**
- Engine makes a move that was already played by premove
- Game state shows two engine moves in a row
- "Invalid move" error from `makeMove` after engine reply
- Premove disappears silently when engine replies

**Phase to address:** Phase 7 (P13 Play-Mode Premoves) — Tracer must establish premove queue + engine request coordination BEFORE UI.

---

### Pitfall 6: Play-Mode Premoves — Illegal Premove Rollback & In-Check Restrictions

**What goes wrong:**
- User premoves a move that leaves their king in check after engine's reply (e.g., premove Nf3, engine plays Qh4# — premove illegal).
- User premoves a capture but engine doesn't capture that piece → premove tries to capture empty square.
- Castle premove: user premoves O-O, but engine's move removes castling rights (e.g., moves rook) → premove illegal.
- Premove while in check: user tries to premove but it's currently their turn and they're in check → should block premove (only legal moves allowed when in check).

**Why it happens:**
Lichess allows "pseudo-legal" premoves (piece movement rules only, ignores check). Chess.com requires premove to be legal *after* opponent's move. The question says "legality via @chess/core" — `@chess/core` has `ChessPosition.legalTargets(from)` which returns only legal moves (respects check). Premove needs *pseudo-legal* targets (piece movement only) for UI highlight, but *legal* validation at execution time.

**How to avoid:**
1. **Two validation modes** — `getPseudoLegalTargets(sq)` for UI highlight (piece movement only, ignores check, allows captures on empty squares). `getLegalTargets(sq)` for execution (current `legalTargets`).
2. **Execution-time validation** — When engine reply arrives, before executing queued premove: `const nextPos = pos.applyMove(premoveUci)`; if throws → discard premove, show "Premove cancelled: illegal after opponent's move" toast, request engine move for *current* position.
3. **In-check block** — If `pos.isCheck()` and it's user's turn, disable premove UI (show "Cannot premove while in check").
4. **Castling premove** — Validate castling rights at execution time: `pos.canCastle(side)` on the *post-engine* position.
5. **Visual feedback** — Highlight premove destination with dashed arrow; on illegal execution, flash red and remove.

**Warning signs:**
- Premove executes but leaves king in check (illegal position)
- Premove captures own piece / empty square
- Castle premove executes through check or after rights lost
- No feedback when premove discarded

**Phase to address:** Phase 7 (P13 Play-Mode Premoves) — Core legality tracer + UI plan.

---

### Pitfall 7: Play-Mode Premoves — Right-Click Cancel Conflicts with ChessBoard Annotation Gestures

**What goes wrong:**
ChessBoard right-click (button 2) starts annotation drag (arrow/highlight) at `handleSquareDown` line 523-527. If premove uses right-click to cancel (standard UX: right-click anywhere on board cancels premove), the right-click is consumed by annotation logic → premove not cancelled, annotation ring/arrow added instead.

**Why it happens:**
ChessBoard has no concept of "play mode premove active". Its `handleSquareDown` unconditionally treats `button === 2` as annotation start. The premove cancel handler would need to intercept *before* ChessBoard, but both are on the same board squares.

**How to avoid:**
1. **Different gesture for premove cancel** — Use **Escape key** (already standard) or **left-click on premove origin square** (tap to cancel, like Lichess mobile). Right-click reserved for annotations.
2. **Or: Context-aware ChessBoard** — Pass `playMode.active && premoveQueue.length > 0` to ChessBoard. In `handleSquareDown`, if premove active AND right-click on a square *not* starting an annotation drag (distance < 10px on up) → cancel premove instead of adding highlight. But this couples ChessBoard to play mode.
3. **Or: Premove cancel button in PlayPanel** — Add "Cancel Premove" button (visible when premove queued). No gesture conflict.
4. **Best: Escape + Click-premove-origin** — Lichess mobile: tap the premove's from-square to cancel. Desktop: Escape. Right-click stays for annotations.

**Warning signs:**
- Right-click on board adds annotation ring instead of cancelling premove
- Premove highlight persists after right-click
- User frustrated: "I right-clicked to cancel but got an arrow"

**Phase to address:** Phase 7 (P13 Play-Mode Premoves) — UX decision in tracer, then ChessBoard integration plan.

---

### Pitfall 8: Play-Mode Premoves — Queued Premove Semantics (Multiple Premoves)

**What goes wrong:**
- User queues 2+ premoves (e.g., anticipating forced sequence). Engine replies. First premove executes. Second premove now evaluated against *new* position (after first premove + engine move). If illegal, discarded. But UI still shows both premoves highlighted.
- User queues premove A, then changes mind, queues premove B (different move). Old premove A should be replaced, not queued.

**Why it happens:**
No queue data structure in store. Single `premove` variable overwritten. Lichess allows only 1 premove. Chess.com allows up to 5. The milestone says "single or queued premoves" — implies Chess.com-style queue.

**How to avoid:**
1. **Explicit queue array** — `playMode.premoveQueue: string[]`. UI: right-click / Escape clears queue. Click new premove → if queue empty, push; if queue has moves, replace last (or push if "queue mode" toggle).
2. **Execution loop** — After engine move, while `queue.length > 0`: shift first, validate legal, execute, if illegal → clear queue, break, request engine for current position.
3. **UI shows queue** — Numbered badges on from-squares (1, 2, 3...). Hover shows full sequence.
4. **Max queue length** — Cap at 5 (Chess.com) or 1 (Lichess-style toggle).

**Warning signs:**
- Second premove executes from wrong position
- Changing premove adds to queue instead of replacing
- Queue grows unbounded

**Phase to address:** Phase 7 (P13 Play-Mode Premoves) — Queue tracer plan.

---

### Pitfall 9: Lichess Opening Explorer Proxy — Rate Limit (429) Handling & Retry Storms

**What goes wrong:**
- Frontend requests opening explorer for every position change (ply navigation). 100-ply game → 100 requests in seconds → 429.
- Server `SafeFetcher` retries on 429 (line 171-175) with `waitMs = Math.min(retryAfterSec * 1000, 2000)`. If many clients hit 429 simultaneously, all retry at ~2s → thundering herd → more 429s.
- No client-side caching → repeated requests for same FEN within a game.

**Why it happens:**
`SafeFetcher` (fetcher.ts) has in-memory cache (line 35) and per-upstream serial queue (line 34), but:
- Cache key is full URL (includes `speeds`, `ratings`, `moves`, `recentGames`, `topGames`, `history`, `until`, `play`). Slightly different params = cache miss.
- No `Retry-After` header propagation to client → client doesn't know to back off.
- No shared cache across requests for same FEN with different filters.

**How to avoid:**
1. **Canonical cache key** — Normalize FEN (trim move counters, halfmove clock) + variant. Cache by canonical FEN + variant only. Filters (`speeds`, `ratings`, etc.) applied client-side on cached response (or server merges).
2. **Client-side cache + stale-while-revalidate** — Web cache in IndexedDB or memory (React Query / SWR). On FEN change, show cached instantly, fetch fresh in background.
3. **Debounce requests** — Only request after 300ms idle on position. User navigating rapidly with arrow keys → single request for final position.
4. **Server: Exponential backoff + jitter** — On 429, `waitMs = retryAfterSec * 1000 + random(0, 1000)`. Don't cap at 2000ms; respect `Retry-After` fully.
5. **Server: Return 429 with `Retry-After` to client** — Propagate upstream `Retry-After` header. Client shows "Opening explorer rate limited, retry in Xs".
6. **Offline/timeout fallback** — Already in `SafeFetcher` (timeout → `IMPORT_TIMEOUT`, network error → `UPSTREAM_UNAVAILABLE`). Ensure UI gracefully degrades: show "Opening explorer unavailable" with cached data if any.

**Warning signs:**
- Console: repeated 429 from `/api/import/lichess` (or proxy route)
- Opening explorer panel shows spinner forever
- Server logs: "UPSTREAM_RATE_LIMITED" floods

**Phase to address:** Phase 7 (P14 Lichess Opening Explorer) — Server proxy tracer + client cache plan.

---

### Pitfall 10: Lichess Opening Explorer Proxy — ToS / Attribution Requirements

**What goes wrong:**
App displays opening explorer data without required attribution → Lichess blocks IP / revokes access. ToS requires: "All requests MUST include a User-Agent header with your website URL or application name or contact email." Opening explorer runs on `explorer.lichess.org` (separate hostname).

**Why it happens:**
`SafeFetcher` sets `User-Agent: config.userAgent` (line 115). If `userAgent` is generic ("node-fetch", "ChessApp"), Lichess may reject. Opening explorer now requires authentication (blog post 2026-03: "The Opening Explorer now requires authentication").

**How to avoid:**
1. **Set proper User-Agent** — `config.userAgent = "ChessAnalysisApp/3.0 (https://yourdomain.com; contact@yourdomain.com)"` in server config.
2. **Authentication** — If Lichess requires token for explorer, add OAuth / Personal Access Token to server config. Proxy requests with `Authorization: Bearer <token>`.
3. **Attribution in UI** — "Opening data from Lichess.org" link near explorer panel.
4. **Monitor 401/403** — Treat as config error, alert admin.

**Warning signs:**
- 401 Unauthorized from `explorer.lichess.org`
- 403 Forbidden after working initially
- Lichess blog announces auth requirement

**Phase to address:** Phase 7 (P14) — Config tracer plan.

---

### Pitfall 11: Theme Parity — Dark Mode Contrast Failures on Chart Colors

**What goes wrong:**
EvalGraph line (`stroke="#38bdf8"`), area fill (`rgba(59,130,246,0.15)`), critical markers (amber `#f59e0b`, red `#ef4444`, purple `#a855f7`), current-ply marker (`#facc15`), baseline (`var(--text-muted)`), 50% label (`var(--text-secondary)`) — all hardcoded or token-referenced but **not verified against both themes**. Dark mode: light blue line on dark surface may pass; amber/red/purple markers on dark may fail 3:1 non-text contrast (WCAG 1.4.11). Light mode: light blue on light surface may fail.

**Why it happens:**
Colors chosen for one theme (likely dark). CSS variables `--surface-1`, `--surface-2`, `--text-primary`, `--text-secondary`, `--text-muted` adapt, but hardcoded hex colors (`#38bdf8`, `#f59e0b`, etc.) do not. `EvalGraph.tsx` uses both: `stroke="#38bdf8"` (hardcoded) and `stroke="var(--text-muted)"` (token). Area fill `rgba(59,130,246,0.15)` is hardcoded blue with opacity.

**How to avoid:**
1. **Design tokens for ALL chart colors** — Add `--chart-line`, `--chart-area`, `--chart-marker-mistake`, `--chart-marker-blunder`, `--chart-marker-missedwin`, `--chart-current-ply`, `--chart-baseline`, `--chart-axis-label` to `tokens.css` with dark/light values.
2. **Verify with axe + manual** — Run `axe-core` on both themes; check 1.4.11 (non-text contrast 3:1) for line, markers, area boundaries. Check 1.4.3 (text 4.5:1) for axis labels, tooltip text.
3. **Semantic token mapping** — Don't use raw hex. Map: `--chart-line` → `var(--primary)` or new token. `--chart-marker-mistake` → `var(--warning)` / amber token with verified contrast.
4. **Test at zoom levels** — Zoom changes effective stroke width; thin lines may drop below contrast threshold.
5. **Forced-colors mode** — Ensure `forced-color-adjust: none` on SVG or use `currentColor` / system colors for high-contrast Windows mode.

**Warning signs:**
- axe reports "Elements must have sufficient color contrast" on SVG paths/circles
- Manual check: markers invisible in light mode
- Baseline dashed line disappears in one theme

**Phase to address:** Phase 7 (R12 Theme Parity + NFR2 Accessibility) — Token audit tracer + axe verification plan.

---

### Pitfall 12: Theme Parity — Dynamically Announced Content (Live Regions) Not Updated

**What goes wrong:**
- Play mode: "Stockfish is thinking..." banner appears/disappears (line 52-60 in PlayPanel.tsx). No `aria-live` → screen readers don't announce.
- Engine move played → board updates silently. No announcement of "Engine played e4".
- Game result banner appears (line 63-70). No `role="alert"` or `aria-live="assertive"`.
- EvalGraph tooltip on hover: keyboard navigation (ArrowLeft/Right) moves `focusedIndex` but tooltip content changes without announcement.
- Opening explorer panel loads data → no "Opening stats loaded" announcement.

**Why it happens:**
Components use visual state changes (conditional rendering) without ARIA live regions. `PlayPanel` has `playMode.isThinking` and `playMode.gameResult` but no `aria-live`. `EvalGraph` keyboard handler updates `focusedIndex` but tooltip is a sibling `div`, not a live region.

**How to avoid:**
1. **Persistent live region in layout** — Add `<div id="a11y-announcer" aria-live="polite" aria-atomic="true" class="sr-only" />` at app root. Provide `announce(message: string)` hook that sets textContent.
2. **Play mode announcements** — On `isThinking` true: `announce("Stockfish is thinking")`. On engine move: `announce("Engine played e4")`. On game result: `announce("Game over, White wins by checkmate", "assertive")`.
3. **EvalGraph keyboard navigation** — On ArrowLeft/Right, `announce("Move 12, Knight f3, evaluation +0.3, White 55 percent")` using focused point data.
4. **Opening explorer** — On data load: `announce("Opening explorer loaded, 5 moves available")`.
5. **Debounce rapid announcements** — Arrow key held → debounce 300ms, announce final position.

**Warning signs:**
- Screen reader silent on engine move
- Game result not announced
- Keyboard nav on graph doesn't speak move info

**Phase to address:** Phase 7 (NFR2 Accessibility) — Live region tracer + integration into each feature plan.

---

### Pitfall 13: Theme Parity — Focus Traps in Tooltips / Popovers

**What goes wrong:**
- EvalGraph tooltip (line 521-543) is `pointer-events-none` but keyboard focus can land on it if tab order includes it (it's a `div` in flow). Tooltip has no `tabIndex=-1`.
- PromotionDialog, CoachCard, any modal/popover: focus not trapped → Tab escapes to background.
- PlayPanel "Start Game" button focused, user opens game, focus stays on hidden button.

**Why it happens:**
No focus management utilities. React portals (if used) don't auto-trap. `PromotionDialog` likely renders in place, not portal. `CoachCard` tooltips similar.

**How to avoid:**
1. **Focus trap hook** — `useFocusTrap(ref, enabled)` that on enable: stores `document.activeElement`, sets `ref.current.focus()`, adds `keydown` listener for Tab/Shift+Tab cycling within `ref.current.querySelectorAll(focusableSelector)`. On disable: restores previous focus.
2. **Tooltip: `tabIndex=-1` + `role="tooltip"`** — Ensure tooltip never receives focus. Keyboard nav on graph uses `focusedIndex` state, not DOM focus on tooltip.
3. **Modal/popover: `role="dialog"` + `aria-modal="true"` + focus trap** — Apply to PromotionDialog, any future modals.
4. **Focus restoration** — PlayPanel start → game starts → focus should move to board (ChessBoard has `tabIndex=0`). On game end → focus to PlayPanel "Start New Game" button.

**Warning signs:**
- Tab cycles into tooltip
- Escape closes dialog but focus lost to `<body>`
- Keyboard user can't reach board after game start

**Phase to address:** Phase 7 (NFR2 Accessibility) — Focus trap utility tracer + component integration plans.

---

### Pitfall 14: Performance — First-Load Bundle Budget Exceeded by v3.0 Features

**What goes wrong:**
Adding pan/zoom logic (matrix math, gesture handlers), premove queue + engine coordination, opening explorer panel + proxy types, axe-core (if added to bundle), focus trap utilities, live region announcer → pushes first-load JS over 610,092 bytes (current 443 KB = 72% of budget). v2.0 already uses 72%; v3.0 has ~167 KB headroom. But:
- Pan/zoom: ~5-10 KB (math + gestures)
- Premove logic: ~3-5 KB
- Opening explorer panel: ~8-15 KB (UI + types + cache)
- axe-core: **~100 KB minified** — MUST NOT be in first-load. Only in dev/E2E.
- Focus trap / live region: ~2-3 KB

**Why it happens:**
- Importing utilities at top level in page/components → bundled in first-load chunk.
- Next.js `apps/web` uses App Router; `manifest.rootMainFiles` + `pagesChunkGroupBootstrapParams['/page'].otherChunks` + `polyfillFiles` = first-load. Any component imported in `page.tsx` or layout.tsx or their direct children ends up in first-load.
- `EvalGraph` already in first-load (used on main page). Adding pan/zoom there adds to first-load.
- `PlayPanel` already in first-load. Premove logic added there adds to first-load.
- Opening explorer panel: if imported in `AnalysisPanel` (which is in first-load), it adds to first-load.

**How to avoid:**
1. **Lazy-load heavy features** — `const OpeningExplorerPanel = dynamic(() => import('./OpeningExplorerPanel'), { ssr: false })`. Same for any heavy sub-component.
2. **Move pan/zoom to separate chunk** — If `EvalGraph` stays in first-load, pan/zoom logic must be in same chunk (it's part of EvalGraph). But: extract gesture handlers to a lazy-loaded module? Not worth it; pan/zoom is small. Budget headroom covers it.
3. **axe-core ONLY in test/e2e** — Never import in app code. Use `npm run test:a11y` separate script that runs axe in Playwright.
4. **Bundle budget test as gate** — `pnpm --filter @chess/web test:bundle-budget` runs on every commit (already enforced). CI fails if exceeded.
5. **Audit imports** — `pnpm --filter @chess/web build && npx next-bundle-analyzer` to visualize chunks. Ensure `lz-string`, `@chess/core/eco`, Stockfish WASM stay out of first-load (already verified).
6. **Tree-shakeable utilities** — Write pan/zoom math as pure functions, import only what's used.

**Warning signs:**
- `test:bundle-budget` fails on CI
- Bundle analyzer shows new chunks in first-load
- `axe-core` appears in `.next/analyze/client.html` first-load treemap

**Phase to address:** Phase 7 (all features) — Each plan must include "bundle budget check" verification step. Phase 8 (Integration Testing) — Final budget gate.

---

### Pitfall 15: Performance — Ply-Step Render Budget (<17ms) Exceeded by EvalGraph Re-renders

**What goes wrong:**
Pan/zoom state changes on every wheel/pointermove → React re-renders `EvalGraph` → recalculates `points`, `pathD`, `areaD`, `getX`, `getY` memos → SVG re-renders. At 60fps, 16.6ms budget. With 200+ plies, path generation + 200 hover circles + 200 critical markers = heavy frame.

**Why it happens:**
`EvalGraph` is `React.memo` but `points` memo depends on `storeTree`, `storeEvaluationsByPly`, `storeEvaluationsByFen`, `storeClassifications` — any store change triggers recalc. Pan/zoom state (if in `EvalGraph` local state) triggers re-render but not `points` recalc. However, `StaticEvalSvg` receives `points`, `getX`, `getY`, `pathD`, `areaD` as props — if any reference changes, it re-renders (though memoized). `pathD`/`areaD` memo depends on `points`, `getX`, `getY`, `midY` — stable if `points` stable.

**How to avoid:**
1. **Pan/zoom in CSS transform, not React state** — Store `{ scale, tx, ty }` in a `useRef` (not state). On wheel/drag, update ref, apply `transform` directly to the plot `<g>` via `ref.current.setAttribute('transform', ...)`. No React render. Only on interaction end, sync to state if needed for persistence.
2. **SVG hover circles: use `<g>` with single `onMouseMove`** — Current code renders 200 `<circle>` hit targets (line 191-214). Replace with one `<rect width="100%" height="100%" onMouseMove={...}>` that computes index from `clientX` via `screenToData`. Removes 200 DOM nodes.
3. **Virtualize critical markers** — Only render markers in viewBox (after transform). Or keep all (marker count is small: mistakes/blunders/missed-wins typically < 20).
4. **Memoize `getX`/`getY` with `useCallback` deps stable** — Already done. Ensure `maxPly`, `plotWidth` don't change unless data changes.
5. **Profile with React DevTools** — Record interaction, check "Rendered by" and duration. Target < 8ms per frame for graph alone (half budget).

**Warning signs:**
- Frame drops during pan/zoom (jank)
- React DevTools: `EvalGraph` re-renders on every wheel event
- `StaticEvalSvg` re-renders despite memo

**Phase to address:** Phase 7 (R6 Interactive EvalGraph) — Perf tracer plan with frame budget verification.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Hardcode chart colors (hex) instead of design tokens | Fast implementation, "works in dark mode" | Contrast failures in light mode; WCAG audit fails; redesign required | Never — tokens exist, use them |
| Single premove variable (not queue) | Simpler store, less code | Can't support queued premoves later; breaking change to store shape | Only if milestone explicitly limits to 1 premove (it says "single or queued") |
| No client cache for opening explorer | Simpler frontend | 429 storms, poor UX, server load | Never — cache is trivial (Map/IndexedDB) |
| React state for pan/zoom (triggers render) | Easier to debug, DevTools visible | Jank at 60fps, fails ply-step budget | Only for prototype; must refactor to ref + direct DOM transform |
| Import axe-core in app for runtime checks | "Self-testing" | +100 KB bundle, budget fail | Never — axe only in test/E2E |
| Tooltip as sibling div with fixed position | Simple CSS | Clipping, no flip, doesn't track zoom | Never — compute position from data point |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Lichess Opening Explorer API | Call `explorer.lichess.org` directly from browser (CORS, no User-Agent, rate limit) | Proxy through `@chess/server` via `SafeFetcher` (already has SSRF guard, byte cap, 429 retry, cache) |
| Stockfish WASM engine reply | Assume engine move always legal for current position | Server validates FEN; client must send *current* FEN (after premoves). On premove, abort in-flight request, re-request. |
| `@chess/core` legality | Use `legalTargets` for premove UI highlights | Use pseudo-legal (piece movement only) for highlights; `legalTargets` for execution validation |
| Next.js App Router bundle | Import feature component in `page.tsx` → first-load | Dynamic import with `ssr: false` for non-critical panels (OpeningExplorerPanel, DrillMode, etc.) |
| ChessBoard right-click | Add premove cancel on right-click | Conflicts with annotation gestures. Use Escape / click-premove-origin instead. |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| React state for pan/zoom → re-render on every wheel | 60fps → 30fps, jank, `EvalGraph` shows in React Profiler every frame | Use `useRef` + direct DOM `setAttribute('transform', ...)`; only sync to state on interaction end | > 100 plies, zoom > 2x, trackpad wheel (high freq) |
| 200 hover `<circle>` hit targets in SVG | SVG DOM > 500 nodes, hit-testing slow, memory | Single `<rect>` overlay with `onMouseMove` computing index mathematically | Always — 200 circles is unnecessary |
| Opening explorer no client cache | Rapid ply navigation (arrow keys) → 50 requests in 5s → 429 | Debounce 300ms + in-memory cache keyed by canonical FEN | Any game review with arrow key nav |
| axe-core in production bundle | Bundle budget test fails (> 610 KB) | axe only in `devDependencies`, imported in Playwright test file only | Always if imported in app |
| EvalGraph `points` memo recalc on unrelated store change | Typing in GameInputs → EvalGraph recalculates path | Narrow memo deps: only `storeEvaluationsByPly`, `storeEvaluationsByFen`, `storeClassifications`, `storeTree.root` | Any store write |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Opening explorer proxy passes raw query params to `explorer.lichess.org` without validation | SSRF via `fen=file:///etc/passwd` or redirect to internal host | `SafeFetcher` already: manual redirect follow with hostname check (line 137-149), `redirect: 'manual'`. Ensure proxy route validates `fen` format (regex) before forwarding. |
| User-Agent not set on upstream requests | Lichess blocks IP, 429/403 | `SafeFetcher` sets `config.userAgent` (line 115). Verify config has proper value. |
| Premove legality only checked client-side | Malicious user could inject illegal premove via console | Server `/api/play/move` validates FEN + move via `@chess/core` (line 107). Client validation is UX; server is authority. |
| Engine `movetime` not clamped on server | DoS via `movetime=3000000` | `playMoveSchema` clamps 0.2–3.0s (line 9-10, 30-35). Already protected. |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Premove cancelled silently when illegal | User thinks move played, but board shows engine move only | Toast: "Premove cancelled: illegal after opponent's move" + highlight illegal move briefly |
| No visual indicator of premove queue depth | User doesn't know if 1 or 3 premoves queued | Numbered badges on from-squares (1, 2, 3); PlayPanel shows queue count |
| Opening explorer loads slowly, no skeleton | Blank panel, user thinks broken | Show cached data instantly + skeleton for fresh data; "Loading opening stats..." live region |
| Graph tooltip clips at edge | Can't read eval for moves near start/end | Flip tooltip horizontally/vertically; render in portal |
| Dark mode graph markers invisible | Can't see mistakes/blunders in dark theme | Design tokens with verified contrast for both themes |
| Keyboard nav on graph doesn't announce move | Screen reader user can't review game | `aria-live` announcer on ArrowLeft/Right |

---

## "Looks Done But Isn't" Checklist

- [ ] **Interactive EvalGraph:** Pan/zoom works but click-to-navigate jumps to wrong ply → verify coordinate helpers with `getScreenCTM().inverse()` at all zoom levels.
- [ ] **Interactive EvalGraph:** Wheel zooms but page also scrolls → verify `{ passive: false }` on raw `wheel` listener and `preventDefault()` only when consuming.
- [ ] **Interactive EvalGraph:** Tooltip appears at fixed corner, not data point → verify `dataToScreen` used for tooltip `transform: translate()`.
- [ ] **Play-Mode Premoves:** Engine replies while premove queued → verify race condition handled (abort + re-request OR queue deferral).
- [ ] **Play-Mode Premoves:** Premove executes but leaves king in check → verify execution-time `pos.applyMove()` validation with try/catch.
- [ ] **Play-Mode Premoves:** Right-click cancels premove but adds annotation → verify Escape / click-origin used instead.
- [ ] **Opening Explorer:** Rapid ply nav triggers 429 → verify debounce + cache + server backoff.
- [ ] **Opening Explorer:** No attribution shown → verify "Data from Lichess.org" link in panel.
- [ ] **Theme Parity:** axe reports contrast failures on graph line/markers → verify design tokens for all chart colors in both themes.
- [ ] **Theme Parity:** Engine move not announced → verify `aria-live` announcer hooked to `playMode` changes.
- [ ] **Theme Parity:** Focus escapes modal → verify `useFocusTrap` on all dialogs/popovers.
- [ ] **Bundle Budget:** `test:bundle-budget` passes after all v3.0 features → verify each plan includes budget check.
- [ ] **Ply-Step Budget:** Pan/zoom at 60fps < 17ms/frame → verify React Profiler frame timing, CSS transform approach.

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Coordinate mismatch (Pitfall 1) | HIGH | Refactor all coordinate math to use `screenToData`/`dataToScreen` helpers; add integration tests for click/hover at 3 zoom levels. |
| Race condition premove/engine (Pitfall 5) | MEDIUM | Add `AbortController` to `requestEnginePlayMove`; on premove enqueue, abort in-flight, re-request after premove applied. |
| Bundle budget exceeded (Pitfall 14) | MEDIUM | Run bundle analyzer; identify largest new chunks; dynamic import or tree-shake; if axe-core imported, remove from app. |
| Contrast failures (Pitfall 11) | LOW | Update `tokens.css` with verified chart colors; re-run axe; no code logic changes. |
| 429 storm opening explorer (Pitfall 9) | LOW | Increase server backoff, add client debounce/cache, deploy config change. |
| Focus trap missing (Pitfall 13) | LOW | Add `useFocusTrap` hook; wrap PromotionDialog, CoachCard tooltips, any new modals. |
| Tooltip clipping (Pitfall 3) | LOW | Compute tooltip position from data point; add flip logic; render in portal. |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1. SVG coordinate mismatch | Phase 7 (R6 Tracer: Transform State) | Unit tests: `screenToData(dataToScreen(x,y)) === (x,y)` at scale 0.5, 1, 2, 4 |
| 2. Wheel/drag/scroll conflict | Phase 7 (R6 Tracer: Gesture Classification) | Manual test: wheel zooms, no page scroll; Space+drag pans; right-drag pans; touch pans |
| 3. Tooltip positioning/clipping | Phase 7 (R7 Tracer: Tooltip Portal) | Visual regression: tooltip at ply 0, ply 100, ply 200, zoomed 4x, both themes |
| 4. Click vs drag disambiguation | Phase 7 (R6 Tracer: Interaction) | E2E: drag pan 50px → no navigation; click → navigates; double-click → zooms |
| 5. Premove/engine race | Phase 7 (P13 Tracer: Premove Queue + Engine Coord) | Integration test: queue premove while `isThinking`, verify engine re-requested with new FEN |
| 6. Illegal premove rollback | Phase 7 (P13 Tracer: Legality) | Unit test: premove Nf3, engine Qh4# → premove discarded, toast shown |
| 7. Right-click cancel conflict | Phase 7 (P13 Tracer: UX Decision) | Manual: right-click board → annotation ring; Escape → premove cancelled |
| 8. Queued premove semantics | Phase 7 (P13 Tracer: Queue Structure) | Unit: queue 3 premoves, engine replies → all 3 validated sequentially |
| 9. Opening explorer 429 handling | Phase 7 (P14 Tracer: Proxy + Cache) | Load test: 50 rapid FEN requests → max 1 upstream request, cached responses |
| 10. ToS/attribution | Phase 7 (P14 Tracer: Config) | Verify User-Agent in server logs; "Data from Lichess" visible in UI |
| 11. Chart contrast failures | Phase 7 (R12 Tracer: Token Audit) | axe-core CI job: 0 violations on EvalGraph in both themes |
| 12. Live region announcements | Phase 7 (NFR2 Tracer: A11y Announcer) | Screen reader test: engine move announced; game result announced |
| 13. Focus traps | Phase 7 (NFR2 Tracer: Focus Trap) | Keyboard test: Tab in modal cycles only inside; Escape restores trigger focus |
| 14. Bundle budget | Phase 7 (all plans) + Phase 8 (gate) | `pnpm test:bundle-budget` passes on every commit; CI gate |
| 15. Ply-step render budget | Phase 7 (R6 Tracer: Perf) | React Profiler: pan/zoom 60fps, < 17ms/frame at 200 plies |

---

## Sources

- MDN: `SVGGraphicsElement.getScreenCTM()` — coordinate transformation between screen and user space
- Peter Collingridge: "Panning and zooming" (matrix transform approach), "Draggable SVG elements" (getScreenCTM inverse)
- react-svg-canvas: wheel classification (Ctrl+wheel zoom, trackpad pan), `{ passive: false }` pattern
- obsidian-ink: Space+drag pan, mod+wheel zoom, FingerBlocker for embed scroll locking
- Lichess flutter-chessground: Premovable API, premove lifecycle (set/unset/play), pseudo-legal vs legal targets
- Lichess lila issues: #20640 (premove cancel desync), #18586 (castling premove pref), #14699 (cancel methods)
- Lichess API docs: Opening Explorer on `explorer.lichess.org`, rate limiting (429, Retry-After), User-Agent requirement, auth now required (blog 2026-03)
- Lichess openingexplorer issues: #323 (429 on unauthenticated), #619 (persistent 429)
- WCAG 2.1: SC 1.4.11 Non-text Contrast (3:1 for graphical objects), SC 1.4.3 Contrast Minimum (4.5:1 text), SC 1.4.13 Content on Hover/Focus
- axe-core: live region testing gaps (region must exist before update), tooltip naming (aria-tooltip-name issue #4916)
- WAI-ARIA: `aria-live` polite/assertive, `role="status"/"alert"`, focus trap patterns, `role="tooltip"` requirements
- Next.js App Router: build manifest first-load chunk analysis (`rootMainFiles`, `pagesChunkGroupBootstrapParams`)
- Project codebase: `EvalGraph.tsx` (current static implementation), `chessStore.ts` (playMode, requestEnginePlayMove), `ChessBoard.tsx` (right-click annotation), `SafeFetcher` (fetcher.ts), `tokens.css`, `bundle-budget.test.ts`

---

*Pitfalls research for: Chess Analysis Web App v3.0 Full Release*  
*Researched: 2026-12-04*