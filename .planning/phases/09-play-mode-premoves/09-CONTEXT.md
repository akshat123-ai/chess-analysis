# Phase 9: Play-Mode Premoves - Context

**Gathered:** 2026-12-06
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase adds single-move premove support to the existing Play vs Stockfish mode:

- **Queue**: While it's Stockfish's turn (`playMode.isThinking === true` and `position.turn() !== playMode.userColor`), the user clicks/drags one of their pieces to queue a premove.
- **Visuals**: Ghost piece at destination (`opacity: 0.45`), dimmed original piece on origin (`opacity: 0.5`), dedicated origin/destination square highlights via `--premove-from` / `--premove-to` design tokens.
- **Execution**: When Stockfish's reply arrives, apply engine move first, then validate & execute queued premove against the new position (or discard with notice if illegal).
- **Cancel**: Right-click (without drag), `Escape`, or clicking an invalid square cancels the queued premove — must NOT trigger board annotations when a premove exists.
- **Guard**: Disabled while user is in check; if check arises after queue, premove is discarded unless it legally resolves the check.

Requirements covered: P13-01, P13-02, P13-03, P13-04, P13-05.

**Explicitly deferred (REQUIREMENTS.md P13-F01):** multi-premove queue (depth 2+). **Anti-feature:** never auto-queue or suggest premoves — user must explicitly initiate.
</domain>

<decisions>
## Implementation Decisions

### Premove State Location
- **D-01:** Store `premove: { from: string; to: string; promotion?: 'q'|'r'|'b'|'n' } | null` **inside `chessStore`'s `playMode` slice** (extend `PlayModeState`).
- **D-02:** Add `setPremove(premove)` and `clearPremove()` actions to the store — single source of truth for:
  - `ChessBoard` visuals (ghost piece, square highlights)
  - `PlayPanel` inline notice
  - `requestEnginePlayMove` validation on engine reply
  - `undoPlayMovePair`, `stopPlayGame`, `newGame`, `loadPgn`, `loadFen`, `resign` all call `clearPremove()`

### Ghost Piece Visual Design
- **D-03:** Two dedicated design tokens in `tokens.css` (both theme blocks):
  - `--premove-from` — origin square highlight color
  - `--premove-to` — destination square highlight color
  - Distinct from `--square-selected`, `--square-last-move`, `--square-hover` yellows.
- **D-04:** Visual stack (inside `Square` component, no new wrapper):
  1. Origin square: background `var(--premove-from)` + piece at `opacity: 0.5`
  2. Destination square: background `var(--premove-to)` + semi-transparent ghost piece `<img>` (`opacity: 0.45`, `pointer-events: none`, same piece SVG)
  3. Tokens chosen for WCAG AA contrast in both themes (Phase 10 audit).

### Premove Input Capture & Annotation Separation
- **D-05:** Reuse existing `ChessBoard` click/drag handlers — **only active when** `playMode.active && playMode.isThinking && position.turn() !== playMode.userColor`.
  - Click own piece → select → click legal target → queue premove (single).
  - Drag own piece → drop on legal target → queue premove.
  - Promotion: if move is a pawn promotion, default to `'q'` (auto-queen) — `PromotionDialog` NOT opened for premoves to keep it snappy.
- **D-06:** Right-click separation in `handleSquareDown` / `handleSquareUp`:
  - If `playMode.premove !== null` AND `e.button === 2` (right-click) without drag distance > 10px → `e.preventDefault()`, `e.stopPropagation()`, call `clearPremove()` — **no annotation drawn**.
  - If `playMode.premove === null` (or not in Play Mode) → existing right-click annotation logic (ring/highlight/arrow) runs normally.
  - `Escape` key in `handleSquareKeyDown` → `clearPremove()`.
  - Clicking an empty square or opponent piece while a premove is selected → `clearPremove()`.

### Engine Reply & Race Handling
- **D-07:** **Do NOT abort in-flight engine request** when premove is queued. While `isThinking === true`, it is Stockfish's turn — let it finish.
- **D-08:** In `requestEnginePlayMove` (after engine reply received, before `makeMove`):
  1. Apply engine move to tree/position first.
  2. Check terminal state (checkmate/stalemate/draw) → if terminal, `clearPremove()`, set `gameResult`, return.
  3. If `playMode.premove` exists:
     - Validate premove against **new post-engine position** using `@chess/core` (`ChessPosition.fromFen(newFen).legalTargets(from).some(t => t.to === to)`).
     - **Legal**: `clearPremove()`, then `makeMove(premoveUci)` (triggers next engine reply after existing 30ms tick). ARIA live: `"Premove executed"`.
     - **Illegal**: `clearPremove()`, show inline notice in `PlayPanel` + ARIA live: `"Queued premove was illegal and cancelled"`. User plays normally.
- **D-09:** Guard against stale responses: `requestEnginePlayMove` captures `runId` (incrementing counter on `playMode`) before `fetch`; on response, verify `runId` still matches current `playMode.runId` before applying. Clear `premove` on `newGame`, `loadPgn`, `loadFen`, `undoPlayMovePair`, `resign`, `stopPlayGame`.

### Premove Legality at Queue Time & In-Check UX
- **D-10:** At queue time (out of turn), validate using a **pure helper in `@chess/core`**: `premoveTargets(fen, fromSquare)` — returns pseudo-legal targets for `userColor` piece at `fromSquare`:
  - Allows normal piece geometry (knight L-shape, bishop diagonal, rook orthogonal, queen both, king 1-step).
  - Allows pawn diagonal captures **on empty squares** (anticipating capture).
  - Allows castling if king/rooks on original squares & path clear.
  - Rejects impossible geometries (knight moving like rook, etc.).
  - Does NOT fully validate legality (would require full move generation against engine's unknown reply) — final validation happens on engine reply (D-08).
- **D-11:** In-check rule (P13-04):
  - If `position.isCheck()` when user attempts to queue → reject (no ghost, no queue), show inline notice in `PlayPanel` (~3s auto-clear or on next move).
  - If Stockfish's reply puts user in check while a premove was already queued: discard that premove **unless** it legally resolves the check (validated in D-08 step 3). Show inline notice.
  - Notice in `PlayPanel`: non-blocking banner, ARIA live `polite`, auto-dismiss ~3s or on next user move.

### the agent's Discretion
- Exact token values for `--premove-from` / `--premove-to` (must pass Phase 10 WCAG audit).
- Whether `premoveTargets` helper lives in `@chess/core/src/premove.ts` or `legalTargets.ts` — single exported function.
- `ChessBoard` internal: how ghost piece `<img>` is composed (reuse existing piece SVG path logic).
- `PlayPanel` notice styling (reuse existing toast/banner pattern from `PGNMenu` or new component).
- Whether promotion premove default `'q'` is hardcoded or configurable (deferred: P13-F01 multi-premove may want per-move promotion choice).
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning Artifacts
- `.planning/ROADMAP.md` §Phase 9 — goal, success criteria, depends on Phase 8
- `.planning/REQUIREMENTS.md` — P13-01..P13-05 (in scope); P13-F01 (deferred: multi-premove queue)

### Prior Phase Context (patterns to coexist with)
- `.planning/phases/08-interactive-eval-graph-tooltips/08-CONTEXT.md` — ref-driven gesture pattern, design-token discipline, `touch-none` SVG class
- `.planning/phases/07-lichess-opening-explorer/07-CONTEXT.md` — debounce/AbortController, bundle-budget process, SafeFetcher reuse
- `.planning/phases/06-game-review-mode-sharing-track-b-polish/06-CONTEXT.md` — Review Mode auto-pause pathway, ARIA live regions for dynamic content

### Code (verified 2026-12-06)
- `apps/web/src/components/ChessBoard.tsx` — Square component, pointer handlers (click, drag, right-click annotations), `handleSquareDown/Move/Up/KeyDown`, `legalTargetsMap`, `executeMove`, `PromotionDialog`
- `apps/web/src/components/PlayPanel.tsx` — Play mode UI, `playMode` store selectors, inline notice placement target
- `apps/web/src/store/chessStore.ts` — `PlayModeState` (L39), `playMode` slice (L364), `startPlayGame` (L1292), `requestEnginePlayMove` (L1339), `makeMove` (L823), `undoPlayMovePair` (L1322), `stopPlayGame` (L1309)
- `packages/core/src/ChessPosition.ts` — `legalTargets(square)`, `isCheck()`, `isCheckmate()`, `isDraw()`, `getTerminalState()`, `pieceAt(square)`
- `apps/web/src/styles/tokens.css` — design token blocks (dark/light/blue themes), `--focus-ring`, `--class-*` patterns to follow
- `apps/web/src/features/audio/AudioEngine.ts` — `audioEngine.playSound()` for premove executed/cancelled cues (optional)

### Integration Points
- `ChessBoard` subscribes to `playMode` slice for `active`, `isThinking`, `userColor`, `premove`
- `PlayPanel` subscribes to `playMode` for inline notice + ARIA live
- `chessStore` actions `setPremove`/`clearPremove` are the only mutation points for premove state
- Engine reply flow: `requestEnginePlayMove` → `fetch /api/play/move` → `makeMove(engineMove)` → validate/execute premove → `makeMove(premove)` (triggers next engine turn)
- `PromotionDialog` NOT used for premoves — default to `'q'`
- ARIA live region in `ChessBoard` (L779) announces premove executed/cancelled
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `ChessBoard` pointer handlers: `handleSquareDown` (L519), `handleSquareMove` (L552), `handleSquareUp` (L560), `handleSquareKeyDown` (L651) — extend with premove branches
- `Square` component (L49) — add `isPremoveFrom`, `isPremoveTo`, `ghostPiece` props; render origin highlight, destination highlight, ghost piece
- `legalTargetsMap` (L382) — reuse for queue-time validation (D-10)
- `executeMove` (L392) — call for premove execution after engine reply
- `PlayModeState` (L39) — extend with `premove`, `runId`
- `requestEnginePlayMove` (L1339) — insert premove validation/execution after engine move applied
- `PlayPanel` (L36) — add inline notice banner + ARIA live for premove status

### Established Patterns
- Zustand fine-grained selectors (`useChessStore(s => s.playMode.premove)`) — avoid re-renders
- Design tokens via CSS vars (no hardcoded hex) — `--premove-from` / `--premove-to` in all 3 theme blocks
- `data-testid` conventions: `square-{sq}`, `piece-{color}{type}`, `premove-ghost`, `premove-from-highlight`, `premove-to-highlight`, `play-premove-notice`
- React `Profiler` around `ChessBoard` in `page.tsx` — preserve for render budget
- Bundle budget: first-load JS ~542 KB / 610 KB budget — hand-rolled premove logic, no new deps

### Integration Points
- `page.tsx` renders `<ChessBoard />` inside board row (L929) — premove visuals are self-contained in `ChessBoard`
- `PlayPanel` rendered in left column (L926) — inline notice appears there
- `requestEnginePlayMove` already has 30ms tick before next engine move — premove `makeMove` fits naturally
- `undoPlayMovePair` (L1322) undoes two plies — must clear premove
- `stopPlayGame` (L1309) resets playMode — must clear premove
</code_context>

<specifics>
## Specific Ideas

- User framing (verbatim intent): "Store premove directly inside chessStore's playMode slice so board visuals, Escape/right-click cancellation, undoPlayMovePair, stopPlayGame, and requestEnginePlayMove stay synchronized in one place."
- Concrete numbers chosen by user: **ghost piece opacity 0.45**, **origin piece opacity 0.5**, **inline notice auto-dismiss ~3s**, **engine reply 30ms tick**.
- Right-click separation: premove exists → right-click cancels (no annotation); no premove → right-click draws annotation. Clean behavioral separation.
- Queue-time validation is **pseudo-legal geometry only** — final legality checked on engine reply against actual position. This avoids complex speculation while preventing obvious nonsense queues.
- In-check: disable queue; if check arrives post-queue, discard unless premove resolves check.
- Promotion: default `'q'` for premoves — keeps it snappy; multi-premove (P13-F01) may revisit.
</specifics>

<deferred>
## Deferred Ideas

- **Multi-premove queue (depth 2+)** — P13-F01 in REQUIREMENTS.md. Sequential execution with fail-cancels-rest semantics. Own phase.
- **Per-move promotion choice in premove queue** — currently auto-queen; P13-F01 may need UI for this.
- **Premove sound cue** — optional `audioEngine.playSound('premove')` on execution; Phase 10 can add if desired.
- **Premove analytics** — track premove success rate, illegal rate; deferred.

### Reviewed Todos (not folded)
None — no pending todos matched this phase.
</deferred>

---
*Phase: 9-Play-Mode Premoves*
*Context gathered: 2026-12-06*