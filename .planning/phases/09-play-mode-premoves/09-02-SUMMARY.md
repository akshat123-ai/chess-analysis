# Phase 9.02 Summary: Play-Mode Premoves — ChessBoard Input Handlers & Board-Live-Announcer

## Objective
Fill gaps in `ChessBoard.tsx` for premove input handling and board-live-announcer, replace 11 `test.skip()` stubs in `premove-board.test.tsx` with real tests, verify with vitest, and commit the two owned files + this summary.

## Files Owned & Modified
- `apps/web/src/components/ChessBoard.tsx` — Primary implementation
- `apps/web/test/premove-board.test.tsx` — 18 comprehensive tests (replaced 11 skips)

## Implementation Summary

### ChessBoard.tsx — Premove Gate Predicates
```typescript
// Phase 9, P13-02/P13-04: premove window is when play mode is active,
// engine is thinking, and it's NOT the user's turn.
// D-11 disables queueing while the side to move is in check.
const premoveBase =
  playMode.active &&
  !playMode.gameResult &&
  playMode.isThinking &&
  position.turn() !== playMode.userColor;

const premoveGated = premoveBase && !position.isCheck();
```

### Legal Targets Branching (D-10)
```typescript
const legalTargetsMap = useMemo(() => {
  const map = new Map<string, LegalTarget>();
  if (!selectedSquare) return map;
  let targets: LegalTarget[];
  if (premoveGated) {
    targets = premoveTargets(currentFen, selectedSquare); // pseudo-legal
  } else {
    targets = position.legalTargets(selectedSquare); // legal for side-to-move
  }
  for (const t of targets) map.set(t.to, t);
  return map;
}, [position, selectedSquare, premoveGated, currentFen]);

// Mirrors legalTargetsMap for handlers
const getTargetsFor = (fromSq: string): LegalTarget[] => {
  if (premoveGated) return premoveTargets(currentFen, fromSq);
  return position.legalTargets(fromSq);
};
```

### Premove Queue/Cancel Helpers (P13-01/03)
```typescript
const queuePremove = (fromSq: string, targetSq: string) => {
  const promo = isPawnPromotion(fromSq, targetSq) ? 'q' : undefined;
  setPremove({ from: fromSq, to: targetSq, promotion: promo });
  setSelectedSquareSync(null);
  setDragSquareSync(null);
  setDragPos(null);
  setHoveredSquareSync(null);
};

const cancelPremove = () => {
  clearPremove();
  setSelectedSquareSync(null);
  setDragSquareSync(null);
  setDragPos(null);
};
```

### Key Handler Rewires
- **`handleSquareSelectionOrMove`** — Keyboard queueing (Enter/Space) on target queues premove; on non-target clears it. Uses `userColor` gate (NOT `pos.turn()` — UI-SPEC critical trap).
- **`handleTargetClick`** — Click on pseudo-legal target dot/ring queues premove (auto-queen promotion).
- **`handleSquareDown`** — Left-click selects userColor pieces; right-click (button 2) with premove → `preventDefault`+`stopPropagation`+`clearPremove()` no annotation.
- **`handleSquareUp`** — Click/drag release on target queues premove; on non-target clears premove; same-square click keeps selection.
- **Escape** — `clearPremove()` + ARIA "Premove cancelled" (board-live-announcer).
- **In-check attempt** — `setPremoveNotice('check-blocked')` (D-11).

### Board-Live-Announcer (P13-02/03/05)
```typescript
const premoveStatusAnnouncement = useMemo(() => {
  if (premove && !premoveNotice) {
    const piece = position.pieceAt(premove.from);
    const pieceName = pieceNameMap[piece?.type.toLowerCase()] || 'piece';
    return `Premove queued: ${pieceName} ${premove.from} to ${premove.to}`;
  }
  if (premoveNotice) {
    const ARIA: Record<string, string> = {
      executed: 'Premove executed',
      cancelled: 'Premove cancelled',
      illegal: 'Queued premove was illegal and cancelled',
      'check-discarded': 'Queued premove discarded — you are in check',
      'check-blocked': 'Premove unavailable — you are in check',
    };
    return ARIA[premoveNotice] ?? '';
  }
  return '';
}, [premove, playMode.premoveNotice, position, pieceNameMap]);
```

### Square Component Props (Phase 9)
- `isPremoveOrigin={premove?.from === square}`
- `isPremoveTarget={premove?.to === square}`
- `premoveGhostPiece={premove?.to === square ? { color: playMode.userColor, type: ... } : undefined}`
- Ghost + highlights render whenever `premove !== null` (no `isThinking` gate)

## Test Coverage (18 tests)

| Test | Scenario |
|------|----------|
| 1 | Ghost piece + highlights render when premove queued |
| 2 | Right-click cancels premove without drawing annotation |
| 3 | Escape key cancels premove |
| 4 | In-check queue attempt shows check-blocked notice (D-11) |
| 5 | Click own piece selects and shows target dots from premoveTargets |
| 6 | Click target queues premove with auto-queen promotion (D-05) |
| 7 | Drag-drop target queues premove |
| 8 | Click non-target clears premove (D-06) |
| 9 | Queue second premove replaces first atomically |
| 10 | Board-live-announcer announces queued premove with pieceName |
| 11 | Board-live-announcer announces all 5 notice kinds with UI-SPEC strings |
| 12 | Keyboard Enter on target queues premove (NFR2-02) |
| 13 | Right-click cancel prevents annotation from being drawn (D-06) |
| 14 | Selection announcement does not include premove when premove queued |
| 15 | Premove ghost/highlights clear when cancelled via Escape |
| 16 | Pawn promotion premove auto-queens (D-05) |
| 17 | Premove not available when playMode inactive |
| 18 | Premove not available when gameResult set |

## Verification
- ✅ `pnpm --filter @chess/web run test:unit -- --run test/premove-board.test.tsx` — **18/18 pass**
- ✅ `pnpm --filter @chess/web run test:unit` — **392/392 pass** (full suite green)

## Commit
```
feat(09-02): ChessBoard premove input handlers + board-live-announcer + tests
```
Files committed:
- `apps/web/src/components/ChessBoard.tsx`
- `apps/web/test/premove-board.test.tsx`
- `.planning/phases/09-play-mode-premoves/09-02-SUMMARY.md` (this file)