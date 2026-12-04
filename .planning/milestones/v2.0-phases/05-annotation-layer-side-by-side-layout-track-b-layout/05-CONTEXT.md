# Phase 5: Annotation Layer + Side-by-Side Layout (Track B Layout) - Context

**Gathered:** 2026-11-30
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 5 turns Phase 2's basic drawing overlay into a position-scoped annotation layer with move comments, NAGs, and annotated-PGN round-trip; finishes the responsive side-by-side layout without regressing the container-query board sizing; adds pure interactive variation editing; and adds a "Show Threat" arrow.

**Scope delta vs ROADMAP.** ROADMAP Phase 5 defines R8 (arrows/circles/squares, persistence, PGN export) and R9 (70/30 split, mobile tabs). The user explicitly expanded Phase 5 to also include interactive variation editing (promote to mainline, promote up one level, delete/truncate), move comments and NAGs, Copy/Download annotated PGN, and a Show Threat toggle. These are new capabilities relative to the roadmap text. The planner should update ROADMAP/REQUIREMENTS or treat this CONTEXT as the authoritative Phase 5 scope. URL/share persistence (R11) remains Phase 6.

**In scope**
- Per-position arrows, rings, and squares with theme-token colors, persisted and exported.
- Move comments and six standard NAGs edited from a compact selected-move inspector.
- Annotated PGN export (Lichess `[%cal]`/`[%csl]`, variations, comments, NAGs) with Copy and Download, plus import round-trip.
- Pure `@chess/core` tree mutations: promote variation to mainline, promote up one level, delete variation, truncate from node, with confirm + undo.
- Height-first responsive layout that keeps zero vertical page scroll and the existing mobile stacked-board + tabs arrangement.
- Show Threat arrow derived from the position's existing PV (no new engine search).

**Out of scope**
- Shareable/compressed URLs and URL-encoded annotations (Phase 6, R11).
- Cloud sync or server-side annotation storage.
- Full drawing tool palette / full NAG set beyond the six requested.
- Literal 70/30 columns at short laptop heights, or mobile one-at-a-time views / bottom sheets.
- Null-move threat search.
- New chess rules or evaluation logic in `@chess/web`.

</domain>

<decisions>
## Implementation Decisions

### Layout & responsive (R9)

- **D-01:** Desktop is **height-first; 70/30 is aspirational**. Keep `layout.css`'s `container-type: size` board sizing and the `clamp(444px, 25vw, 480px)` right-column clamp. Do not replace them with a rigid split. Zero vertical page scroll is the hard acceptance; 70/30 describes wide+tall desktops where a square board fits, not a literal ratio at 1280×720.
- **D-02:** Mobile keeps the **stacked board + existing tab bar** arrangement: square board on top, `Summary/Lines/Play/Import/Inputs` tabs, fixed MoveList strip, internal panel scrolling.
- **D-03:** Acceptance viewports for zero vertical page scroll and no `player-strip-top` clipping: **1280×720, 1366×768, 1440×900** on desktop and **360×640** on mobile. The board stays square in all cases.
- **D-04:** No new layout primitive or dependency. Adjust existing `layout.css` media/container queries and `page.tsx` grid only.

### Interactive variation editing

- **D-05:** All tree mutations are **pure functions in `@chess/core`** that return a new `GameTree` and never mutate the input. `@chess/web` calls them through the store; zero tree logic in the web package.
- **D-06:** Semantics:
  - **Promote to mainline** — the selected branch becomes the first child at its current divergence; all other branches remain as variations in their existing relative order.
  - **Promote up one level** — the selected branch is re-parented one divergence shallower, becoming a sibling of its parent and carrying its whole subtree; other siblings stay put. Repeat to climb toward the mainline.
  - **Delete variation** — remove the selected branch node and its subtree from its parent; other siblings are preserved.
  - **Truncate from node** — keep the selected node, remove all of its descendants.
- **D-07:** Destructive edits show a compact **confirm popover**, then an **Undo toast (5–8 s)** that restores the previous tree snapshot. Promotions execute instantly because they preserve data.
- **D-08:** UI lives on **MoveList**: right-click / long-press a move opens a context menu (Promote to mainline, Promote up, Delete variation, Truncate from here), and the selected move also shows a compact kebab that opens the same menu. Keyboard access via `Shift+F10` / Menu key.
- **D-09:** After a mutation, selection follows the moved node for promotions. After a destructive edit, selection jumps to the nearest surviving ancestor. The store keeps `currentPath` valid and re-derives evaluation/annotation lookups.
- **D-10:** Tree edits auto-persist through the existing `game-analysis` IndexedDB path and update the in-memory PGN immediately.

### Annotation model

- **D-11:** Board annotations are **per position, keyed by normalized FEN** (reuse `normalizeFenKey`/`sameFen` from `positionEval.ts`). Navigating away and back restores drawings; transpositions share them. — **Reversibility:** one-way — the persisted `GameAnalysisRecord` schema and the PGN export contract both depend on the position key; undoing later requires migrating stored annotations and breaking exported files.
- **D-12:** Store drawings as a map keyed by normalized FEN, each entry containing arrows and highlights. Keep the existing caps (20 arrows / 20 highlights) per position. Preserve the current game-global field only as a migration input.
- **D-13:** Shapes: **right-drag arrow**, **right-click ring**, **Shift+right-click filled square**. All highlights export as `[%csl]`; the local `ring` vs `square` style is retained in app state but is not round-tripped through standard PGN.
- **D-14:** Keep the four theme-token colors (`--accent`, `--success`, `--warning`, `--danger`) and the existing `AnnotationControls` color/clear affordances. Do not add a shape/tool palette this phase.
- **D-15:** Migration: on load, if only legacy game-global annotations exist, attach them to the currently displayed position once, then write the per-FEN map. Do not silently drop existing user drawings.
- **D-16:** Rendering is FEN-gated. `AnnotationLayer` must read only the current position's annotations; engine best/played arrows and Show Threat are separate overlays and are never persisted as user annotations.

### Comments, NAGs, and PGN

- **D-17:** Comments and NAGs attach to `PlyNode` (`comment?`, `nags?` already exist) and are edited from a **selected-move inspector in MoveList**. When empty it is a single compact bar (Comment button + six NAG chips); the textarea expands only when clicked or when the selected move already has a comment. Preserve Move History row count at 1366×768.
- **D-18:** NAG mapping is fixed: `!` = `$1`, `?` = `$2`, `!!` = `$3`, `??` = `$4`, `!?` = `$5`, `?!` = `$6`.
- **D-19:** PGN export is **Lichess-compatible**: annotations in move comments as `{[%cal Gg1f3,Ye4e5] [%csl Re4,Gd5]}` plus free text; NAGs as `$1..$6` after SAN; variations retained. Color letters `G/Y/R/B` map to `--success/--warning/--danger/--accent`. — **Reversibility:** costly — exported PGN is an external interop contract once users share files.
- **D-20:** Export attaches a position's annotations to the node whose `fenAfter` matches that position. Root-position annotations export as a pre-move comment. Only user annotations are exported; engine best/played arrows and Show Threat are excluded.
- **D-21:** Import **round-trips** `[%cal]`/`[%csl]` from PGN comments back into per-FEN annotations. Tag payloads are parsed out; remaining human comment text is preserved.
- **D-22:** Provide **Copy PGN** and **Download .pgn** actions in both the header More menu and the MoveList toolbar. Downloads use a deterministic filename derived from PGN headers or the date.

### Show Threat

- **D-23:** Show the **opponent's reply from the PV** — `pv[1]` after the top line's first move — as a red danger-token arrow labeled `Threat: <SAN>`. This is genuinely new information and does not duplicate the green Best arrow.
- **D-24:** Hidden when no position-scoped evaluation exists or the PV has fewer than two moves. **No new engine call or search.**
- **D-25:** Toggle lives in `MoveArrowsLegend`, is **off by default**, and persists as `chess.showThreat` in `localStorage`.
- **D-26:** The threat uses the same FEN-gated evaluation lookup as `LinesPanel`/`EvalBar`; it must never render a PV from another position or stale live WASM result.

### Cross-cutting

- **D-27:** Invariants remain binding: zero chess rules in `@chess/web`, White-perspective evals, design tokens only, no new dependencies for annotations/PGN, existing `data-testid`s unchanged, bundle budget respected, and all suites green.
- **D-28:** Before changing app code, read `apps/web/AGENTS.md` and the relevant `node_modules/next/dist/docs/` guide. This Next.js version has breaking changes relative to training data.
- **D-29:** Verification must cover: zero vertical scroll at D-03 viewports; annotation persistence across reload and navigation; per-FEN isolation; variation promote/delete/truncate + undo; comment/NAG edit + PGN round-trip; Show Threat appearing only with a valid position-scoped PV.

### the agent's Discretion

- Exact `@chess/core` function names/signatures and file placement for tree mutations and annotation/PGN helpers.
- Undo snapshot storage shape and toast implementation.
- Context-menu implementation details (native menu, popover, or existing UI primitives) and shortcut letters beyond `Shift+F10`.
- Store slice/file organization and IndexedDB schema versioning/migration mechanics.
- PGN download filename convention and exact button styling/placement within the existing menus.
- Test file split and whether Phase 5 E2E extends `phase2-full-flow.spec.ts` or adds a dedicated spec.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase and requirements
- `.planning/ROADMAP.md` — Phase 5 goal, R8/R9 scope, phase dependencies, success criteria.
- `.planning/REQUIREMENTS.md` — R8 (annotation layer), R9 (side-by-side), R11 (URL sharing, deferred to Phase 6), NFR1–NFR3.
- `.planning/PROJECT.md` — architecture invariants and repository structure.
- `.planning/STATE.md` — what Phase 1/2 already shipped.
- `.planning/phases/02-engine-power-interactive-ui/02-CONTEXT.md` — Phase 2 annotation/audio/layout decisions and deferrals.

### App and layout
- `apps/web/AGENTS.md` — mandatory Next.js version caveat.
- `apps/web/src/styles/layout.css` — container-query board sizing, split grid, mobile stacking, zero-scroll rules.
- `apps/web/src/app/page.tsx` — two-column shell, tab bar, More menu, drill overlay.
- `apps/web/src/components/MoveList.tsx` — move entries, selection, tooltip/coach surfaces, target for edit menu + inspector.
- `apps/web/src/components/MoveArrows.tsx` — best/played overlays and `MoveArrowsLegend` toggle host.
- `apps/web/src/features/annotations/AnnotationLayer.tsx` — SVG drawing overlay, square centers, token colors, caps, controls.
- `apps/web/src/store/chessStore.ts` — annotations slice, `saveAnnotationsToStore`/`loadAnnotations`, tree/currentPath actions, preferences.
- `apps/web/src/store/positionEval.ts` — `normalizeFenKey`, `sameFen`, `isMainlinePath`, FEN-first evaluation lookup for Show Threat.

### Core tree, PGN, and types
- `packages/core/src/gametree.ts` — `PlyNode` (`comment`, `nags`, `children`) and `GameTree`.
- `packages/core/src/tree-utils.ts` — `getNodeAtPath`, immutable `addMove`, path helpers.
- `packages/core/src/pgn.ts` — `parsePgn`, `buildGameTree`, `exportPgn` (comment/NAG/variation serialization).
- `packages/core/src/types/index.ts` — `AnalysisResult`, `AnalysisVariation`, `EngineEval` (PV arrays).
- `packages/core/src/analysis.ts` — `getPositionsFromTree` and mainline analysis positions.

### Tests and guardrails
- `apps/web/test/e2e/phase2-full-flow.spec.ts` — current 18-test integration gate and fixture-loading helper.
- `apps/web/playwright.config.ts` — standalone web server, ports, `reuseExistingServer`.
- `apps/web/test/bundle-budget.test.ts` — bundle budget gate.
- `test-baseline.json` — test-count baseline.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **`AnnotationLayer` + `AnnotationControls`**: already renders SVG arrows/rings in an 800×800 viewBox, resolves theme-token colors, handles flip, caps counts, and exposes `annotation-color-*` / `clear-annotations-btn` testids. Extend for per-FEN lookup and square shape.
- **`MoveArrowsOverlay` / `MoveArrowsLegend`**: green best arrow and amber played arrow with toggle testids; the natural host for the Show Threat toggle and red arrow.
- **`PlyNode.comment` / `PlyNode.nags`**: already parsed by `parsePgn` and serialized by `exportPgn` as `{comment}` and `$n`; comments/NAGs need editing UI, not new storage.
- **`addMove` immutable pattern** in `tree-utils.ts`: template for new pure tree mutations; `getNodeAtPath` resolves paths.
- **`positionEval.ts` helpers**: reused for per-FEN annotation keys and FEN-gated threat evaluation.
- **`game-analysis` IndexedDB store**: already saves `annotations` and analysis by PGN hash; extend record rather than creating a second store.

### Established Patterns
- Zustand store is the single source of truth; components subscribe to slices; async persistence is fire-and-forget with race guards.
- `@chess/core` owns all chess/tree/PGN logic; web components only render and dispatch.
- Design tokens (`--accent`, `--success`, `--warning`, `--danger`, spacing/radii) only; no new visual language.
- Existing testids are a contract for Playwright; keep `annotation-*`, `best-move-arrow`, `played-move-arrow`, `move-list`, tab and board testids stable.
- E2E waits for `window.useChessStore` before interacting with controlled inputs.

### Integration Points
- `chessStore.ts`: add per-FEN annotation map + migration, comment/NAG actions, tree mutation actions with undo snapshot, and `showThreat` preference.
- `packages/core`: new pure tree-mutation helpers, annotation↔PGN serialization/parsing helpers, and export wiring.
- `MoveList.tsx`: context menu + kebab + collapsed inspector.
- `MoveArrows.tsx`: red threat arrow + legend toggle.
- `page.tsx`: Copy/Download PGN actions in the More menu (and mirrored in MoveList toolbar).
- `layout.css`: only targeted breakpoint/container-query adjustments; do not rewrite the sizing system.

</code_context>

<specifics>
## Specific Ideas

- Keep Move History readable on **1366×768**: the comment inspector must be a single bar until expanded.
- The Show Threat arrow is explicitly **derived from the existing eval/PV**, never a new search.
- **Zero vertical page scroll** is the non-negotiable layout outcome, not the 70/30 ratio.
- PGN must remain **Lichess-compatible** so annotations survive a round-trip through other tools.
- Undo should feel immediate: confirm only for destructive edits, toast for recovery.

</specifics>

<deferred>
## Deferred Ideas

- Shareable/compressed URLs and URL-encoded annotation state — Phase 6 (R11).
- Explicit drawing tool palette (arrow/circle/square/eraser) with keyboard shortcuts — future polish.
- Full numeric NAG set beyond `! ? !! ?? !? ?!` — future.
- Server-side or cross-device annotation sync — future.
- Mobile one-at-a-time Board/Analysis views or a draggable bottom sheet — revisit if the stacked layout proves cramped.
- Literal 70/30 columns at short laptop heights — rejected in favor of zero scroll.
- Null-move threat search for stricter "if it were their turn" semantics — future.
- Importing annotations from non-Lichess comment dialects — future.

</deferred>

---

*Phase: 05-Annotation Layer + Side-by-Side Layout (Track B Layout)*
*Context gathered: 2026-11-30*
