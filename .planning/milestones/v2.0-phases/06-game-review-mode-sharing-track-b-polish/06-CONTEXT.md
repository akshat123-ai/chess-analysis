# Phase 6: Game Review Mode + Sharing (Track B Polish) - Context

**Gathered:** 2026-12-03
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 6 adds a structured **Review Mode** on the existing page (no new route) and **shareable compressed URLs** encoding full analysis state. Review Mode is entered from the SummaryPanel ("Start Game Review" button) and as a "Review" tab in the side panel. Inside, the user sees a Coach Card for the active ply (classification badge, win%/cp swing, deterministic coach explanation, "Show Best Line" preview, "Retry Mistake" on errors). Navigation reuses existing `m`/`]`/`Shift+M`/`[` plus `ArrowLeft`/`ArrowRight`, with `Space` for auto-play/pause (1×/1.5×/2×). Progress indicator shows "Critical Moment X of Y" / "Ply A / B". Auto-pause on board move, Retry Mistake entry, or switching away.

Sharing uses URL hash `#s=<lz-string>` with lazy-loaded `lz-string`. Payload `{ v: 1, pgn, ply, ann?, summary? }` leverages Phase 5's annotated PGN (variations, comments, NAGs, `[%cal]`/`[%csl]`). Target `< 2000` chars; graceful degradation strips optional summary/evals first, then PGN-only; if still > 2000 chars → toast "Game too long for URL — use Download .pgn". Validated in `@chess/core` with existing `parsePgn` hardening; malformed → safe non-crashing error banner. "Share Link" in header overflow menu + SummaryPanel/ReviewPanel.

**Scope delta vs ROADMAP.** ROADMAP Phase 6 defines R10 (review summary: accuracy %, counts, critical moments) and R11 (shareable URLs). The user explicitly adds **phase accuracy** (Opening/Middlegame/Endgame split by material/piece count + ply boundaries) and **Estimated Performance Elo** for White/Black, displayed in both SummaryPanel and ReviewPanel. These extend R10's "accuracy %" acceptance. The planner should update ROADMAP/REQUIREMENTS accordingly.

**In scope**
- Review Mode on same page (board/EvalBar/EvalGraph/MoveList/audio stay live)
- "Start Game Review" button in SummaryPanel + "Review" side-panel tab
- Coach Card per ply: badge + symbol, win%/cp, coach.ts text, "Show Best Line", "Retry Mistake"
- Navigation: `m`/`]` next critical, `Shift+M`/`[` prev critical, `ArrowLeft`/`ArrowRight` step ply
- Auto-play: `Space` toggle, speeds 1×/1.5×/2×, progress indicator, auto-pause on interaction
- Shareable URLs: hash `#s=<compressed>`, lazy `lz-string`, payload `{v, pgn, ply, ann?, summary?}`
- URL < 2000 chars with graceful degradation + clear toast; validation in `@chess/core`
- Phase accuracy (Opening/Middlegame/Endgame) + Performance Elo in SummaryPanel & ReviewPanel
- Dedicated ReviewPanel in existing right-hand side panel; height-first, zero-scroll layout preserved

**Out of scope**
- Separate `/review/` route (explicitly rejected)
- Server-side share persistence, database-backed slugs, QR codes (Phase 3 cloud territory)
- Per-position evals in URL (too large)
- Video/diagram export of review
- Custom share slugs or branded share pages
</domain>

<decisions>
## Implementation Decisions

### Review Mode Entry & UX
- **D-01:** Review Mode stays on the **same page** — no separate `/review/` route. The board, `EvalBar`, `EvalGraph`, `MoveList`, and Web Audio remain live and synchronized with the active ply.
- **D-02:** Entry points: a **"Start Game Review"** button in `SummaryPanel` (visible when analysis exists) + a **"Review"** view/tab inside the side panel. This preserves existing `PRIMARY_TABS` E2E selectors (`summary`, `lines`, `play`, `import`, `inputs` + the new `review` tab).
- **D-03:** Inside Review Mode, show a **Coach Card** for the active ply: classification badge + `CLASS_SYMBOLS` glyph, win% swing and cp loss, deterministic `coach.ts` explanation, a **"Show Best Line"** preview button (reuses existing preview machinery), and a direct **"Retry Mistake"** button on any `Inaccuracy`/`Mistake`/`Blunder`/`Missed Win` (integrates with Phase 2 drill mode).

### Shareable URL Design
- **D-04:** Use **URL hash** `#s=<compressed>` — never hits server URL length limits, no server access log leakage. — **Reversibility:** one-way — changing to query/path would break existing shared links.
- **D-05:** Lazy-load `lz-string` (`compressToEncodedURIComponent` / `decompressFromEncodedURIComponent`) to preserve the `< 610,092` byte initial bundle budget (`bundle-budget.test.ts`). — **Reversibility:** reversible — only a dynamic import change.
- **D-06:** Payload `{ v: 1, pgn: string, ply: number, ann?: Record<string,{arrows,highlights}>, summary?: GameClassificationSummary }`. Leverages Phase 5's `exportPgnWithAnnotations` (PGN already carries variations, comments, NAGs, `[%cal]`/`[%csl]` annotations). — **Reversibility:** one-way — external interop contract once users share URLs.
- **D-07:** Target **< 2000 chars**. If exceeded, gracefully strip optional `summary` then `evaluations` (if stored), keeping PGN + ply. If raw PGN alone still > 2000 chars, show a clear toast: "Game too long for URL — use Download .pgn". — **Reversibility:** costly — would need migration of existing share URLs and PGN size logic.
- **D-08:** Validate decoded payloads in `@chess/core` using existing `parsePgn` hardening caps (`INVALID_PGN`, malformed hash → safe non-crashing error banner). — **Reversibility:** reversible — validation logic only.
- **D-09:** **"Share Link"** action in the header overflow menu (next to Copy/Download PGN) and in `SummaryPanel` / `ReviewPanel`.

### Review Panel Layout + Phase Accuracy & Performance Elo
- **D-10:** Dedicated `ReviewPanel` inside the existing right-hand side panel — **preserve Phase 5's height-first container-query zero-scroll layout** across `1280×720`, `1366×768`, `1440×900` desktop and `360×640` mobile. No new layout primitives.
- **D-11:** Add pure deterministic **Opening / Middlegame / Endgame phase accuracy** in `@chess/core`. Split by material/piece count + ply boundaries (e.g., opening = first 15 plies or ≤ 32 pieces, endgame = ≤ 16 pieces, middlegame = between). — **Reversibility:** one-way — adds new exported functions and affects external summary display.
- **D-12:** Add **Estimated Performance Elo** for White and Black in `@chess/core` (Lichess-style: derive from game accuracy + ACPL + opponent modeling), displayed cleanly in both `SummaryPanel` and `ReviewPanel`.

### Navigation & Controls
- **D-13:** Reuse existing shortcuts: `m` / `]` = next critical moment, `Shift+M` / `[` = prev critical moment, `ArrowLeft` / `ArrowRight` = step ply (already work via `goToPath`).
- **D-14:** `Space` (only when focus is inside Review panel / not typing in inputs) toggles **Auto-Play / Pause** with selectable speed `1×` / `1.5×` / `2×`.
- **D-15:** Show clear **progress indicator**: "Critical Moment X of Y" and "Ply A / B".
- **D-16:** **Auto-pause** on: user makes a move on the board, enters Retry Mistake drill, or switches tab/view away from Review.

### the agent's Discretion
- Exact `ReviewPanel` component file structure and Coach Card internal layout.
- Auto-play implementation details (interval/timing mechanism, pause/resume state).
- URL payload compression details beyond the locked fields (e.g., whether to include per-position evaluations in `summary`).
- Phase accuracy algorithm: exact material thresholds / ply boundaries for Opening/Middlegame/Endgame.
- Performance Elo formula: Lichess-style derivation from accuracy/ACPL or custom.
- "Share Link" button styling/placement within existing overflow menu and panels.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase and requirements
- `.planning/ROADMAP.md` — Phase 6 goal, R10/R11 scope, phase dependencies, success criteria.
- `.planning/REQUIREMENTS.md` — R10 (game review mode), R11 (shareable URLs), NFR1–NFR3.
- `.planning/PROJECT.md` — architecture invariants and repository structure.
- `.planning/STATE.md` — what Phase 1/2/5 already shipped.
- `.planning/phases/05-annotation-layer-side-by-side-layout-track-b-layout/05-CONTEXT.md` — Phase 5 annotation model, PGN export with `[%cal]`/`[%csl]`/NAGs/comments, layout decisions.
- `.planning/phases/02-engine-power-interactive-ui/02-CONTEXT.md` — Phase 2 coach.ts, drill mode, engine profiles.

### App and layout
- `apps/web/AGENTS.md` — mandatory Next.js version caveat.
- `apps/web/src/styles/layout.css` — container-query board sizing, split grid, mobile stacking, zero-scroll rules.
- `apps/web/src/app/page.tsx` — `PRIMARY_TABS`, header More menu, tab bar, `window.useChessStore` E2E exposure.
- `apps/web/src/components/SummaryPanel.tsx` — accuracy display, critical moments, mistake navigation (`m`/`Shift+M`), coach advice integration.
- `apps/web/src/components/MoveList.tsx` — PGN toolbar (Copy/Download), context menu, inspector.
- `apps/web/src/store/chessStore.ts` — classification, summary, evaluationsByFen, drill state, annotations, preferences.
- `apps/web/src/components/EvalBar.tsx` / `EvalGraph.tsx` — live eval display, must stay synchronized in Review Mode.
- `apps/web/src/features/drill/DrillMode.tsx` — Retry Mistake integration point.

### Core classification, accuracy, coach, PGN
- `packages/core/src/classification/accuracy.ts` — `calculateMoveAccuracy`, `calculateGameAccuracy`, `calculateAcpl`, `populationStandardDeviation`, `weightedMean`, `harmonicMean`.
- `packages/core/src/classification/summary.ts` — `summarizeGame`, `findCriticalPlies`, `GameClassificationSummary`, `CriticalMoment`, `PlayerStats`.
- `packages/core/src/classification/types.ts` — `MoveClass`, `CLASS_SYMBOLS`, `MoveClassification`, `ClassificationFlags`, `GameClassificationSummary`.
- `packages/core/src/coach.ts` — `getCoachAdvice`, `CoachOutput` (deterministic rule-based explanations).
- `packages/core/src/drill.ts` — `judgeDrillMove`, `DrillResult` (Retry Mistake judgment logic).
- `packages/core/src/game-analysis-store.ts` — `GameAnalysisRecord`, `annotationsByFen`, `Arrow`, `SquareHighlight`.
- `packages/core/src/pgn.ts` — `parsePgn`, `exportPgnWithAnnotations` (Phase 5 PGN round-trip with annotations).
- `packages/core/src/types/index.ts` — `AnalysisResult`, `AnalysisVariation`, `Evaluation` (PV arrays).

### Tests and guardrails
- `apps/web/test/bundle-budget.test.ts` — bundle budget gate `< 610,092` bytes.
- `apps/web/playwright.config.ts` — standalone web server, ports, `reuseExistingServer`.
- `apps/web/test/e2e/phase5-full-flow.spec.ts` — Phase 5 integration gate (PGN round-trip, annotations).
- `test-baseline.json` — test-count baseline.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`summarizeGame` / `findCriticalPlies`** (`packages/core/src/classification/summary.ts`): already produces `GameClassificationSummary` with accuracy, ACPL, counts, and sorted `criticalMoments` — Review Panel data source.
- **`getCoachAdvice`** (`packages/core/src/coach.ts`): deterministic coach text per move (blunder/inaccuracy/missed-book/tactical-motif) — Coach Card content.
- **`judgeDrillMove` / `enterDrill`** (`packages/core/src/drill.ts` + `chessStore.ts`): Retry Mistake sandbox + judgment — direct "Retry Mistake" button wiring.
- **Phase 5 PGN export** (`exportPgnWithAnnotations`): `{[%cal Gg1f3,Ye4e5] [%csl Re4,Gd5]}` + `$1..$6` + comments + variations — share payload backbone.
- **`SummaryPanel`**: accuracy cards, critical moments table, `m`/`Shift+M` handlers, coach advice per critical moment — review UI patterns.
- **`game-analysis-store`**: `annotationsByFen` per-FEN map — share payload `ann?` field.
- **`lz-string@1.5.0`** in `pnpm-lock.yaml` — compress/decompress available; add to `@chess/web` `dependencies` for lazy import.

### Established Patterns
- Zustand store is single source of truth; components subscribe to slices; async persistence fire-and-forget.
- `@chess/core` owns all chess/tree/PGN/accuracy/coach logic; web only renders and dispatches.
- Design tokens only (`--accent`, `--success`, `--warning`, `--danger`, spacing/radii); no new visual language.
- Existing testids are a contract: `summary-panel`, `critical-moments`, `next-mistake-btn`, `prev-mistake-btn`, header `pgn-menu-*`, tab bar `tab-*` — keep stable.
- E2E waits for `window.useChessStore` before interacting with controlled inputs.
- Height-first `layout.css` container queries; zero vertical page scroll at acceptance viewports.

### Integration Points
- `chessStore.ts`: add `reviewMode` state (`active: boolean`, `currentPly: number`, `autoPlay: { active: boolean, speed: 1|1.5|2 }`), `buildShareUrl()` / `loadFromShareHash()`, phase accuracy + performance Elo fields on summary.
- `SummaryPanel.tsx`: "Start Game Review" button + "Share Link" + phase accuracy + Performance Elo display.
- `page.tsx`: add `review` to `PRIMARY_TABS` / `KEYBOARD_NAV_ORDER`; header More menu "Share Link" action; Review tab renders `ReviewPanel`.
- `MoveList.tsx`: existing `m`/`Shift+M` handlers stay; add `ArrowLeft`/`ArrowRight` step when Review mode active.
- `layout.css`: `ReviewPanel` height-first rules inside `.side-panel-movelist` container.
- `@chess/core`: new exports `calculatePhaseAccuracy`, `calculatePerformanceElo`, `buildSharePayload`, `parseSharePayload`.

</code_context>

<specifics>
## Specific Ideas

- **WintrChess/Chess.com-style Coach Card**: compact card with classification badge + glyph, win%/cp, coach text, two action buttons (Show Best Line / Retry Mistake).
- **lz-string lazy-loaded**: `import('lz-string')` inside `buildShareUrl` / `loadFromShareHash` — zero main-bundle cost.
- **URL hash not query/path**: `#s=` keeps sharing server-agnostic and log-safe.
- **Graceful URL length degradation with clear toast**: strip summary → evals → if still > 2000 chars, "Game too long for URL — use Download .pgn".
- **Phase accuracy boundaries**: opening = first 15 plies or ≤ 32 total pieces; endgame = ≤ 16 pieces; middlegame = between (exact thresholds to agent's discretion with core tests).
- **Performance Elo**: Lichess derivation from game accuracy + ACPL + opponent modeling (exact formula to agent's discretion with core tests).

</specifics>

<deferred>
## Deferred Ideas

- Server-side share pages / database-backed slugs — Phase 3 (cloud engine / auth territory).
- QR code generation for share links — future polish.
- Per-position evaluations in share URL (too large for < 2000 chars) — out of scope.
- Video export / PGN diagram images of review — future.
- Custom share slugs or branded share pages — out of scope.
- Cloud-synced share links with server persistence — Phase 3.

</deferred>

---

*Phase: 06-Game Review Mode + Sharing (Track B Polish)*
*Context gathered: 2026-12-03*