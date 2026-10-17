# Evidence: UX_FIX3 Verification

This document contains raw outputs and audit results for items C1 through C6 of `docs/UX_FIX3_PROMPT.md`.

---

## C1. Minimum Usable Board & Zoom Table

### Single CSS Size Definition
Configured in `apps/web/src/styles/layout.css`:
```css
/* SINGLE definition of board size using CSS min(), up to 90dvh on large monitors, with 900px cap and min 320px */
.chess-board-aspect {
  position: relative;
  aspect-ratio: 1 / 1;
  width: min(var(--board-avail-w), max(320px, min(var(--board-avail-h), 90dvh, 900px)));
  height: min(var(--board-avail-w), max(320px, min(var(--board-avail-h), 90dvh, 900px)));
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  grid-template-rows: repeat(8, minmax(0, 1fr));
  user-select: none;
  touch-action: none;
  box-sizing: border-box;
}
```

### Constrained Height Document Scroll Rules
When available height is constrained (<= 540px, e.g. at 1.5x/2x zoom), `@media (max-height: 540px)` enables document vertical scrolling while strictly forbidding horizontal scroll:
```css
@media (max-height: 540px) {
  html, body {
    height: auto !important;
    min-height: 100dvh !important;
    max-height: none !important;
    overflow-y: auto !important;
  }

  .app-container {
    height: auto !important;
    min-height: 100dvh !important;
    max-height: none !important;
    overflow-y: visible !important;
  }

  .side-panel-movelist {
    height: auto !important;
    min-height: 140px !important;
    flex: 0 0 auto !important;
  }
}
```

### Zoom Table Execution (Playwright B3 Test)
Raw output from `pnpm --filter @chess/web exec playwright test test/ux-responsive.spec.ts`:

```
[B3 TABLE] | 1920x1080 | 0.5x | 3840x2160 | 900x900 | None | Reachable | Reachable |
[B3 TABLE] | 1920x1080 | 0.75x | 2560x1440 | 900x900 | None | Reachable | Reachable |
[B3 TABLE] | 1920x1080 | 1x | 1920x1080 | 900x900 | None | Reachable | Reachable |
[B3 TABLE] | 1920x1080 | 1.25x | 1536x864 | 724x724 | None | Reachable | Reachable |
[B3 TABLE] | 1920x1080 | 1.5x | 1280x720 | 580x580 | None | Reachable | Reachable |
[B3 TABLE] | 1920x1080 | 2x | 960x540 | 330x330 | Vertical (242px) | Reachable | Reachable |
[B3 TABLE] | 1366x768 | 0.5x | 2732x1536 | 900x900 | None | Reachable | Reachable |
[B3 TABLE] | 1366x768 | 0.75x | 1821x1024 | 884x884 | None | Reachable | Reachable |
[B3 TABLE] | 1366x768 | 1x | 1366x768 | 628x628 | None | Reachable | Reachable |
[B3 TABLE] | 1366x768 | 1.25x | 1093x614 | 494x494 | None | Reachable | Reachable |
[B3 TABLE] | 1366x768 | 1.5x | 911x512 | 320x320 | Vertical (259px) | Reachable | Reachable |
[B3 TABLE] | 1366x768 | 2x | 683x384 | 320x320 | Vertical (387px) | Reachable | Reachable |
```

Summary Table:
| Base Display | Zoom Level | Effective Viewport | Board Size | Page Scroll | Horizontal Scroll | Tab Bar Reachable | First Move-List Rows Reachable |
|---|---|---|---|---|---|---|---|
| 1920x1080 | 0.5x | 3840x2160 | 900x900 px | None | 0 px | Reachable | Reachable |
| 1920x1080 | 0.75x | 2560x1440 | 900x900 px | None | 0 px | Reachable | Reachable |
| 1920x1080 | 1.0x | 1920x1080 | 900x900 px | None | 0 px | Reachable | Reachable |
| 1920x1080 | 1.25x | 1536x864 | 724x724 px | None | 0 px | Reachable | Reachable |
| 1920x1080 | 1.5x | 1280x720 | 580x580 px | None | 0 px | Reachable | Reachable |
| 1920x1080 | 2.0x | 960x540 | 330x330 px | Vertical (242px) | 0 px | Reachable | Reachable |
| 1366x768 | 0.5x | 2732x1536 | 900x900 px | None | 0 px | Reachable | Reachable |
| 1366x768 | 0.75x | 1821x1024 | 884x884 px | None | 0 px | Reachable | Reachable |
| 1366x768 | 1.0x | 1366x768 | 628x628 px | None | 0 px | Reachable | Reachable |
| 1366x768 | 1.25x | 1093x614 | 494x494 px | None | 0 px | Reachable | Reachable |
| 1366x768 | 1.5x | 911x512 | 320x320 px | Vertical (259px) | 0 px | Reachable | Reachable |
| 1366x768 | 2.0x | 683x384 | 320x320 px | Vertical (387px) | 0 px | Reachable | Reachable |

Verification:
- At 2x zoom on 1366x768 (683x384): board is **320x320 px** (previously shrank to 174 px).
- At 1.5x zoom on 1366x768 (911x512): board is **320x320 px** (previously shrank to 302 px).
- The board is >= 320 px in every row.
- Horizontal scroll is 0 px in all 12 configurations.
- Tab bar and move list remain reachable in all 12 configurations.

---

## C2. Real Browser Zoom Reflow Evaluation

Programmatic zoom methods evaluated via Playwright / Chromium:
1. `Emulation.setPageScaleFactor`: Modifies visual pinch-zoom viewport only; does not reflow layout or trigger CSS `@media` breakpoints.
2. `--force-device-scale-factor`: Modifies device pixel ratio (DPR), but when Playwright sets fixed CSS viewport dimensions, `window.innerWidth` and CSS layout remain unchanged.
3. `document.body.style.zoom`: Modifies visual scale of DOM elements, but does not alter `window.innerWidth`/`window.innerHeight` and does not trigger CSS media query breakpoints (e.g. `@media (max-width: 899px)`).

Conclusion: Real layout reflow with dynamic CSS media query adaptation can only be produced natively by a browser's own UI zoom (Ctrl+ / Ctrl-).
Documented in `docs/TESTING.md` Section 5 with full manual checklist across 1920x1080 and 1366x768.

---

## C3. Strength Test & Process Count Guard

Raw output from `pnpm --filter @chess/server test test/play.test.ts`:

```
✓ test/play.test.ts (13 tests) 20387ms
  ...
  1320 Elo divergence rate across 30 positions: 70.0% (21/30 diverged from top move)
  3190 Elo agreement rate across 30 positions: 100.0% (30/30 matched fresh depth-12 analysis)
  Active stockfish processes before dispose: 2
  Active stockfish processes after dispose: 0

Test Files  1 passed (1)
     Tests  13 passed (13)
```

Assertions satisfied:
1. 1320 Elo divergence rate: **70.0%** (21/30), asserted between 20% and 95%.
2. 3190 Elo agreement: **100.0%** (30/30), asserted >= 80% agreement with fresh depth-12 analysis.
3. Process count: Exactly **2** (pool size) while active, and **0** after `await disposePool()`.

---

## C4. Screenshot Tests Platform Baselines

- Snapshot path template configured in `apps/web/playwright.config.ts`:
  ```ts
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{arg}{ext}',
  ```
- Windows baselines stored in `apps/web/test/__screenshots__/win32/`.
- Regenerated 9 baseline snapshots via `--update-snapshots`:
  - `start-position-1366x768.png`
  - `start-position-1024x768.png`
  - `start-position-390x844.png`
  - `selected-e2-dots.png`
  - `selected-e4-dot-ring.png`
  - `king-in-check-glow.png`
  - `castling-destinations.png`
  - `promotion-dialog.png`
  - `last-move-highlight.png`
- Visual tests marked local-only in CI in `apps/web/test/ux-visual.spec.ts`:
  ```ts
  test.skip(!!process.env.CI, 'Visual regression screenshots are local-only until Linux CI baselines are generated');
  ```
- Documented in `docs/TESTING.md` Section 6.

---

## C5. Play E2E Server Port Resilience

Updated `apps/web/test/ux-play.spec.ts`:
```ts
let targetPort = 3001;
if (process.env.NEXT_PUBLIC_API_URL) {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_API_URL);
    if (url.port) {
      targetPort = parseInt(url.port, 10);
    }
  } catch {
    // Fall back to default 3001
  }
}

try {
  backendServer = await buildApp();
  await backendServer.listen({ port: targetPort, host: '0.0.0.0' });
} catch (e: any) {
  if (e.code === 'EADDRINUSE') {
    throw new Error(
      `Port ${targetPort} is already in use. Ensure port ${targetPort} is free before running Play E2E tests, or configure a dynamic free port via NEXT_PUBLIC_API_URL.`,
      { cause: e }
    );
  } else {
    throw e;
  }
}
```

---

## C6. Fresh-Clone Quality Gate Output

### 1. Engine Download
```
$ pnpm engine:download
Downloading Stockfish from https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-windows-x86-64-universal.zip...
Verifying hash...
Actual hash: 3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7
Hash matched successfully.
Extracting archive...
Cleaning up temporary files...
Engine ready at D:\app\chess engine\engines\stockfish\stockfish.exe
```

### 2. Lint
```
$ pnpm lint
Scope: 4 of 5 workspace projects
packages/core lint: Done
packages/engine lint: Done
apps/server lint: Done
apps/web lint: Done
```

### 3. Typecheck
```
$ pnpm typecheck
Scope: 2 of 5 workspace projects
$ tsc
$ tsc
Scope: 4 of 5 workspace projects
packages/core typecheck: Done
packages/engine typecheck: Done
apps/server typecheck: Done
apps/web typecheck: Done
```

### 4. Test Suite & Baseline Regression Guard
```
$ pnpm test

=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '21 / 21' │ '169 / 169' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '40 / 40'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '15 / 15' │ '131 / 131' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '15 / 15' │ '79 / 79'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '12 / 12' │ '100 / 100' │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts.
```

### 5. Fast Reference Test
```
$ pnpm test:ref
Test Files  2 passed (2)
     Tests  14 passed (14)
  Duration  2.57s
```

### 6. Build
```
$ pnpm build
Scope: 4 of 5 workspace projects
packages/core build: Done
packages/engine build: Done
apps/server build: Done
apps/web build: Done
```

### 7. Playwright E2E
```
$ pnpm --filter @chess/web exec playwright test
100 passed (2.0m)
```

### 8. Orphan Process Verification
```powershell
Get-Process *stockfish* -ErrorAction SilentlyContinue
# Output: (empty, 0 processes)
```
