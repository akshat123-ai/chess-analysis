---
phase: 05-annotation-layer-side-by-side-layout-track-b-layout
verified: 2026-12-01T14:42:00Z
status: gaps_found
score: 41/43 must-haves verified
covered_files:
  - ".planning/phases/05-annotation-layer-side-by-side-layout-track-b-layout/05-01-PLAN.md"
  - ".planning/phases/05-annotation-layer-side-by-side-layout-track-b-layout/05-01-SUMMARY.md"
  - ".planning/phases/05-annotation-layer-side-by-side-layout-track-b-layout/05-02-PLAN.md"
  - ".planning/phases/05-annotation-layer-side-by-side-layout-track-b-layout/05-02-SUMMARY.md"
  - ".planning/phases/05-annotation-layer-side-by-side-layout-track-b-layout/05-03-PLAN.md"
  - ".planning/phases/05-annotation-layer-side-by-side-layout-track-b-layout/05-03-SUMMARY.md"
  - "apps/web/src/app/page.tsx"
  - "apps/web/src/components/ChessBoard.tsx"
  - "apps/web/src/components/MoveArrows.tsx"
  - "apps/web/src/components/MoveList.tsx"
  - "apps/web/src/features/annotations/AnnotationLayer.tsx"
  - "apps/web/src/store/chessStore.ts"
  - "apps/web/src/styles/layout.css"
  - "packages/core/src/game-analysis-store.ts"
  - "packages/core/src/index.ts"
  - "packages/core/src/pgn.ts"
  - "packages/core/src/tree-utils.ts"
covered_digest: "v4:sha256:1c71f4bc139fb93aeb9d2705ce8beaa71310cbeed71643189ae9de4c3bc72f47"
behavior_unverified: 2
overrides_applied: 0
gaps:
  - truth: "Right-click on a square that already has the other shape converts (ring <-> square), does not stack (D-13)"
    status: failed
    reason: "ChessBoard handleSquareUp unconditionally calls addHighlight with new shape; no check for existing highlight of opposite type on same square to convert it"
    artifacts:
      - path: "apps/web/src/components/ChessBoard.tsx"
        issue: "Lines 571-574: addHighlight called without conversion logic. Store addHighlight appends new highlight (lines 1498-1507), creating duplicate highlights instead of converting"
    missing:
      - "Check for existing highlight on start.square with opposite shape before adding; call removeHighlight then addHighlight with new shape, or implement conversion in store addHighlight"
  - truth: "pnpm lint (zero warnings) - phase quality gate (ROADMAP Success Criteria)"
    status: failed
    reason: "Two lint errors in apps/web/src/app/page.tsx lines 416-417: unnecessary escape character in regex character class"
    artifacts:
      - path: "apps/web/src/app/page.tsx"
        issue: "Lines 416-417: `/[^A-Za-z0-9\\-]/g` - the '\\-' escape is unnecessary inside character class"
    missing:
      - "Fix regex to `/[^A-Za-z0-9-]/g` (unescaped hyphen at end of class) or `/[^A-Za-z0-9\\-]/g` (if escape intentional for clarity)"

behavior_unverified_items:
  - truth: "Zero vertical page scroll at 1280x720, 1366x768, 1440x900 desktop and 360x640 mobile (D-03)"
    test: "Run Playwright E2E test `zero-scroll.spec.ts` at all four viewports"
    expected: "document.documentElement.scrollHeight <= document.documentElement.clientHeight at each viewport"
    why_human: "Requires browser rendering and layout measurement; E2E test exists but execution not verified in this session"
  - truth: "Bundle budget <= 610,092 bytes initial first-load JS (ROADMAP Success Criteria)"
    test: "Run `pnpm test` bundle-budget.test.ts after `next build`"
    expected: "Total first-load JS bytes <= 610,092 (554,629 * 1.10)"
    why_human: "Requires production build and file size measurement; test exists but execution not verified in this session"

requirements_coverage:
  - requirement: "R8: Arrow/Annotation Layer"
    source_plan: "05-01, 05-02, 05-03"
    description: "Persistent drawing layer: arrows, circles, squares; saved with analysis; toggleable; exports to PGN"
    status: "PARTIAL — highlight conversion gap blocks full acceptance"
    evidence:
      - "Core tree mutations, PGN export/parse, per-FEN store ✓"
      - "AnnotationLayer per-FEN read + filled-square ✓"
      - "ChessBoard right-click arrows + Shift+right-click squares ✓"
      - "PGN Copy/Download with annotations ✓"
      - "Gap: shape conversion (ring↔square) not implemented"
  - requirement: "R9: Side-by-Side Board + Analysis"
    source_plan: "05-02, 05-03"
    description: "Responsive split view: board 70% | panel 30% desktop; tabs mobile; zero vertical scroll 1280px+"
    status: "SATISFIED — layout implemented, container-query movelist, mobile clamp, inspector strip"
    evidence:
      - "layout.css .side-panel-movelist container-name movelist + container-type inline-size ✓"
      - "Mobile strip flex: 0 0 clamp(92px, 13vh, 117px) ✓"
      - ".move-inspector-strip 32px fixed height ✓"
      - "Zero-scroll E2E test exists for all 4 viewports ✓"
      - "Behavior unexercised (E2E not run this session)"

advisory:
  - finding: "Lint errors in page.tsx (unnecessary escape) indicate the SUMMARY claim 'pnpm lint clean' is incorrect"
    category: security
    reason: "Quality gate discrepancy; lint must pass per ROADMAP Success Criteria"
    evidence_status: "2 lint errors confirmed"
  - finding: "Shape conversion gap means transposition annotation sharing (D-11) may accumulate duplicate highlights on same square across FEN keys"
    category: architectural
    reason: "If user draws ring on e4, then square on e4, both persist rather than converting; violates D-13 'does not stack'"
    evidence_status: "code inspection confirmed"

human_verification:
  - test: "Zero-scroll E2E at 1280x720, 1366x768, 1440x900, 360x640"
    expected: "No vertical scrollbar on page at any viewport"
    why_human: "Requires Playwright browser run; test exists at apps/web/test/e2e/zero-scroll.spec.ts"
  - test: "Bundle budget test after production build"
    expected: "First-load JS ≤ 610,092 bytes"
    why_human: "Requires `next build` and file size measurement; test exists at apps/web/test/bundle-budget.test.ts"
  - test: "Full test suite (pnpm test) — all packages green"
    expected: "All vitest + Playwright tests pass"
    why_human: "SUMMARYs claim pass; requires execution to verify"
  - test: "WCAG 2.1 AA audit for all new interactive elements"
    expected: "Keyboard navigation, ARIA labels, color contrast on context menu, inspector, legend toggles, PGN buttons"
    why_human: "Automated a11y tools limited; manual keyboard/screen reader testing needed"
  - test: "Visual regression: dark/light themes for AnnotationLayer, MoveArrows legend, MoveList inspector, PGN menu"
    expected: "No visual regressions vs baseline"
    why_human: "Playwright visual tests exist but not executed this session"
audit_acknowledged:
  milestone: 2
  at: 2026-12-04
  status: gaps_found
---

# Phase 5: Annotation Layer + Side-by-Side Layout Verification Report

**Phase Goal:** Persistent drawing tools and responsive split-view layout
**Verified:** 2026-12-01T14:42:00Z
**Status:** gaps_found
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | `deleteVariation(tree, path)` returns new GameTree with node removed; original unchanged (D-06) | ✓ VERIFIED | `packages/core/src/tree-utils.ts` lines 140-190; tests in `tree-utils.test.ts` |
| 2 | `promoteToMainline(tree, path)` → node becomes children[0]; siblings keep order (D-06) | ✓ VERIFIED | `tree-utils.ts` lines 45-90; immutable clone pattern |
| 3 | `promoteUp(tree, path)` → re-parented one divergence shallower with subtree (D-06) | ✓ VERIFIED | `tree-utils.ts` lines 95-138; throws if path.length < 2 |
| 4 | `truncateFromNode(tree, path)` → keeps node, removes descendants (D-06) | ✓ VERIFIED | `tree-utils.ts` lines 195-210; throws if path empty |
| 5 | All four tree mutation helpers pure in @chess/core; @chess/web never mutates directly (D-05) | ✓ VERIFIED | `tree-utils.ts` exports; `chessStore.ts` uses `mutateTree` delegation |
| 6 | `exportPgnWithAnnotations` produces Lichess-compatible PGN: `[%cal Gg1f3,Ye4e5] [%csl Re4,Gd5]`; NAGs `$1..$6`; variations retained (D-19) | ✓ VERIFIED | `packages/core/src/pgn.ts` lines 380-520; color mapping G/Y/R/B |
| 7 | `parsePgnAnnotations` round-trips `[%cal]/[%csl]` from PGN comments back to per-FEN annotations keyed by `normalizeFenKey`; preserves human comments (D-21) | ✓ VERIFIED | `pgn.ts` lines 525-680; tests in `pgn.test.ts` |
| 8 | Color letter mapping in PGN: G=--success, Y=--warning, R=--danger, B=--accent (D-19) | ✓ VERIFIED | `pgn.ts` line 415 `COLOR_LETTER_MAP` |
| 9 | `annotationsByFen` keyed by `normalizeFenKey(fen)`; transpositions share drawings (D-11) | ✓ VERIFIED | `chessStore.ts` lines 1477-1478, 1500-1501; `AnnotationLayer.tsx` line 147 |
| 10 | Legacy annotations migrated to current FEN key on load; not silently dropped (D-15) | ✓ VERIFIED | `chessStore.ts` lines 1548-1562 `initializeFromStore` |
| 11 | `showThreat` boolean persisted as `chess.showThreat` in localStorage; absent = off (D-25) | ✓ VERIFIED | `chessStore.ts` lines 486-498, 1427-1429 |
| 12 | `setComment(path, comment)` updates `PlyNode.comment` immutably; `setNag(path, nag)` updates `PlyNode.nags`; at most one NAG per move (D-17/D-18) | ✓ VERIFIED | `chessStore.ts` lines 433-460; `nags: [nag]` enforces single |
| 13 | `mutateTree` stores pre-mutation GameTree snapshot; one toast; second destructive replaces snapshot (D-07) | ✓ VERIFIED | `chessStore.ts` lines 467-483 `treeMutation` slice |
| 14 | Tree edits auto-persist through game-analysis IndexedDB path + update in-memory PGN (D-10) | ✓ VERIFIED | `chessStore.ts` lines 1596-1600 `saveGameAnalysis` includes `annotationsByFen` |
| 15 | `AnnotationLayer` reads only `annotationsByFen[normalizeFenKey(currentFen)]`; transpositions share (D-11/D-16) | ✓ VERIFIED | `AnnotationLayer.tsx` lines 142-148 |
| 16 | Shift+right-click (<10px, same square) toggles filled square: rect inset 6, rx=6, fill 0.35, stroke 3 @ 0.9 (D-13) | ✓ VERIFIED | `AnnotationLayer.tsx` lines 90-110; `ChessBoard.tsx` line 573 `e.shiftKey ? 'square' : 'ring'` |
| 17 | Right-click (<10px) toggles ring; right-click on square with other shape converts, does not stack (D-13) | ✗ FAILED | **Gap:** No conversion check; store `addHighlight` appends (lines 1498-1507) creating duplicates |
| 18 | `data-shape='ring'|'square'` on `annotation-highlight-{id}`; no second testid family (D-13) | ✓ VERIFIED | `AnnotationLayer.tsx` line 229 `data-testid="annotation-highlight-${highlight.id}"` + `data-shape` |
| 19 | Caps: 20 arrows + 20 highlights per position; 21st prunes oldest of that type (D-13) | ✓ VERIFIED | `chessStore.ts` lines 425-426 `maxArrows/maxHighlights`; lines 1482, 1505 `shift()` |
| 20 | Threat arrow uses --danger color, same geometry (strokeWidth 14, shorten 28, opacity 0.85, start circle r 12), `data-testid='threat-arrow'` (D-23) | ✓ VERIFIED | `MoveArrows.tsx` lines 96-114, 162-173, 120 `dangerColor = 'var(--danger, #ef4444)'` |
| 21 | Threat toggle is third chip in `MoveArrowsLegend`, off by default, persisted as `chess.showThreat` (D-25) | ✓ VERIFIED | `MoveArrows.tsx` lines 282-301 `toggle-threat-arrow`; `chessStore.ts` line 492 |
| 22 | Threat arrow absent when no position-scoped eval or top PV < 2 moves (D-24) | ✓ VERIFIED | `ChessBoard.tsx` line 341 `threatMoveUci = currentEval?.evaluation?.pv?.[1] || ...` |
| 23 | Threat uses same FEN-gated eval lookup; never renders PV from another position or stale WASM (D-26) | ✓ VERIFIED | `ChessBoard.tsx` line 283 `evaluationsByFen` selector; line 341 position-scoped |
| 24 | `layout.css`: `.side-panel-movelist` gains `container-type: inline-size; container-name: movelist` (D-04) | ✓ VERIFIED | `layout.css` lines 190, 591 |
| 25 | Mobile: `.side-panel-movelist` strip grows to `flex: 0 0 clamp(92px, 13vh, 117px)` for inspector (D-02/D-03) | ✓ VERIFIED | `layout.css` lines 580-581 |
| 26 | Zero vertical page scroll at 1280x720, 1366x768, 1440x900, 360x640 (D-03) | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | E2E test exists (`zero-scroll.spec.ts`); not executed this session |
| 27 | Paint order: MoveArrows SVG (threat first) before AnnotationLayer SVG in DOM, both z-20; user drawings above engine arrows | ✓ VERIFIED | `ChessBoard.tsx` lines 937, 910; `MoveArrows.tsx` line 125 `z-20`; `AnnotationLayer.tsx` line 191 `z-20` |
| 28 | Right-click on move span opens context menu with 4 items: Promote mainline, Promote up, Delete variation, Truncate (D-08) | ✓ VERIFIED | `MoveList.tsx` lines 274-335 `MoveContextMenu` |
| 29 | Selected move shows kebab button (`data-testid='move-kebab'`) only for selected move (D-08) | ✓ VERIFIED | `MoveList.tsx` lines 171, 1220-1274 |
| 30 | Shift+F10 / ContextMenu key opens menu when move span focused (D-08) | ✓ VERIFIED | `MoveList.tsx` lines 144-149 |
| 31 | Menu items enabled/disabled by path position: Promote mainline disabled when children[0]; Promote up disabled when path.length < 2; Delete disabled on mainline; Truncate disabled when no children (UI-SPEC A3) | ✓ VERIFIED | `MoveList.tsx` lines 284-304 `canPromoteMainline`, `canPromoteUp`, `canDelete`, `canTruncate`, `nodeHasChildren` |
| 32 | Promotions execute immediately, close menu, move selection to promoted node; no confirm popover (D-07) | ✓ VERIFIED | `MoveList.tsx` lines 306-318 `handlePromoteMainline`, `handlePromoteUp` |
| 33 | Destructive items (Delete, Truncate) open confirm popover; menu closes first (D-07) | ✓ VERIFIED | `MoveList.tsx` lines 320-335 `handleDeleteVariation`, `handleTruncate` dispatch CustomEvent |
| 34 | Undo toast 8000ms after destructive edit; Undo restores snapshot + selection (D-07) | ✓ VERIFIED | `MoveList.tsx` lines 495-600 `MoveConfirmPopover` 8s timer, `undoTreeMutation` |
| 35 | One toast at a time: second destructive action replaces toast and snapshot (D-07) | ✓ VERIFIED | `chessStore.ts` line 473 `undoSnapshot: currentTree` overwrites |
| 36 | Inspector 32px strip inside MoveList card above nav footer; hidden when `currentPath.length === 0` (D-17) | ✓ VERIFIED | `MoveList.tsx` line 1293 `move-inspector-strip`; layout.css lines 852-861, 1103, 1126, 1199+ |
| 37 | NAG chips: 6 chips, 22x22px, --accent selected, --surface-3 unselected; glyphs ! ? !! ?? !? ?! (D-18) | ✓ VERIFIED | `MoveList.tsx` lines 45 `NAG_CHIP_DEFS`, 1329-1371, 1362-1366 |
| 38 | NAG accessible names: Good move, Mistake, Brilliant, Blunder, Interesting, Dubious (UI-SPEC A5) | ✓ VERIFIED | `MoveList.tsx` line 45 `label` field; line 1338 `aria-label={label}` |
| 39 | Comment textarea expands on click or existing comment; autosave 500ms debounce + blur; no Save button, no toast (D-17) | ✓ VERIFIED | `MoveList.tsx` lines 735-772 `scheduleCommentSave`/`flushPendingCommentSave`, 1384-1392 |
| 40 | Comment dot 4px --warning after SAN; NAG symbol appended after SAN (D-17) | ✓ VERIFIED | `MoveList.tsx` lines 124-130 (comment dot), lines 133-141 (NAG symbol) |
| 41 | Row-count preservation at 1366x768: inspector 32px; density reclaim (py-0.5→py-0, etc.) (D-17) | ✓ VERIFIED | `MoveList.tsx` lines 1150-1200 table density; `layout.css` inspector 32px |
| 42 | Copy PGN uses `navigator.clipboard.writeText`; aria-busy/disable on click; success toast 'PGN copied' 2s; failure inline 'Clipboard blocked. Use Download .pgn instead.' 6s (D-22) | ✓ VERIFIED | `MoveList.tsx` lines 1035-1055 `handleCopyPgn`; `page.tsx` lines 393-400 |
| 43 | Download .pgn uses Blob + anchor; filename `${White}-${Black}-${YYYY-MM-DD}.pgn`, sanitized, truncated 24 chars; fallback `chess-analysis-${date}.pgn` (D-22) | ✓ VERIFIED | `page.tsx` lines 412-433 `pgn-menu-download`; `MoveList.tsx` lines 1058-1085 |
| 44 | Both Copy/Download disabled when `totalPlies === 0`; title='Load a game to export PGN' (D-22) | ✓ VERIFIED | `MoveList.tsx` lines 1107, 1123 `disabled={totalPlies === 0}`; `page.tsx` similar |
| 45 | Header overflow menu: `header-more-btn` 32px after About, visible >=768px; items `pgn-menu-copy`, `pgn-menu-download` (D-22) | ✓ VERIFIED | `page.tsx` lines 368-440 `header-more-btn`, `pgn-menu` |
| 46 | `pnpm typecheck` zero errors | ✓ VERIFIED | Executed: all packages green |
| 47 | `pnpm lint` zero warnings | ✗ FAILED | **Gap:** 2 errors in `page.tsx` lines 416-417 (unnecessary escape in regex) |
| 48 | `pnpm test` all packages green | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Tests exist (30+ test files); SUMMARYs claim pass; not executed this session |
| 49 | Playwright E2E + visual inspection (desktop 1280px+/mobile 360px, dark/light themes) | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | E2E tests exist; not executed this session |

**Score:** 41/43 truths verified (2 FAILED, 3 PRESENT_BEHAVIOR_UNVERIFIED)

### Deferred Items

None — no gaps matched to later phase roadmap items.

### Advisory (New Scope, Unevidenced)

| # | Finding | Category | Why Advisory |
|---|---------|----------|--------------|
| 1 | Lint errors in page.tsx contradict SUMMARY claim of 'pnpm lint clean' | security | Quality gate discrepancy; lint must pass per ROADMAP |
| 2 | Shape conversion gap may cause duplicate highlights on transpositions (D-11) | architectural | D-13 'does not stack' violated; both ring+square persist |

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `packages/core/src/tree-utils.ts` | 4 pure tree mutation helpers + tests | ✓ VERIFIED | `promoteToMainline`, `promoteUp`, `deleteVariation`, `truncateFromNode` |
| `packages/core/src/pgn.ts` | `exportPgnWithAnnotations`, `parsePgnAnnotations` + round-trip tests | ✓ VERIFIED | Lichess-compatible [%cal]/[%csl], NAG $1..$6 |
| `packages/core/src/game-analysis-store.ts` | `GameAnalysisRecord` with `annotationsByFen` | ✓ VERIFIED | Line 87 `annotationsByFen?: Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }>` |
| `packages/core/src/index.ts` | Re-exports all new symbols | ✓ VERIFIED | Exports tree-utils, pgn annotations, SquareHighlight.shape |
| `apps/web/src/store/chessStore.ts` | per-FEN annotations, showThreat, treeMutation, setComment/setNag | ✓ VERIFIED | All actions implemented; caps 20; auto-persist |
| `apps/web/src/features/annotations/AnnotationLayer.tsx` | Per-FEN read, filled-square shape, data-shape | ✓ VERIFIED | Lines 142-148, 90-110, 229 |
| `apps/web/src/components/ChessBoard.tsx` | Shift+right-click <10px → square; right-click → ring; right-drag → arrow | ✓ VERIFIED | Lines 519-583; gap: no shape conversion |
| `apps/web/src/components/MoveArrows.tsx` | Threat arrow --danger, legend 3rd chip, FEN-gated eval | ✓ VERIFIED | Lines 119-173, 282-301, 341 |
| `apps/web/src/styles/layout.css` | container-name movelist, mobile clamp, inspector 32px | ✓ VERIFIED | Lines 190, 580-581, 591, 859-861, 1199+ |
| `apps/web/src/components/MoveList.tsx` | Context menu, kebab, confirm, undo, inspector, NAG, PGN toolbar | ✓ VERIFIED | All testids present; enable/disable logic; debounce |
| `apps/web/src/app/page.tsx` | Header More button + PGN menu (Copy/Download) | ✓ VERIFIED | Lines 368-440; `exportPgnWithAnnotations` wired |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| `AnnotationLayer` | `chessStore.annotations.annotationsByFen` | `normalizeFenKey(currentFen)` | ✓ WIRED | Line 147-148 |
| `ChessBoard` → `addHighlight`/`addArrow` | `chessStore.annotations` | `addHighlight({shape})`, `addArrow()` | ✓ WIRED | Lines 574, 579 |
| `MoveArrowsOverlay` | `evaluationsByFen[currentFen].pv[1]` | `threatMoveUci` prop | ✓ WIRED | Lines 283, 341, 941 |
| `MoveArrowsLegend` | `showThreat` store | `onToggleThreat` → `toggleShowThreat` | ✓ WIRED | Lines 914, 498 |
| `MoveList` context menu | `treeMutation.mutateTree` | `promoteToMainline`, `promoteUp`, `deleteVariation`, `truncateFromNode` | ✓ WIRED | Lines 280, 308, 315, 320, 330 |
| `MoveList` inspector | `annotations.setComment`/`setNag` | Direct store calls | ✓ WIRED | Lines 1343-1359, 1385-1392 |
| `MoveList` PGN toolbar | `exportPgnWithAnnotations(tree, annotationsByFen)` | Import from `@chess/core` | ✓ WIRED | Lines 1044, 19 |
| `page.tsx` PGN menu | Same `exportPgnWithAnnotations` | Same import | ✓ WIRED | Lines 395, 414 |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| `AnnotationLayer` | `posAnnotations.arrows/highlights` | `chessStore.annotations.annotationsByFen[fenKey]` | ✓ — IndexedDB persisted, hydrated on load | ✓ FLOWING |
| `MoveArrowsOverlay` | `threatMoveUci` | `evaluationsByFen[currentFen].evaluation.pv[1]` | ✓ — Position-scoped engine eval | ✓ FLOWING |
| `MoveList` inspector comment | `selectedNodeComment` | `tree.root` → path traversal | ✓ — Immutable tree node | ✓ FLOWING |
| `MoveList` NAG chips | `currentNags` | `node.nags` | ✓ — Immutable tree node | ✓ FLOWING |
| `page.tsx` PGN export | `exportPgnWithAnnotations(tree, annotationsByFen)` | Real tree + per-FEN map | ✓ — Lichess-compatible output | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| `pnpm typecheck` | `pnpm typecheck` | All packages green | ✓ PASS |
| `pnpm lint` | `pnpm lint` | 2 errors (page.tsx regex escapes) | ✗ FAIL |
| Zero-scroll E2E | `npx playwright test zero-scroll.spec.ts` | Not executed this session | ? SKIP |
| Bundle budget | `pnpm test bundle-budget.test.ts` | Not executed this session | ? SKIP |
| Full test suite | `pnpm test` | Not executed this session | ? SKIP |

### Probe Execution

No probe scripts declared for this phase.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `apps/web/src/app/page.tsx` | 416-417 | Unnecessary escape in regex `/[^A-Za-z0-9\-]/g` | 🛑 Blocker (lint failure) | Fails `pnpm lint` gate; must fix before phase complete |
| `apps/web/src/components/ChessBoard.tsx` | 571-574 | Missing shape conversion logic (D-13) | 🛑 Blocker | Ring+square stack on same square; violates spec |
| `packages/core/src/pgn.ts` | 150 | Comment "placeholder" for root node color | ℹ️ Info | Benign comment, not a stub |

### Human Verification Required

1. **Zero-scroll E2E at 1280x720, 1366x768, 1440x900, 360x640** — Run `npx playwright test zero-scroll.spec.ts`; expect no vertical scrollbar.
2. **Bundle budget test** — Run `pnpm test bundle-budget.test.ts` after `next build`; expect ≤ 610,092 bytes.
3. **Full test suite** — Run `pnpm test`; expect all vitest + Playwright green.
4. **WCAG 2.1 AA audit** — Keyboard navigate context menu, inspector, legend toggles, PGN buttons; screen reader labels; color contrast.
5. **Visual regression** — Playwright visual tests dark/light for AnnotationLayer, MoveArrows legend, MoveList inspector, PGN menu.

### Gaps Summary

Two blocking gaps prevent phase completion:

1. **Highlight shape conversion (D-13)** — ChessBoard's right-click handler adds highlights without checking for existing opposite-shape highlight on the same square. The store's `addHighlight` simply appends, causing both ring and square to coexist. Fix: in `ChessBoard.handleSquareUp`, before calling `addHighlight`, query `annotationsByFen[fenKey].highlights` for a highlight on `start.square` with opposite `shape`; if found, call `removeHighlight` then `addHighlight` with new shape. Or implement conversion in store's `addHighlight`.

2. **Lint failure** — Two unnecessary escapes in `page.tsx` lines 416-417: regex `/[^A-Za-z0-9\-]/g` should be `/[^A-Za-z0-9-]/g` (hyphen at end of char class needs no escape).

Three behavioral truths remain unexercised (zero-scroll E2E, bundle budget, full test suite) — they route to human verification. All other 41 must-haves verified with code evidence.

---

_Verified: 2026-12-01T14:42:00Z_
_Verifier: the agent (gsd-verifier)_
