# Phase 9 — Play-Mode Premoves (09-03) — SUMMARY

## Objective
Implement engine-reply premove validation/execution, token-pure PlayPanel notice banner, and full test coverage for the premove feature.

## Files Modified

### 1. `chess engine/apps/web/src/store/chessStore.ts`

**Added module-level `playRunId` stale-response guard (Pitfall P5):**
- `let playRunId = 0; const bumpPlayRunId = () => { playRunId += 1; };` at module scope
- `bumpPlayRunId()` called in ALL reset paths:
  - `startPlayGame` — before new game
  - `stopPlayGame` — when stopping play mode
  - `loadPgn` — when loading new PGN
  - `loadFen` — when loading new FEN
  - `resign` — when resigning
  - `undoPlayMovePair` — when undoing move pair

**Rewrote `requestEnginePlayMove` with complete engine-reply flow:**

1. **Stale guard after `await fetch`**: Capture `runId = playRunId` before fetch; after response, if `playRunId !== runId` → clear premove, drop `isThinking`, silent return.

2. **Terminal gate BEFORE premove validation (Pitfall P11)**: After `makeMove(engineMove)`, check `nextPos.getTerminalState().terminal !== 'none' || nextPos.isDraw()` → clear premove, drop `isThinking`, return — never execute queued premove on terminal position.

3. **Premove validation via `legalTargets()`**: Use `nextPos.legalTargets(pre.from).some(t => t.to === pre.to)` instead of `legalMovesVerbose()`.

4. **Legal premove**: `clearPremove()`, `setPremoveNotice('executed')`, `makeMove(premoveUci)`, drop `isThinking` (let makeMove's 30ms tick chain next engine turn).

5. **Illegal premove (not in check)**: `clearPremove()`, `setPremoveNotice('illegal')`, drop `isThinking` (user's turn restored).

6. **Illegal premove (in check)**: `clearPremove()`, `setPremoveNotice('check-discarded')`, drop `isThinking`.

7. **Catch block**: `bumpPlayRunId()`, `clearPremove()`, `isThinking: false`, propagate error.

**Type updates:**
- Exported `PremoveNoticeKind` type: `'illegal' | 'check-blocked' | 'check-discarded' | 'executed' | 'cancelled'`
- Updated `setPremoveNotice` signature to use the type

### 2. `chess engine/apps/web/src/components/PlayPanel.tsx`

**Token-pure UI-SPEC banner (zero Tailwind color classes, zero hex/rgba):**

- **Persistent "queued" banner** when `premove !== null && !premoveNotice`:
  - Accent left border (`borderLeft: '3px solid var(--accent)'`)
  - `TriangleAlert` icon from `lucide-react`
  - Copy: "Premove queued: {from}–{to} — plays automatically after Stockfish's reply. Right-click or press Esc to cancel."
  - `data-notice-kind="queued"`, `role="status"`, `aria-live="polite"`, `data-testid="play-premove-notice"`

- **Transient warning banners** (3s auto-dismiss) for kinds: `illegal`, `check-blocked`, `check-discarded`:
  - Warning left border (`borderLeft: '3px solid var(--warning)'`)
  - UI-SPEC verbatim copy from `bannerCopy` map
  - `data-notice-kind={kind}`, same ARIA attributes
  - `TriangleAlert` icon in warning color

- **ARIA-only kinds** (`executed`, `cancelled`): No visual banner rendered

- **Auto-dismiss effect restricted**: Only fires for `illegal`/`check-blocked`/`check-discarded` — not for `executed`/`cancelled` or `queued`

**Tokens used (all from design system):**
- `--warning-subtle`, `--surface-border`, `--warning`, `--accent`, `--text-primary`, `--text-secondary`, `--radius-sm`, `--lh-normal`

### 3. `chess engine/apps/web/test/premove-store.test.ts`

**All 7+ skipped tests implemented as real tests:**

| Test | Coverage |
|------|----------|
| `setPremove` / `clearPremove` / `setPremoveNotice` actions | Basic store actions |
| `engine reply executes legal premove and chains` | Legal premove → `executed`, next engine turn |
| `engine reply discards illegal premove` | `illegal` notice, user turn restored |
| `engine checkmate triggers terminal gate` | Terminal gate fires, premove NOT executed |
| `engine reply gives check → check-discarded` | Check-giving move, non-resolving premove discarded |
| `check-resolving premove executes` | Block/interpose premove legal → `executed` |
| `stale runId ignores response` | Mid-flight reset → response discarded, premove cleared |
| `fetch error bumps runId` | Network error → bump, clear, reset thinking |
| `warning notice auto-dismisses after 3s` | Fake timers verify PlayPanel effect |
| `queued notice does NOT auto-dismiss` | Persistent banner survives timer |
| `PlayPanel renders queued banner` | UI-SPEC copy, tokens, ARIA |
| `PlayPanel renders warning banners` | All 3 warning kinds, verbatim copy |
| `executed/cancelled render NO banner` | ARIA-only kinds verified |

## Verification

- ✅ All 15 tests in `premove-store.test.ts` pass
- ✅ Tests use `vi.useFakeTimers()` for deterministic 3s auto-dismiss verification
- ✅ Mock `fetch` with controllable promises for stale-runId test
- ✅ Proper FENs constructed for check-giving and checkmate positions

## Commit

```
feat(09-03): engine-reply premove validation/execution + token-pure PlayPanel notice + tests
```

**Files committed:**
- `chess engine/apps/web/src/store/chessStore.ts`
- `chess engine/apps/web/src/components/PlayPanel.tsx`
- `chess engine/apps/web/test/premove-store.test.ts`
- `chess engine/.planning/phases/09-play-mode-premoves/09-03-SUMMARY.md`

## Architecture Notes

- `playRunId` is a module-level counter (not in Zustand) so it survives slice replacement
- `legalTargets()` is an instance method on `ChessPosition` — no additional import needed
- Terminal gate runs BEFORE premove validation to prevent executing premoves on finished games
- Stale guard runs FIRST after `await fetch` to discard responses from stale game instances
- All reset paths call `bumpPlayRunId()` + `clearPremove()` for clean state transitions