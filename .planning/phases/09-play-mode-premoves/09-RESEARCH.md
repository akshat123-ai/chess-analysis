# Phase 9: Play-Mode Premoves - Research

**Researched:** 2026-12-07
**Domain:** Out-of-turn move queuing (premoves) in a Lichess-style "Play vs engine" mode — client-side state, pseudo-legal geometry, race-safe engine-reply integration
**Confidence:** HIGH (all integration points verified in-repo; no new packages; chess.js behavior empirically confirmed)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Store `premove: { from: string; to: string; promotion?: 'q'|'r'|'b'|'n' } | null` **inside `chessStore`'s `playMode` slice** (extend `PlayModeState`).
- **D-02:** Add `setPremove(premove)` and `clearPremove()` actions to the store — single source of truth for:
  - `ChessBoard` visuals (ghost piece, square highlights)
  - `PlayPanel` inline notice
  - `requestEnginePlayMove` validation on engine reply
  - `undoPlayMovePair`, `stopPlayGame`, `newGame`, `loadPgn`, `loadFen`, `resign` all call `clearPremove()`
- **D-03:** Two dedicated design tokens in `tokens.css` (both theme blocks):
  - `--premove-from` — origin square highlight color
  - `--premove-to` — destination square highlight color
  - Distinct from `--square-selected`, `--square-last-move`, `--square-hover` yellows. *(Note: actual token names in `tokens.css` are `--board-*`, see Pitfall P1.)*
- **D-04:** Visual stack (inside `Square` component, no new wrapper):
  1. Origin square: background `var(--premove-from)` + piece at `opacity: 0.5`
  2. Destination square: background `var(--premove-to)` + semi-transparent ghost piece `<img>` (`opacity: 0.45`, `pointer-events: none`, same piece SVG)
  3. Tokens chosen for WCAG AA contrast in both themes (Phase 10 audit).
- **D-05:** Reuse existing `ChessBoard` click/drag handlers — **only active when** `playMode.active && playMode.isThinking && position.turn() !== playMode.userColor`.
  - Click own piece → select → click legal target → queue premove (single).
  - Drag own piece → drop on legal target → queue premove.
  - Promotion: if move is a pawn promotion, default to `'q'` (auto-queen) — `PromotionDialog` NOT opened for premoves to keep it snappy.
- **D-06:** Right-click separation in `handleSquareDown` / `handleSquareUp`:
  - If `playMode.premove !== null` AND `e.button === 2` (right-click) without drag distance > 10px → `e.preventDefault()`, `e.stopPropagation()`, call `clearPremove()` — **no annotation drawn**.
  - If `playMode.premove === null` (or not in Play Mode) → existing right-click annotation logic (ring/highlight/arrow) runs normally.
  - `Escape` key in `handleSquareKeyDown` → `clearPremove()`.
  - Clicking an empty square or opponent piece while a premove is selected → `clearPremove()`.
- **D-07:** **Do NOT abort in-flight engine request** when premove is queued. While `isThinking === true`, it is Stockfish's turn — let it finish.
- **D-08:** In `requestEnginePlayMove` (after engine reply received, before `makeMove`):
  1. Apply engine move to tree/position first.
  2. Check terminal state (checkmate/stalemate/draw) → if terminal, `clearPremove()`, set `gameResult`, return.
  3. If `playMode.premove` exists:
     - Validate premove against **new post-engine position** using `@chess/core` (`ChessPosition.fromFen(newFen).legalTargets(from).some(t => t.to === to)`).
     - **Legal**: `clearPremove()`, then `makeMove(premoveUci)` (triggers next engine reply after existing 30ms tick). ARIA live: `"Premove executed"`.
     - **Illegal**: `clearPremove()`, show inline notice in `PlayPanel` + ARIA live: `"Queued premove was illegal and cancelled"`. User plays normally.
- **D-09:** Guard against stale responses: `requestEnginePlayMove` captures `runId` (incrementing counter on `playMode`) before `fetch`; on response, verify `runId` still matches current `playMode.runId` before applying. Clear `premove` on `newGame`, `loadPgn`, `loadFen`, `undoPlayMovePair`, `resign`, `stopPlayGame`.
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
- Exact token values for `--premove-from` / `--premove-to` (must pass Phase 10 WCAG audit). — *Resolved by approved 09-UI-SPEC.md: exact values pinned (see Code Examples §5).*
- Whether `premoveTargets` helper lives in `@chess/core/src/premove.ts` or `legalTargets.ts` — single exported function.
- `ChessBoard` internal: how ghost piece `<img>` is composed (reuse existing piece SVG path logic).
- `PlayPanel` notice styling (reuse existing toast/banner pattern from `PGNMenu` or new component).
- Whether promotion premove default `'q'` is hardcoded or configurable (deferred: P13-F01 multi-premove may want per-move promotion choice).

### Deferred Ideas (OUT OF SCOPE)
- **Multi-premove queue (depth 2+)** — P13-F01 in REQUIREMENTS.md. Sequential execution with fail-cancels-rest semantics. Own phase.
- **Per-move promotion choice in premove queue** — currently auto-queen; P13-F01 may need UI for this.
- **Premove sound cue** — optional `audioEngine.playSound('premove')` on execution; Phase 10 can add if desired.
- **Premove analytics** — track premove success rate, illegal rate; deferred.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| P13-01 | While playing Stockfish, user can queue a single premove that executes automatically when the engine replies | Store slice extension (§Pattern 1), `requestEnginePlayMove` insertion point [VERIFIED: chessStore.ts:1339-1411], `makeMove` 30ms engine-chain [VERIFIED: chessStore.ts:869-889] — premove execution chains naturally through the existing tick |
| P13-02 | A queued premove renders a ghost piece at the destination square and highlights the origin square | `Square` memo + comparator [VERIFIED: ChessBoard.tsx:49-267], `pieceSrc` SVG rule [VERIFIED: ChessBoard.tsx:83-85], new `--premove-*` tokens [VERIFIED absent: no `premove` match in apps/web/src/styles], UI-SPEC token values |
| P13-03 | User can cancel a queued premove via right-click or Escape without breaking existing right-click annotation gestures | Right-click down/up handlers [VERIFIED: ChessBoard.tsx:522-584], Escape branch [VERIFIED: ChessBoard.tsx:687-690], gate on `playMode.premove !== null` (§Pattern 4) |
| P13-04 | Premove input is disabled while the user is in check | `position.isCheck()` available on the current position [VERIFIED: position.ts:102-104], gating predicate (§Pattern 3), `check-blocked` notice per UI-SPEC |
| P13-05 | An illegal premove is discarded on engine reply with a visible notice; game continues from a consistent state (no stuck turn, no stale board) | `legalTargets` re-validation against post-engine FEN [VERIFIED: position.ts:168-206], runId stale-response guard (§Pattern 2, module-counter precedent [VERIFIED: chessStore.ts:340-341]), `isThinking` reset on stale discard (Pitfall P8) |
</phase_requirements>

## Summary

This phase adds Lichess-style single-move premoves to the existing Play vs Stockfish mode. The research found **zero new external dependencies** — everything builds on the existing stack (Zustand 5 store, chess.js 1.4.0 via `@chess/core`, hand-rolled `Square` component, custom design tokens) and the approved UI-SPEC already pins every visual and copy decision. All five requirements (P13-01..05) reduce to four integration surfaces, each verified in-repo: (1) a `playMode` slice extension with `premove`/runId state and `setPremove`/`clearPremove` actions; (2) a new pure geometry helper `premoveTargets(fen, fromSquare)` in `@chess/core` — required because chess.js (verified empirically, v1.4.0) only generates moves for the side to move, so no legal targets exist for the user's pieces while the engine is thinking; (3) gated branches inside the *existing* `ChessBoard` pointer/keyboard handlers with a `premoveGated` predicate plus the "userColor not turn()" bypass called out by the UI-SPEC; and (4) an insertion point inside `requestEnginePlayMove` (after `makeMove(engineUci)`, before the terminal/gameResult `set`) where the queued premove is re-validated against the post-engine position and either executed (chaining into the existing 30ms tick) or discarded with a notice.

**Primary recommendation:** one core-package task (`premoveTargets` + tests + baseline bump), one store task (slice fields + actions + runId guard + engine-reply premove logic + test-mock updates), one UI task (tokens/layout.css + `Square` ghost props + `PlayPanel` notice), keeping each plan ≤ 3 files where possible — this matches the Phase 8 plan shape (2-3 tasks/plan) and the verified code layout.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Premove queue state + cancel/execute actions | Browser/Client (Zustand `playMode` slice) | — | Single source of truth shared by board, panel, engine-reply flow (D-01/D-02) |
| Pseudo-legal geometry (`premoveTargets`) | Shared pure TS package (`@chess/core`) | Browser (consumer) | Deterministic, unit-testable, reusable for future multi-premove (P13-F01) |
| Ghost piece + square highlights | Browser/Client (`Square` component, CSS) | — | Pure presentation; memo-comparator discipline protects 17ms budget |
| Input capture (click/drag/Escape/right-click) | Browser/Client (`ChessBoard` handlers) | — | Reuses existing ref-based gesture state (Phase 8 pattern) |
| Engine move generation | API/Backend (`/api/play/move`, unchanged) | — | No server work this phase; runId guard is client-side |
| Premove validation/execution on engine reply | Browser/Client (`requestEnginePlayMove`) | — | Happens in store async flow, not in components |
| Inline notice + ARIA live | Browser/Client (`PlayPanel`, `board-live-announcer`) | — | Transient notice state lives in store so both surfaces read one source |
| Stale-response protection | Browser/Client (module-level runId counter) | — | Mirrors existing `ecoRequestId` / `liveWasmRunId` precedent |

## Standard Stack

No new packages. Verified existing versions (package.json / node_modules):

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| zustand | ^5.0.15 (installed) | `playMode` slice + actions | Established store; fine-grained selectors already used in `ChessBoard`/`PlayPanel` [VERIFIED: apps/web/package.json] |
| chess.js | 1.4.0 | Move legality, `legalTargets` re-validation on engine reply | Already wrapped by `@chess/core` `ChessPosition`; verified behavior empirically this session |
| react | ^19.0.0 | `Square`/`PlayPanel` components | Existing |
| Next.js | 16.4.6 | Host framework (unchanged this phase) | AGENTS.md: versioned docs at `apps/web/node_modules/next/dist/docs/` [VERIFIED: dir exists] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| vitest (+jsdom, @testing-library) | installed (apps/web) | Unit/component tests for board + store + core helper | `pnpm --filter @chess/web run test:unit` |
| lucide-react | installed | `TriangleAlert` icon for notice banner (existing dep) | Per UI-SPEC notice markup |

**Installation:** none — no new dependencies. (CONTEXT code_context: "hand-rolled premove logic, no new deps"; NFR1-02 bundle budget ~167 KB headroom.)

## Package Legitimacy Audit

No external packages are installed by this phase. **Packages removed due to SLOP verdict:** none. **Packages flagged as suspicious (SUS):** none. Audit not required (empty install set).

## Architecture Patterns

### System Architecture Diagram

```
┌─ Browser (client) ─────────────────────────────────────────────────────────────┐
│                                                                                 │
│  User (engine's turn, isThinking=true, not in check)                            │
│    │ click/drag own piece                                                       │
│    ▼                                                                             │
│  ChessBoard handlers (premoveGated branch)                                       │
│    │ piece.color === userColor (NOT pos.turn() — engine's color)                │
│    │ targets = premoveTargets(currentFen, sq)   ← @chess/core pure geometry    │
│    ▼                                                                             │
│  setPremove({from,to,promotion:'q'}) ──► playMode.premove (single slot)         │
│    │                                                                             │
│    ├─► Square ghosts: origin var(--premove-from)+0.5 piece,                    │
│    │         dest var(--premove-to)+ghost img 0.45  (2 squares re-render)      │
│    └─► PlayPanel "queued" banner (derived from premove !== null)               │
│                                                                                 │
│  In-flight engine reply (NOT aborted — D-07)                                    │
│    ▼                                                                             │
│  requestEnginePlayMove                                                          │
│    1. runId check: captured === current ? (else: isThinking=false,              │
│         clearPremove, discard response)                                         │
│    2. makeMove(engineUci)          [tree + 30ms tick if engine turn next]       │
│    3. terminal? ──► clearPremove + gameResult + isThinking=false, return        │
│    4. premove? validate legalTargets(postEngineFen, from).some(t=>t.to===to)    │
│         legal    → makeMove(premoveUci) → "Premove executed" ARIA               │
│                    (triggers next engine turn via makeMove's 30ms tick)         │
│         illegal  → clearPremove + notice (kind: in-check? "check-discarded"     │
│                    : "illegal") + ARIA; user's turn restored                   │
└─────────────────────────────────────────────────────────────────────────────────┘
        │ (step 2 pre-move)  POST /api/play/move {fen, strength, movetime}
        ▼
  ┌─ API/Backend (UNCHANGED) ──────────────────────────┐
  │  /api/play/move → Stockfish (WASM) → {move, san,  │
  │  isTerminal, result, reason}                      │
  └─────────────────────────────────────────────────────┘
```

### Pattern 1: `playMode` slice extension (D-01/D-02)

**What:** extend `PlayModeState` with premove fields; add two actions; call `clearPremove()` from every game-reset path.

Current shape [VERIFIED: apps/web/src/store/chessStore.ts:39-46]:
```ts
export interface PlayModeState {
  active: boolean;
  userColor: 'w' | 'b';
  strength: number;
  movetime: number;
  isThinking: boolean;
  gameResult: string | null;
}
```

Recommended extension (design):
```ts
export type PremoveNoticeKind = 'illegal' | 'check-blocked' | 'check-discarded' | 'executed' | 'cancelled';

export interface PlayModeState {
  active: boolean;
  userColor: 'w' | 'b';
  strength: number;
  movetime: number;
  isThinking: boolean;
  gameResult: string | null;
  premove: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' } | null;
  premoveNotice: PremoveNoticeKind | null;  // transient; banner shows for the 3 warning kinds, live region reads all 5
}
```
- `setPremove(p)` / `clearPremove()` — the **only** mutation points for `premove` (locked D-02). `setPremove` also clears any transient notice; `clearPremove()` from user gestures sets `premoveNotice: 'cancelled'` (ARIA-only, UI-SPEC copy row).
- The 'queued' notice is **derived** in `PlayPanel` from `premove !== null` (UI-SPEC: persistent while queued) — do not store it.
- **Full-replacement sites that must be updated** (TS will force it): `startPlayGame` [VERIFIED: chessStore.ts:1290-1300], `stopPlayGame` [L1309-1320]. **Spread sites** preserve new fields automatically: `makeMove` terminal branch [L878-883], `requestEnginePlayMove` terminal/catch [L1395-1410], `undoPlayMovePair` [L1330-1336] — but each of those also calls `clearPremove()` per D-02.
- `newGame` delegates to `loadFen(START_FEN)` [VERIFIED: chessStore.ts:1265-1266] → putting the clear in `loadFen` covers both; also add to `loadPgn` [L681], `resign` [L1279].

### Pattern 2: runId stale-response guard (D-09)

**What:** module-level monotonically increasing counter, captured before fetch, re-verified after. Precedent: `let liveWasmRunId = 0;` [VERIFIED: chessStore.ts:340-341] and `const requestId = ++ecoRequestId;` [L416] — follow the same shape:

```ts
let playRunId = 0;                       // module scope, next to liveWasmRunId
const bumpPlayRunId = () => { playRunId += 1; };

// in requestEnginePlayMove, after setting isThinking: true:
const runId = playRunId;                 // capture
// ... await fetch ...
if (playRunId !== runId) {               // stale (a reset happened mid-flight)
  set({ playMode: { ...get().playMode, isThinking: false } });
  get().clearPremove();
  return;
}
```
- `bumpPlayRunId()` called in: `startPlayGame`, `stopPlayGame`, `newGame`, `loadPgn`, `loadFen`, `undoPlayMovePair`, `resign` — exactly the D-02/D-09 reset list.
- **Critical:** on a stale discard, set `isThinking: false` — otherwise the UI stays stuck on "Stockfish is thinking…" forever (P13-05 "no stuck turn").
- A slice-level `runId` number is NOT required; the module counter is simpler and survives the full-slice replacements in `startPlayGame`/`stopPlayGame` (which would otherwise reset a slice counter to the same value and defeat the guard — Pitfall P4).

### Pattern 3: `premoveTargets` pseudo-legal geometry (D-10)

**What:** pure function in `@chess/core` returning `LegalTarget[]` [VERIFIED: packages/core/src/types/index.ts:72-78] for the piece at `fromSquare`, computed from piece geometry only — no legality, no side-to-move assumption:

```ts
// packages/core/src/premove.ts  (new file; export via index.ts `export * from './premove';`)
export function premoveTargets(fen: string, fromSquare: string): LegalTarget[];
```
- Read the board with `validateFen(fen)` + `new Chess(fen).board()` (same imports as `legalTargets` [VERIFIED: position.ts:168-171]) — or parse the piece field directly; the package style uses chess.js for FEN access.
- Geometry tables: knight 8 L-shapes; rook/bishop/queen orthogonal/diagonal rays (stop at first blocker; `isCapture` when the blocker is an enemy piece); king 8 one-step.
- Pawn: one forward (two from start rank if both empty); **both diagonals** allowed when the target square is NOT occupied by a friendly piece — empty squares included ("anticipating capture" per D-10; this is what makes anticipated en-passant and anticipated captures queueable). `isCapture` = enemy piece currently occupies the target. `promotion: true` on all pawn targets when the pawn is on rank 7 (white) / rank 2 (black) — mirrors `legalTargets`' promotion flag.
- Castling: king on home square AND FEN castling rights contain the corresponding right AND rook on its home square AND path squares empty → target `g1`/`c1` (white) or `g8`/`c8` (black) with `castling: 'K'|'Q'|'k'|'q'` [VERIFIED case convention: position.ts:178-183 — white maps to `'K'/'Q'`, black to `'k'/'q'`]. Do NOT validate "king not in check / doesn't pass through check" — final legality is checked on engine reply (D-08); in-check is gated by D-11 at queue time.
- Empty `fromSquare` or kingless board → `[]`.
- **Why pseudo-legal and not `legalTargets`:** chess.js `moves()` generates only for the side to move — verified empirically against chess.js 1.4.0 in this repo: in `rnbqkbnr/pppppppp/8/8/8/8/PPPP1PPP/RNBQKBNR b kq - 0 1` (black to move), `moves()` yields **no** moves from white's `e2` [VERIFIED: empirical node script, chess.js 1.4.0, packages/core/node_modules/chess.js]. During `isThinking` the position's side to move is the engine, so `position.legalTargets(userSquare)` is empty for the user — the premove branch must use `premoveTargets`.

### Pattern 4: Gated input branches in existing `ChessBoard` handlers (D-05/D-06)

**What:** one predicate, computed per render from the current `position` + `playMode` [VERIFIED: position built at ChessBoard.tsx:298, `isCheck` at L706]:

```ts
// Base gate: engine is thinking it's out of the user's turn
const premoveBase =
  playMode.active && !playMode.gameResult && playMode.isThinking &&
  position.turn() !== playMode.userColor;
const premoveGated = premoveBase && !isCheck;   // D-11
```

Branch points (all inside existing handlers — no new handlers):
- `handleSquareDown` [VERIFIED: ChessBoard.tsx:519-550]:
  - **Right-click first:** `if (e.button === 2 && premoveBase) { e.preventDefault(); e.stopPropagation(); clearPremove(); return; }` — placed BEFORE the annotation `setAnnotationDragStart` block (L522-527), so **no annotationDragStart is set for that gesture** → the gesture consumes nothing else; annotation resumes on the next right-click (UI-SPEC interaction row, Open Question Q1 for the drag nuance).
  - **Left-click:** when `premoveGated`, select a piece where `piece.color === playMode.userColor` (NOT `piece.color === pos.turn()` — the "critical trap" from UI-SPEC; `pos.turn()` is the engine's color while thinking [VERIFIED: existing check at L535]). When `premoveBase && isCheck` (in-check attempt) → `setPremoveNotice('check-blocked')` instead of selecting (D-11).
- `legalTargetsMap` [VERIFIED: ChessBoard.tsx:382-390] → when `premoveGated && selectedSquare`, source the map from `premoveTargets(currentFen, selectedSquare)` instead of `position.legalTargets(selectedSquare)`. Target dots/rings render unchanged (existing `chess-target-dot`/`chess-target-ring`, [VERIFIED: layout.css:783-812]).
- `handleSquareUp` [VERIFIED: ChessBoard.tsx:560-643]: when `premoveGated`, a drop/click on a target in the premove map → `setPremove({ from, to, promotion: isPawnPromotion(from,to) ? 'q' : undefined })` (auto-queen D-05; `PromotionDialog` NOT opened), then clear selection/drag state. Drop on non-target (empty square / opponent piece / own other piece) → `clearPremove()` (D-06).
- `handleSquareKeyDown` `Escape` [VERIFIED: ChessBoard.tsx:687-690] → `if (playMode.premove) { clearPremove(); return; }` before the existing selection-clear (UI-SPEC: premove takes priority).
- Replacing an existing queued premove: just call `setPremove` again — single slot, atomic replace (UI-SPEC "one-many" row).
- Keyboard queueing (NFR2-02): Enter/Space on a target square already routes through `handleSquareSelectionOrMove` → same `userColor` bypass applies; add the same premove branch there [VERIFIED: ChessBoard.tsx:438-472 — note it checks `piece.color === pos.turn()` at L443/L466, same trap].

### Pattern 5: Ghost piece + highlight rendering in `Square` (D-03/D-04 + UI-SPEC)

**What:** extend `Square` props (UI-SPEC, binding):
```
isPremoveFrom: boolean
isPremoveTo: boolean
ghostPiece?: { color: 'w' | 'b'; type: string } | null
```
- CSS classes `chess-square-premove-from` / `chess-square-premove-to` in `layout.css` (new), consuming the new tokens; follow the `.chess-square-selected` shape [VERIFIED: layout.css:634-640] (background + inset box-shadow ring, `z-index: var(--z-highlight)` — z tokens [VERIFIED: tokens.css:50-62]: highlight 5, indicator 15, piece 20, badge 25, dragged 100).
- Origin piece dimming: CSS-scoped `.chess-square-premove-from .chess-piece { opacity: 0.5; }` (the piece `<img>` already carries class `chess-piece` [VERIFIED: ChessBoard.tsx:214]) — keeps TSX token-pure (no inline opacity literals).
- Ghost piece: a second `<img>` **after** the regular piece in the square's JSX (DOM order → paints above an enemy capture target), `opacity: 0.45`, `pointer-events: none`, `alt=""` + `aria-hidden` (UI-SPEC), `src` built with the existing rule [VERIFIED: ChessBoard.tsx:83-85]:
```ts
const pieceSrc = piece
  ? `/pieces/${pieceSet === 'cburnett' ? '' : pieceSet + '/'}${piece.color}${piece.type.toUpperCase()}.svg`
  : '';
```
- Ghost's `color`/`type` come from the piece on the premove **origin** square (board lookup in `ChessBoard`, passed down as `ghostPiece`).
- **Memo comparator must gain** `isPremoveFrom`, `isPremoveTo`, `ghostPiece?.type`, `ghostPiece?.color` (UI-SPEC, binding note 3; current comparator [VERIFIED: ChessBoard.tsx:244-266]). Without this, ghost visuals won't clear when `premove` becomes null.
- Animations per UI-SPEC: appearance via existing `.animate-fade-in`; square background `transition: background-color var(--duration-fast) var(--ease-default)`; reduced-motion block already exists [VERIFIED: layout.css:761-768]; no pulse, no exit animation (binding note 6 — protects the 17ms ply-step budget).
- Square `aria-label` appends `, premove target` / `, premove origin` when flagged (UI-SPEC).

### Pattern 6: `PlayPanel` notice banner (D-11 + UI-SPEC copy contract)

**What:** banner slot between the engine-thinking indicator [VERIFIED: PlayPanel.tsx:52-60] and the config form (L72+) — exact placement per UI-SPEC "between the engine-thinking indicator and the config form".
- **Persistent "queued" row:** rendered from `playMode.premove !== null` with UI-SPEC copy ("Premove queued: {from}–{to} — plays automatically after Stockfish's reply. Right-click or press Esc to cancel."), `data-notice-kind="queued"`, accent styling.
- **Transient rows** (`illegal` / `check-discarded` / `check-blocked`): rendered from `playMode.premoteNotice` (warning styling, `data-notice-kind`), `role="status"` + `aria-live="polite"`, `TriangleAlert` icon (UI-SPEC markup pinned), auto-dismiss via `useEffect` + `setTimeout(3000)` → `clearPremoveNotice()` (fake-timer friendly for tests), cleared on next event / game end / play-mode exit.
- `executed` / `cancelled` kinds are **ARIA-only** (UI-SPEC copy rows: "board ARIA only — the played move is the visual feedback; no banner") → they never render a banner, but DO render into the existing `board-live-announcer` [VERIFIED: ChessBoard.tsx:779-786] — so the live region must read `premoveNotice` (or a derived text map) from the store, not component-local state (the event originates in store code).

### Anti-Patterns to Avoid
- **Aborting the in-flight engine request when a premove is queued** — explicitly rejected (D-07). Note: STATE.md's old Phase-9 blocker entry ("abort in-flight request and re-request with post-premove FEN") was **superseded** by this CONTEXT; the plan must implement D-07/D-08, not the STATE.md note.
- Using `position.legalTargets()` for premove target display — returns nothing for the user's pieces while the engine is thinking (side-to-move generation, verified).
- Selecting pieces via `piece.color === pos.turn()` in the premove branch — that's the engine's color while thinking; use `playMode.userColor` (UI-SPEC critical trap).
- Rendering premove visuals from component-local state — must derive from `playMode.premove` so every reset path (undo pair, stop, resign, load PGN/FEN) clears them atomically (D-01 rationale).
- Opening `PromotionDialog` for a pawn premove — locked auto-queen (D-05).
- Hardcoding hex colors in TSX — `tokens.no-hex.test.ts` [VERIFIED: apps/web/test/tokens.no-hex.test.ts] guards this; use `bg-[var(--premove-…)]` / `var(--…)` only.
- Creating a second token file or new CSS file — extend `tokens.css` + `layout.css` only (UI-SPEC binding note 1).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Pseudo-legal piece geometry | — (this IS the hand-rolled piece, locked by D-10) | `premoveTargets` in `@chess/core` | chess.js exposes no pseudo-legal API for a non-turn color; a ~80-line pure table is cheaper and more testable than speculating positions |
| Move legality on engine reply | Re-implementing legality | `ChessPosition.legalTargets` (chess.js) | Pinned-king/en-passant/check-evasion edge cases already correct and perft-tested in `@chess/core` |
| Ghost piece images | New SVG assets | Existing `/pieces/{pieceSet}/{color}{TYPE}.svg` public assets | Already in bundle/public; same rendering rule as live pieces |
| Notice auto-dismiss timer | A notification library | Native `setTimeout` + store state | No deps allowed (bundle budget); 3s timer trivially testable with fake timers |
| Live-region announcements | New ARIA infrastructure | Existing `board-live-announcer` div + new text | Pattern established in Phase 6 (ARIA live regions decision) |
| Stale-response guard | AbortController bookkeeping | Module runId counter | Matches `ecoRequestId`/`liveWasmRunId` precedent; no server change |

**Key insight:** the only genuinely new logic is the geometry table and the gated handler branches; everything else is state plumbing that already has one-file-per-concern homes. Resisting a new component tree (no `PremoveBanner.tsx`, no `PremoveLayer.tsx`) keeps the Phase 10 axe/contrast audit surface minimal.

## Common Pitfalls

### Pitfall P1: Token name mismatch between CONTEXT and tokens.css
**What goes wrong:** CONTEXT D-03 names the reference tokens `--square-selected`, `--square-last-move`, `--square-hover`; the actual tokens are `--board-selected`, `--board-last-move`, `--board-hover` [VERIFIED: tokens.css:69-78]. A literal copy of D-03 would reference nonexistent vars.
**How to avoid:** Follow the approved UI-SPEC (which correctly uses `--board-*`) and the real token file; new tokens are `--premove-from`, `--premove-to`, `--premove-from-ring`, `--premove-to-ring` added to ALL THREE theme blocks: `:root` [tokens.css:7-142], `[data-theme="light"]` [L145-210], `@media (prefers-color-scheme: light)` → `:root:not([data-theme="dark"])` [L213-260].

### Pitfall P2: `legalTargets` is side-to-move — nothing to show while thinking
**What goes wrong:** premove target dots never appear (or wrong-side targets appear) because `chess.moves()` generates only for the FEN's side to move.
**Verified:** empirical chess.js 1.4.0 check (no `e2` moves when black to move). This is exactly why D-10 exists.
**How to avoid:** premove branch uses `premoveTargets` exclusively; `legalTargets` only on the post-engine reply (side to move = user, correct).

### Pitfall P3: `piece.color === pos.turn()` trap
**What goes wrong:** user can't select their own pieces to queue — the existing selection check [ChessBoard.tsx:443,466,535] compares against `pos.turn()`, which is the ENGINE's color while `isThinking`.
**How to avoid:** the premove branch tests `piece.color === playMode.userColor` (UI-SPEC critical trap; call it out in the plan task).

### Pitfall P4: Slice-replacement sites silently drop new fields
**What goes wrong:** `startPlayGame`/`stopPlayGame` replace the whole `playMode` object [chessStore.ts:1292-1300, 1309-1320]; any field not re-listed is undefined. A slice-level `runId` counter would reset to the same value on each replacement and defeat the stale guard.
**How to avoid:** TS forces the field additions at replacement sites (compile error = free check); use a module-level `playRunId` counter (Pattern 2) that replacements cannot reset; spread sites (`...get().playMode`) keep fields but must call `clearPremove()` explicitly.

### Pitfall P5: Stale engine reply after a reset (existing latent bug the guard fixes)
**What goes wrong:** `requestEnginePlayMove` re-checks nothing after the `await` — today, a response arriving after `stopPlayGame` still applies `makeMove` to a reset tree (the top-of-function guard [L1341] only protects before the fetch).
**How to avoid:** runId check + `isThinking: false` reset + `clearPremove()` in the stale branch (Pattern 2). This is the P13-05 "no stale board" guarantee.

### Pitfall P6: Existing test mocks break when `PlayModeState` grows
**What goes wrong:** local `playMode` literals in `test/annotation-layer.test.tsx:50`, `test/store-annotations.test.ts:60`, `test/annotations.test.tsx:87`, `test/components/OpeningExplorerPanel.test.tsx:20` (`defaultPlayMode(): PlayModeState`), and `test/e2e/explorer.spec.ts:228,270` omit the new fields → TS errors at typed sites / `undefined` at runtime sites.
**How to avoid:** include "update all playMode test fixtures" in the store task (5 files), same task that changes the interface.

### Pitfall P7: `check-test-counts.mjs` baseline drift
**What goes wrong:** adding new test files/tests fails root `pnpm test` because `test-baseline.json` pins exact counts [VERIFIED: core 22 files/174 tests; web-unit 15/79; e2e 17/149] and `pnpm test` runs `node scripts/check-test-counts.mjs` after all suites [VERIFIED: root package.json scripts.test].
**How to avoid:** plan task "update test-baseline.json deltas" after tests land (Phase 8 precedent: "Wave 0 record backfill").

### Pitfall P8: `isThinking` stuck true on stale discard
**What goes wrong:** stale-response branch forgets to reset `isThinking` → "Stockfish is thinking…" banner forever, undo/resign buttons disabled (they key on `isThinking` [PlayPanel.tsx:159,169]) — a stuck turn violating P13-05.
**How to avoid:** stale branch always sets `isThinking: false` (also in the fetch `catch`, which already does [L1402-1410]).

### Pitfall P9: Right-click drag ambiguity (CONTEXT D-06 vs UI-SPEC row)
**What goes wrong:** D-06 scopes "no annotation" to click-only (<10px); the UI-SPEC adds "While a premove exists, right-click DRAG also cancels (annotations resume on the next right-click after clear)". Two readings: (a) the whole gesture is consumed (cancel only, no arrow drawn), (b) cancel on down, then draw the arrow on up.
**How to avoid:** implement (a) — right-down while `premove !== null` clears and returns before `setAnnotationDragStart`, so no arrow can come from that gesture; it matches D-06's "no annotation drawn" spirit and is deterministic to test. Flag Q1 for the planner/user if they disagree.

### Pitfall P10: Anticipated en passant & castling premoves
**What goes wrong:** naive queue-time geometry rejects anticipated EP (the ep square doesn't exist yet) or misbuilds castling UCI.
**How to avoid:** pawn diagonals allowed on empty squares (D-10); execution UCI is `from+to(+promotion)` — for castling the destination is the **king landing square** (g1/c1/g8/c8); verified chess.js 1.4.0 accepts `e1g1`→O-O and `e1c1`→O-O-O [VERIFIED: empirical node script]. On engine reply, `legalTargets` decides: if the engine didn't double-push / castling rights or path vanished, the premove is simply illegal → discard notice (correct behavior, P13-05).

### Pitfall P11: Terminal after engine reply — premove must not run
**What goes wrong:** engine delivers checkmate; blindly executing the premove mutates a finished game.
**How to avoid:** D-08 step 2: after `makeMove(engineUci)`, `makeMove` itself already set `gameResult` on terminal [chessStore.ts:869-884] → check `get().playMode.gameResult` (or re-check terminal), `clearPremove()`, set `isThinking: false`, return — before any premove validation.

### Pitfall P12: AGENTS.md "NOT the Next.js you know"
**What goes wrong:** touching `page.tsx`/routes without reading versioned Next docs.
**How to avoid:** this phase's files (ChessBoard.tsx, PlayPanel.tsx, chessStore.ts, tokens.css, layout.css, packages/core) are all plain client/TS code — no Next API surface. IF the plan needs `page.tsx` (it shouldn't; board is self-contained per UI-SPEC note 4), the task must first read `apps/web/node_modules/next/dist/docs/` [VERIFIED: dir exists; next 16.4.6].

## Runtime State Inventory

Not a rename/refactor/migration phase — section omitted (greenfield feature on existing code). No runtime systems store strings this phase touches; `premove` state is in-memory only, not persisted.

## Code Examples

Verified in-repo anchors (all line refs verified this session):

### 1. Engine-reply insertion point — `requestEnginePlayMove` [VERIFIED: apps/web/src/store/chessStore.ts:1339-1411]
Current tail (premove branch inserts between L1382 and L1384):
```ts
      const data = await response.json();
      if (data.move) {
        get().makeMove(data.san || data.move);
      }

      const nextNode = getNodeAtPath(get().tree, get().currentPath);
      const nextFen = nextNode.fenAfter || nextNode.fenBefore || START_FEN;
      const nextPos = ChessPosition.fromFen(nextFen);
      let gameResult = get().playMode.gameResult;
      ...
```
Target shape (design):
```ts
      const data = await response.json();
      if (playRunId !== runId) {                 // stale guard first (P5/P8)
        set({ playMode: { ...get().playMode, isThinking: false } });
        get().clearPremove();
        return;
      }
      if (data.move) get().makeMove(data.san || data.move);

      const nextNode = getNodeAtPath(get().tree, get().currentPath);
      const nextFen = nextNode.fenAfter || nextNode.fenBefore || START_FEN;
      const nextPos = ChessPosition.fromFen(nextFen);

      if (nextPos.getTerminalState().terminal !== 'none' || nextPos.isDraw()) {
        // terminal: makeMove may already have set gameResult; ensure premove cleared
        get().clearPremove();
        set({ playMode: { ...get().playMode, isThinking: false, /* gameResult already set by makeMove/term check */ } });
        return;
      }

      const pre = get().playMode.premove;
      if (pre) {
        const legal = nextPos.legalTargets(pre.from).some((t) => t.to === pre.to);
        if (legal) {
          get().clearPremove();
          get().setPremoveNotice('executed');
          get().makeMove(`${pre.from}${pre.to}${pre.promotion ?? (/* promotion target? */ 'q' : '')}`);
          // makeMove's terminal branch handles game end; its 30ms tick chains next engine turn
        } else {
          get().clearPremove();
          get().setPremoveNotice(nextPos.isCheck() ? 'check-discarded' : 'illegal'); // D-11
        }
      }
      set({ playMode: { ...get().playMode, isThinking: false } });
```
Note: `makeMove`'s catch swallows illegal UCI [chessStore.ts:890-893] — the premove is validated before the call, so this path should not fire; keep the validation as the single gate. Promotion letter: append when the target had `promotion: true` (queued) — default `'q'` (D-05); the `pre` object already carries `promotion: 'q'` when set, so use `pre.promotion ?? ''` after normalizing at queue time.

### 2. `makeMove` engine chain (why execution self-chains) [VERIFIED: apps/web/src/store/chessStore.ts:869-889]
```ts
      if (get().playMode.active) {
        const nextNode = getNodeAtPath(newTree, newPath);
        const nextFen = nextNode.fenAfter || nextNode.fenBefore || START_FEN;
        const nextPos = ChessPosition.fromFen(nextFen);
        const term = nextPos.getTerminalState();
        if (term.terminal !== 'none' || nextPos.isDraw()) {
          // sets gameResult, isThinking: false
        } else if (nextPos.turn() !== get().playMode.userColor) {
          setTimeout(() => {
            get().requestEnginePlayMove();
          }, 30);
        }
      }
```
After the engine reply, `turn() === userColor` → no tick is scheduled by the engine move; executing the premove flips turn back to the engine → tick scheduled. The chain is automatic; no extra wiring needed (CONTEXT "existing 30ms tick").

### 3. `legalTargets` (final validation tool) [VERIFIED: packages/core/src/position.ts:168-183]
```ts
export function legalTargets(fen: string, fromSquare: string): LegalTarget[] {
  validateFen(fen);
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  ...
      if (m.flags.includes('k')) {
        castling = chess.turn() === 'w' ? 'K' : 'k';
      } else if (m.flags.includes('q')) {
        castling = chess.turn() === 'w' ? 'Q' : 'q';
      }
```
On the post-engine FEN the side to move IS the user, so this returns exactly the user's legal moves — including check evasions (D-11 "resolves check" is emergent: a non-evasion premove simply isn't in the list).

### 4. Right-click annotation block to branch around [VERIFIED: apps/web/src/components/ChessBoard.tsx:522-584]
```ts
    // Right-click (button 2) for annotations
    if (e.button === 2 && e.pointerType === 'mouse') {
      e.preventDefault(); // Prevent context menu
      setAnnotationDragStart({ square: sq, clientX: e.clientX, clientY: e.clientY });
      return;
    }
```
and the release threshold:
```ts
      // Threshold: if drag distance < 10px, treat as click (highlight), else as drag (arrow)
      if (distance < 10) {
        const shape = e.shiftKey ? 'square' : 'ring';
        addHighlight({ square: start.square, color: activeColor, shape });
      } else { ... addArrow(...) }
```
Premove branch inserts **before** this block (down) and the `annotationDragStartRef` release path is unreachable for premove-cancel gestures because `annotationDragStart` was never set.

### 5. New design tokens (UI-SPEC values, add to 3 theme blocks)
```css
/* tokens.css — :root (dark) */
--premove-from: rgba(139, 92, 246, 0.45);
--premove-to:   rgba(139, 92, 246, 0.60);
--premove-from-ring: rgba(167, 139, 250, 0.9);
--premove-to-ring:   #a78bfa;

/* [data-theme="light"] + @media (prefers-color-scheme: light) blocks */
--premove-from: rgba(124, 58, 237, 0.40);
--premove-to:   rgba(109, 40, 217, 0.50);
--premove-from-ring: #7c3aed;
--premove-to-ring:   #6d28d9;

/* layout.css */
.chess-square-premove-from {
  background-color: var(--premove-from);
  box-shadow: inset 0 0 0 2px var(--premove-from-ring);
  z-index: var(--z-highlight);
  transition: background-color var(--duration-fast) var(--ease-default);
}
.chess-square-premove-from .chess-piece { opacity: 0.5; }
.chess-square-premove-to {
  background-color: var(--premove-to);
  box-shadow: inset 0 0 0 2px var(--premove-to-ring);
  z-index: var(--z-highlight);
  transition: background-color var(--duration-fast) var(--ease-default);
}
```
(CSS shown is a design sketch from the UI-SPEC table; the ring/opacity split follows UI-SPEC rows "Origin square"/"Destination square" and "Contrast verification".)

### 6. `premoveTargets` sketch (new, `packages/core/src/premove.ts`)
```ts
// Pseudo-legal targets for the piece at fromSquare, regardless of side to move.
// No check/pin validity: final legality is decided by legalTargets() on the
// post-engine position (D-08/D-10).
export function premoveTargets(fen: string, fromSquare: string): LegalTarget[] {
  validateFen(fen);
  const chess = new Chess(fen);
  const piece = chess.get(fromSquare as ChessSquare);
  if (!piece) return [];
  const board = chess.board();
  const rights = fen.split(' ')[2];           // castling rights, e.g. "KQkq"
  const color = piece.color;
  // per-piece geometry tables (knight Ls, rook/bishop/queen rays, king steps);
  // pawns: forward + start-rank double; diagonals allowed when not friendly-occupied
  // (anticipated capture/en passant); promotion flag when pawn is on rank 7 (w) / 2 (b);
  // castling: home king + rights char + home rook + clear path -> g1/c1 (w) g8/c8 (b)
  // return LegalTarget[] in the same shape as legalTargets()
}
```
Return shape = existing `LegalTarget` [VERIFIED: types/index.ts:72-78] so `ChessBoard`'s target-map machinery works unchanged.

## State of the Art

| Old Approach | Current Approach | When | Impact |
|--------------|------------------|------|--------|
| Lichess-style multi-premove queues with speculatively aborted engine requests (STATE.md's old Phase-9 note) | Single premove, engine finishes its move, validate-after-reply (D-07/D-08 locked) | 2026-12-06 discuss | No server changes; no in-flight aborts; simpler race surface |
| Premove state in board-local React state | Store slice as single source of truth (D-01) | 2026-12-06 discuss | Reset paths (undo-pair/resign/load PGN) clear visuals atomically |
| Full legality speculation at queue time | Pseudo-legal geometry at queue + real `legalTargets` at reply (D-10/D-08) | 2026-12-06 discuss | Cheaper queue, exact discard semantics |

**Deprecated/outdated:**
- STATE.md "Blockers/Concerns [Phase 9] … abort in-flight request and re-request with post-premove FEN" — superseded by CONTEXT D-07 ("Do NOT abort in-flight engine request"). Plan to D-07/D-08/D-09.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Right-click *drag* while a premove is queued is fully consumed (cancel only, no arrow); annotations resume on the next right-click | Pitfall P9 | If the user intended (b) cancel-then-annotate, behavior differs; UI-SPEC wording ambiguous — confirm with user |
| A2 | Transient notice state lives in `playMode.premoveNotice: PremoveNoticeKind \| null` (store), banner derives kind → copy | Pattern 6 | Planner may prefer PlayPanel-local state; but `check-blocked` originates in ChessBoard and `illegal` in store code, so store is the only shared home |
| A3 | runId as module-level counter (not slice field) | Pattern 2 | If a future feature inspects `playMode.runId` from tests, a slice field would be needed; behavior identical otherwise |
| A4 | `premoveTargets` lives in `packages/core/src/premove.ts`, exported from index | Pattern 3 | Agent's discretion item; either location works, but a new file keeps `position.ts` focused |
| A5 | Ghost piece on a capture destination paints ABOVE the enemy piece (DOM order, same z-layer 20) | Pattern 5 | If overlap looks wrong in practice, bump ghost to a dedicated z between piece(20) and badge(25) — CSS-only follow-up |
| A6 | "Premove executed"/"cancelled" render only in the board live region, never as banners | Pattern 6 | Verified against UI-SPEC copy rows; low risk |

## Open Questions

1. **Right-click drag while a premove is queued (Q1/A1):** cancel-only (recommended, Pitfall P9) vs cancel-then-annotate. UI-SPEC row reads "annotations resume on the next right-click after clear" — supports cancel-only. **Recommendation:** implement cancel-only; ask user only if plan review surfaces a conflict.
2. **Notice dismissal on "next user move":** UI-SPEC L125 says auto-dismiss 3000ms "or on the next user move, whichever comes first". `makeMove` cannot easily distinguish user vs engine calls. **What we know:** the 3s timer alone satisfies the visible behavior for all realistic cases (engine replies arrive >3s later at 0.5s movetime minimum… actually a 0.2s movetime could reply within 3s). **Recommendation:** 3s timer + overwrite-on-next-notice + clear on game end / play-mode exit; skip move-triggered clearing.
3. **`premoveTargets` en-passant `isEnPassant` flag:** at queue time the ep square isn't in the FEN, so anticipated-ep targets must return `isEnPassant: false` (they render as capture dots/rings, not ep-specific). Post-reply `legalTargets` correctly flags the real ep. No open risk — documented here so the plan encodes it.

## Environment Availability

Phase has **no external dependencies** (no new packages, no new services). Standard dev tools already in use by the repo (pnpm workspaces, vitest, playwright, node 24) [VERIFIED: root package.json scripts, repo test runs in STATE.md].

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | dev/test tooling | ✓ | 24.15.0 | — |
| pnpm | workspace installs/tests | ✓ (repo uses it) | — | — |
| chess.js | `@chess/core` (existing) | ✓ | 1.4.0 [VERIFIED node_modules] | — |
| Playwright | e2e (Phase 11 scope) | ✓ (repo config) | — | — |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest (unit, jsdom + @testing-library/react in apps/web; plain in packages/core), Playwright (e2e) |
| Config files | `apps/web/vitest.config.mjs` (include `test/**/*.test.{ts,tsx}`, setup `./test/setup.ts`) [VERIFIED]; `packages/core` runs `vitest run` via its package.json script (no config file at package root) [VERIFIED] |
| Quick run command | `pnpm --filter @chess/core exec vitest run test/premove-targets.test.ts` / `pnpm --filter @chess/web run test:unit` |
| Full suite command | root `pnpm test` = `pnpm --workspace-concurrency=1 -r run test && node scripts/check-test-counts.mjs` [VERIFIED root package.json] |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| P13-01 | Queue + auto-execute on engine reply | unit (store, mocked fetch) | `pnpm --filter @chess/web run test:unit` → `test/premove-store.test.ts` | ❌ Wave 0 |
| P13-01 | Pseudo-legal target geometry | unit (core) | `pnpm --filter @chess/core exec vitest run test/premove-targets.test.ts` | ❌ Wave 0 |
| P13-02 | Ghost + highlights render/clear | component | `pnpm --filter @chess/web run test:unit` → `test/premove-board.test.tsx` (testids `premove-ghost`, `premove-from-highlight`, `premove-to-highlight`) | ❌ Wave 0 |
| P13-03 | Right-click / Escape cancel; annotations intact | component | same file; assert `addHighlight`/`addArrow` NOT called on premove-cancel, called on next gesture | ❌ Wave 0 |
| P13-04 | In-check queue rejected + `check-blocked` notice | component + unit | `premove-board.test.tsx` / `premove-store.test.ts` | ❌ Wave 0 |
| P13-05 | Illegal discard + consistent state; stale runId ignored; terminal skip; check-resolving premove executes | unit (store) | `premove-store.test.ts` (mock fetch variants) | ❌ Wave 0 |

PlayPanel notice banner + 3s auto-dismiss: component test with fake timers (same file family).

### Sampling Rate
- **Per task commit:** quick run command for the touched package (core or web-unit).
- **Per wave merge:** `pnpm --filter @chess/web run test:unit` (full web suite was 309 passed at Phase 8 — keep green).
- **Phase gate:** root `pnpm test` (all 4 packages + test-counts check) before `/gsd-verify-work`; `test-baseline.json` updated for new test files (Pitfall P7).

### Wave 0 Gaps
- [ ] `packages/core/test/premove-targets.test.ts` — covers P13-01 geometry (mirror `test/legal-targets.test.ts` style [VERIFIED])
- [ ] `apps/web/test/premove-store.test.ts` — store engine-reply flow with mocked `fetch` (Phase 7 precedent: "real store, mocked fetch")
- [ ] `apps/web/test/premove-board.test.tsx` — ChessBoard ghost/gating/cancel component tests
- [ ] `test-baseline.json` bump: `@chess/core` +1 file; `@chess/web-unit` +2 files; adjust `tests` counts as suites land
- [ ] Existing `playMode` fixture updates in 5 files (Pitfall P6) — bundle into the store task, no separate test file

*(Playwright e2e "premove cycle" happy path belongs to Phase 11 / NFR3-02 — out of this phase.)*

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | Local single-user app; no auth in this flow |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | Premove `from`/`to` are derived from board coordinates (never free text); UCI built from validated squares + `'q'` promotion default; execution gated by `legalTargets` re-validation before `makeMove`; illegal UCI still caught by `IllegalMoveError` in `addMove`/`makeMove` try/catch [VERIFIED: tree-utils.ts:63-92, chessStore.ts:825-893] |
| V6 Cryptography | no | — |
| V7 Error Handling | yes | `requestEnginePlayMove` catch resets `isThinking` [L1402-1410]; stale-runId branch returns silently (no user-visible error for a superseded game) |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Stale engine response mutating a reset/new game | Tampering | runId guard (Pattern 2) — D-09 |
| Premove executed on a terminal position | Tampering | D-08 step 2 terminal gate (Pitfall P11) |
| Right-click gesture collision (annotation vs cancel) | (UX consistency, not security) | premove-aware branch consumes the gesture (Pattern 4) |
| Engine-returned `san`/`move` untrusted input | Tampering | Existing: `makeMove` validates via chess.js; unchanged this phase |

## Sources

### Primary (HIGH confidence)
- `apps/web/src/store/chessStore.ts` L39-46, L340-341, L364-371, L681-792, L823-894, L1265-1411 — read this session (PlayModeState, slice init, resets, makeMove, requestEnginePlayMove)
- `apps/web/src/components/ChessBoard.tsx` L49-267, L382-472, L519-699, L779-786, L948-1041 — read this session
- `apps/web/src/components/PlayPanel.tsx` L52-70 — read this session
- `packages/core/src/position.ts` L12-206, `packages/core/src/types/index.ts` L1-78, `packages/core/src/tree-utils.ts` L63-106 — read this session
- `apps/web/src/styles/tokens.css` (full), `apps/web/src/styles/layout.css` L620-829 — read this session
- `apps/web/test/setup.ts`, `apps/web/vitest.config.mjs`, `test-baseline.json`, root + package `package.json` scripts — read this session
- Empirical chess.js 1.4.0 scripts (side-to-move `moves()`; UCI castling `e1g1`/`e1c1`) — run this session in-repo
- `09-CONTEXT.md`, `09-UI-SPEC.md` (approved 2026-12-07), `09-DISCUSSION-LOG.md`, `REQUIREMENTS.md`, `ROADMAP.md` Phase 9, `STATE.md` — read this session

### Secondary (MEDIUM confidence)
- chess.js 1.4.0 distribution in-repo (`packages/core/node_modules/chess.js`) — version confirmed, behavior verified empirically rather than against its docs site

### Tertiary (LOW confidence)
- None material. Lichess premove UX conventions referenced in CONTEXT are implementation-locked and need no external confirmation.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; all versions verified in-repo (chess.js 1.4.0, zustand ^5.0.15, react ^19, next 16.4.6).
- Architecture: HIGH — every integration point read and quoted from source this session; only design-level code (new helper + branch shapes) is authored, and all of it is pinned by CONTEXT/UI-SPEC.
- Pitfalls: HIGH — each pitfall is anchored to verified line numbers; the two open questions (A1 right-click drag, Q2 notice dismissal) are explicit and low-blast-radius.

**Research date:** 2026-12-07
**Valid until:** ~30 days (feature code is stable; the only drift risk is later phases touching `chessStore.ts` — re-verify line anchors at plan-execution start, they are stable within Phase 9).
