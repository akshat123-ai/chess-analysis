# Phase 9: Play-Mode Premoves - Discussion Log

**Date:** 2026-12-06
**Mode:** Default (no flags)
**User selections:** All 5 gray areas discussed and locked

---

## Area 1: Premove State Location

**Options considered:**
- ChessBoard local state only
- chessStore playMode slice (chosen)
- Both (dual sync)

**Decision:** Store `premove: { from, to, promotion? } | null` directly inside `chessStore`'s `playMode` slice with `setPremove`/`clearPremove` actions.

**Rationale:**
- Single source of truth for `ChessBoard` visuals, `PlayPanel` notice, `requestEnginePlayMove` validation
- `undoPlayMovePair`, `stopPlayGame`, `newGame`, `loadPgn`, `loadFen`, `resign` all clear premove in one place
- Avoids sync bugs between component state and store

**Follow-up:** Extend `PlayModeState` interface (L39 in chessStore.ts) and `playMode` slice initializer (L364).

---

## Area 2: Ghost Piece Visual Design

**Options considered:**
- Semi-transparent piece only at destination
- Origin highlight only
- Both origin + destination highlights + ghost piece (chosen)

**Decision:**
- Two dedicated design tokens: `--premove-from` (origin square), `--premove-to` (destination square) in `tokens.css` (all 3 theme blocks)
- Origin square: background `var(--premove-from)` + piece at `opacity: 0.5`
- Destination square: background `var(--premove-to)` + ghost piece `<img>` at `opacity: 0.45`, `pointer-events: none`
- Tokens distinct from selection/last-move/hover yellows; WCAG AA contrast in both themes

**Rationale:**
- Clear visual hierarchy: user sees both where piece comes from and where it's going
- Design tokens ensure theme parity (Phase 10 audit)
- No new wrapper — extend existing `Square` component props

**Follow-up:** Add `isPremoveFrom`, `isPremoveTo`, `ghostPiece` props to `Square` component.

---

## Area 3: Premove Input Capture & Annotation Separation

**Options considered:**
- New dedicated click handlers for premove
- Reuse existing click/drag handlers with guard (chosen)
- Separate "premove mode" toggle

**Decision:** Reuse existing `ChessBoard` click/drag handlers **only when** `playMode.active && playMode.isThinking && position.turn() !== playMode.userColor`.

**Right-click separation:**
- If `premove !== null` AND right-click (`button === 2`) without drag > 10px → `preventDefault()`, `stopPropagation()`, `clearPremove()` — **no annotation**
- If `premove === null` (or not Play Mode) → existing annotation logic runs normally
- `Escape` key → `clearPremove()`
- Click invalid square → `clearPremove()`

**Promotion:** Default to `'q'` (auto-queen) for premoves — `PromotionDialog` NOT opened.

**Rationale:**
- Minimal code change, leverages existing robust move validation
- Clean behavioral separation: premove cancel vs. annotation are mutually exclusive by state
- `Escape` and invalid-click cancel are standard UX patterns

---

## Area 4: Engine Reply & Race Handling

**Options considered:**
- Abort in-flight engine request when premove queued
- Let engine finish, then validate/execute premove (chosen)
- Queue premove and send combined to engine

**Decision:** **Do NOT abort** in-flight engine request. While `isThinking === true`, it's Stockfish's turn — let it finish.

**On engine reply (`requestEnginePlayMove`):**
1. Apply engine move to tree/position first
2. Check terminal state → if terminal, `clearPremove()`, set `gameResult`, return
3. If `playMode.premove` exists:
   - Validate against **new post-engine position** using `@chess/core` (`legalTargets`)
   - **Legal**: `clearPremove()`, `makeMove(premoveUci)` (triggers next engine reply after 30ms tick), ARIA: `"Premove executed"`
   - **Illegal**: `clearPremove()`, inline notice + ARIA: `"Queued premove was illegal and cancelled"`, user plays normally

**Stale response guard:** `runId` counter on `playMode` incremented on `startPlayGame`; captured before `fetch`; verified on response.

**Clear premove on:** `newGame`, `loadPgn`, `loadFen`, `undoPlayMovePair`, `resign`, `stopPlayGame`.

**Rationale:**
- Aborting engine request wastes compute and complicates server-side state
- Correct turn order: engine moves, then user's premove executes as their turn
- `runId` guard prevents stale responses from overwriting newer game state

---

## Area 5: Premove Legality at Queue Time & In-Check UX

**Options considered:**
- Full legal move validation at queue time (requires speculating engine reply)
- No validation at queue time (allow any click)
- Pseudo-legal geometry validation (chosen)

**Decision:** At queue time, use pure `@chess/core` helper `premoveTargets(fen, fromSquare)` returning pseudo-legal targets:
- Normal piece geometry (knight L, bishop diagonal, rook orthogonal, queen both, king 1-step)
- Pawn diagonal captures **on empty squares** allowed (anticipating capture)
- Castling allowed if king/rooks on original squares & path clear
- Rejects impossible geometries (knight moving like rook, etc.)
- Final legality validated on engine reply (Area 4)

**In-check rule:**
- If `position.isCheck()` when attempting to queue → reject, show inline notice in `PlayPanel` (~3s auto-clear or on next move)
- If Stockfish's reply puts user in check while premove queued: discard premove **unless** it legally resolves the check (validated in Area 4 step 3)
- Notice: non-blocking banner in `PlayPanel`, ARIA live `polite`, auto-dismiss ~3s or on next user move

**Rationale:**
- Pseudo-legal prevents obvious nonsense without requiring full move generation against unknown engine reply
- In-check disable matches chess rules — you must respond to check, cannot premove
- Auto-dismissing notice keeps UI clean but informative

---

## Summary

All 5 gray areas locked with specific, testable decisions. No scope creep — all decisions clarify HOW to implement P13-01..P13-05. Deferred P13-F01 (multi-premove) remains in REQUIREMENTS.md for future phase.

**Next step:** `/gsd-plan-phase 09` to create detailed execution plans.