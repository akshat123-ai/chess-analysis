# Project Research Summary

**Project:** Chess Analysis Web App v3.0 ("Full Release" milestone)
**Domain:** Chess analysis platform — local-first web app (4-package pnpm monorepo: core / engine / server / web)
**Researched:** 2026-12-04
**Confidence:** HIGH

## Executive Summary

This is a **v3.0 polish-and-features milestone on an already-built application**, not a greenfield build. The product is a local-first chess analysis platform (Stockfish WASM engine, Lichess-grade move classification, game review) structured as a monorepo: `@chess/core` (chess.js-based rules), `@chess/engine` (Stockfish orchestration), `@chess/server` (Fastify 5 API + node:sqlite cache), and `@chess/web` (Next.js 16 / React 19 / Zustand 5 / Tailwind 4). Expert-built chess tools (Lichess, Chess.com) converge on exactly the three capabilities this milestone adds: an interactive evaluation graph, premoves when playing the engine, and an opening explorer. Research confirms all three integrate into existing extension points — **no new dependencies and no architectural changes are required.**

The recommended approach follows the dependency-verified build order from ARCHITECTURE.md: (1) build the Lichess Opening Explorer **server-side backbone first** (proxy route reusing the hardened `SafeFetcher`, new Zustand slice, panel component), (2) make the **EvalGraph interactive** (pan/zoom + data-anchored tooltips + click-to-navigate), (3) add the **premove system** (store queue + board integration + engine-reply coordination; single premove first, queue only if time allows), (4) finish with cross-cutting **theme parity, accessibility, and performance gates**. Each step has a concrete researched pattern: SSRF-guarded proxy with canonical-FEN caching for the explorer; transform-state-first coordinate helpers for the graph; an explicit premove queue with execution-time legality validation for play mode.

The dominant risks are interaction-fidelity and race-condition risks, not stack risks. Top five: (1) SVG pan/zoom **breaking all existing coordinate math** in EvalGraph unless a single transform source-of-truth with `screenToData`/`dataToScreen` helpers is established before any gesture work; (2) the **premove-vs-engine-reply race** — the store has no queue today and the engine computes from a pre-premove FEN, so in-flight requests must be aborted and re-requested when a premove lands; (3) **Lichess 429 retry storms** unless requests are debounced, cached by canonical FEN, and backed off with jitter — compounded by a newly flagged **authentication requirement** (Lichess blog, 2026-03) and mandatory User-Agent/attribution; (4) the **first-load bundle budget** — only ~167 KB of 610 KB headroom remains and axe-core (~100 KB) must never enter the app bundle; (5) the **17 ms ply-step render budget** — pan/zoom must bypass React state via ref + direct DOM transform. All five have named mitigations in PITFALLS.md with codebase line references.

## Key Findings

### Recommended Stack

**No new technologies.** v3.0 is deliverable entirely with the verified existing stack (all versions read from the repo's package.json files):

- **Next.js 16.4.6 + React 19.0.0** — web app shell; dynamic `import()` with `ssr: false` is the tool for keeping new panels out of first-load.
- **Zustand 5.0.15** — global state; new `premoveSlice` and `OpeningExplorerSlice` follow the existing slice pattern.
- **Tailwind CSS 4.3.3** — styling; CSS variable design tokens already exist for theme work.
- **Fastify 5.12.5 + node:sqlite** — server API + persistent cache; hosts the new `/api/proxy/lichess/explorer` route.
- **@chess/core (chess.js wrapper, local)** — the **single source of truth for move legality**; pseudo-legal targets for premove UI, legal validation at execution time.
- **Vitest / Playwright** — unit + E2E; axe-core lives here only (never in the app bundle).

**Reuse these existing utilities (do not rebuild):**
- `SafeFetcher` (`@chess/server/src/importers/fetcher.ts`) — SSRF guard, byte-caps, 429 retry, in-memory cache, per-upstream serialization. The explorer proxy is a thin route on top of it.
- `ChessPosition` (`@chess/core`) — validates premove legality at execution time.
- `CLASS_SYMBOLS` / `formatEvalLabel` (`@chess/core`) — graph tooltip content.

### Expected Features

**Must have (table stakes):**
- **Interactive Eval Graph** — click-to-navigate between plies; static graphs read as "images" (Medium complexity).
- **Single Premove** — playing vs engine without premoves feels sluggish; legality must be re-checked after the engine's reply (Medium).
- **Opening Explorer** — masters/lichess stats; API reliability + offline fallback are the keys (Medium).
- **Dark/Light Theme parity** — tokens already exist; needs an audit, not a rebuild (Low).

**Should have (differentiators):**
- **Premove queuing** (Chess.com-style, capped ~5) — rare in analysis tools; build only if single-premove lands early (High).
- **Proximity-based tooltips** — coach summary anchored to the hovered graph point for instant "vibe of the game" (Medium).
- **Local-first Explorer UX** — proxied for privacy/rate-limit protection but feels integrated; graceful ECO-book fallback offline (Medium).

**Anti-features (explicitly NOT in v3.0):**
- **Real-time multiplayer** — architectural shift, out of scope.
- **Cloud engine** — v3.0 doubles down on local WASM Stockfish performance.

**Feature dependencies (verified):** Server Proxy → Opening Explorer Panel; @chess/core legality → Premove Execution; Zustand path state → Graph Click-to-Navigate. FEATURES.md MVP ranking (Graph, Single Premove, Explorer Proxy) is about value; the build order below follows dependency + risk sequencing (both agree premoves come last of the three).

### Architecture Approach

Monorepo with strict layer separation; every v3.0 feature is an **addition inside an existing boundary**, not a new layer. Additions: `server/routes/explorer.ts` (proxy), `web/components/ExplorerPanel.tsx`, `web/store/premoveSlice.ts`, optional `core/premove.ts`. Two named patterns govern the work: the **Premove Queue Flow** (client-side UCI queue in Zustand; board enqueues on out-of-turn clicks; the engine-reply effect validates against the post-engine position via `@chess/core` and shifts the queue) and the **SSRF-Guarded Proxy** (client → Fastify → `SafeFetcher` → `explorer.lichess.org`, with TTL caching, byte-caps, and 429 protection). Boundaries stay fixed: web↔server via JSON/SSE; Zustand↔@chess/core via direct import — board legality and move execution must always route through core primitives.

**Major components:**
1. **`routes/explorer.ts` (@chess/server)** — NEW Lichess proxy: canonical-FEN cache keys, `Retry-After` backoff with jitter, User-Agent/auth config.
2. **`ExplorerPanel.tsx` (@chess/web)** — NEW UI: debounced fetches (300 ms), stale-while-revalidate display, offline fallback, Lichess attribution.
3. **`EvalGraph.tsx` (enhanced)** — transform state `{scale, tx, ty}` as single source of truth, `screenToData`/`dataToScreen` helpers, portal tooltips, gesture classification, ref-driven transform updates.
4. **`premoveSlice.ts` + `chessStore` effect** — NEW queue logic and engine-reply consumption with execution-time legality validation.
5. **`ChessBoard.tsx` (modified)** — premove highlights, cancellation (Escape / click-on-origin, NOT right-click), pseudo-legal target display, in-check blocking.

### Critical Pitfalls

Top 5 of 15 (all 15 are mapped to phases in PITFALLS.md with codebase line references):

1. **SVG coordinate-space mismatch under pan/zoom** (Pitfall 1) — a `transform` on the plot `<g>` silently breaks every existing `getX()`/`getY()`/click/hover/tooltip mapping. **Prevention:** establish transform state + `screenToData`/`dataToScreen` helpers and refactor ALL callers *before* any gesture work; unit-test the round-trip at scales 0.5–4.
2. **Premove vs engine-reply race condition** (Pitfall 5) — engine computes from a pre-premove FEN; queued premove + late engine reply desyncs the game tree. **Prevention:** premove queue in store; on enqueue while `isThinking`, abort the in-flight request (AbortController) and re-request with the post-premove FEN.
3. **Explorer rate-limit (429) storms + Lichess ToS/auth** (Pitfalls 9–10) — per-ply navigation can fire ~100 requests in seconds. **Prevention:** canonical-FEN cache keys, 300 ms debounce, stale-while-revalidate client cache, full `Retry-After` respect with jitter; proper User-Agent + "Data from Lichess.org" attribution; **verify the newly announced auth requirement** before building.
4. **First-load bundle budget breach** (Pitfall 14) — only ~167 KB of 610 KB headroom; axe-core alone is ~100 KB. **Prevention:** `dynamic()` + `ssr: false` for OpeningExplorerPanel; axe-core in Playwright only; `test:bundle-budget` as a gate in every phase plan.
5. **17 ms ply-step render budget exceeded by graph re-renders** (Pitfall 15) — React-state pan/zoom re-renders the whole SVG per wheel event. **Prevention:** `useRef` + direct `setAttribute('transform')` (no React render during interaction); replace 200 hover `<circle>`s with one hit-test `<rect>`.

Also load-bearing (do not skip): gesture conflicts (wheel vs page scroll via `{ passive: false }` + intent classification; click vs drag via 5 px/200 ms threshold; right-click stays with annotations — premove cancel uses Escape/click-origin), illegal-premove rollback (pseudo-legal for UI, legal at execution, in-check block, castling-rights recheck), and theme/a11y (chart color tokens verified in both themes, global `aria-live` announcer, `useFocusTrap` for dialogs).

## Implications for Roadmap

Research already maps v3.0 work to requirement groups **R6/R7** (EvalGraph interaction + tooltips), **P13** (premoves), **P14** (explorer), **R12** (theme parity), **NFR2** (accessibility), and **NFR3** (performance), and PITFALLS.md references an existing **Phase 7 (features) / Phase 8 (integration)** numbering. The phase structure below preserves that mapping and follows the build order from ARCHITECTURE.md. Note the pitfalls' internal "Phase to address" fields map 1:1 onto this structure: R6/R7 → Phase 2, P13 → Phase 3, P14 → Phase 1, R12/NFR2 → Phase 4, budgets → Phases 4–5.

### Phase 1: Explorer Backbone (server proxy → slice → panel)
**Rationale:** Server-side work is fully independent of UI changes and unblocks the client panel; `SafeFetcher` is proven, so risk concentrates in cache-key design and rate-limit etiquette.
**Delivers:** `/api/proxy/lichess/explorer` route (canonical-FEN cache keys, `Retry-After` + jitter backoff, User-Agent/auth config), `OpeningExplorerSlice`, `ExplorerPanel` with 300 ms debounce, stale-while-revalidate, offline ECO fallback, attribution.
**Addresses:** P14; "Opening Explorer" table stake; "Local-first Explorer" differentiator.
**Avoids:** Pitfalls 9 (429 storms), 10 (ToS/auth/attribution).

### Phase 2: Interactive Eval Graph (pan/zoom, tooltips, navigation)
**Rationale:** Isolated to `EvalGraph.tsx` (+ tooltip portal); zero cross-package coupling; coordinate helpers are a prerequisite for every interaction, so they land first.
**Delivers:** Transform state + `screenToData`/`dataToScreen` helpers, cursor-anchored wheel zoom, gesture classification (ctrl/trackpad/notch), Space/right-drag pan, drag-threshold click disambiguation, data-anchored portal tooltips with flip logic, single `<rect>` hit-testing replacing 200 circles, keyboard navigation with announcements.
**Addresses:** R6, R7; "Interactive Eval Graph" + "Proximity-based tooltips".
**Avoids:** Pitfalls 1–4 (coordinates, gesture conflicts, tooltip clipping, click/drag), 15 (render budget).

### Phase 3: Play-mode Premoves
**Rationale:** Deepest integration (chessStore engine flow + ChessBoard gestures) and highest architectural risk — built last among features so store/board patterns stabilized in Phases 1–2 are in place. **Ship single premove first; queue only if time allows** (explicit FEATURES.md deferral).
**Delivers:** `premoveSlice` (capped queue), board out-of-turn capture with pseudo-legal highlights, engine-reply validation via `ChessPosition.applyMove`, abort-and-re-request engine coordination, Escape/click-origin cancellation, in-check blocking, numbered queue badges + toasts.
**Addresses:** P13; "Single Premove" table stake; "Premove Queuing" differentiator.
**Avoids:** Pitfalls 5–8 (race condition, illegal rollback, cancel-gesture conflict, queue semantics).

### Phase 4: Theme Parity, Accessibility & Performance Gates
**Rationale:** Cross-cutting concerns must audit the *final* state of all new surfaces; earlier phases build to these gates, this phase verifies and closes gaps.
**Delivers:** Chart color design tokens (both themes, WCAG 1.4.11/1.4.3 verified via axe), global `aria-live` announcer wired to playMode/explorer/graph, `useFocusTrap` for dialogs/popovers, bundle-budget + ply-step-budget verification, forced-colors handling.
**Addresses:** R12, NFR2, NFR3; "Dark/Light Theme" table stake.
**Avoids:** Pitfalls 11–13 (contrast, live regions, focus traps), 14 (budget gate).

### Phase 5 (final gate): Integration & E2E verification
**Rationale:** PITFALLS.md assigns the final integration phase the budget/gate role; the 13-item "Looks Done But Isn't" checklist is the acceptance baseline.
**Delivers:** Cross-feature E2E (premove + engine reply + graph navigation), both-theme axe runs, bundle + frame-budget CI gates.
**Addresses:** Full pitfall verification table from PITFALLS.md.

### Phase Ordering Rationale

- **Dependency order (verified in FEATURES.md/ARCHITECTURE.md):** proxy → panel; core legality → premove execution; path state → graph navigation. Server-first unblocks client work; graph before premoves isolates the riskiest store change to the end of feature work.
- **Risk-graded sequencing:** each phase concentrates one risk class — network etiquette (1) → interaction math (2) → state-machine race (3) → cross-cutting regressions (4) — rather than mixing them.
- **Pitfall alignment:** all 15 pitfalls have a named prevention phase above, matching PITFALLS.md's own phase mapping.

### Research Flags

Phases likely needing deeper research during planning (`/gsd-plan-phase --research-phase`):
- **Phase 1 (Explorer Backbone):** Lichess signalled an explorer **authentication requirement** (blog 2026-03) — whether a Personal Access Token / OAuth is needed for `explorer.lichess.org` must be validated, plus real rate-limit ceilings under load; proxy config design depends on it.
- **Phase 3 (Premoves):** the race-condition coordination strategy (abort/re-request vs defer-until-resolved) is a design decision with game-state-integrity consequences — the tracer must settle it before UI work. Multi-premove scope (single vs queue) needs an explicit discuss-phase decision.

Phases with well-documented patterns (lighter/no research-phase):
- **Phase 2 (EvalGraph):** coordinate/gesture patterns are fully specified in PITFALLS.md (react-svg-canvas / obsidian-ink wheel classification, `getScreenCTM().inverse()`) — a tracer plan suffices.
- **Phase 4 (Theme/A11y):** standard WCAG/axe patterns with concrete token + hook recipes already in PITFALLS.md.
- **Phase 5:** verification-only; no research needed.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Every version read from existing package.json files; zero new dependencies = zero stack risk. |
| Features | HIGH | Converges with Lichess/Chess.com feature sets; priorities backed by complexity estimates. |
| Architecture | HIGH | Derived from reading actual source files (component/store/route names, line numbers); extension points verified. |
| Pitfalls | MEDIUM-HIGH | Highly specific to current code (line-referenced), but several are behavioral (race conditions, rate limits) that only integration/load testing can fully confirm. |

**Overall confidence:** HIGH — low-ambiguity milestone: known codebase, no new stack, three well-understood features with researched failure modes.

### Gaps to Address

- **Lichess Explorer authentication (2026-03 blog):** whether proxy calls need a token; if so, token config + storage. → Resolve in Phase 1 planning; build config so auth is optional-but-supported.
- **Rate-limit ceilings under real usage:** Lichess explorer 429 behavior (#323, #619 report persistent 429s). → Load test in Phase 1; treat 429/401/403 as first-class UI states, not errors.
- **Pan/zoom performance on low-end devices with 60+ move games:** ref-based transform is the right pattern but real frame times are unmeasured. → Profile in Phase 2 with React Profiler against the 17 ms budget; the single-`<rect>` hit-testing change is the hedge.
- **Multi-premove scope:** milestone says "single or queued". → Decide in Phase 3 discuss; FEATURES.md explicitly permits deferring the queue.
- **Gesture UX decisions:** pan gesture (Space+drag vs right-drag) and premove-cancel gesture (Escape + click-origin chosen over right-click). → Confirm in Phase 2/3 tracer plans; both are reversibility-cheap.

## Sources

### Primary (HIGH confidence)
- Project codebase — `EvalGraph.tsx`, `chessStore.ts` (`requestEnginePlayMove`), `ChessBoard.tsx` (`handleSquareDown`), `@chess/server/src/importers/fetcher.ts` (`SafeFetcher`), `tokens.css`, `bundle-budget.test.ts`; package.json files for all versions
- Lichess API docs (lichess.org/api) — Opening Explorer endpoints on `explorer.lichess.org`, rate limiting (429/Retry-After), User-Agent requirement, 2026-03 auth announcement
- Lichess flutter-chessground — premove lifecycle (set/unset/play), pseudo-legal vs legal targets
- chess.js documentation — base for @chess/core legality
- MDN — `SVGGraphicsElement.getScreenCTM()` coordinate transformation
- WCAG 2.1 — SC 1.4.11 (3:1 non-text contrast), SC 1.4.3 (4.5:1 text), SC 1.4.13 (content on hover/focus)

### Secondary (MEDIUM confidence)
- react-svg-canvas / obsidian-ink — wheel intent classification, `{ passive: false }` listener pattern, Space+drag pan
- Peter Collingridge SVG tutorials — pan/zoom matrix transforms, `getScreenCTM` inverse
- Lichess lila issues #20640, #18586, #14699 — premove cancel desync, castling premove prefs, cancel methods
- Lichess openingexplorer issues #323, #619 — 429 on unauthenticated, persistent 429s
- WAI-ARIA Authoring Practices — `aria-live`, `role="status"/"alert"`, focus trap patterns
- axe-core issue #4916 — tooltip naming / live-region testing gaps
- Next.js App Router build manifest analysis — first-load chunk composition

### Tertiary (LOW confidence)
- Lichess.org feature set / Chess.com analysis tooling — table-stakes confirmation only

---
*Research completed: 2026-12-04*
*Ready for roadmap: yes*
