# Phase 10: Theme Parity, Accessibility & Performance - Pattern Map

**Mapped:** 2026-12-08
**Files analyzed:** 17 (11 modify + 3 new + 3 extend)
**Analogs found:** 17 / 17 (all files have exact or role-matched analogs in the codebase)

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `apps/web/src/components/CoachCard.tsx` | component | CRUD/render | `apps/web/src/components/ReviewPanel.tsx` | role-match (token-pure component) |
| `apps/web/src/components/EvalGraph.tsx` | component | CRUD + event-driven | Self (in-place fixes); `apps/web/src/components/ChessBoard.tsx` (keyboard nav + live announcer); `apps/web/src/components/EngineControls.tsx` (radiogroup pattern) | exact (self) + partial from ChessBoard/EngineControls |
| `apps/web/src/components/EngineControls.tsx` | component | CRUD + request-response | Self (radiogroup pattern already correct); `apps/web/src/styles/layout.css` `.btn-primary` (token primary idiom) | exact (self) |
| `apps/web/src/components/PlayPanel.tsx` | component | CRUD + request-response | Self (premove banner token-pure); `apps/web/src/styles/layout.css` `.btn-primary` (token primary for Start/Analyze buttons) | exact (self) |
| `apps/web/src/components/OpeningExplorerPanel.tsx` | component | CRUD + event-driven | `apps/web/src/components/EngineControls.tsx` (radiogroup with `role="radio"` + `aria-checked`) | role-match |
| `apps/web/src/components/ChessBoard.tsx` | component | CRUD + event-driven | Self (board-live-announcer, premove highlights, keyboard Escape cancel) | exact (self) |
| `apps/web/src/styles/tokens.css` | config | static | Self (dark block :root + light block `[data-theme="light"]` + prefers-color-scheme mirror) | exact (self) |
| `apps/web/src/styles/layout.css` | config | static | Self (v3.0 premove blocks `.chess-square-premove-*`, `.chess-premove-ghost`); `.btn-primary` token variant | exact (self) |
| `apps/web/src/app/page.tsx` | route/controller | request-response | Self (Profiler wrappers, theme toggle, localStorage `data-theme` wiring) | exact (self) |
| `apps/web/src/store/chessStore.ts` | store/service | CRUD + event-driven | Self (`setTheme` → `data-theme` + localStorage, `requestEnginePlayMove` engine-move path, terminal `gameResult` path, `board-live-announcer` wiring) | exact (self) |
| `apps/web/src/hooks/useGraphViewport.ts` | hook | event-driven | Self (ref-driven transform, NFR1-03 proof — verification only) | exact (self) |
| `apps/web/test/tokens-contrast.test.ts` (NEW) | test | transform | `apps/web/test/tokens.no-hex.test.ts` (parse CSS + assert pattern) | role-match |
| `apps/web/test/announcer-queue.test.ts` (NEW) | test | CRUD/unit | `apps/web/test/premove-board.test.tsx` (board-live-announcer test pattern lines 549–617) | role-match |
| `apps/web/test/accessibility.spec.ts` (EXTEND) | test | E2E | Self (AXE_RESULT scan pattern, `assertFocusIndicator`, viewport matrix) | exact (self) |
| `apps/web/test/tokens.no-hex.test.ts` (EXTEND) | test | static | Self (grep gate pattern — extend file list to D-04 10-file set) | exact (self) |
| `apps/web/test/board.spec.ts` (EXTEND) | test | E2E perf | Self (in-page paint p95 + PerformanceObserver longtask + `__reactProfilerCommits` render counters) | exact (self) |
| `apps/web/test/bundle-budget.test.ts` (VERIFY) | test | E2E static | Self (610,092 B hard gate, Next.js manifest check) | exact (self) |

---

## Pattern Assignments

### `apps/web/src/components/CoachCard.tsx` (component, CRUD/render)

**Analog:** `apps/web/src/components/ReviewPanel.tsx` — token-pure component using `var(--class-*)` and `var(--text-*)` only

**Imports pattern** (CoachCard lines 1–4):
```tsx
'use client';
import React from 'react';
import { getCoachAdvice, CLASS_SYMBOLS, MoveClassification, ChessPosition, AnalysisVariation } from '@chess/core';
```

**R-C1 Defect — getClassColor with Tailwind palette + dark: variants** (lines 16–38):
```tsx
const getClassColor = (classification: MoveClassification): string => {
  switch (classification.class) {
    case 'Brilliant':
    case 'Great':
      return 'text-emerald-600 dark:text-emerald-400';  // ← REPLACE
    case 'Best':
      return 'text-sky-600 dark:text-sky-400';           // ← REPLACE
    case 'Excellent':
      return 'text-blue-600 dark:text-blue-400';         // ← REPLACE
    case 'Good':
      return 'text-violet-600 dark:text-violet-400';     // ← REPLACE
    case 'Inaccuracy':
      return 'text-amber-600 dark:text-amber-400';       // ← REPLACE
    case 'Mistake':
      return 'text-orange-600 dark:text-orange-400';     // ← REPLACE
    case 'Blunder':
      return 'text-red-600 dark:text-red-400';           // ← REPLACE
    case 'Missed Win':
      return 'text-rose-600 dark:text-rose-500';         // ← REPLACE
    default:
      return 'text-[var(--text-secondary)]';
  }
};
```

**Fix pattern** — Replace each branch with `text-[var(--class-<key>)]` (same one-color-per-class rule as EvalGraph markers):
```tsx
const getClassColor = (classification: MoveClassification): string => {
  switch (classification.class) {
    case 'Brilliant':
    case 'Great':
      return 'text-[var(--class-brilliant)]';
    case 'Best':
      return 'text-[var(--class-best)]';
    case 'Excellent':
      return 'text-[var(--class-excellent)]';
    case 'Good':
      return 'text-[var(--class-good)]';
    case 'Inaccuracy':
      return 'text-[var(--class-inaccuracy)]';
    case 'Mistake':
      return 'text-[var(--class-mistake)]';
    case 'Blunder':
      return 'text-[var(--class-blunder)]';
    case 'Missed Win':
      return 'text-[var(--class-missed-win)]';
    default:
      return 'text-[var(--text-secondary)]';
  }
};
```

**Usage in badge** (line 82): Already uses the function output via `${classColor}` — no change needed beyond the function fix.

---

### `apps/web/src/components/EvalGraph.tsx` (component, CRUD + event-driven)

**Analog:** Self (in-place fixes); focus-ring token pattern from `apps/web/src/styles/globals.css` `:focus-visible` + `.review-panel:focus-visible` in `layout.css`

#### R-C3: Graph card focus ring (line 723)
**Current (defect):**
```tsx
className="eval-graph-card relative w-full h-[120px] min-h-[120px] max-h-[120px] bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg p-2 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm select-none flex flex-col justify-between box-border"
```
**Fix:** Replace `focus:ring-blue-500` with token ring idiom (match zoom-cluster buttons line 149):
```tsx
// Option A (match zoom cluster pattern at L149):
className="... outline-none focus-visible:[box-shadow:var(--focus-ring)] ..."
// Option B (match .btn-primary focus):
className="... outline-none focus:ring-[var(--accent)] ..."
```

#### R-C5: SVG point focus ring (lines 900–902, 940–942) — `--focus-ring` is a box-shadow value list, invalid in `stroke`/`filter`
**Current (defect, two locations):**
```tsx
// Line 900–902 (cursor focus ring)
<circle
  cx={cx} cy={cy} r={10}
  fill="none"
  stroke="var(--focus-ring)"
  strokeWidth={2}
  filter="drop-shadow(0 0 2px var(--focus-ring))"
/>

// Line 940–942 (keyboard-navigated point focus ring)
<circle
  cx={getX(idx)} cy={...} r={10}
  fill="none"
  stroke="var(--focus-ring)"
  strokeWidth={2}
  filter="drop-shadow(0 0 2px var(--focus-ring))"
/>
```
**Fix:** Use `var(--accent)` directly (color token, valid in SVG paint context):
```tsx
stroke="var(--accent)"
filter="drop-shadow(0 0 2px var(--accent))"
```

#### Marker fill — already token-pure (lines 853–856):
```tsx
const markerFill = classification?.class === 'Inaccuracy'
  ? 'var(--class-inaccuracy)'
  : classification?.class === 'Mistake'
    ? 'var(--class-mistake)'
    : classification?.class === 'Blunder'
      ? 'var(--class-blunder)'
      : 'var(--class-missed-win)';
```
**Pattern note:** "One color per class" — same `--class-*` token drives graph marker, tooltip badge, and CoachCard badge (UI-SPEC §Color).

---

### `apps/web/src/components/EngineControls.tsx` (component, CRUD + request-response)

**Analog:** Self — radiogroup pattern already correct (lines 113–144)

#### R-A1: Radiogroup pattern (already correct, serves as analog for OpeningExplorerPanel)
```tsx
// Line 113: role="radiogroup"
<div data-testid="engine-source-toggle" role="radiogroup" aria-label="Engine analysis source" ...>

// Lines 117–130: role="radio" + aria-checked
<button role="radio" aria-checked={storeEngineSource === 'server'} aria-label="Server Native Engine" ...>

// Lines 131–144: role="radio" + aria-checked
<button role="radio" aria-checked={storeEngineSource === 'wasm'} aria-label="Browser WASM Engine" ...>

// Lines 198–204: multipv radiogroup
<div role="radiogroup" aria-label="Number of principal variations">
  <button role="radio" aria-checked={storeMultipv === n} ...>
```

#### R-C6: Fallback button `bg-amber-600` → token primary (line 166)
**Current (defect):**
```tsx
className="bg-amber-600 hover:bg-amber-500 text-white font-bold px-3 py-1 rounded transition text-xs disabled:opacity-50"
```
**Fix:** Apply `.btn-primary` token idiom (from `layout.css` lines 959–987):
```tsx
className="btn-primary px-3 py-1 text-xs disabled:opacity-50"
// OR inline equivalent:
className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-bold px-3 py-1 rounded transition text-xs disabled:opacity-50 focus:ring-[var(--accent)] outline-none"
```

---

### `apps/web/src/components/PlayPanel.tsx` (component, CRUD + request-response)

**Analog:** Self — premove banner already token-pure (uses `--warning-subtle`, `--text-primary`, `--surface-border`); `.btn-primary` pattern from `layout.css`

#### R-C4: Palette utility fixes (four locations)
| Line | Current (defect) | Fix |
|------|------------------|-----|
| 146 | `focus:ring-2 focus:ring-blue-500` (color select) | `focus:ring-2 focus:ring-[var(--accent)]` |
| 172 | `accent-blue-600` (strength range slider) | `accent-[var(--accent)]` |
| 196 | `focus:ring-2 focus:ring-blue-500` (movetime input) | `focus:ring-2 focus:ring-[var(--accent)]` |
| 254 | `bg-indigo-600 hover:bg-indigo-700 text-white ... focus:ring-indigo-500` (Analyze button) | Apply `.btn-primary` idiom: `className="btn-primary w-full py-1.5 px-3 text-xs"` |

**Note:** Line 209 Start button already uses `className="btn-primary w-full py-1.5 px-3 text-xs"` — correct, no change.

#### Premove banner — token-pure (no change, verification only, lines 93–124):
```tsx
className="flex items-start gap-2 p-2 rounded-[var(--radius-sm)] bg-[var(--warning-subtle)] border border-[var(--surface-border)]"
<span className="font-semibold text-[var(--text-primary)]">Premove queued: ...</span>
```

---

### `apps/web/src/components/OpeningExplorerPanel.tsx` (component, CRUD + event-driven)

**Analog:** `apps/web/src/components/EngineControls.tsx` (radiogroup with `role="radio"` + `aria-checked`)

#### R-A1: Database selector — change from plain `<button>`s to `role="radio"` (lines 195–206)
**Current (defect — missing `role="radio"`, `aria-checked`):**
```tsx
<div className="flex gap-1 mb-3" role="radiogroup" aria-label="Database">
  {(['masters', 'lichess'] as const).map(d => (
    <button
      key={d}
      onClick={() => setDb(d)}
      className={`px-2 py-1 text-xs rounded-md transition ${
        db === d ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
      }`}
    >
      {d === 'masters' ? 'Masters' : 'Lichess Online'}
    </button>
  ))}
</div>
```
**Fix:** Add `role="radio"` and `aria-checked` (matching EngineControls pattern):
```tsx
<div className="flex gap-1 mb-3" role="radiogroup" aria-label="Database">
  {(['masters', 'lichess'] as const).map(d => (
    <button
      key={d}
      role="radio"
      aria-checked={db === d}
      onClick={() => setDb(d)}
      className={`px-2 py-1 text-xs rounded-md transition ${
        db === d ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
      }`}
    >
      {d === 'masters' ? 'Masters' : 'Lichess Online'}
    </button>
  ))}
</div>
```

#### Speed filter pills — add `aria-pressed` (lines 210–222):
```tsx
<div className="flex flex-wrap gap-1 mb-3" role="group" aria-label="Speed filter">
  {(['bullet', 'blitz', 'rapid', 'classical'] as const).map(s => (
    <button
      key={s}
      role="button"
      aria-pressed={speeds.includes(s)}
      onClick={() => setSpeeds(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s])}
      className={`px-2 py-1 text-xs rounded-md transition ${
        speeds.includes(s) ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
      }`}
    >
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </button>
  ))}
</div>
```

---

### `apps/web/src/components/ChessBoard.tsx` (component, CRUD + event-driven)

**Analog:** Self — board-live-announcer mount (lines 1006–1013), premove highlights (lines 180–181, 230–237), keyboard Escape cancel (lines 882–885)

#### board-live-announcer mount (lines 1006–1013) — extend to central announcer:
```tsx
{/* Screen reader live announcement region — Phase 9 */}
<div
  aria-live="polite"
  aria-atomic="true"
  className="sr-only"
  data-testid="board-live-announcer"
>
  {[premoveStatusAnnouncement, selectionAnnouncement].filter(Boolean).join(' ')}
</div>
```

#### Premove highlights — token-driven (lines 668–696 in `layout.css`):
```css
.chess-square-premove-from {
  background-color: var(--premove-from);
  box-shadow: inset 0 0 0 2px var(--premove-from-ring);
}
.chess-square-premove-to {
  background-color: var(--premove-to);
  box-shadow: inset 0 0 0 2px var(--premove-to-ring);
}
.chess-premove-ghost {
  opacity: var(--premove-ghost-opacity);
}
```

#### Keyboard Escape cancel (lines 882–885):
```tsx
if (e.key === 'Escape') {
  if (playMode.premove !== null) {
    cancelPremove();  // board-live-announcer announces "Premove cancelled"
    e.preventDefault();
    return;
  }
}
```

---

### `apps/web/src/styles/tokens.css` (config, static)

**Analog:** Self — dual-theme structure

#### Dark block (:root) — `--class-*` + `--focus-ring` + `--premove-*` (lines 93–152):
```css
:root {
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
  --accent-active: #1e40af;
  --accent-subtle: rgba(37, 99, 235, 0.15);
  --accent-text: #ffffff;
  --accent-fg: #ffffff;

  --focus-ring: 0 0 0 2px var(--surface-0), 0 0 0 4px var(--accent);

  --class-brilliant:  #10b981;
  --class-great:      #10b981;
  --class-best:       #0ea5e9;
  --class-excellent:  #3b82f6;
  --class-good:       #8b5cf6;
  --class-inaccuracy: #f59e0b;
  --class-mistake:    #f97316;
  --class-blunder:    #ef4444;
  --class-missed-win: #e11d48;
  --class-forced:     #a855f7;
  --class-book:       #a16207;

  --premove-ghost-opacity: 0.45;
  --premove-from: rgba(139, 92, 246, 0.45);
  --premove-to: rgba(139, 92, 246, 0.60);
  --premove-from-ring: rgba(167, 139, 250, 0.9);
  --premove-to-ring: #a78bfa;

  /* OQ-3: Unused — delete */
  --premove-origin-highlight: rgba(59, 130, 246, 0.35);
  --premove-notice-bg: rgba(59, 130, 246, 0.15);
  --premove-notice-border: rgba(59, 130, 246, 0.4);
  --premove-notice-text: #93c5fd;
}
```

#### Light block `[data-theme="light"]` — R-C2 fix 4 values (lines 156–214):
```css
[data-theme="light"] {
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
  --accent-active: #1e40af;
  --accent-subtle: rgba(37, 99, 235, 0.1);
  --accent-text: #ffffff;
  --accent-fg: #ffffff;

  --focus-ring: 0 0 0 2px #ffffff, 0 0 0 4px var(--accent);

  /* R-C2: Darken these 4 to pass 4.5:1 as 12–14px badge text on #fff */
  --class-brilliant:  #047857;  /* was #059669 (3.77:1) → matches light --success-hover */
  --class-great:      #047857;  /* was #059669 (3.77:1) */
  --class-best:       #0e7490;  /* was #0284c7 (4.10:1) */
  --class-excellent:  #2563eb;  /* OK (5.36:1) */
  --class-good:       #7c3aed;  /* OK (5.17:1) */
  --class-inaccuracy: #b45309;  /* was #d97706 (3.18:1) → matches light --warning-hover */
  --class-mistake:    #c2410c;  /* was #ea580c (3.56:1) */
  --class-blunder:    #dc2626;  /* OK (4.70:1) */
  --class-missed-win: #be123c;  /* OK (5.67:1) */
  --class-forced:     #9333ea;  /* OK */
  --class-book:       #854d0e;  /* OK */

  --premove-from: rgba(124, 58, 237, 0.40);
  --premove-to: rgba(109, 40, 217, 0.50);
  --premove-from-ring: #7c3aed;
  --premove-to-ring: #6d28d9;
}
```

#### Mirror `@media (prefers-color-scheme: light)` — apply same 4 value changes (lines 230–281)

---

### `apps/web/src/styles/layout.css` (config, static)

**Analog:** Self — v3.0 premove blocks + `.btn-primary` variant

#### .btn-primary token variant (lines 959–987) — used by R-C4/R-C6 fixes:
```css
.btn-primary,
button[data-variant="primary"] {
  background-color: var(--accent);
  color: var(--accent-fg, #ffffff);
  font-weight: 600;
  border-radius: var(--radius-md);
  padding: var(--space-2) var(--space-4);
  border: 1px solid transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  transition: background-color var(--duration-fast), transform var(--duration-fast);
}
.btn-primary:hover { background-color: var(--accent-hover); }
.btn-primary:active { background-color: var(--accent-active); transform: scale(0.98); }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
```

#### v3.0 Premove blocks (lines 668–696) — verification only:
```css
.chess-square-premove-from { background-color: var(--premove-from); box-shadow: inset 0 0 0 2px var(--premove-from-ring); ... }
.chess-square-premove-to { background-color: var(--premove-to); box-shadow: inset 0 0 0 2px var(--premove-to-ring); ... }
.chess-square-premove-origin { /* legacy — uses --premove-from, not --premove-origin-highlight */ }
.chess-premove-ghost { opacity: var(--premove-ghost-opacity); ... }
```

#### .review-panel:focus-visible (line 1367) — token ring pattern:
```css
.review-panel:focus-visible {
  @apply outline-none;
}
```

---

### `apps/web/src/app/page.tsx` (route/controller, request-response)

**Analog:** Self — Profiler pattern + theme toggle + localStorage wiring

#### onProfilerRender callback (lines 61–82) — used by D-08/D-11 perf assertions:
```tsx
const onProfilerRender: ProfilerOnRenderCallback = (
  id, phase, actualDuration, baseDuration, startTime, commitTime
) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    if (!window.__reactProfilerCommits) {
      window.__reactProfilerCommits = [];
    }
    window.__reactProfilerCommits.push({ id, phase, actualDuration, baseDuration, startTime, commitTime });
  }
};
```

#### Theme toggle button (lines 394–402) — D-01 test flow clicks this:
```tsx
<button
  data-testid="theme-toggle-btn"
  tabIndex={-1}
  onClick={toggleTheme}
  aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
  className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition"
>
  {theme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
</button>
```

#### Profiler wrappers around key components (e.g., EvalGraph lines 646–652):
```tsx
<Profiler id="EvalGraph" onRender={onProfilerRender}>
  <EvalGraph ... />
</Profiler>
```

#### Mount point for central announcer (NEW — D-12/D-13): Add after `<html>` or inside `<body>`:
```tsx
{/* Central polite announcer — D-12 */}
<div
  data-testid="central-live-announcer"
  aria-live="polite"
  aria-atomic="true"
  className="sr-only"
/>

{/* Game-result assertive region — D-13 */}
<div
  data-testid="game-result-announcer"
  role="alert"
  aria-live="assertive"
  aria-atomic="true"
  className="sr-only"
/>
```

---

### `apps/web/src/store/chessStore.ts` (store/service, CRUD + event-driven)

**Analog:** Self — `setTheme`, `requestEnginePlayMove`, terminal `gameResult` path

#### setTheme — writes `data-theme` to `<html>` + localStorage (lines 1696–1711):
```tsx
setTheme: (theme: 'dark' | 'light') => {
  try { localStorage.setItem('chess-theme', theme); } catch (e) { void e; }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
  set({ theme });
},
toggleTheme: () => {
  const next = get().theme === 'dark' ? 'light' : 'dark';
  get().setTheme(next);
},
```

#### initPreferences — reads localStorage + system preference (lines 1659–1693):
```tsx
initPreferences: () => {
  if (typeof window === 'undefined') return;
  try {
    const savedTheme = localStorage.getItem('chess-theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      get().setTheme(savedTheme);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      get().setTheme('light');
    }
    // ... boardTheme, pieceSet, multipv, audio, showThreat
  } catch (e) { void e; }
},
```

#### requestEnginePlayMove — engine-move completion hook (lines 1409–1503):
```tsx
requestEnginePlayMove: async () => {
  // ... fetch /api/play/move ...
  const data = await response.json();
  if (playRunId !== runId) return; // stale guard

  if (data.move) {
    get().makeMove(data.san || data.move);  // ← ENGINE MOVE COMPLETED HERE
    // D-14: Emit "Stockfish: {SAN}" to central polite announcer queue
  }

  const nextPos = ChessPosition.fromFen(nextFen);
  const nextTerm = nextPos.getTerminalState();
  if (nextTerm.terminal !== 'none' || nextPos.isDraw()) {
    // D-13: Emit assertive game-result message ("Checkmate, white wins" etc.)
    set({ playMode: { ...get().playMode, gameResult: ..., isThinking: false } });
    return;
  }

  // Premove validation/execution (D-08 step 3) — lines 1483–1500
  const pre = get().playMode.premove;
  if (pre) {
    const legal = nextPos.legalTargets(pre.from).some(t => t.to === pre.to);
    if (legal) {
      get().setPremoveNotice('executed');  // board announcer: "Premove executed"
      get().makeMove(premoveUci);
    } else {
      const notice = nextPos.isCheck() ? 'check-discarded' : 'illegal';
      get().setPremoveNotice(notice);  // board announcer: "Queued premove was illegal..."
    }
  }
},
```

#### Terminal gameResult path — assertive announcement trigger (lines 898–908, 1420–1428):
```tsx
// In makeMove / after engine move:
const term = pos.getTerminalState();
if (term.terminal !== 'none' || pos.isDraw()) {
  let res = '1/2-1/2';
  if (pos.isCheckmate()) res = pos.turn() === 'w' ? '0-1' : '1-0';
  set({
    playMode: {
      ...get().playMode,
      isThinking: false,
      gameResult: `${res} (${term.terminal !== 'none' ? term.terminal : 'draw'})`,  // ← GAME RESULT SET HERE
      premove: null,
      premoveNotice: null,
    },
  });
  // D-13: Emit assertive announcement based on term.terminal
  return;
}
```

---

### `apps/web/src/hooks/useGraphViewport.ts` (hook, event-driven)

**Analog:** Self — verification only (NFR1-03 no regression)

**Pattern — ref-driven transform (lines 7–17, 100–130):**
```tsx
// Live transform in refs (never per-pointer-move React state)
const scaleRef = useRef(1);
const translateXRef = useRef(0);
const translateYRef = useRef(0);

// Commit to React state ONLY on gesture end
const commitTransform = useCallback(() => {
  setScale(scaleRef.current);
  setTranslateX(translateXRef.current);
  setTranslateY(translateYRef.current);
}, []);

// screenToData / dataToScreen use live refs for hit-testing mid-gesture
const screenToData = useCallback((screenX: number) => {
  return (screenX - translateXRef.current) / scaleRef.current;
}, []);
```

**D-11 verification target:** 60-step wheel-zoom + drag-pan over 1000-ply graph; assert:
1. `__reactProfilerCommits` for EvalGraph only increments on gesture-end commits
2. Zero 50ms+ long tasks during gesture
3. Plot wrapper's `style.transform` is what moved

---

### `apps/web/test/tokens-contrast.test.ts` (NEW, test, transform)

**Analog:** `apps/web/test/tokens.no-hex.test.ts` (parse CSS → assert)

**Imports pattern** (tokens.no-hex.test.ts lines 1–4):
```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
```

**Parser + assertion pattern** (tokens.no-hex.test.ts lines 15–22):
```ts
const hexColorRegex = /#[0-9a-fA-F]{3,8}/g;

it('no hardcoded hex in EvalGraph.tsx', () => {
  const content = readFileSync(evalGraphPath, 'utf8');
  const matches = content.match(hexColorRegex) || [];
  expect(matches).toEqual([]);
});
```

**New test structure** — parse `tokens.css`, extract `--class-*` / `--premove-*` / `--focus-ring` / `--graph-*` tokens from both `:root` and `[data-theme="light"]` blocks, compute WCAG contrast ratios against their background surfaces (`--surface-0`, `--surface-1`, `--surface-2`, `--surface-3`, board square colors), assert:
- Text tokens (class badges 12–14px): ≥4.5:1
- Graphic tokens (premove rings, class markers, graph curve, focus ring): ≥3:1

---

### `apps/web/test/announcer-queue.test.ts` (NEW, test, CRUD/unit)

**Analog:** `apps/web/test/premove-board.test.tsx` lines 549–617 (board-live-announcer test pattern)

**Test pattern** (premove-board.test.tsx lines 551–616):
```tsx
test('premove-board: board-live-announcer announces queued premove with pieceName', () => {
  setTreeFromFen(AFTER_NF3_FEN);
  setPlayMode({ active: true, userColor: 'w', strength: 1500, movetime: 0.5, isThinking: true, gameResult: null, premove: null, premoveNotice: null });

  render(<ChessBoard />);

  // Queue premove via clicks
  const knight = screen.getByTestId('square-f3');
  act(() => { fireEvent.pointerDown(knight, { button: 0 }); fireEvent.pointerUp(knight, { button: 0 }); });
  const targetD4 = screen.getByTestId('square-d4');
  act(() => { fireEvent.pointerDown(targetD4, { button: 0 }); fireEvent.pointerUp(targetD4, { button: 0 }); });

  const announcer = screen.getByTestId('board-live-announcer');
  expect(announcer).toHaveTextContent('Premove queued: knight f3 to d4');
});

test('premove-board: board-live-announcer announces all 5 notice kinds with UI-SPEC strings', () => {
  // ... set premoveNotice to each kind ...
  const notices: Array<[PremoveNoticeKind, string]> = [
    ['executed', 'Premove executed'],
    ['cancelled', 'Premove cancelled'],
    ['illegal', 'Queued premove was illegal and cancelled'],
    ['check-discarded', 'Queued premove discarded — you are in check'],
    ['check-blocked', "Premove unavailable — you're in check"],
  ];
  for (const [kind, expectedText] of notices) {
    act(() => { setPlayMode({ premoveNotice: kind }); });
    const announcer = screen.getByTestId('board-live-announcer');
    expect(announcer).toHaveTextContent(expectedText);
  }
});
```

**New tests for central announcer queue** (polite + assertive):
- Coalescing: rapid "Jumped to move N" calls collapse to latest
- Ordering: FIFO per event class
- Assertive preemption: game-result ("Checkmate, white wins") immediately clears polite queue tail
- No announcement during review auto-play / auto-pan (suppressed)

---

### `apps/web/test/accessibility.spec.ts` (EXTEND, test, E2E)

**Analog:** Self — extend `STATES` array + viewport matrix + keyboard sequences

#### AXE_RESULT scan pattern (lines 309–337):
```ts
const results = await new AxeBuilder({ page })
  .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
  .analyze();

const serious = results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');

console.log(`[AXE_RESULT] ${state.label} @ ${vp.label}: total=${results.violations.length} serious_or_critical=${serious.length}`);
if (results.violations.length > 0) {
  results.violations.forEach(v => console.log(`  [${v.impact}] ${v.id}: ${v.description} — ${v.nodes.length} node(s)`));
}
expect(serious.map(v => `[${v.impact}] ${v.id}: ${v.description}`), `Serious/critical axe violations in ${state.label} @ ${vp.label}`).toEqual([]);
```

#### assertFocusIndicator helper (lines 282–300):
```ts
async function assertFocusIndicator(page: Page, stepDescription: string) {
  const result = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { hasIndicator: true, testId: 'body' };
    const style = window.getComputedStyle(el);
    const hasOutline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
    const hasBoxShadow = style.boxShadow !== 'none' && style.boxShadow !== '';
    return { hasIndicator: hasOutline || hasBoxShadow, testId: el.getAttribute('data-testid') || el.tagName, outlineStyle: style.outlineStyle, boxShadow: style.boxShadow };
  });
  expect(result.hasIndicator, `Focused element [${result.testId}] must have visible outline or box-shadow (${stepDescription})`).toBe(true);
}
```

#### Viewport matrix (lines 11–14) — extend to 4 NFR1 viewports:
```ts
const VIEWPORTS = [
  { width: 1280, height: 720, label: '1280px' },
  { width: 1366, height: 768, label: '1366px' },
  { width: 1440, height: 900, label: '1440px' },
  { width: 360, height: 640, label: '360px' },
];
```

#### D-06 keyboard sequences to add (per UI-SPEC §Focus-Visible):
| Surface | Tab stops (data-testid) | Assertions |
|---------|-------------------------|------------|
| Graph zoom cluster | `graph-zoom-out` → `graph-zoom-in` → `graph-zoom-reset` | `assertFocusIndicator` at each stop |
| Graph points + tooltip | `eval-graph` → `graph-point-{ply}` (Enter navigates) | ring visible + tooltip anchored via `aria-describedby` |
| Explorer panel | DB pills (`role="radio"`) → speed pills (`aria-pressed`) → move rows → Retry | indicator at each stop |
| Premove cancel | board square with queued premove → `Escape` | no ghost/highlight, "Premove cancelled" announced |

---

### `apps/web/test/tokens.no-hex.test.ts` (EXTEND, test, static)

**Analog:** Self — extend file list to D-04 10-file set

**Current file list (lines 10–14):**
```ts
const evalGraphPath = resolve(testDir, '../src/components/EvalGraph.tsx');
const evalGraphTooltipPath = resolve(testDir, '../src/components/EvalGraphTooltip.tsx');
const useGraphViewportPath = resolve(testDir, '../src/hooks/useGraphViewport.ts');
```

**Extended file list** (D-04 — all v3.0 component files + v3.0 CSS blocks):
```ts
const filesToScan = [
  '../src/components/EvalGraph.tsx',
  '../src/components/EvalGraphTooltip.tsx',
  '../src/hooks/useGraphViewport.ts',
  '../src/components/OpeningExplorerPanel.tsx',
  '../src/components/PlayPanel.tsx',
  '../src/components/ReviewPanel.tsx',
  '../src/components/CoachCard.tsx',
  '../src/components/ChessBoard.tsx',  // premove surface only
  '../src/styles/tokens.css',          // v3.0 token blocks only
  '../src/styles/layout.css',          // v3.0 premove blocks only
];

// Single test iterating all files
it('no hardcoded hex in v3.0 component files + CSS blocks', () => {
  for (const relPath of filesToScan) {
    const content = readFileSync(resolve(testDir, relPath), 'utf8');
    const matches = content.match(hexColorRegex) || [];
    expect(matches, `${relPath}: ${matches.join(', ')}`).toEqual([]);
  }
});
```

---

### `apps/web/test/board.spec.ts` (EXTEND, test, E2E perf)

**Analog:** Self — in-page paint p95 + PerformanceObserver + render counters

#### In-page measurement pattern (lines 57–140):
```ts
const timingResults = await page.evaluate(async () => {
  const waitPaint = () => new Promise(r => requestAnimationFrame(r));
  const waitPaintWithTs = () => new Promise<number>(r => requestAnimationFrame(r));
  const store = (window as any).useChessStore.getState();

  let longTaskCount = 0;
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.duration > 50) longTaskCount++;
    }
  });
  observer.observe({ entryTypes: ['longtask'] });

  const commitStartIdx = ((window as any).__reactProfilerCommits || []).length;
  performance.mark(startMark);
  store.goToPath(curPath);
  const frameTs = await waitPaintWithTs();
  performance.mark(endMark);

  const commits = ((window as any).__reactProfilerCommits || []).slice(commitStartIdx);
  const commitDuration = commits.reduce((sum, c) => sum + c.actualDuration, 0);
  // ...
});
```

#### D-11 new test — 1000-ply graph pan/zoom proof (reuses 1000-ply fixture from line 20):
```ts
test('eval-graph: NFR1-03 transform-driven pan/zoom — no per-pointer-move commits, zero long tasks', async ({ page }) => {
  // Load 1000-ply PGN, populate evals/classifications
  // 60-step gesture: wheel zoom-in (scale 1→4) + drag pan (translateX)
  // Assertions:
  // 1. window.__reactProfilerCommits for EvalGraph only increments on gesture-end (commitTransform)
  // 2. Zero longtask entries > 50ms during gesture
  // 3. Plot wrapper style.transform is what moved (CSS transform, not layout thrash)
});
```

---

### `apps/web/test/bundle-budget.test.ts` (VERIFY, test, E2E static)

**Analog:** Self — 610,092 B hard gate (D-10: NOT re-baseline-able)

**Pattern** (lines 6–26):
```ts
export const MEASURED_FIRST_LOAD_JS_BYTES = 554629;
export const FIRST_LOAD_JS_BUDGET_BYTES = Math.ceil(MEASURED_FIRST_LOAD_JS_BYTES * 1.10); // 610,092

describe('Web Bundle Budget Verification', () => {
  const manifestPath = path.resolve(__dirname, '../.next/build-manifest.json');

  beforeAll(() => {
    if (!fs.existsSync(manifestPath)) {
      execSync('npx next build', { cwd: webRoot, stdio: 'inherit', timeout: 180000, env: { ...process.env, NODE_ENV: 'production' } });
    }
  }, 180000);

  it('first-load JS stays within budget', () => {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    // ... sum initial chunks ...
    expect(totalBytes).toBeLessThanOrEqual(FIRST_LOAD_JS_BUDGET_BYTES);
  });
});
```

---

## Shared Patterns

### Design Token System (CSS Custom Properties)
**Source:** `apps/web/src/styles/tokens.css` (entire file) + `apps/web/src/styles/layout.css` (usage)
**Apply to:** All component files, CSS files
```css
/* Token reference pattern — used everywhere */
background-color: var(--surface-1);
color: var(--text-primary);
border: 1px solid var(--surface-border);
box-shadow: var(--focus-ring);
fill: var(--class-blunder);
stroke: var(--accent);
```

### Tailwind v4 — Color via `var()` Arbitrary Values Only
**Source:** All component files (e.g., `bg-[var(--surface-1)]`, `text-[var(--text-primary)]`, `focus:ring-[var(--accent)]`)
**Apply to:** All component files
```tsx
// ✅ CORRECT: Tailwind with var()
className="bg-[var(--surface-1)] text-[var(--text-primary)] focus:ring-[var(--accent)]"
// ❌ DEFECT: Palette utilities (this phase removes all from v3.0 surfaces)
className="bg-amber-600 text-white focus:ring-blue-500 dark:text-emerald-400"
```

### Global Focus-Visible Baseline
**Source:** `apps/web/src/app/globals.css` lines 30–34
**Apply to:** All interactive elements (implicit via browser + explicit `focus-visible:[box-shadow:var(--focus-ring)]` or `focus:ring-[var(--accent)]`)
```css
:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  box-shadow: var(--focus-ring);
}
```

### Button Primary Token Variant
**Source:** `apps/web/src/styles/layout.css` lines 959–987
**Apply to:** `EngineControls.tsx` (fallback button), `PlayPanel.tsx` (Analyze button), any new primary CTAs
```css
.btn-primary { background-color: var(--accent); color: var(--accent-fg); ... }
```

### Radiogroup with `role="radio"` + `aria-checked`
**Source:** `apps/web/src/components/EngineControls.tsx` lines 113–144, 198–204
**Apply to:** `OpeningExplorerPanel.tsx` database selector (R-A1)
```tsx
<div role="radiogroup" aria-label="...">
  <button role="radio" aria-checked={isActive} ...>...</button>
</div>
```

### ARIA Live Regions — Polite + Assertive
**Source:** `apps/web/src/components/ChessBoard.tsx` lines 1006–1013 (board-live-announcer)
**Apply to:** `page.tsx` mount (central polite + game-result assertive), `chessStore.ts` emitters
```tsx
// Polite (central)
<div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="central-live-announcer" />
// Assertive (game result)
<div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only" data-testid="game-result-announcer" />
```

### Queue Semantics (Central Announcer)
**Source:** `apps/web/test/premove-board.test.tsx` lines 549–617 (board announcer pattern)
**Apply to:** New `announcer-queue.test.ts` + store emission points
- Coalescing: latest per event class wins
- Assertive preemption: game-result clears polite tail immediately
- Phase 9 premove messages unchanged (board announcer stays)

### In-Page Performance Measurement
**Source:** `apps/web/test/board.spec.ts` lines 57–140 + `apps/web/src/app/page.tsx` lines 61–82
**Apply to:** D-08 (17ms ply-step), D-11 (graph pan/zoom proof)
```ts
// In component (page.tsx):
window.__reactProfilerCommits = [];
onProfilerRender = (id, phase, actualDuration, ...) => { window.__reactProfilerCommits.push({ id, phase, actualDuration, ... }); };

// In test (page.evaluate):
const commits = ((window as any).__reactProfilerCommits || []).slice(commitStartIdx);
const commitDuration = commits.reduce((sum, c) => sum + c.actualDuration, 0);
const observer = new PerformanceObserver(list => { for (e of list.getEntries()) if (e.duration > 50) longTaskCount++; });
observer.observe({ entryTypes: ['longtask'] });
```

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| (none) | — | — | All 17 files have exact or role-matched analogs in the codebase |

---

## Metadata

**Analog search scope:**
- `apps/web/src/components/*.tsx` (21 components)
- `apps/web/src/features/**/*.tsx` (6 features)
- `apps/web/src/hooks/*.ts` (hooks)
- `apps/web/src/styles/*.css` (tokens.css, layout.css, breakpoints.css)
- `apps/web/src/app/*.tsx` (page.tsx, layout.tsx, globals.css)
- `apps/web/src/store/*.ts` (chessStore.ts)
- `apps/web/test/*.spec.ts`, `*.test.tsx` (accessibility.spec.ts, board.spec.ts, tokens.no-hex.test.ts, bundle-budget.test.ts, premove-board.test.tsx)

**Files scanned:** 17 target files + 12 analog source files
**Pattern extraction date:** 2026-12-08