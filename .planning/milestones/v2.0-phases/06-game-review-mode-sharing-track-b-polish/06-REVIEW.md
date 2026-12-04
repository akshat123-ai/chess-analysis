---
phase: 06-game-review-mode-sharing-track-b-polish
reviewed: 2026-12-04T00:00:00Z
depth: standard
files_reviewed: 17
files_reviewed_list:
  - packages/core/src/share.ts
  - packages/core/src/classification/summary.ts
  - packages/core/src/classification/types.ts
  - packages/core/src/index.ts
  - packages/core/package.json
  - packages/core/test/share.test.ts
  - packages/core/test/classification/summary.test.ts
  - apps/web/src/store/chessStore.ts
  - apps/web/src/components/ReviewPanel.tsx
  - apps/web/src/components/CoachCard.tsx
  - apps/web/src/components/SummaryPanel.tsx
  - apps/web/src/components/MoveList.tsx
  - apps/web/src/app/page.tsx
  - apps/web/src/styles/layout.css
  - apps/web/package.json
  - apps/web/test/unit/reviewMode.test.tsx
  - apps/web/test/unit/summaryPanel.test.tsx
  - apps/web/test/e2e/phase6-review-mode.spec.ts
  - apps/web/test/e2e/phase6-sharing.spec.ts
  - tsconfig.base.json
findings:
  critical: 3
  warning: 6
  info: 4
  necessity: 0
  total: 13
status: issues_found
---

# Phase 06: Code Review Report

**Reviewed:** 2026-12-04T00:00:00Z
**Depth:** standard
**Files Reviewed:** 17
**Status:** issues_found

## Summary

Reviewed all 17 source files changed in Phase 06 (Game Review Mode + Sharing, Track B Polish). The implementation wires Review Mode across core share module, Zustand store, and React UI with Coach Card, navigation, auto-play, and share URLs using lazy `lz-string`. The bundle budget is preserved.

**Critical issues found:** 3 — all correctness bugs in core logic and data flow that break documented features.
**Warnings:** 6 — edge cases, silent failures, and maintainability risks.
**Info:** 4 — unused import, minor UX nits.

The three Critical issues are:
1. **Phase accuracy is fundamentally broken** — `classifyMove` doesn't populate `fenBefore` in its return value, so `calculatePhaseAccuracy` always sees `undefined` piece counts, defaulting to 32 pieces (starting position). Endgame phase is never detected.
2. **Share payload includes summary but `loadFromShareHash` drops it** — the receiver of a shared link gets game + ply + annotations but NO analysis summary (accuracy, Elo, phase accuracy, critical moments). Wastes URL budget and defeats the feature.
3. **`loadFromShareHash` clamps ply to hardcoded 100** — games > 100 plies (common at 50+ moves) land at ply 100 instead of the intended ply when loaded from a share link.

---

## Critical Issues

### CR-01: Phase Accuracy — `classifyMove` does not populate `fenBefore`, breaking phase detection

**File:** `packages/core/src/classification/classify.ts:166-180`
**Issue:** `classifyMove` returns a `MoveClassification` object (lines 166-180) that omits the `fenBefore` field. The return type is declared as `MoveClassification` (which has optional `fenBefore?: string` in types.ts:79), but the function never sets it. Meanwhile, `calculatePhaseAccuracy` (summary.ts:227) depends on `move.fenBefore` to call `countPieces(move.fenBefore)` and determine phase boundaries. Since `fenBefore` is always `undefined`, `countPieces` defaults to 32 pieces (summary.ts:181: `if (!fen) return 32`), causing the endgame condition `pieceCount <= 16` to never trigger. Phase accuracy always reports opening/middlegame only; endgame is always `null`.

This was introduced in Plan 02 when `fenBefore` was added to `MoveClassification` type (types.ts:79) but the classifier was not updated to populate it. The production pipeline in `apps/server/src/jobStore.ts:444-461` calls `classifyMove` and passes results to `summarizeGame`, so this affects all server analysis.

**Fix:**
```typescript
// packages/core/src/classification/classify.ts line 166-180
return {
  ply,
  color: input.color,
  playedUci: input.playedUci,
  class: moveClass,
  winPctBefore: Math.round(winPctBefore * 10) / 10,
  winPctAfter: Math.round(winPctAfter * 10) / 10,
  winPctLoss: Math.round(winPctLoss * 10) / 10,
  accuracy,
  cpLoss,
  flags,
  reliability,
  bestUci,
  fenBefore: input.fenBefore,  // ADD THIS LINE
  ...(input.provisional !== undefined ? { provisional: input.provisional } : {}),
};
```

---

### CR-02: `loadFromShareHash` drops `payload.summary` — shared links never restore analysis summary

**File:** `apps/web/src/store/chessStore.ts:598-607`
**Issue:** `buildShareUrl` (line 579) includes `summary: state.summary || undefined` in the payload. The degradation ladder in `share.ts` (stages 1-2) includes summary and strips it first when URL is too long. However, `loadFromShareHash` (lines 598-607) never reads or restores `payload.summary`:
```typescript
loadFromShareHash: async (hash: string) => {
  const { parseSharePayload } = await import('@chess/core');
  const payload = await parseSharePayload(hash);
  if (!payload) throw new Error('INVALID_HASH');
  get().loadPgn(payload.pgn);
  if (payload.ann) {
    set(s => ({ annotations: { ...s.annotations, annotationsByFen: payload.ann! } }));
  }
  setTimeout(() => get().goToPath(Array(Math.min(payload.ply, 100)).fill(0)), 0);
},
```
The receiver gets the game, ply, and annotations — but **no summary** (accuracy, ACPL, phase accuracy, performance Elo, critical moments, classifications). The SummaryPanel and ReviewPanel show empty analysis state. The summary field in the payload is dead weight that bloats the URL and triggers premature degradation without benefit.

**Fix:** Restore summary on load (and handle the async hydration race):
```typescript
loadFromShareHash: async (hash: string) => {
  const { parseSharePayload } = await import('@chess/core');
  const payload = await parseSharePayload(hash);
  if (!payload) throw new Error('INVALID_HASH');
  get().loadPgn(payload.pgn);
  if (payload.ann) {
    set(s => ({ annotations: { ...s.annotations, annotationsByFen: payload.ann! } }));
  }
  if (payload.summary) {
    // Restore summary; the async IndexedDB hydration in loadPgn will overwrite
    // classifications but we preserve the summary for immediate display
    set(s => ({ summary: payload.summary! }));
  }
  setTimeout(() => get().goToPath(Array(Math.min(payload.ply, 100)).fill(0)), 0);
},
```
Also consider stopping the async hydration from clearing the restored summary (see WR-03).

---

### CR-03: `loadFromShareHash` hardcodes ply clamp at 100 — long games land at wrong ply

**File:** `apps/web/src/store/chessStore.ts:606`
**Issue:** The navigation path is built as `Array(Math.min(payload.ply, 100)).fill(0)`. For a game with 120 plies shared at ply 120, this creates a path of length 100, navigating to ply 100 instead of 120. For games with < 100 plies but shared at an invalid ply > game length, the path exceeds the tree and `goToPath` silently fails (catch at line 782-784), landing at ply 0.

The magic number 100 should be the actual game length (tree depth). Since `loadPgn` has already run and set up the tree, we can get the max ply from the store state.

**Fix:** Replace the hardcoded 100 with the actual game ply count:
```typescript
loadFromShareHash: async (hash: string) => {
  const { parseSharePayload } = await import('@chess/core');
  const payload = await parseSharePayload(hash);
  if (!payload) throw new Error('INVALID_HASH');
  get().loadPgn(payload.pgn);
  if (payload.ann) {
    set(s => ({ annotations: { ...s.annotations, annotationsByFen: payload.ann! } }));
  }
  // Clamp to actual game length (mainline depth)
  const state = get();
  let maxPly = 0;
  let node = state.tree.root;
  while (node.children && node.children.length > 0) {
    node = node.children[0];
    maxPly++;
  }
  const targetPly = Math.min(payload.ply, maxPly);
  setTimeout(() => get().goToPath(Array(targetPly).fill(0)), 0);
},
```

---

## Warnings

### WR-01: Async IndexedDB hydration in `loadPgn` may overwrite `payload.ann` and reset `summary`

**File:** `apps/web/src/store/chessStore.ts:680-705`
**Issue:** After `loadPgn` synchronously sets state (including `annotations.annotationsByFen` from the PGN's embedded `[%cal]`/`[%csl]`), an async IIFE (lines 680-705) hydrates saved IndexedDB analysis/annotations. If the user has a cached record for this PGN, `loadAnnotations(record)` (line 687) and the analysis restore (lines 689-699) overwrite the share payload's `ann` and reset `summary: null`. This creates a race: the share payload's annotations and summary may be briefly visible, then clobbered by stale cached data.

**Fix:** Guard the hydration with a version/timestamp check, or skip hydration entirely when loading from a share hash (the share payload is the authoritative state). Alternatively, set a flag in the store during `loadFromShareHash` that the async hydration checks and skips.

---

### WR-02: `setTimeout` in `loadFromShareHash` has no cleanup — potential memory leak / stale navigation

**File:** `apps/web/src/store/chessStore.ts:606`
**Issue:** `setTimeout(() => get().goToPath(...), 0)` is not tracked or cleaned up. If the user navigates away or another `loadPgn` occurs before the timeout fires, the stale navigation executes against the new tree state. The timeout ID is not stored; no cleanup on unmount or subsequent loads.

**Fix:** Store the timeout ID in state and clear it in `loadPgn`/`reset`/`newGame`:
```typescript
// In store state:
loadFromShareHashTimeout: null,

// In loadFromShareHash:
const timeoutId = setTimeout(() => get().goToPath(Array(targetPly).fill(0)), 0);
set({ loadFromShareHashTimeout: timeoutId });

// In loadPgn (at start):
if (get().loadFromShareHashTimeout) {
  clearTimeout(get().loadFromShareHashTimeout);
  set({ loadFromShareHashTimeout: null });
}
```

---

### WR-03: `ReviewPanel` auto-play effect dependencies may cause double-interval on rapid state updates

**File:** `apps/web/src/components/ReviewPanel.tsx:78-92`
**Issue:** The `useEffect` for auto-play has dependencies `[reviewMode.autoPlay.active, reviewMode.autoPlay.speed, reviewMode.currentPly, totalPlies]`. When `currentPly` increments, the effect re-runs: cleanup clears the previous timeout, then a new timeout is set. This is correct *if* the state updates are synchronous. However, Zustand state updates are batched and the effect may see stale `reviewMode.currentPly` in the closure if multiple rapid updates occur. The `setTimeout` callback reads `reviewMode.currentPly` from the closure (stale) and compares to `totalPlies` (current). This can cause the interval to advance past the end or skip a ply.

**Fix:** Use a functional update or read current ply from `get()` inside the timeout:
```typescript
useEffect(() => {
  if (!reviewMode.autoPlay.active) return;
  const ms = speedMs[reviewMode.autoPlay.speed];
  const id = setTimeout(() => {
    const state = useChessStore.getState();
    if (state.reviewMode.currentPly < totalPlies) {
      const nextPly = state.reviewMode.currentPly + 1;
      state.setReviewMode({ ...state.reviewMode, currentPly: nextPly });
      state.goToPath(Array(nextPly).fill(0));
    } else {
      state.setReviewMode({ ...state.reviewMode, autoPlay: { ...state.reviewMode.autoPlay, active: false } });
    }
  }, ms);
  return () => clearTimeout(id);
}, [reviewMode.autoPlay.active, reviewMode.autoPlay.speed, totalPlies]);
```

---

### WR-04: MoveList keyboard handler reads `reviewMode` via `getState()` — bypasses React reactivity, but correct for event handler

**File:** `apps/web/src/components/MoveList.tsx:1061-1062`
**Issue:** The handler reads `const reviewMode = useChessStore.getState().reviewMode;` inside the keydown callback. This is actually correct for an event handler (reads fresh state each invocation), but the comment "Yield ArrowLeft/ArrowRight to ReviewPanel when Review Mode is active (D-13)" and the `reviewMode.active` check could race with the `reviewMode` slice if the store updates between the keydown and the handler. Low risk, but worth noting.

**Fix:** No fix needed; this is the correct pattern for reading store state in event callbacks. Consider adding a comment clarifying why `getState()` is used instead of a selector.

---

### WR-05: `share.ts` `parseSharePayload` catches all errors from dynamic import and returns null — masks real module failures

**File:** `packages/core/src/share.ts:30-36`
**Issue:** The `try/catch` around `import('lz-string')` catches all errors (including `ModuleNotFoundError`, syntax errors, etc.) and returns `null`. If `lz-string` fails to load for any reason (bundler issue, network error in dynamic import), parsing silently fails with no indication. This could hide deployment issues.

**Fix:** Narrow the catch or re-throw non-decompression errors:
```typescript
let decompress: (s: string) => string;
try {
  const mod = await import('lz-string');
  decompress = mod.decompressFromEncodedURIComponent;
} catch (e) {
  // Only suppress decompression failures, not module load failures
  if (e instanceof Error && e.name === 'ChunkLoadError') throw e;
  return null;
}
```

---

### WR-06: `summary.ts` imports unused `calculateMaterial` — dead import

**File:** `packages/core/src/classification/summary.ts:3`
**Issue:** `import { calculateMaterial } from '../material';` is imported but never used. The code uses a local `countPieces` function (lines 180-184) instead. This is a minor maintenance burden and clutters the import.

**Fix:** Remove the unused import.

---

## Info

### IN-01: Toast "Undo" label in `ReviewPanel` and `SummaryPanel` is misleading — doesn't undo clipboard copy

**File:** `apps/web/src/components/ReviewPanel.tsx:211-218`, `apps/web/src/components/SummaryPanel.tsx:538-545`
**Issue:** When "Link copied" toast appears, an "Undo" button is shown. Clicking it only dismisses the toast; it does not clear the clipboard or revert the copy. The label suggests it undoes the action, which it doesn't.

**Suggestion:** Change "Undo" to "Dismiss" or remove the button for the success toast (keep only for error toasts).

---

### IN-02: `ReviewPanel` `criticalIndex` computation returns 0 when no critical moments exist — guarded by render condition

**File:** `apps/web/src/components/ReviewPanel.tsx:68-75`
**Issue:** `criticalIndex` uses `Math.max(0, idx)` where `idx` starts at -1. If `criticalPlies` is empty, it returns 0. The component correctly guards rendering with `{criticalPlies.length > 0 && ...}` (line 287), so the bogus index is never displayed. No bug, but the computation is slightly misleading.

**Suggestion:** Return `-1` or `null` when empty, or keep as-is since it's guarded.

---

### IN-03: `ReviewPanel` auto-play speed map uses magic numbers — consider constants

**File:** `apps/web/src/components/ReviewPanel.tsx:78`
**Issue:** `const speedMs = { 1: 2000, 1.5: 1333, 2: 1000 };` uses magic numbers. Not a bug, but a maintainability nit.

**Suggestion:** Extract to a shared constant or config.

---

### IN-04: `buildShareUrlWithDegradation` SSR prefix logic — empty string on server, correct for relative URLs

**File:** `packages/core/src/share.ts:70-72`
**Issue:** `const prefix = typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '';` correctly produces relative URL `#s=...` on SSR. No issue, but worth documenting the intent (URL is relative, client resolves origin). Works because the hash is handled client-side.

---

_Reviewed: 2026-12-04T00:00:00Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_