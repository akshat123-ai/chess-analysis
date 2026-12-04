# Feature Research

**Domain:** Chess Analysis Web App — v3.0 Interactive Features
**Researched:** 2026-12-04
**Confidence:** HIGH

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Interactive eval graph pan/zoom | Lichess & Chess.com both support click-to-navigate on eval graph; users expect scrubbing long games | MEDIUM | SVG already renders; need D3/pointer-events for pan/zoom, viewport transform, debounced hover |
| Eval graph hover tooltip with SAN, eval, win%, classification | Lichess hover shows move+eval; Chess.com shows move+eval+classification; our v2.0 already has CoachCard classification per move — must surface it on graph | MEDIUM | Reuse existing `MoveClassification` from `@chess/core`; win% from eval via logistic curve (Lichess formula: 50 + 50 * (2 / (1 + exp(-eval * k)) - 1)) |
| Click graph point → navigate board position | Both platforms: click jumps to ply | LOW | Reuse existing move-list navigation logic (already in `GameReviewPanel`) |
| Phase divider lines (opening/middlegame/endgame) | Lichess renders vertical delimiter lines on graph | LOW | Phase boundaries already defined in `@chess/core` (opening ≤ ply 15 OR pieces > 32; endgame ≤ 16 pieces) |
| Single premove with visual highlight | Both sites: drag/click piece during opponent turn shows ghost/arrow | MEDIUM | ChessBoard already has `drawLayer`; add premove arrow + piece highlight; cancel on right-click/Escape per milestone |
| Premove legality via `@chess/core` | Architecture invariant: zero chess rules in web | LOW | `@chess/core` already validates moves; `makeMove(fen, san)` returns `Result` |
| Opening Explorer panel with move list + W/D/L bars | Lichess: horizontal white/gray/black bar per move; click plays move | MEDIUM | Server-proxied via existing `/api/explorer` route (reuse `importers/fetcher.ts` SSRF/byte-cap/429); offline fallback required |
| Masters + Lichess DB selector | Lichess UI: toggle between databases; different win/draw/loss profiles | LOW | Two API endpoints (`/masters`, `/lichess`) same response shape |
| Speed & rating filters (Lichess DB) | Lichess: bullet/blitz/rapid/classical + rating bands 1000–2500+ | LOW | Pass `speeds`, `ratings` query params through proxy |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valuable.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Coach summary in graph tooltip (classification + advice) | v2.0 CoachCard already generates "Coach advice" per move; embedding in tooltip makes graph self-contained — no need to cross-reference move list | MEDIUM | `CoachCard` logic in `@chess/core/classification.ts`; tooltip shows truncated advice + "See CoachCard" link |
| Queued premoves (2–3 deep) with sequential execution | Chess.com offers this; Stockfish reply triggers chain execution — huge for bullet play vs engine | HIGH | Must queue in Zustand store; on engine reply `makeMove` → if legal execute next queued; if any fails, cancel rest (Chess.com semantics) |
| Premove highlight uses brand-motif oversized cursor | Milestone calls for "visual highlight"; oversized cursor technique from `/hyperframes` skill gives premium feel | LOW | Reuse `@chess/web` cursor token; CSS `cursor: url(...)` on premove-active squares |
| Offline-first Opening Explorer with cached responses | Local-first app: proxy caches `/masters` + `/lichess` responses in SQLite; serves stale on network failure | MEDIUM | `@chess/server` fetcher already has byte-cap + 429 protection; add `stale-while-revalidate` cache layer |
| Win% tooltip on Explorer moves (hover) | Lichess only shows bar; tooltip with exact % + games count adds precision | LOW | Compute from `white/draws/black` in move object |
| Eval graph smooth animation on ply-step (<17ms budget) | Perf budget NFR; D3 transitions or CSS `transform` animation | MEDIUM | Use `requestAnimationFrame` + CSS `will-change: transform`; test with `performance.mark` |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Real-time Lichess API calls from browser | Simpler than proxy | SSRF risk, rate-limit leaks, CORS, no offline; violates architecture (server owns external I/O) | Proxy through `@chess/server` with existing fetcher protections (already built) |
| Unlimited premove queue | Power users want deep chains | Engine reply triggers burst; UX degrades if >3 queued; no real benefit vs 2–3 | Cap at 3 premoves; discard older on new input |
| Full Lichess Explorer UI clone (board arrows, move tree) | Feature parity | Scope creep; our value is analysis, not opening study | Minimal panel: move list + W/D/L + filters; click → plays move on our board |
| Eval graph zoom to arbitrary time range | "Power user" ask | Long games (200+ moves) rare; pan covers 95% cases; zoom adds scrollbar complexity | Pan + double-click reset; no separate zoom control |
| Multiple opening DBs (Chess.com, 365Chess, etc.) | More data | Each API different; maintenance burden; Masters + Lichess covers 99% | Two DBs (Masters + Lichess) sufficient; document as design decision |

## Feature Dependencies

```
Interactive Eval Graph (R6)
    └──requires──> EvalGraph SVG component (existing v2.0)
    └──requires──> CoachCard classification data (existing v2.0 R10)
    └──requires──> Phase boundaries from @chess/core (existing)
    └──enhances──> Game Review Mode jump navigation (existing R10)

Play-Mode Premoves (P13)
    └──requires──> ChessBoard drawLayer (existing v2.0 R8)
    └──requires──> @chess/core makeMove validation (existing R1)
    └──requires──> PlayPanel + Stockfish SSE stream (existing R1/P12)
    └──conflicts──> Auto-play in Game Review (both consume engine stream — mutually exclusive modes)

Lichess Opening Explorer (P14)
    └──requires──> @chess/server Express proxy route (new)
    └──requires──> importers/fetcher.ts SSRF + byte-cap + 429 (existing)
    └──requires──> SQLite cache backend (existing R2)
    └──enhances──> ECO badge (existing R4) — shows same opening name
    └──enhances──> Game Review opening phase accuracy (existing R10)

Theme Parity + A11y + Perf (R12/NFR2/NFR3)
    └──requires──> All v2.0 + v3.0 components
    └──conflicts──> Heavy animation libraries (keep bundle <610KB)
```

### Dependency Notes

- **Interactive Eval Graph requires CoachCard data:** The graph tooltip's "classification/coach summary" directly reuses the move classification already computed during analysis (v2.0 R10). No new engine calls needed.
- **Premoves conflict with Game Review auto-play:** Both consume the Stockfish SSE stream. Play mode and Review mode are mutually exclusive UI states (already separated by mobile tabs / desktop split). Implementation must ensure only one active consumer.
- **Explorer proxy reuses fetcher.ts:** The existing `importers/fetcher.ts` has SSRF protection (private IP block), byte-cap (10MB), and 429 retry-with-backoff. Adding `/api/explorer` route leverages this without new infrastructure.
- **Phase boundaries single-source:** Opening/middlegame/endgame dividers on eval graph use the exact same logic as Game Review phase accuracy (`@chess/core/analysis.ts` phase split). Consistency guaranteed.

## MVP Definition

### Launch With (v3.0)

| Feature | Why Essential |
|---------|---------------|
| Eval graph pan/zoom + click-to-navigate | Core R6 requirement; without it graph is static (v2.0 limitation) |
| Graph hover tooltip (SAN, eval, win%, classification) | Core R7 requirement; makes graph useful without move-list cross-ref |
| Single premove with highlight + cancel (right-click/Escape) | Core P13; expected in any play-vs-engine UI |
| Premove legality via @chess/core | Architecture invariant |
| Opening Explorer panel (Masters + Lichess DB, W/D/L bars, filters) | Core P14; key differentiator vs other local tools |
| Server proxy with offline fallback (stale cache) | Local-first mandate; no cloud dependency |
| Theme parity (dark/light) across all new components | R12; visual polish for release |
| WCAG 2.1 AA (axe + keyboard) | NFR2; accessibility is non-negotiable |
| Perf budgets: <17ms ply-step, <610KB bundle | NFR1/NFR3; release gate |

### Add After Validation (v3.1+)

| Feature | Trigger for Adding |
|---------|-------------------|
| Queued premoves (2–3 deep) | User feedback: "I want to chain recaptures in bullet" |
| Win% tooltip on Explorer moves | If analytics show heavy Explorer usage |
| Coach advice "See more" deep-link from graph tooltip to CoachCard | If tooltip truncation frustrates users |
| Explorer "Model Games" (topGames) display | If Masters DB usage high; shows topGames from API |

### Future Consideration (v4+)

| Feature | Why Defer |
|---------|-----------|
| Player-specific Explorer DB | Requires auth + user games import; out of scope for local-first |
| Eval graph "compare two games" overlay | Niche; complex UX; not core analysis loop |
| Conditional premoves (Lichess correspondence-style) | Different mental model; low demand for engine play |

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Eval graph pan/zoom + click-nav | HIGH | MEDIUM | P1 |
| Graph tooltip (SAN, eval, win%, classification) | HIGH | MEDIUM | P1 |
| Phase divider lines | MEDIUM | LOW | P1 |
| Single premove + highlight + cancel | HIGH | MEDIUM | P1 |
| Premove legality via @chess/core | HIGH | LOW | P1 |
| Explorer panel (Masters/Lichess, W/D/L, filters) | HIGH | MEDIUM | P1 |
| Server proxy + offline fallback | HIGH | MEDIUM | P1 |
| Theme parity across new components | HIGH | MEDIUM | P1 |
| WCAG 2.1 AA pass | HIGH | HIGH | P1 |
| Perf budgets (<17ms, <610KB) | HIGH | HIGH | P1 |
| Queued premoves (2–3) | MEDIUM | HIGH | P2 |
| Explorer win% hover tooltip | MEDIUM | LOW | P2 |
| Coach deep-link from tooltip | LOW | LOW | P3 |

## Competitor Feature Analysis

| Feature | Lichess | Chess.com | Our Approach |
|---------|---------|-----------|--------------|
| Eval graph | SVG, click→navigate, phase dividers, hover: move+eval | Canvas/SVG, click→navigate, Coach summary, color convention differs | SVG (existing), D3 pan/zoom, phase dividers from @chess/core, tooltip = move+eval+win%+classification |
| Premove input | Stricter: only legal responses to opponent moves | Looser: any piece-location move allowed; multiple queue opt-in | Chess.com-style input freedom (any piece move), but validate on execution via @chess/core |
| Premove cancel | Click anywhere / right-click / arrow keys | Right-click cancels all | Right-click OR Escape cancels (milestone spec); highlight premove arrow |
| Premove execution | Instant, no clock cost | 0.1s per premove, sequential, fail-cancels-rest | Instant (local engine), no clock; queued = sequential, fail-cancels-rest |
| Opening Explorer DBs | Masters (OTB titled) + Lichess (rated online, filterable) | Proprietary, no public API | Proxy both Lichess DBs via server; same response shape |
| Explorer filters | Speeds (bullet/blitz/rapid/classical), ratings (1000–2500+), variant | N/A (no API) | Pass-through query params; defaults: all speeds, all ratings |
| Explorer W/D/L display | Horizontal bar per move (white/gray/black) | N/A | Same visual; add exact % tooltip on hover |
| Theme/Accessibility | Dark/light, keyboard nav, high contrast | Dark/light, keyboard nav | CSS custom properties (existing tokens), axe-core + manual keyboard audit |

## Sources

- **Live API evidence:** `GET https://explorer.lichess.ovh/masters?fen=...&topGames=2` → exact JSON response shape (white/draws/black totals, moves[] with uci/san/averageRating/white/draws/black/opening, topGames[])
- **Wikipedia "Premove" (rev 2026-08-25):** Authoritative semantics for Lichess (stricter input) vs Chess.com (multiple queue, 0.1s cost, fail-cancels-rest), castling/pawn-capture rules
- **Chess.com Help Center "What are pre-moves and how do they work?" (2026-10-04):** 0.1s timing, enable/disable in Gameplay settings, multiple premoves toggle, board marking
- **Chess.com Terms "Premove" (search snippet):** Right-click cancels all; illegal premove auto-cancelled
- **Lichess lila issue #14699 (2024):** Cancel methods: right-click, left-click, arrow keys
- **Lichess lila issue #20640:** Premove cancellation desync bug (awareness for implementation)
- **Lichess Features doc (mintlify mirror, captured via search):** Eval graph axis ranges (-10..+10/mate), click→navigate, phase delimiter lines
- **LiChess Tools user manual (siderite.dev):** "Middle game and end game delimiter lines for the main line"
- **Chess.com Game Review Terms page:** "You can click any point of the graph to go to that specific point in the game"
- **Lichess forum / MyChessPlan / DemocraticChess guides:** Explorer DB differences (Masters = OTB titled ~3M games; Lichess = millions online, filterable by rating/speed), W/D/L bar UI, draw% lower in Masters
- **Existing codebase:** `@chess/core` classification/phase/validation, `@chess/server` fetcher.ts (SSRF/byte-cap/429), `@chess/web` EvalGraph SVG, ChessBoard drawLayer, CoachCard, GameReviewPanel

---

*Feature research for: Chess Analysis Web App v3.0*
*Researched: 2026-12-04*