# Phase 09: Play-Mode Premoves - Pattern Map

**Mapped:** 2026-12-07
**Files analyzed:** 12 new/modified files
**Analogs found:** 11 / 12 (1 new file with no close analog)

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `packages/core/src/premove.ts` | utility | transform | `packages/core/src/position.ts` (legalTargets L168-206) | exact — same imports, same return type, pure helper |
| `packages/core/test/premove-targets.test.ts` | test | — | `packages/core/test/legal-targets.test.ts` | exact — mirror structure, LegalTarget[] assertions |
| `packages/core/src/index.ts` | config | — | (existing file) — add export line | exact |
| `apps/web/src/store/chessStore.ts` | store | CRUD + event-driven | (existing file) — extend PlayModeState + actions | exact — same slice, same reset paths |
| `apps/web/test/premove-store.test.ts` | test | — | `apps/web/test/store-annotations.test.ts` (Phase 7 mocked fetch) | role-match — real store + mocked fetch pattern |
| `apps/web/src/components/ChessBoard.tsx` | component | request-response | (existing file) — extend Square + handlers | exact — same component, same handlers |
| `apps/web/test/premove-board.test.tsx` | test | — | `apps/web/test/annotation-layer.test.tsx` / `annotations.test.tsx` | role-match — board component with testids |
| `apps/web/src/components/PlayPanel.tsx` | component | request-response | (existing file) — add notice slot | exact — same component |
| `apps/web/src/styles/tokens.css` | config | — | (existing file) — add to 3 theme blocks | exact — follows board token patterns |
| `apps/web/src/styles/layout.css` | config | — | (existing file) — L634-665 square classes | exact — `.chess-square-selected` shape |
| `test-baseline.json` | config | — | (existing file) — bump counts | exact |
| 5 test fixtures (Pitfall P6) | test | — | (existing fixtures) — extend playMode | exact — same literal shape |

---

## Pattern Assignments

### `packages/core/src/premove.ts` (utility, transform)

**Analog:** `packages/core/src/position.ts` (lines 1-5, 168-206)

**Imports pattern** (lines 1-4):
```typescript
import { Chess, Square as ChessSquare } from 'chess.js';
import { validateFen } from './fen';
import { LegalTarget } from './types/index';
```

**Core pattern** (lines 168-206 — `legalTargets`):
```typescript
export function legalTargets(fen: string, fromSquare: string): LegalTarget[] {
  validateFen(fen);
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  const targetsMap = new Map<string, LegalTarget>();

  for (const m of moves) {
    if (m.from === fromSquare) {
      const isCapture = m.captured !== undefined || m.flags.includes('c') || m.flags.includes('e');
      const isEnPassant = m.flags.includes('e');
      let castling: 'k' | 'q' | 'K' | 'Q' | undefined;
      if (m.flags.includes('k')) {
        castling = chess.turn() === 'w' ? 'K' : 'k';
      } else if (m.flags.includes('q')) {
        castling = chess.turn() === 'w' ? 'Q' : 'q';
      }
      const isPromotion = Boolean(m.promotion);

      const existing = targetsMap.get(m.to);
      if (existing) {
        if (isCapture) existing.isCapture = true;
        if (isEnPassant) existing.isEnPassant = true;
        if (castling) existing.castling = castling;
        if (isPromotion) existing.promotion = true;
      } else {
        const target: LegalTarget = {
          to: m.to,
          isCapture,
          isEnPassant,
        };
        if (castling) target.castling = castling;
        if (isPromotion) target.promotion = true;
        targetsMap.set(m.to, target);
      }
    }
  }

  return Array.from(targetsMap.values());
}
```

**Key differences for `premoveTargets`:**
- Must work for the **non-turn color** (chess.js `moves()` only generates for side to move)
- Use `chess.board()` and piece geometry tables directly (knight L-shapes, rook/bishop/queen rays, king steps)
- Pawn: forward moves + start-rank double; **both diagonals allowed when target is empty or enemy** (anticipated capture)
- Castling: king on home square + FEN right + rook on home + path clear → target g1/c1 (white) or g8/c8 (black) with `'K'|'Q'|'k'|'q'`
- No check/pin/legality validation — return pseudo-legal `LegalTarget[]` matching same shape
- `isEnPassant: false` for anticipated EP (ep square not in FEN yet)
- Export via `packages/core/src/index.ts`: `export * from './premove';`

---

### `packages/core/test/premove-targets.test.ts` (test)

**Analog:** `packages/core/test/legal-targets.test.ts` (lines 1-138)

**Test structure pattern** (lines 4-24):
```typescript
import { describe, it, expect } from 'vitest';
import { legalTargets } from '../src/position';

describe('A2.1 legalTargets pure helper in @chess/core', () => {
  it('start position: e2 pawn and b1 knight', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const e2Targets = legalTargets(startFen, 'e2');
    expect(e2Targets).toHaveLength(2);
    expect(e2Targets).toEqual(
      expect.arrayContaining([
        { to: 'e3', isCapture: false, isEnPassant: false },
        { to: 'e4', isCapture: false, isEnPassant: false }
      ])
    );
  });
  // ... more tests
});
```

**Mirror for `premoveTargets`:**
- Same FEN positions but test **opposite color** pieces while it's the other side to move
- Test pseudo-legal geometry: knight L-shapes, rook/bishop/queen rays, king 1-step
- Test pawn diagonals on empty squares (anticipated capture)
- Test castling when rights exist and path clear
- Test promotion flag when pawn on rank 7/2
- Test empty array for empty square or kingless board

---

### `apps/web/src/store/chessStore.ts` (store, CRUD + event-driven)

**Analog:** Same file — extend existing `PlayModeState` (lines 39-46) and slice (lines 364-371)

**Current `PlayModeState`** (lines 39-46):
```typescript
export interface PlayModeState {
  active: boolean;
  userColor: 'w' | 'b';
  strength: number;
  movetime: number;
  isThinking: boolean;
  gameResult: string | null;
}
```

**Extended `PlayModeState`** (add to interface):
```typescript
export type PremoveNoticeKind = 'illegal' | 'check-blocked' | 'check-discarded' | 'executed' | 'cancelled';

export interface PlayModeState {
  active: boolean;
  userColor: 'w' | 'b';
  strength: number;
  movetime: number;
  isThinking: boolean;
  gameResult: string | null;
  premove: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' } | null;
  premoveNotice: PremoveNoticeKind | null;
}
```

**Current slice init** (lines 364-371):
```typescript
playMode: {
  active: false,
  userColor: 'w',
  strength: 1500,
  movetime: 0.5,
  isThinking: false,
  gameResult: null,
},
```

**Add module-level runId counter** (after line 341 `liveRestartTimer`):
```typescript
let playRunId = 0;
const bumpPlayRunId = () => { playRunId += 1; };
```

**Actions to add** (in store actions section ~line 250):
```typescript
setPremove: (p: { from: string; to: string; promotion?: 'q'|'r'|'b'|'n' } | null) => void;
clearPremove: () => void;
setPremoveNotice: (kind: PremoveNoticeKind | null) => void;
```

**Implementation patterns:**

**`setPremove`** (new action):
```typescript
setPremove: (premove) => set({
  playMode: { ...get().playMode, premove, premoveNotice: null },
}),
```

**`clearPremove`** (new action):
```typescript
clearPremove: () => set({
  playMode: { ...get().playMode, premove: null, premoveNotice: 'cancelled' },
}),
```

**`setPremoveNotice`** (new action):
```typescript
setPremoveNotice: (kind) => set({
  playMode: { ...get().playMode, premoveNotice: kind },
}),
```

**Full-replacement sites — TS forces field additions** (Pattern 1 from RESEARCH):
- `startPlayGame` (lines 1292-1300) — add `premove: null, premoveNotice: null, runId: bumpPlayRunId()` (or module counter bumped separately)
- `stopPlayGame` (lines 1311-1318) — add `premove: null, premoveNotice: null` + `bumpPlayRunId()`

**Spread sites — preserve new fields but must call `clearPremove()` + `bumpPlayRunId()`:**
- `loadPgn` (line 681) — add `get().clearPremove(); bumpPlayRunId();`
- `loadFen` (line 768) — add `get().clearPremove(); bumpPlayRunId();`
- `resign` (line 1279) — add `get().clearPremove(); bumpPlayRunId();`
- `undoPlayMovePair` (line 1322) — add `get().clearPremove(); bumpPlayRunId();`
- `newGame` (line 1265) → delegates to `loadFen` → covered

**`requestEnginePlayMove` insertion point** (between lines 1381-1383 after `makeMove(engineMove)`):

**Stale guard pattern** (Pattern 2 — mirrors `ecoRequestId` L304, L416-420 and `liveWasmRunId` L340, L1107, L1129):
```typescript
const runId = playRunId;                       // capture BEFORE fetch
// ... await fetch ...
if (playRunId !== runId) {                     // stale response
  set({ playMode: { ...get().playMode, isThinking: false } });
  get().clearPremove();
  return;
}
```

**Premove validation/execution pattern** (after engine move applied, before terminal check or after):
```typescript
const pre = get().playMode.premove;
if (pre) {
  const legal = nextPos.legalTargets(pre.from).some((t) => t.to === pre.to);
  if (legal) {
    get().clearPremove();
    get().setPremoveNotice('executed');
    get().makeMove(`${pre.from}${pre.to}${pre.promotion ?? 'q'}`);
    // makeMove's 30ms tick chains next engine turn
  } else {
    get().clearPremove();
    get().setPremoveNotice(nextPos.isCheck() ? 'check-discarded' : 'illegal');
  }
}
```

**Terminal gate** (after `makeMove(engineMove)`, before premove):
```typescript
const term = nextPos.getTerminalState();
if (term.terminal !== 'none' || nextPos.isDraw()) {
  get().clearPremove();
  set({ playMode: { ...get().playMode, isThinking: false } });
  return;
}
```

---

### `apps/web/test/premove-store.test.ts` (test)

**Analog:** `apps/web/test/store-annotations.test.ts` (Phase 7 "real store, mocked fetch" pattern)

**Setup pattern** (lines 45-117 — `resetStore()`):
```typescript
function resetStore() {
  useChessStore.setState((state) => ({
    tree: buildGameTree(TEST_PGN),
    trees: [buildGameTree(TEST_PGN)],
    activeTreeIndex: 0,
    currentPath: [],
    positionCounts: new Map(),
    error: null,
    pgn: TEST_PGN,
    flipped: false,
    resigned: null,
    activeTab: 'summary',
    playMode: { 
      active: false, userColor: 'w', strength: 1500, movetime: 0.5, 
      isThinking: false, gameResult: null,
      premove: null, premoveNotice: null  // NEW FIELDS
    },
    // ... rest of state
  }));
}
```

**Mock fetch pattern** (lines 36-43):
```typescript
vi.mock('@chess/core', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...(actual as Record<string, unknown>),
    createGameAnalysisStore: vi.fn(() => Promise.resolve(mockStore)),
    computePgnHash: vi.fn((pgn: string) => 'test-hash-' + pgn.slice(0, 10)),
  };
});
```

**Test pattern for engine-reply flow** (mock global.fetch):
```typescript
global.fetch = vi.fn().mockResolvedValue({
  ok: true,
  json: async () => ({ move: 'e7e5', san: 'e5', isTerminal: false })
});
// Call requestEnginePlayMove, assert premove executed/discarded
```

**Fake timer pattern** for 3s auto-dismiss (from RESEARCH Pattern 6):
```typescript
vi.useFakeTimers();
// ... trigger notice ...
act(() => { vi.advanceTimersByTime(3000); });
expect(get().playMode.premoveNotice).toBeNull();
```

---

### `apps/web/src/components/ChessBoard.tsx` (component, request-response)

**Analog:** Same file — extend `Square` component (lines 49-267) and handlers (lines 519-699)

**Square props extension** (add to `SquareProps` interface):
```typescript
interface SquareProps {
  // ... existing props
  isPremoveFrom?: boolean;
  isPremoveTo?: boolean;
  ghostPiece?: { color: 'w' | 'b'; type: string } | null;
}
```

**Memo comparator extension** (lines 244-266 — add to comparison):
```typescript
(prev, next) => {
  return (
    prev.square === next.square &&
    prev.pieceSet === next.pieceSet &&
    prev.isLight === next.isLight &&
    prev.isSelected === next.isSelected &&
    prev.isLastMove === next.isLastMove &&
    prev.isLastMoveFrom === next.isLastMoveFrom &&
    prev.isLastMoveTo === next.isLastMoveTo &&
    prev.isKingInCheck === next.isKingInCheck &&
    prev.targetInfo === next.targetInfo &&
    prev.isDragged === next.isDragged &&
    prev.isHovered === next.isHovered &&
    prev.tabIndex === next.tabIndex &&
    prev.rankText === next.rankText &&
    prev.fileText === next.fileText &&
    prev.piece?.type === next.piece?.type &&
    prev.piece?.color === next.piece?.color &&
    prev.classBadge?.class === next.classBadge?.class &&
    prev.classBadge?.provisional === next.classBadge?.provisional &&
    prev.flipped === next.flipped &&
    prev.isPremoveFrom === next.isPremoveFrom &&        // NEW
    prev.isPremoveTo === next.isPremoveTo &&            // NEW
    prev.ghostPiece?.type === next.ghostPiece?.type &&  // NEW
    prev.ghostPiece?.color === next.ghostPiece?.color   // NEW
  );
}
```

**Square render additions** (inside `Square` component, after piece img line 207-218):
```tsx
{piece && (
  <img
    ref={pieceRef}
    data-testid={`piece-${piece.color}${piece.type}`}
    src={pieceSrc}
    alt={`${piece.color}${piece.type}`}
    draggable={false}
    className={`chess-piece chess-piece-animated ${
      isDragged ? 'opacity-30' : 'opacity-100'
    }`}
  />
)}
{isPremoveTo && ghostPiece && (
  <img
    src={`/pieces/${pieceSet === 'cburnett' ? '' : pieceSet + '/'}${ghostPiece.color}${ghostPiece.type.toUpperCase()}.svg`}
    alt=""
    aria-hidden="true"
    className="chess-piece chess-premove-ghost"
    data-testid="premove-ghost"
  />
)}
```

> **No inline opacity/styles for premove visuals (binding):** origin-piece dimming (0.5) comes from the `.chess-square-premove-from .chess-piece` rule in 09-04's layout.css; ghost opacity (0.45) + z-index come from the `.chess-premove-ghost` rule; sizing/pointer-events/drop-shadow are inherited from `.chess-piece`. Do NOT add inline styles or opacity utility classes for these in TSX.

**CSS classes on square div** (lines 168-174 — add to className):
```tsx
className={`chess-square ${isLight ? 'chess-square-light' : 'chess-square-dark'} ${
  isSelected ? 'chess-square-selected' : ''
} ${isLastMove ? 'chess-square-last-move' : ''} ${
  isLastMoveFrom ? 'chess-square-last-move-from' : ''
} ${isLastMoveTo ? 'chess-square-last-move-to' : ''} ${
  isKingInCheck ? 'chess-king-check' : ''
} ${isHovered ? 'chess-square-hover' : ''}
${isPremoveFrom ? 'chess-square-premove-from' : ''} 
${isPremoveTo ? 'chess-square-premove-to' : ''}`}
```

**aria-label extension** (line 158):
```tsx
aria-label={`${square} ${piece ? piece.color + piece.type : 'empty'}${isPremoveFrom ? ', premove origin' : ''}${isPremoveTo ? ', premove target' : ''}`}
```

**Premove gate predicate** (add after line 298 `isCheck`):
```typescript
const premoveBase = playMode.active && !playMode.gameResult && playMode.isThinking && position.turn() !== playMode.userColor;
const premoveGated = premoveBase && !isCheck;
```

**`legalTargetsMap` branch** (lines 382-390 — replace with):
```typescript
const legalTargetsMap = useMemo(() => {
  const map = new Map<string, LegalTarget>();
  if (!selectedSquare) return map;
  
  let targets: LegalTarget[];
  if (premoveGated) {
    // Use premoveTargets for out-of-turn geometry.
    // premoveTargets is a STATIC top-level import — extend the existing
    // `import { ... } from '@chess/core'` line at the top of ChessBoard.tsx.
    // useMemo callbacks are synchronous: never `await import()` inside.
    targets = premoveTargets(currentFen, selectedSquare);
  } else {
    targets = position.legalTargets(selectedSquare);
  }
  for (const t of targets) {
    map.set(t.to, t);
  }
  return map;
}, [position, selectedSquare, premoveGated, currentFen]);
```

**`handleSquareDown` — right-click cancellation FIRST** (insert before line 522 right-click annotation block):
```typescript
// Right-click while premove exists → cancel, no annotation
if (e.button === 2 && premoveBase && playMode.premove !== null) {
  e.preventDefault();
  e.stopPropagation();
  get().clearPremove();
  return;
}

// Right-click (button 2) for annotations (existing block unchanged)
if (e.button === 2 && e.pointerType === 'mouse') {
  // ...
}
```

**`handleSquareDown` — left-click piece selection** (modify line 535 check):
```typescript
const piece = pos.pieceAt(sq);
const isCurrentPlayerPiece = piece && piece.color === pos.turn();
const isUserColorPiece = piece && piece.color === playMode.userColor;

// In premove branch, select user's pieces (not pos.turn())
if (premoveGated && isUserColorPiece) {
  setDragSquareSync(sq);
  setDragPos({ x: e.clientX, y: e.clientY });
  setSelectedSquareSync(sq);
  setFocusedSquare(sq);
  // ... pointer capture
} else if (!premoveGated && isCurrentPlayerPiece) {
  // Existing normal selection logic
}
```

**`handleSquareUp` / `handleSquareSelectionOrMove` — queue premove on target click** (when `premoveGated`):
```typescript
// In handleSquareSelectionOrMove (line 438) and handleSquareUp (line 601):
if (premoveGated && fromSq && targets.some(t => t.to === targetSq)) {
  const promo = isPawnPromotion(fromSq, targetSq) ? 'q' : undefined;
  get().setPremove({ from: fromSq, to: targetSq, promotion: promo });
  setSelectedSquareSync(null);
  return;
}
```

**`handleSquareUp` — drop on non-target clears premove** (line 608-616):
```typescript
} else {
  if (premoveGated) {
    get().clearPremove();
  } else {
    const p = pos.pieceAt(sq);
    if (p && p.color === pos.turn()) {
      setSelectedSquareSync(sq);
      setFocusedSquare(sq);
    } else {
      executeMove(`${currentSelected}${sq}`);
      setSelectedSquareSync(null);
    }
  }
}
```

**`handleSquareKeyDown` — Escape cancels premove FIRST** (insert before line 687 selection clear):
```typescript
case 'Escape':
  e.preventDefault();
  if (playMode.premove) {
    get().clearPremove();
    return;
  }
  setSelectedSquareSync(null);
  return;
```

**Square render props from ChessBoard** (lines 969-998 — compute flags):
```tsx
const premove = playMode.premove;
const isPremoveFrom = premove?.from === square;
const isPremoveTo = premove?.to === square;
const ghostPiece = isPremoveTo ? { 
  color: board[RANKS.indexOf(rank)][FILES.indexOf(file)]?.color || 'w',
  type: board[RANKS.indexOf(rank)][FILES.indexOf(file)]?.type || 'p'
} : null;
```

---

### `apps/web/test/premove-board.test.tsx` (test)

**Analog:** `apps/web/test/annotation-layer.test.tsx` (lines 45-104 fixture) + `annotations.test.tsx`

**Test fixture pattern** (mirror annotation-layer L50):
```typescript
playMode: { 
  active: true, userColor: 'w', strength: 1500, movetime: 0.5, 
  isThinking: true, gameResult: null,
  premove: { from: 'e2', to: 'e4', promotion: 'q' }, // or null
  premoveNotice: null,
},
```

**Test IDs to assert** (from RESEARCH):
- `premove-ghost` — ghost piece img
- `premove-from-highlight` — origin square class
- `premove-to-highlight` — destination square class

**Component test patterns:**
```typescript
it('renders ghost piece and highlights when premove queued', () => {
  render(<ChessBoard />);
  expect(screen.getByTestId('premove-ghost')).toBeInTheDocument();
  expect(screen.getByTestId('square-e2')).toHaveClass('chess-square-premove-from');
  expect(screen.getByTestId('square-e4')).toHaveClass('chess-square-premove-to');
});

it('right-click cancels premove without drawing annotation', () => {
  fireEvent.pointerDown(screen.getByTestId('square-e4'), { button: 2 });
  fireEvent.pointerUp(screen.getByTestId('square-e4'), { button: 2 });
  expect(useChessStore.getState().playMode.premove).toBeNull();
  // assert addHighlight NOT called
});

it('Escape key cancels premove', () => {
  fireEvent.keyDown(screen.getByTestId('square-e4'), { key: 'Escape' });
  expect(useChessStore.getState().playMode.premove).toBeNull();
});
```

---

### `apps/web/src/components/PlayPanel.tsx` (component, request-response)

**Analog:** Same file (lines 52-70 — engine thinking indicator placement)

**Insert notice banner** (between line 60 `</div>` and line 72 `Config Form`):

> **Token-pure (binding):** use ONLY design tokens — `bg-[var(--warning-subtle)]`, `border-[var(--surface-border)]`, `var(--warning)` / `var(--accent)` for the left border + icon, `--text-primary`/`--text-secondary` for copy. NO Tailwind color-scale classes (`bg-blue-*`, `text-amber-*`, `dark:*`), NO hex/rgba literals (UI-SPEC Implementation Notes #1/#5; R12-02 audit). Banner copy is the UI-SPEC Copywriting Contract verbatim — the short ARIA strings ("Premove executed", "Queued premove was illegal and cancelled", …) belong to the board-live-announcer, NOT the banner.

```tsx
{/* Premove Notice Banner (token-pure, UI-SPEC copy) */}
{(() => {
  const { premove, premoveNotice } = playMode;
  if (!premove && !premoveNotice) return null;

  if (premove && !premoveNotice) {
    // Persistent "queued" notice (informational — accent left border + icon)
    return (
      <div
        data-testid="play-premove-notice"
        data-notice-kind="queued"
        role="status"
        aria-live="polite"
        className="flex items-start gap-2 p-2 rounded-[var(--radius-sm)] bg-[var(--warning-subtle)] border border-[var(--surface-border)]"
        style={{ borderLeft: '3px solid var(--accent)' }}
      >
        <TriangleAlert size={14} aria-hidden="true" style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
        <p className="text-xs leading-[var(--lh-normal)]">
          <span className="font-semibold text-[var(--text-primary)]">Premove queued: {premove.from}–{premove.to} — plays automatically after Stockfish's reply.</span>{' '}
          <span className="text-[var(--text-secondary)]">Right-click or press Esc to cancel.</span>
        </p>
      </div>
    );
  }

  // Transient warning notices (warning kinds — warning left border + icon; UI-SPEC verbatim copy)
  const bannerCopy: Partial<Record<PremoveNoticeKind, string>> = {
    'illegal': "Premove not played — your queued premove was illegal after Stockfish's reply. The game continues; play your move.",
    'check-blocked': "Premove unavailable — you're in check. Premove is disabled until the check is resolved.",
    'check-discarded': "Premove not played — Stockfish's reply gave check; the queued premove was discarded.",
  };
  if (!bannerCopy[premoveNotice]) return null; // executed/cancelled are ARIA-only

  return (
    <div
      data-testid="play-premove-notice"
      data-notice-kind={premoveNotice}
      role="status"
      aria-live="polite"
      className="flex items-start gap-2 p-2 rounded-[var(--radius-sm)] bg-[var(--warning-subtle)] border border-[var(--surface-border)]"
      style={{ borderLeft: '3px solid var(--warning)' }}
    >
      <TriangleAlert size={14} aria-hidden="true" style={{ color: 'var(--warning)', flexShrink: 0, marginTop: 2 }} />
      <p className="text-xs leading-[var(--lh-normal)]"><span className="font-semibold text-[var(--text-primary)]">{bannerCopy[premoveNotice]}</span></p>
    </div>
  );
})()}
```

**Auto-dismiss effect** (inside component, after line 20):
```typescript
useEffect(() => {
  if (playMode.premoveNotice && ['illegal', 'check-blocked', 'check-discarded'].includes(playMode.premoveNotice)) {
    const timer = setTimeout(() => {
      useChessStore.getState().setPremoveNotice(null);
    }, 3000);
    return () => clearTimeout(timer);
  }
}, [playMode.premoveNotice]);
```

---

### `apps/web/src/styles/tokens.css` (config)

**Analog:** Same file — add to all 3 theme blocks (dark :root L7-142, `[data-theme="light"]` L145-210, `@media (prefers-color-scheme: light)` L213-260)

**Add to :root (dark) after line 79 `--board-ring`:**
```css
/* Premove tokens (Phase 9) */
--premove-from: rgba(139, 92, 246, 0.45);
--premove-to:   rgba(139, 92, 246, 0.60);
--premove-from-ring: rgba(167, 139, 250, 0.9);
--premove-to-ring:   #a78bfa;
```

**Add to `[data-theme="light"]` after line 190:**
```css
--premove-from: rgba(124, 58, 237, 0.40);
--premove-to:   rgba(109, 40, 217, 0.50);
--premove-from-ring: #7c3aed;
--premove-to-ring:   #6d28d9;
```

**Add to `@media (prefers-color-scheme: light)` `:root:not([data-theme="dark"])` after line 258:**
```css
--premove-from: rgba(124, 58, 237, 0.40);
--premove-to:   rgba(109, 40, 217, 0.50);
--premove-from-ring: #7c3aed;
--premove-to-ring:   #6d28d9;
```

---

### `apps/web/src/styles/layout.css` (config)

**Analog:** Same file — square classes L634-665 (`.chess-square-selected`, `.chess-square-last-move`, etc.)

**Add after line 665 (`.chess-square-hover`):**
```css
/* Premove square highlights (Phase 9) */
.chess-square-premove-from {
  background-color: var(--premove-from);
  box-shadow: inset 0 0 0 2px var(--premove-from-ring);
  z-index: var(--z-highlight);
  transition: background-color var(--duration-fast) var(--ease-default);
}

.chess-square-premove-from .chess-piece { 
  opacity: 0.5; 
}

.chess-square-premove-to {
  background-color: var(--premove-to);
  box-shadow: inset 0 0 0 2px var(--premove-to-ring);
  z-index: var(--z-highlight);
  transition: background-color var(--duration-fast) var(--ease-default);
}

.chess-premove-ghost {
  position: absolute;
  opacity: 0.45;
  z-index: var(--z-piece);
  /* sizing, pointer-events, user-select, and the drop-shadow filter are
     inherited from the .chess-piece class the ghost img already carries —
     never hardcode rgba()/hex in layout.css (token discipline) */
}
```

---

### `test-baseline.json` (config)

**Analog:** Same file — bump counts

**Current:**
```json
{
  "@chess/core": { "testFiles": 22, "tests": 174 },
  "@chess/web-unit": { "testFiles": 15, "tests": 79 }
}
```

**After Phase 9:**
```json
{
  "@chess/core": { "testFiles": 23, "tests": 174 },  // +1 file (premove-targets.test.ts)
  "@chess/web-unit": { "testFiles": 17, "tests": 79 } // +2 files (premove-store.test.ts, premove-board.test.tsx)
}
```

---

### 5 Existing Test Fixtures (Pitfall P6)

**Files to update** (each has `playMode:` literal missing new fields):
1. `apps/web/test/store-annotations.test.ts` line 60
2. `apps/web/test/annotations.test.tsx` line 87
3. `apps/web/test/annotation-layer.test.tsx` line 50
4. `apps/web/test/components/OpeningExplorerPanel.test.tsx` lines 20, 105, 265 (`defaultPlayMode()` + spread)
5. `apps/web/test/EvalGraph.navigation.test.tsx` line 92

**Pattern** (add to each `playMode` object):
```typescript
playMode: { 
  active: false, userColor: 'w', strength: 1500, movetime: 0.5, 
  isThinking: false, gameResult: null,
  premove: null, premoveNotice: null  // ADD THESE
},
```

**For `defaultPlayMode()` function** (OpeningExplorerPanel.test.tsx line 20):
```typescript
function defaultPlayMode(): PlayModeState {
  return { 
    active: false, userColor: 'w', strength: 1500, movetime: 0.5, 
    isThinking: false, gameResult: null,
    premove: null, premoveNotice: null  // ADD
  };
}
```

---

## Shared Patterns

### Module-Level RunId Counter (Stale Response Guard)

**Source:** `apps/web/src/store/chessStore.ts` lines 304, 340, 416, 1107
**Apply to:** `requestEnginePlayMove` in chessStore.ts
```typescript
// Pattern from ecoRequestId (L304, L416-420) and liveWasmRunId (L340, L1107, L1129)
let playRunId = 0;
const bumpPlayRunId = () => { playRunId += 1; };

// In requestEnginePlayMove:
const runId = playRunId;  // capture before fetch
// ... await fetch ...
if (playRunId !== runId) {  // stale
  set({ playMode: { ...get().playMode, isThinking: false } });
  get().clearPremove();
  return;
}
```
**Call `bumpPlayRunId()` in:** `startPlayGame`, `stopPlayGame`, `loadPgn`, `loadFen`, `undoPlayMovePair`, `resign`

---

### Reset Paths Call `clearPremove()` + `bumpPlayRunId()`

**Source:** `apps/web/src/store/chessStore.ts` lines 681, 768, 1265, 1279, 1309, 1322
**Apply to:** Each reset action
```typescript
loadPgn: (pgn) => {
  get().clearPremove();
  bumpPlayRunId();
  // ... existing logic
},
loadFen: (fen) => {
  get().clearPremove();
  bumpPlayRunId();
  // ... existing logic
},
resign: () => {
  get().clearPremove();
  bumpPlayRunId();
  // ... existing logic
},
undoPlayMovePair: () => {
  get().clearPremove();
  bumpPlayRunId();
  // ... existing logic
},
startPlayGame: async () => {
  bumpPlayRunId();
  get().newGame(); // which calls loadFen
  // ... 
},
stopPlayGame: () => {
  bumpPlayRunId();
  get().clearPremove();
  // ...
},
```

---

### Design Token Discipline (No Hardcoded Hex)

**Source:** `apps/web/test/tokens.no-hex.test.ts` (enforced)
**Apply to:** All new TSX/CSS
- Use `var(--premove-from)`, `var(--premove-to)`, `var(--premove-from-ring)`, `var(--premove-to-ring)` in CSS
- Use `bg-[var(--premove-from)]` in Tailwind if needed
- **Never** hardcode hex/rgba in TSX or CSS

---

### Square Highlight Class Pattern

**Source:** `apps/web/src/styles/layout.css` lines 634-665
**Apply to:** `.chess-square-premove-from`, `.chess-square-premove-to`
```css
.chess-square-premove-from {
  background-color: var(--premove-from);
  box-shadow: inset 0 0 0 2px var(--premove-from-ring);
  z-index: var(--z-highlight);
  transition: background-color var(--duration-fast) var(--ease-default);
}
.chess-square-premove-from .chess-piece { opacity: 0.5; }
```

---

### Square Memo Comparator Discipline

**Source:** `apps/web/src/components/ChessBoard.tsx` lines 244-266
**Apply to:** `Square` component comparator
- Must add `isPremoveFrom`, `isPremoveTo`, `ghostPiece?.type`, `ghostPiece?.color` to comparison
- Without this, ghost visuals won't clear when premove becomes null

---

### ARIA Live Region for Premove Status

**Source:** `apps/web/src/components/ChessBoard.tsx` lines 779-786
**Apply to:** `board-live-announcer` div — must read `premoveNotice` from store
```tsx
<div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="board-live-announcer">
  {selectionAnnouncement}
  {/* Also announce premove executed/cancelled from store premoveNotice */}
</div>
```
**Pattern:** `premoveNotice` kinds `executed`/`cancelled` render ONLY in live region (no banner)

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `packages/core/src/premove.ts` | utility | transform | No existing pseudo-legal geometry helper for non-turn color; chess.js `moves()` only generates for side to move. New pure function with geometry tables. |

---

## Metadata

**Analog search scope:** 
- `packages/core/src/*.ts` (position.ts, types/index.ts, index.ts)
- `packages/core/test/*.test.ts` (legal-targets.test.ts)
- `apps/web/src/store/chessStore.ts`
- `apps/web/src/components/ChessBoard.tsx`, `PlayPanel.tsx`
- `apps/web/src/styles/tokens.css`, `layout.css`
- `apps/web/test/store-annotations.test.ts`, `annotation-layer.test.tsx`, `annotations.test.tsx`, `OpeningExplorerPanel.test.tsx`, `EvalGraph.navigation.test.tsx`, `e2e/explorer.spec.ts`
- `test-baseline.json`

**Files scanned:** 18
**Pattern extraction date:** 2026-12-07