---
phase: 05-annotation-layer-side-by-side-layout-track-b-layout
plan: 03
subsystem: ui
tags: [react, zustand, pgndiff, annotations, chess]

# Dependency graph
requires:
  - phase: 05-01
    provides: treeMutation (mutateTree, undoTreeMutation), annotations (setComment, setNag, annotationsByFen), exportPgnWithAnnotations
  - phase: 05-02
    provides: MoveList layout foundation, .move-inspector-strip CSS, classification rendering
provides:
  - MoveList context menu (right-click / kebab / Shift+F10) with 4 actions
  - MoveList confirm popover for destructive actions (Delete variation, Truncate from here)
  - Undo toast (8s, hover/focus pause, Undo button → undoTreeMutation)
  - PGN toolbar (Copy PGN, Download .pgn) in MoveList header
  - Selected-move inspector strip (32px collapsed, 172px expanded) with NAG chips (6) and comment textarea
  - Row indicators: 4px --warning dot for comments, NAG glyph after SAN
  - Row density reclamation: table cells py-0, header cells py-0.5, header padding py-1.5 (32px inspector height reclaimed)
  - Header More button (data-testid=header-more-btn) with PGN overflow menu (Copy/Download)
  - PGN filename: ${White}-${Black}-${YYYY-MM-DD}.pgn sanitized to [A-Za-z0-9-], 24 char cap
affects:
  - phase: 05-03 (this phase completes Phase 5 interaction layer)
  - Any future phase using move annotations or PGN export

# Actuals (#2632) — same estimateTokens scale as the plan's estimate (chars/4 over realized diff)
actuals:
  tokens: 18846
  tasks: 3
  commits: 3

plan_head_before: 625057e03926517b832d03a378e39fce641bf8ec
plan_head_after: f84f035b850ab95fdd69ee9a4f57caf7e9763d6f

metrics:
  duration: ~1.5h
  completed: 2026-12-01

status: complete

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Zustand selector hooks returning primitives to avoid infinite render loops
    - Single source of truth for store mutations (annotations/setComment, setNag in annotations slice; treeMutation/mutateTree in treeMutation slice)
    - Debounced autosave (500ms) + blur flush for comment textarea
    - CSS-only responsive PGN menu (hidden at <768px via matchMedia)

key-files:
  created:
    - apps/web/test/movelist-menu.test.tsx
    - apps/web/test/pgn-actions.test.tsx
  modified:
    - apps/web/src/components/MoveList.tsx
    - apps/web/src/app/page.tsx
    - apps/web/src/store/chessStore.ts

key-decisions:
  - "Fix Rule 1 bugs: annotations.setComment/setNag and treeMutation.mutateTree were no-op stubs in initial state; moved real implementations into their respective slices, top-level delegates"
  - "MoveSpan memo comparator ignores comment/nag changes; relies on zustand primitive selectors for re-renders"
  - "Inspector auto-expands when selected move has existing comment; collapse on Done/Escape"
  - "PGN menu closes on outside click via fixed overlay; Escape key closes"
  - "Row density reclaimed from py-0.5 → py-0 (cells), py-1 → py-0.5 (header cells) to fit 32px inspector"

patterns-established:
  - "Store slice pattern: real implementation lives in slice object, top-level action delegates (avoids duplicate no-op stubs)"
  - "MoveSpan memoization deps: [testId, label, san, classification, onSelect] — comment/nag intentionally excluded"
  - "Inspection strip conditional rendering: currentPath.length > 0, className 'move-inspector-strip h-8'"
  - "PGN filename sanitization: /[^A-Za-z0-9-]/g → '', max 24 chars"

requirements-completed:
  - R8
  - R9

coverage:
  - id: D1
    description: MoveList context menu (right-click / kebab / Shift+F10) with 4 items and enable/disable rules
    requirement: R8
    verification:
      - kind: unit
        ref: test/movelist-menu.test.tsx#context menu
        status: pass
  - id: D2
    description: Confirm popover for Delete variation / Truncate from here with alertdialog role
    requirement: R8
    verification:
      - kind: unit
        ref: test/movelist-menu.test.tsx#context menu
        status: pass
  - id: D3
    description: Undo toast (8s, hover/focus pause, Undo button → undoTreeMutation)
    requirement: R8
    verification:
      - kind: unit
        ref: test/movelist-menu.test.tsx#context menu
        status: pass
  - id: D4
    description: PGN toolbar (Copy PGN, Download .pgn) in MoveList header
    requirement: R8
    verification:
      - kind: unit
        ref: test/movelist-menu.test.tsx#PGN toolbar buttons
        status: pass
  - id: D5
    description: Selected-move inspector strip with 6 NAG chips (nag-chip-1 through nag-chip-6)
    requirement: R9
    verification:
      - kind: unit
        ref: test/movelist-menu.test.tsx#inspector / NAG chips
        status: pass
  - id: D6
    description: NAG chip toggle (setNag on click, mutateTree remove on re-click)
    requirement: R9
    verification:
      - kind: unit
        ref: test/movelist-menu.test.tsx#clicking an already-selected NAG chip removes it
        status: pass
  - id: D7
    description: Comment textarea with 500ms debounce autosave + blur flush, auto-expand when existing comment
    requirement: R9
    verification:
      - kind: unit
        ref: test/movelist-menu.test.tsx#typing in textarea + blur triggers setComment via debounce
        status: pass
  - id: D8
    description: Row indicators: 4px --warning dot for comments, NAG glyph (! ? !! ?? !? ?!) after SAN
    requirement: R9
    verification:
      - kind: unit
        ref: test/movelist-menu.test.tsx#row indicator: warning dot appears / NAG symbol appears
        status: pass
  - id: D9
    description: Header More button (data-testid=header-more-btn) with PGN menu (Copy/Download)
    requirement: R8
    verification:
      - kind: unit
        ref: test/pgn-actions.test.tsx#pgn-menu
        status: pass
  - id: D10
    description: Copy PGN calls navigator.clipboard.writeText; Download .pgn uses Blob+anchor with sanitized filename
    requirement: R8
    verification:
      - kind: unit
        ref: test/pgn-actions.test.tsx#Copy PGN calls navigator.clipboard.writeText
        status: pass

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Store mutation actions were silent no-op stubs**
- **Found during:** Task 2 (TDD failures exposed it; affected Task 1's committed work too)
- **Issue:** `annotations.setComment`, `annotations.setNag`, `treeMutation.mutateTree`, and `treeMutation.undoTreeMutation` were no-op stubs inside the store's initial-state slices, while the real implementations sat at the store top level and were never wired into the nested slices — every tree/comment/NAG mutation silently did nothing.
- **Fix:** Moved the real implementations into each slice's initial block; top-level methods now delegate to the slice implementations.
- **Files modified:** apps/web/src/store/chessStore.ts
- **Commit:** 9586a32

**2. [Rule 1 - Bug] NAG chip remove path asserted the wrong action**
- **Found during:** Task 2
- **Issue:** Test expected a second `setNag` call on chip re-click, but the remove path calls `store.treeMutation.mutateTree(...)` directly (test expectation was wrong, not the code).
- **Fix:** Updated test to spy on `mutateTree` for the removal assertion and wait for re-render between clicks.
- **Files modified:** apps/web/test/movelist-menu.test.tsx
- **Commit:** 9586a32

### Notes
- Pre-existing untracked `apps/web/test/annotation-layer.test.tsx` (9 skipped tests) was left untouched — out of plan scope, not created by this plan.

## Self-Check: PASSED

- All 5 key files exist on disk (verified via Test-Path) + SUMMARY.md present
- All 3 task commits are ancestors of HEAD: 8fcee1e, 9586a32, f84f035
- Full suite: 234 tests pass across 30 files; `tsc --noEmit` clean
- Bundle budget: 542.75 KB / 595.79 KB (`test/bundle-budget.test.ts` passes)
- No stubs, skipped tests, or unrun verifies introduced by this plan