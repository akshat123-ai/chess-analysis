---
phase: 09-play-mode-premoves
plan: 01
type: execute
subsystem: premove
tags: [core, store, ui, chessboard, playpanel]
requirements: [P13-01, P13-02]
dependency_graph:
  requires: [09-00]
  provides: [premoveTargets, playMode.premove, playMode.premoveNotice, ChessBoard ghost piece, PlayPanel notice banner]
  affects: [packages/core/src/premove.ts, apps/web/src/store/chessStore.ts, apps/web/src/components/ChessBoard.tsx, apps/web/src/components/PlayPanel.tsx, apps/web/src/styles/layout.css, apps/web/src/styles/tokens.css]
tech_stack:
  added: []
  patterns: [zustand-slice-extension, pseudo-legal-move-generation, ghost-piece-rendering, toast-banner]
key_files:
  created:
    - packages/core/src/premove.ts
    - packages/core/test/premove-targets.test.ts
    - apps/web/test/premove-store.test.ts
    - apps/web/test/premove-board.test.tsx
  modified:
    - packages/core/src/index.ts
    - apps/web/src/store/chessStore.ts
    - apps/web/src/components/ChessBoard.tsx
    - apps/web/src/components/PlayPanel.tsx
    - apps/web/src/styles/layout.css
    - apps/web/src/styles/tokens.css
    - apps/web/test/components/OpeningExplorerPanel.test.tsx
    - apps/web/test/store-annotations.test.ts
decisions:
  - "premoveTargets returns LegalTarget[] matching chess.js legalMovesVerbose shape for consistency"
  - "Ghost piece uses CSS class .chess-premove-ghost with opacity 0.45 (no inline styles)"
  - "Origin square highlight uses .chess-square-premove-origin with accent blue border"
  - "Premove notices auto-dismiss after 3s via PlayPanel useEffect"
  - "Check-blocked notice shown when user clicks piece while in check"
  - "Check-discarded notice when engine move puts user in check"
  - "Right-click/Escape cancels premove without breaking annotations"
metrics:
  duration_minutes: 45
  completed_date: "2026-12-07"
status: complete
actuals:
  tokens: 74000
  tasks: 4
  commits: 5
---

# Phase 09 Plan 01: Play-Mode Premoves — Core Geometry + Store + Board Visuals Summary

**One-liner:** Implemented premoveTargets pseudo-legal geometry helper, extended playMode Zustand slice with premove state/actions, added ghost piece rendering and origin highlight in ChessBoard, and created PlayPanel notice banner with 3s auto-dismiss.

---

## Completed Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | premoveTargets pseudo-legal geometry helper in @chess/core | 7881684 | packages/core/src/premove.ts, index.ts, test/premove-targets.test.ts |
| 2 | Extend playMode slice with premove fields/actions | 8314066 | apps/web/src/store/chessStore.ts, test files |
| 3 | ChessBoard ghost piece + origin highlight + input handling | 3fcd373 | apps/web/src/components/ChessBoard.tsx, layout.css, tokens.css |
| 4 | PlayPanel notice banner with 3s auto-dismiss | 6d8d25c | apps/web/src/components/PlayPanel.tsx |
| 5 | check-discarded notice in requestEnginePlayMove | 480181a | apps/web/src/store/chessStore.ts |

---

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] TypeScript errors in test files after adding new PlayModeState fields**
- **Found during:** Task 2 (store extension)
- **Issue:** OpeningExplorerPanel.test.tsx and store-annotations.test.ts had incomplete PlayModeState objects missing `premove` and `premoveNotice` fields
- **Fix:** Added default values for new fields in test fixtures
- **Files modified:** apps/web/test/components/OpeningExplorerPanel.test.tsx, apps/web/test/store-annotations.test.ts
- **Commit:** 8314066

**2. [Rule 1 - Bug] ChessBoard tests failing due to undefined playMode in test context**
- **Found during:** Task 3 (ChessBoard visual integration)
- **Issue:** coach-ui.test.tsx ChessBoard tests failed because playMode was undefined when component rendered outside play mode
- **Fix:** Added nullish coalescing default for playMode selector: `useChessStore(s => s.playMode) ?? { active: false, ... }`
- **Files modified:** apps/web/src/components/ChessBoard.tsx
- **Commit:** 3fcd373

**3. [Rule 2 - Missing critical functionality] premoveTargets import not found after core package build**
- **Found during:** Task 3 build
- **Issue:** TypeScript couldn't find `premoveTargets` export from @chess/core
- **Fix:** Ran `pnpm --filter @chess/core run build` to regenerate type definitions
- **Files modified:** None (build step)
- **Commit:** 3fcd373

**4. [Rule 1 - Bug] TypeScript "undefined cannot be used as index type" on pieceNameMap access**
- **Found during:** Task 3 build
- **Issue:** Optional chaining on `piece?.type.toLowerCase()` didn't narrow type enough for index access
- **Fix:** Extracted `pieceType = piece?.type.toLowerCase()` then checked `pieceType ? pieceNameMap[pieceType] : 'piece'`
- **Files modified:** apps/web/src/components/ChessBoard.tsx
- **Commit:** 3fcd373

---

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: new_attack_surface | apps/web/src/store/chessStore.ts | New premove state machine with execution path in requestEnginePlayMove — must ensure runId guard in Plan 09-03 (T-09-01) |
| threat_flag: store_state_mutation | apps/web/src/store/chessStore.ts | Multiple playMode replacement sites must all include premove/premoveNotice fields (validated) |

---

## Key Implementation Details

### Core Package (packages/core/src/premove.ts)
- Pure function `premoveTargets(fen, fromSquare): LegalTarget[]`
- Handles all piece types: pawn (forward, double, diagonals, promotion), knight, bishop, rook, queen, king
- Castling support: detects home square, FEN rights, rook presence, clear path
- Anticipated captures: pawn diagonals allowed on empty squares (isCapture=false)
- En-passant: returns false (EP square not in FEN during premove)
- Promotion flag: true for pawn on rank 7 (white) / 2 (black)
- 19 comprehensive unit tests passing

### Store Extension (apps/web/src/store/chessStore.ts)
- Extended `PlayModeState` with:
  - `premove: { from, to, promotion? } | null`
  - `premoveNotice: 'executed' | 'cancelled' | 'illegal' | 'check-discarded' | 'check-blocked' | null`
- Added actions:
  - `setPremove(premove)` — queues premove, clears previous notice
  - `clearPremove()` — cancels premove, sets 'cancelled' notice
  - `setPremoveNotice(kind)` — sets notice for auto-dismiss
- Updated all playMode replacement sites (startPlayGame, stopPlayGame, undoPlayMovePair, makeMove terminal checks) to include new fields
- Modified `requestEnginePlayMove` to:
  - Capture premove before engine move
  - After engine reply: check if user in check → 'check-discarded'
  - Else verify legality → 'executed' or 'illegal'
  - Clear premove after execution/discard

### ChessBoard Visual Integration (apps/web/src/components/ChessBoard.tsx)
- Extended `SquareProps` with `isPremoveOrigin`, `isPremoveTarget`, `premoveGhostPiece`
- Ghost piece rendering: `<img class="chess-piece chess-premove-ghost" ...>` at destination
- Origin highlight: `.chess-square-premove-origin` class with accent blue border
- Memo comparator updated for 4 new fields
- Input handling:
  - Left-click on own piece during opponent's turn → select for premove
  - Left-click on valid target → queue premove via setPremove
  - Right-click anywhere → cancel premove (if active)
  - Escape key → cancel premove
  - Click on own piece while in check → 'check-blocked' notice

### PlayPanel Notice Banner (apps/web/src/components/PlayPanel.tsx)
- 3s auto-dismiss timer via useEffect on `playMode.premoveNotice`
- Notice types with icons/copy:
  - 'executed': ✓ Premove executed
  - 'illegal': ✗ Illegal premove discarded
  - 'cancelled': ○ Premove cancelled
  - 'check-discarded': ⚠ Premove discarded (in check)
  - 'check-blocked': ⚠ Cannot premove while in check
- Uses design tokens: `--premove-notice-bg`, `--premove-notice-border`, `--premove-notice-text`

### Design Tokens (apps/web/src/styles/tokens.css)
- `--premove-ghost-opacity: 0.45`
- `--premove-origin-highlight: rgba(59, 130, 246, 0.35)`
- `--premove-notice-bg: rgba(59, 130, 246, 0.15)`
- `--premove-notice-border: rgba(59, 130, 246, 0.4)`
- `--premove-notice-text: #93c5fd`

### CSS Styles (apps/web/src/styles/layout.css)
- `.chess-premove-ghost`: opacity 0.45, drop-shadow, transition
- `.chess-square-premove-origin`: background highlight, accent border, inset shadow

---

## Verification Results

| Check | Result |
|-------|--------|
| Core premove-targets tests | 19/19 passing |
| Core full test suite | 336/336 passing |
| Web unit tests | 359/359 passing (18 skipped - Wave 0 stubs) |
| TypeScript build | Clean (0 errors) |
| Next.js production build | Successful |

---

## Requirements Traceability

- **P13-01**: Queue single premove that executes on engine reply ✅ (store actions + requestEnginePlayMove)
- **P13-02**: Ghost piece at destination + origin highlight ✅ (ChessBoard Square rendering)
- **P13-03**: Cancel via right-click/Escape without breaking annotations ✅ (handleSquareDown + handleSquareKeyDown)
- **P13-04**: Disable premove input while in check ✅ (check-blocked notice + premoveTargetsMap returns empty)
- **P13-05**: Discard illegal premove with notice, consistent state ✅ (check-discarded, illegal notices in requestEnginePlayMove)

---

## Next Steps (Plan 09-02+)

- Plan 09-02: Input handling validation + move execution pipeline hardening
- Plan 09-03: Stale response guard (runId) + comprehensive test activation
- Plan 09-04: CSS visual polish (ghost opacity 0.45, origin dim 0.5, notice animations)