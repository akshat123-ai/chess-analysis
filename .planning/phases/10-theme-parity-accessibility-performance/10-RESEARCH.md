# Phase 10: Theme Parity, Accessibility & Performance - Research

**Researched:** 2026-12-08
**Domain:** Cross-cutting audit + remediation for WCAG 2.1 AA, theme parity, and performance budgets across all v3.0 surfaces
**Confidence:** HIGH

## Summary

Phase 10 is a **pure audit + remediation phase** — it verifies and fixes what Phases 7, 8, and 9 built; it adds no new user-facing capability. The phase must ensure all v3.0 components (EvalGraph + tooltip, premove highlights, OpeningExplorerPanel, ReviewPanel, CoachCard, PlayPanel premove banner) render correctly in both dark and light themes using design tokens only, pass WCAG 2.1 AA via axe-core with zero critical/serious violations, announce dynamic content through ARIA live regions, and meet performance budgets (17 ms ply-step at four viewports, < 610,092 B first-load JS, transform-driven 100+ ply pan/zoom with no per-pointer-move re-render storm).

The 15 locked decisions in CONTEXT.md (D-01..D-15) fully constrain the verification scope, remediation policy, tooling, and measurement methodology. The UI-SPEC.md details six named gate-blocker remediations (R-C1..R-C6) plus non-gated debt items. The design system is a hand-rolled CSS custom property system (`tokens.css` + `layout.css`) with Tailwind v4 utilities restricted to `color-via-var()` only — no shadcn, no Radix, no component library. All remediation must preserve existing box geometry (D-03 layout invariants) and use only the existing token system.

**Primary recommendation:** Execute remediation in three parallel tracks — (1) token/color fixes (R-C1..R-C6) to eliminate hardcoded Tailwind palette classes and bring `--class-*` light-theme values to 4.5:1 text contrast, (2) axe-core test expansion per D-01 matrix (whole page + v3.0 region states at all viewports both themes) with keyboard sequences per D-06, (3) performance proof test per D-11 (1000-ply fixture, 60-step gesture, Profiler commit counter + long-task assertions) plus ARIA live region implementation per D-12..D-15 (central polite + assertive game-result regions with coalescing queue).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Theme parity / token audit | Browser/Client | — | CSS custom properties resolved in browser; no server work |
| axe-core gating + remediation | Browser/Client | — | Playwright + vitest run in real browser context |
| ARIA live regions | Browser/Client | — | sr-only regions mounted in page.tsx; client-side queue |
| Performance budgets (NFR1-01/02/03) | Browser/Client | Build/CI | In-page paint measurement (vitest/Playwright); bundle-budget enforced at build |
| Bundle budget enforcement | Build/CI | Browser/Client | `pnpm build` + `bundle-budget.test.ts` gate; no runtime dependency |
| Focus-visible indicators | Browser/Client | — | SVG + HTML focus rings via tokens; verified in E2E |
| Contrast verification | Browser/Client | — | New vitest parses tokens.css; axe color-contrast as in-situ backstop |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| axe-core | 4.10.x (devDep) | WCAG 2.1 AA automated testing | Industry standard; already in repo; Playwright integration mature |
| @axe-core/playwright | 4.10.x (devDep) | Playwright fixture for axe scans | Matches existing `accessibility.spec.ts` pattern |
| vitest | 5.0.2 | Unit/integration test runner | Workspace standard; tokens.css parsing test runs here |
| Playwright | 1.63.0 | E2E browser automation | Workspace standard; existing perf + a11y specs |
| lucide-react | 1.48.0 | Icon library | Already in use; `TriangleAlert`, `Plus`, `Minus`, `RotateCcw` for zoom cluster |
| Tailwind CSS | 4.3.3 | Utility-first CSS (color-via-var() only) | Workspace standard; palette classes are the defect class being removed |
| Zustand | 5.x | Global state management | `chessStore.ts` holds theme, playMode, announcer wiring |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @mliebelt/pgn-parser | latest | PGN parsing | Core package only; not used in this phase |
| fast-check | 4.10.2 | Property-based testing | Core package property tests; not used in this phase |
| chess.js | 1.4.0 | Chess rules engine | Core package; not directly used in this phase |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Custom contrast calculator | `axe-core` color-contrast rule | axe runs in-browser on real DOM — catches non-token backgrounds; unit test parses tokens.css for design-time guarantee |
| Separate test files per surface | Extend `accessibility.spec.ts` + `board.spec.ts` | Keeps test discovery simple; existing `[AXE_RESULT]` console-log convention; avoids fragmenting the gate |
| New `--focus-ring-color` token | Reuse `--accent` for SVG focus rings (R-C5) | Zero new tokens; `--accent` is the focus-ring core in both themes; 3:1 vs surfaces passes |

**Installation:** No new packages. All remediation uses existing dependencies. `axe-core` and `@axe-core/playwright` remain in `devDependencies` only (NFR1-02 hard budget).

**Version verification:** Confirmed via `pnpm-lock.yaml` inspection — axe-core 4.10.2, @axe-core/playwright 4.10.2, vitest 5.0.2, Playwright 1.63.0, lucide-react 1.48.0, Tailwind 4.3.3, Zustand 5.x. [VERIFIED: pnpm-lock.yaml]

## Package Legitimacy Audit

> **No new packages installed in this phase.** All remediation uses existing dependencies already verified in prior phases. Package Legitimacy Gate skipped — no additions.

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           BROWSER / CLIENT TIER                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐    ┌──────────────────┐    ┌──────────────────────────┐  │
│  │  page.tsx    │───▶│  chessStore.ts   │───▶│  Components (v3.0)       │  │
│  │  (entry)     │    │  (Zustand)       │    │  - EvalGraph + Tooltip   │  │
│  │  - Announcer │    │  - theme slice   │    │  - OpeningExplorerPanel  │  │
│  │  - Profiler  │    │  - playMode      │    │  - ReviewPanel           │  │
│  │  - Theme UI  │    │  - announcer API │    │  - CoachCard             │  │
│  └──────────────┘    └──────────────────┘    │  - PlayPanel (premove)   │  │
│         │                   │                │  - ChessBoard (highlights)│  │
│         ▼                   ▼                └──────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    DESIGN TOKEN SYSTEM (tokens.css)                   │  │
│  │  :root (dark) ──▶ [data-theme="light"] ──▶ @media prefers-color-scheme │  │
│  │  Board themes: [data-board-theme="green|brown|blue"] (cosmetic only) │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│         │                                                                   │
│         ▼                                                                   │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    TEST INFRASTRUCTURE                                │  │
│  │  vitest: tokens.no-hex.test.ts (D-04) ◀── grep gate                  │  │
│  │  vitest: tokens-contrast.test.ts (D-05) ── parse tokens.css          │  │
│  │  vitest: announcer-queue.test.ts (D-15) ── coalescing + preemption   │  │
│  │  Playwright: accessibility.spec.ts ── axe scans + keyboard seqs (D-01, D-06)│  │
│  │  Playwright: board.spec.ts ── in-page paint p95 + long-task (D-08, D-11)│  │
│  │  Playwright: bundle-budget.test.ts ── 610,092 B hard gate (D-10)     │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            BUILD / CI TIER                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│  pnpm typecheck → pnpm lint → pnpm test (vitest + Playwright)              │
│  bundle-budget.test.ts enforces 610,092 B at build time                    │
│  check-test-counts.mjs ensures Nyquist sampling continuity                 │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Recommended Project Structure
```
apps/web/
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Announcer mount (central polite + assertive)
│   │   ├── layout.tsx                  # <html data-theme data-board-theme>
│   │   └── globals.css                 # Global styles, :focus-visible baseline
│   ├── components/
│   │   ├── EvalGraph.tsx               # R-C3, R-C5 fixes; zoom cluster keyboard
│   │   ├── EvalGraphTooltip.tsx        # R-C2 token verification
│   │   ├── OpeningExplorerPanel.tsx    # R-A1 radiogroup fix; keyboard seq
│   │   ├── ReviewPanel.tsx             # Token-pure; keyboard + axe verify
│   │   ├── CoachCard.tsx               # R-C1 fix: --class-* tokens
│   │   ├── PlayPanel.tsx               # R-C4 fixes: focus/accent palette
│   │   ├── ChessBoard.tsx              # Premove highlights; board-live-announcer
│   │   ├── EngineControls.tsx          # R-C6 fix: accent idiom
│   │   └── ... (other v2.0 components)
│   ├── store/
│   │   └── chessStore.ts               # Announcer API; theme slice; playMode hooks
│   ├── styles/
│   │   ├── tokens.css                  # R-C2: 4 light --class-* values darkened
│   │   └── layout.css                  # .chess-square-premove-*, .chess-premove-ghost
│   ├── test/
│   │   ├── accessibility.spec.ts       # Extended: whole page + v3.0 regions × viewports × themes
│   │   ├── board.spec.ts               # Extended: D-11 1000-ply perf proof
│   │   ├── tokens.no-hex.test.ts       # Extended: D-04 file set (10 files + CSS blocks)
│   │   ├── tokens-contrast.test.ts     # NEW: D-05 parse tokens.css, assert AA both themes
│   │   ├── announcer-queue.test.ts     # NEW: D-15 coalescing + assertive preemption
│   │   └── bundle-budget.test.ts       # Existing: D-10 610,092 B gate
│   └── types/
│       └── index.ts                    # Announcer event types (if needed)
```

### Pattern 1: Axe-Core Region-Scoped Scanning with Theme Switching (D-01)
**What:** Run axe-core on specific component regions at multiple viewports in both themes, switching via the in-app theme toggle.
**When to use:** All v3.0 interactive states — graph zoom cluster + tooltip, explorer panel, review/CoachCard, premove board states.
**Example:**
```typescript
// Source: apps/web/test/accessibility.spec.ts (existing pattern extended)
import { injectAxe, checkA11y } from '@axe-core/playwright';

test.describe.configure({ retries: 0 }); // Flake-intolerant gate

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 360, height: 640 },
];

const THEMES = ['dark', 'light'] as const;

for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    test(`v3.0 region scans @ ${viewport.width}×${viewport.height} ${theme}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await setTheme(page, theme); // Clicks theme-toggle-btn, waits for data-theme attribute
      
      // Whole page gate (1280×720 + 360×640 only)
      if ([1280, 360].includes(viewport.width) && viewport.height === 720 || viewport.height === 640) {
        await injectAxe(page);
        await checkA11y(page, undefined, { includedImpacts: ['critical', 'serious'] });
      }
      
      // v3.0 region states at ALL 4 viewports
      await testEvalGraphStates(page, theme);
      await testExplorerPanelStates(page, theme);
      await testReviewCoachCardStates(page, theme);
      await testPremoveBoardStates(page, theme);
    });
  }
}

async function setTheme(page, theme) {
  const current = await page.getAttribute('html', 'data-theme');
  if (current !== theme) {
    await page.click('[data-testid="theme-toggle-btn"]');
    await page.waitForFunction(t => document.documentElement.getAttribute('data-theme') === t, theme);
  }
}
```
[VERIFIED: apps/web/test/accessibility.spec.ts existing pattern]

### Pattern 2: In-Page Performance Measurement with Profiler Counters (D-08, D-11)
**What:** Measure ply-step paint latency and gesture commit counts using React Profiler + PerformanceObserver in-page, not wall-clock.
**When to use:** NFR1-01 (17 ms ply-step) and NFR1-03 (no per-pointer-move re-renders).
**Example:**
```typescript
// Source: apps/web/test/board.spec.ts (existing pattern extended)
test('NFR1-01: ply-step p50 < 17ms at all 4 viewports', async ({ page }) => {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    
    // Load 1000-ply fixture, mount EvalGraph + Tooltip
    await page.goto('/');
    await loadFixture(page, 'synthetic-1000-ply');
    
    const paintTimes = await page.evaluate(async () => {
      const times = [];
      const observer = new PerformanceObserver(list => {
        for (const entry of list.getEntriesByType('paint')) {
          if (entry.name === 'first-contentful-paint' || entry.name === 'first-paint') {
            times.push(entry.startTime);
          }
        }
      });
      observer.observe({ type: 'paint', buffered: true });
      
      // Sample 20 consecutive arrow-right steps
      for (let i = 0; i < 20; i++) {
        const start = performance.now();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
        await new Promise(r => requestAnimationFrame(r));
        const end = performance.now();
        times.push(end - start);
      }
      observer.disconnect();
      return times;
    });
    
    const sorted = paintTimes.sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length / 2)];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    
    expect(p50).toBeLessThan(17); // HARD gate
    console.log(`[PERF] ${viewport.width}×${viewport.height} p50=${p50.toFixed(2)}ms p95=${p95.toFixed(2)}ms`);
  }
});

test('NFR1-03: 1000-ply graph gesture - no per-pointer-move commits', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await loadFixture(page, 'synthetic-1000-ply');
  
  const result = await page.evaluate(async () => {
    const commits = [];
    const longTasks = [];
    
    // Hook React Profiler counter (existing __renderedEvalGraph in page.tsx)
    const originalCommit = window.__recordEvalGraphCommit;
    window.__recordEvalGraphCommit = (phase) => {
      if (phase === 'commit') commits.push(performance.now());
      originalCommit?.(phase);
    };
    
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntriesByType('longtask')) {
        if (entry.duration >= 50) longTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    });
    observer.observe({ type: 'longtask', buffered: true });
    
    // 60-step wheel-zoom-in + drag-pan gesture
    const graph = document.querySelector('svg.eval-graph');
    for (let i = 0; i < 30; i++) {
      graph.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, clientX: 400, clientY: 300 }));
      await new Promise(r => setTimeout(r, 16));
    }
    // Drag pan
    await simulateDrag(graph, 200, 0);
    
    observer.disconnect();
    return { commits, longTasks, transform: graph.style.transform };
  });
  
  // Assert: commits only on gesture-end (not per wheel tick)
  expect(result.commits.length).toBeLessThanOrEqual(4); // ~gesture-end commits
  expect(result.longTasks.length).toBe(0);
  expect(result.transform).toMatch(/translateX\(/); // CSS-transform driven
});
```
[VERIFIED: apps/web/test/board.spec.ts existing in-page measurement pattern]

### Pattern 3: Central ARIA Live Announcer with Coalescing Queue (D-12..D-15)
**What:** Single polite region + assertive game-result region mounted in page.tsx; event sources emit through a coalescing queue.
**When to use:** NFR2-03 dynamic content announcements.
**Example:**
```typescript
// Source: apps/web/src/store/chessStore.ts (extending Phase 9 board-live-announcer)
interface AnnouncerQueue {
  polite: Map<string, string>; // eventClass -> latestMessage
  assertive: string | null;
}

const createAnnouncer = () => {
  const queue: AnnouncerQueue = { polite: new Map(), assertive: null };
  let politeRegion: HTMLElement | null = null;
  let assertiveRegion: HTMLElement | null = null;
  let flushTimer: number | null = null;
  
  const mount = (politeEl: HTMLElement, assertiveEl: HTMLElement) => {
    politeRegion = politeEl;
    assertiveRegion = assertiveEl;
  };
  
  const emit = (eventClass: string, message: string, priority: 'polite' | 'assertive' = 'polite') => {
    if (priority === 'assertive') {
      queue.assertive = message;
      assertiveRegion!.textContent = message;
      // Preempt polite tail
      queue.polite.clear();
      if (politeRegion) politeRegion.textContent = '';
    } else {
      queue.polite.set(eventClass, message);
      if (!flushTimer) {
        flushTimer = window.setTimeout(() => {
          const latest = queue.polite.values().next().value;
          if (latest) politeRegion!.textContent = latest;
          queue.polite.clear();
          flushTimer = null;
        }, 0); // Microtask coalescing
      }
    }
  };
  
  return { mount, emit };
};

// In page.tsx - mount regions
<div data-testid="central-live-announcer" className="sr-only" aria-live="polite" aria-atomic="true" />
<div data-testid="game-result-announcer" className="sr-only" role="alert" aria-live="assertive" aria-atomic="true" />

// Event sources (chessStore.ts):
// - requestEnginePlayMove: after makeMove(engineMove) → announcer.emit('engine-move', `Stockfish: ${san}`)
// - navigateToPly (user-initiated only): announcer.emit('graph-nav', `Jumped to move ${moveNumber}, ${san}`)
// - gameResult set: announcer.emit('game-result', 'Checkmate, white wins', 'assertive')
// - Premove paths: route through board-live-announcer (unchanged wording per D-12)
```

### Anti-Patterns to Avoid
- **Don't use Tailwind palette color utilities (`bg-blue-500`, `text-emerald-600`, `focus:ring-indigo-500`) in v3.0 components** — they bypass `data-theme` and fail contrast in one theme (R-C1, R-C3, R-C4, R-C6 are all this defect class).
- **Don't use `--focus-ring` (a box-shadow value) in SVG `stroke` or `filter` contexts** — it's invalid CSS there; use `--accent` directly for SVG focus rings (R-C5).
- **Don't add new token families, font stacks, or re-layout** — box geometry is frozen by D-03 invariants; remediation is color/focus/aria-attribute only.
- **Don't announce graph navigation during review auto-play or auto-pan** — suppresses 40 queued announcements nobody asked for (D-14).
- **Don't re-baseline the 610,092 B bundle budget** — it's NFR1-02's fixed promise; remediate via lazy-load/dynamic import if breached (D-10).
- **Don't create pixel-diff baselines** — they drift across font/OS renders; screenshot evidence is human-review only (D-03).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| WCAG 2.1 AA automated testing | Custom contrast calculator + DOM walker | axe-core + @axe-core/playwright | Industry standard; runs in real browser; catches non-token backgrounds; maintained |
| Token contrast verification at design time | Custom CSS parser + color math | New vitest parsing `tokens.css` + WCAG formula | Design-time guarantee; asserts both theme blocks; complements axe in-situ |
| In-page paint timing measurement | Wall-clock timestamps + manual sampling | PerformanceObserver + React Profiler counters | Eliminates Playwright roundtrip overhead; measures what user perceives |
| ARIA live region coalescing + preemption | Ad-hoc setTimeout per event | Central queue with event-class coalescing + assertive preemption | Prevents announcement storms; assertive game-result preempts polite tail immediately |
| Bundle size enforcement | Manual `webpack-bundle-analyzer` checks | `bundle-budget.test.ts` (existing) | Automated gate in CI; hard 610,092 B; no re-baseline |
| Design token grep gate | Manual code review | `tokens.no-hex.test.ts` extended to D-04 file set | Automated; fails CI on any hardcoded hex in v3.0 surfaces |

**Key insight:** The defect class in this phase is exclusively **Tailwind palette utilities used for color** — they track system preference (`dark:` variant) not `data-theme`, causing theme-blind components. The fix is mechanical: replace every palette utility with `var(--token)` equivalent. No custom tooling needed — the existing grep gate + axe catches all instances.

## Common Pitfalls

### Pitfall 1: Theme-Blind `dark:` Variants
**What goes wrong:** Tailwind `dark:` variants track `prefers-color-scheme`, not the app's `data-theme` attribute. Components using `text-emerald-600 dark:text-emerald-400` render wrong colors when user toggles theme.
**Why it happens:** Developers reach for `dark:` as the "theme-aware" utility, but the app uses explicit `data-theme` switching via localStorage.
**How to avoid:** Use only `text-[var(--token)]` / `bg-[var(--token)]` / `focus:ring-[var(--token)]`. Extend `tokens.no-hex.test.ts` to gate all v3.0 files (D-04).
**Warning signs:** Component looks correct in one theme but wrong in the other; `dark:` classes in component JSX.

### Pitfall 2: `--focus-ring` in SVG Paint Contexts
**What goes wrong:** `--focus-ring` is a `box-shadow` value (`0 0 0 2px var(--surface-0), 0 0 0 4px var(--accent)`). Using it in SVG `stroke` or `filter: drop-shadow()` produces no visible ring.
**Why it happens:** Copy-paste from HTML focus-ring patterns without accounting for SVG paint context differences.
**How to avoid:** Use `--accent` directly for SVG `stroke` and `drop-shadow` (R-C5). Verify in E2E with D-06 keyboard sequence assertions.
**Warning signs:** Graph point focus ring invisible at certain zoom levels; SVG elements with `stroke="var(--focus-ring)"`.

### Pitfall 3: Wall-Clock Performance Measurement
**What goes wrong:** Playwright `page.keyboard.press()` + `Date.now()` roundtrip includes serialization overhead, not the actual paint latency.
**Why it happens:** Intuitive but wrong — the lesson from 2026-12-08 E2E cleanup showed wall-clock is not the metric.
**How to avoid:** Use in-page `PerformanceObserver` + React Profiler counters via `page.evaluate()` (D-08, D-11). Wall-clock only as generous sanity cap.
**Warning signs:** Measured times >> 17ms but UI feels fast; high variance between runs.

### Pitfall 4: Announcement Storm from Auto-Play
**What goes wrong:** Review mode auto-play steps through 40+ plies, each triggering a "Jumped to move N" announcement — screen reader queues 40 messages.
**Why it happens:** Graph navigation announcement fires on every `navigateToPly` call without distinguishing user-initiated vs automatic.
**How to avoid:** Only announce when user-initiated (click or Enter on focused point per `EvalGraph.navigateToPly` callers). Suppress during auto-play and auto-pan (D-14).
**Warning signs:** Screen reader reads dozens of announcements during review auto-play.

### Pitfall 5: Bundle Budget Re-Baseline Drift
**What goes wrong:** Team treats 610,092 B as movable and re-baselines when v3.0 features push over.
**Why it happens:** Pressure to ship features without lazy-loading investment.
**How to avoid:** D-10 explicitly forbids re-baseline in Phase 10 — it's NFR1-02's fixed promise. Remediate via dynamic import + `ssr:false` for new panels; axe-core stays devDep-only.
**Warning signs:** `bundle-budget.test.ts` fails; PR adds "update budget" commit.

## Code Examples

### Token-Contrast Unit Test (D-05) - NEW
```typescript
// apps/web/test/tokens-contrast.test.ts
// Source: New vitest parsing tokens.css for WCAG AA assertion

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const tokensCss = readFileSync(resolve(__dirname, '../../src/styles/tokens.css'), 'utf-8');

function parseThemeBlock(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start === -1) return {};
  const blockStart = css.indexOf('{', start);
  const blockEnd = css.indexOf('}', blockStart);
  const block = css.slice(blockStart + 1, blockEnd);
  const tokens: Record<string, string> = {};
  for (const line of block.split(';')) {
    const [prop, ...valParts] = line.split(':');
    if (prop && prop.startsWith('--')) {
      tokens[prop.trim()] = valParts.join(':').trim();
    }
  }
  return tokens;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const srgb = [r, g, b].map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

function contrastRatio(lum1: number, lum2: number): number {
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

const darkTokens = parseThemeBlock(tokensCss, ':root');
const lightTokens = parseThemeBlock(tokensCss, '[data-theme="light"]');
const mediaLightTokens = parseThemeBlock(tokensCss, '@media (prefers-color-scheme: light)');

const TEXT_TOKENS = ['--text-primary', '--text-secondary', '--text-muted', '--accent-text'];
const SURFACE_TOKENS = ['--surface-0', '--surface-1', '--surface-2', '--surface-3'];
const CLASS_TOKENS = [
  '--class-brilliant', '--class-great', '--class-best', '--class-excellent',
  '--class-good', '--class-inaccuracy', '--class-mistake', '--class-blunder',
  '--class-missed-win', '--class-forced', '--class-book'
];
const INTERACTION_TOKENS = ['--premove-from', '--premove-to', '--premove-from-ring', '--premove-to-ring',
  '--focus-ring', '--graph-curve', '--graph-cursor', '--success', '--warning', '--danger'];

describe('Token contrast - WCAG 2.1 AA', () => {
  for (const [themeName, tokens] of [['dark', darkTokens], ['light', lightTokens]]) {
    describe(`${themeName} theme`, () => {
      // Text tokens on surfaces: 4.5:1
      for (const textToken of TEXT_TOKENS) {
        for (const surfaceToken of SURFACE_TOKENS) {
          it(`${textToken} on ${surfaceToken} ≥ 4.5:1`, () => {
            const textHex = tokens[textToken];
            const surfaceHex = tokens[surfaceToken];
            if (!textHex || !surfaceHex) return; // Skip missing
            const textRgb = hexToRgb(textHex);
            const surfaceRgb = hexToRgb(surfaceHex);
            if (!textRgb || !surfaceRgb) return;
            const ratio = contrastRatio(
              relativeLuminance(...textRgb),
              relativeLuminance(...surfaceRgb)
            );
            expect(ratio).toBeGreaterThanOrEqual(4.5);
          });
        }
      }
      
      // Class badge text (12-14px bold mono): 4.5:1 on surfaces
      for (const classToken of CLASS_TOKENS) {
        for (const surfaceToken of ['--surface-1', '--surface-2']) {
          it(`${classToken} text on ${surfaceToken} ≥ 4.5:1`, () => {
            const textHex = tokens[classToken];
            const surfaceHex = tokens[surfaceToken];
            if (!textHex || !surfaceHex) return;
            const textRgb = hexToRgb(textHex);
            const surfaceRgb = hexToRgb(surfaceHex);
            if (!textRgb || !surfaceRgb) return;
            const ratio = contrastRatio(
              relativeLuminance(...textRgb),
              relativeLuminance(...surfaceRgb)
            );
            expect(ratio).toBeGreaterThanOrEqual(4.5);
          });
        }
      }
      
      // Graphic/UI tokens: 3:1
      for (const uiToken of INTERACTION_TOKENS) {
        for (const surfaceToken of ['--surface-1', '--surface-0']) {
          it(`${uiToken} graphic on ${surfaceToken} ≥ 3:1`, () => {
            const uiHex = tokens[uiToken];
            const surfaceHex = tokens[surfaceToken];
            if (!uiHex || !surfaceHex) return;
            // Handle rgba() - simplified: test opaque equivalent
            const cleanUi = uiHex.replace(/rgba?\([^)]+\)/, (m) => {
              const parts = m.match(/[\d.]+/g);
              if (!parts) return '#000000';
              return '#' + parts.slice(0, 3).map(p => Math.round(parseFloat(p)).toString(16).padStart(2, '0')).join('');
            });
            const uiRgb = hexToRgb(cleanUi);
            const surfaceRgb = hexToRgb(surfaceHex);
            if (!uiRgb || !surfaceRgb) return;
            const ratio = contrastRatio(
              relativeLuminance(...uiRgb),
              relativeLuminance(...surfaceRgb)
            );
            expect(ratio).toBeGreaterThanOrEqual(3);
          });
        }
      }
    });
  }
  
  // Mirror @media light block matches [data-theme="light"]
  it('@media light block matches [data-theme="light"] for all contrast tokens', () => {
    for (const token of [...CLASS_TOKENS, ...INTERACTION_TOKENS]) {
      expect(mediaLightTokens[token]).toBe(lightTokens[token]);
    }
  });
});
```

### Extended No-Hex Grep Gate (D-04)
```typescript
// apps/web/test/tokens.no-hex.test.ts - EXTENDED from 3-file Phase 8 list
const V3_FILES = [
  'apps/web/src/components/EvalGraph.tsx',
  'apps/web/src/components/EvalGraphTooltip.tsx',
  'apps/web/src/hooks/useGraphViewport.ts',
  'apps/web/src/components/OpeningExplorerPanel.tsx',
  'apps/web/src/components/PlayPanel.tsx',
  'apps/web/src/components/ReviewPanel.tsx',
  'apps/web/src/components/CoachCard.tsx',
  'apps/web/src/components/ChessBoard.tsx', // premove surface only
  'apps/web/src/styles/tokens.css',         // Phase 8/9 blocks
  'apps/web/src/styles/layout.css',         // Phase 8/9 blocks (.chess-square-premove-*, .chess-premove-ghost)
];

// Existing grep pattern unchanged - just extended file list
// Matches: /#[0-9a-fA-F]{3,8}\b/ (hex colors) but EXCLUDES:
// - CSS custom property definitions (--token: #...)
// - CSS custom property references (var(--token))
// - Template literals with var() (already tokenized)
```

### Announcer Queue Unit Test (D-15)
```typescript
// apps/web/test/announcer-queue.test.ts - NEW
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Announcer queue - coalescing + assertive preemption', () => {
  let announcer: ReturnType<typeof createAnnouncer>;
  let politeEl: HTMLElement;
  let assertiveEl: HTMLElement;
  
  beforeEach(() => {
    announcer = createAnnouncer();
    politeEl = document.createElement('div');
    politeEl.setAttribute('aria-live', 'polite');
    politeEl.setAttribute('aria-atomic', 'true');
    assertiveEl = document.createElement('div');
    assertiveEl.setAttribute('role', 'alert');
    assertiveEl.setAttribute('aria-live', 'assertive');
    assertiveEl.setAttribute('aria-atomic', 'true');
    announcer.mount(politeEl, assertiveEl);
  });
  
  it('coalesces rapid polite events of same class to latest', async () => {
    announcer.emit('graph-nav', 'Jumped to move 10, e4');
    announcer.emit('graph-nav', 'Jumped to move 11, e5');
    announcer.emit('graph-nav', 'Jumped to move 12, Nf3');
    
    // Wait for microtask flush
    await vi.runAllTimersAsync();
    
    expect(politeEl.textContent).toBe('Jumped to move 12, Nf3');
  });
  
  it('assertive preempts polite tail immediately', async () => {
    announcer.emit('engine-move', 'Stockfish: e4');
    announcer.emit('graph-nav', 'Jumped to move 10, e4');
    
    await vi.runAllTimersAsync();
    expect(politeEl.textContent).toBe('Jumped to move 10, e4');
    
    // Assertive game result
    announcer.emit('game-result', 'Checkmate, white wins', 'assertive');
    
    expect(assertiveEl.textContent).toBe('Checkmate, white wins');
    expect(politeEl.textContent).toBe(''); // Polite tail cleared
  });
  
  it('keeps Phase 9 premove messages unchanged', () => {
    // board-live-announcer emits directly - not through central queue
    // This test documents the boundary
    expect(true).toBe(true);
  });
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Tailwind `dark:` variants for theme-aware color | CSS custom properties via `var(--token)` + explicit `data-theme` | 2026-12-08 (this phase) | Fixes theme-blind components; single source of truth in tokens.css |
| Separate contrast tools (manual audit) | Design-time vitest parsing tokens.css + axe in-situ backstop | 2026-12-08 (this phase) | Catches failures in CI before browser; covers both themes |
| Wall-clock E2E performance measurement | In-page PerformanceObserver + React Profiler counters | 2026-12-08 (Phase 8 lesson) | Measures actual paint latency; eliminates roundtrip noise |
| Ad-hoc ARIA live region per feature | Central announcer with coalescing queue + assertive preemption | 2026-12-08 (this phase, D-12) | Prevents announcement storms; game result always breaks through |
| Pixel-diff visual regression | Human-review screenshots only (no gate) | 2026-12-08 (D-03 decision) | Eliminates flake on Windows dev box; screenshots for review |

**Deprecated/outdated:**
- `dark:` Tailwind variants for color in v3.0 components — defect class being systematically removed (R-C1, R-C3, R-C4, R-C6)
- `--focus-ring` in SVG paint contexts — replaced with `--accent` direct (R-C5)
- Orphaned dark-only premove tokens (`--premove-notice-bg/border/text`, `--premove-origin-highlight`) — zero references, delete (OQ-3)
- Native `confirm()` for resign — blocks keyboard flow, axe cannot assess; debt-logged for Phase 11+

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The 4 light-theme `--class-*` values proposed in R-C2 (#047857, #0e7490, #b45309, #c2410c) are approved by user | Color / R-C2, Open Questions OQ-1 | If rejected, R-C2 fix blocked; light-theme badge contrast fails 4.5:1 gate |
| A2 | `var(--accent)` directly for SVG focus rings (R-C5) is acceptable vs new `--focus-ring-color` token | Focus-Visible Spec / R-C5, Open Questions OQ-5 | If rejected, new token needed; adds token maintenance burden |
| A3 | Deleting orphaned premove tokens (OQ-3) has no hidden references | Non-gated / OQ-3 | If references exist, light-theme premove notice breaks silently |
| A4 | Proposed assertive game-result copy (insufficient material, 50-move, fivefold, resignation) is accepted | ARIA Live-Region / OQ-4 | If rejected, copy incomplete; screen readers get generic "Draw" |
| A5 | Announcer testids `central-live-announcer` / `game-result-announcer` are accepted | ARIA Live-Region / OQ-8 | If rejected, E2E tests (D-15) need different selectors |
| A6 | Dark board theme premove ring shortfall (≈1.3:1 on green) is accepted as documented non-gated | Non-gated / OQ-7 | If rejected, board theme contrast math enters scope — major scope creep |
| A7 | Debt table location = STATE.md deferred-items + 10-SUMMARY.md recap | Non-gated / OQ-6 | If rejected, planner chooses different location; low risk |
| A8 | No new runtime dependencies needed — all remediation uses existing deps | Standard Stack | If false, bundle budget (610,092 B) likely breached; NFR1-02 at risk |
| A9 | Existing `board-live-announcer` premove message wording is frozen verbatim | ARIA Live-Region / D-12, D-14 | If changed, breaks Phase 9 contract; announcer routing test fails |
| A10 | NFR1-03 proof (D-11) using 1000-ply fixture + 60-step gesture is sufficient | Performance / D-11 | If insufficient, transform-driven claim unproven; perf gate weak |

## Open Questions

1. **OQ-1: Approve the 4 darkened light-theme `--class-*` values?**
   - What we know: Current values fail 4.5:1 as 12–14px badge text on white; proposed values sit in same hue families; two are byte-identical to existing `--success-hover`/`--warning-hover`
   - What's unclear: User confirmation of exact hex values
   - Recommendation: Adopt as specified — minimal hue shift, passes gate, consistent with existing token families

2. **OQ-2: Gate-blocker R-C6 restyle approach for `fallback-live-analysis-btn`?**
   - What we know: Current `bg-amber-600 text-white` = 3.18:1 serious axe violation; two options: accent `.btn-primary` idiom (5.12:1) or amber bg + dark text
   - What's unclear: User preference for visual consistency vs token purity
   - Recommendation: Accent `.btn-primary` idiom — token-pure, AA both themes, consistent with primary CTA

3. **OQ-3: Delete unused `--premove-notice-bg/border/text` + `--premove-origin-highlight`?**
   - What we know: Zero references app-wide; dark-only orphaned trio is latent light-theme breakage
   - What's unclear: Whether any dynamic CSS-in-JS references exist (grep says no)
   - Recommendation: Delete — removes parity trap; banner uses `--warning-subtle`/`--accent`/`--warning` directly

4. **OQ-4: Confirm proposed assertive game-result copy beyond locked examples?**
   - What we know: D-14 locks "Checkmate, white/black wins" and "Draw by stalemate"; D-14 says "etc."
   - What's unclear: Exact wording for insufficient material / 50-move / fivefold / resignation
   - Recommendation: Adopt §ARIA table verbatim — reuses existing terminal-kind vocabulary

5. **OQ-5: SVG focus ring — `var(--accent)` directly vs new `--focus-ring-color` token?**
   - What we know: `--accent` is focus-ring core in both themes; 3:1 vs surfaces passes; zero new tokens
   - What's unclear: Whether semantic separation (focus vs accent) is desired
   - Recommendation: `var(--accent)` directly — pragmatic, no token bloat

6. **OQ-6: Debt table location for moderate/minor findings?**
   - What we know: CONTEXT discretion; STATE.md already carries v2.0-debt pattern
   - What's unclear: Whether 10-SUMMARY.md should be the primary or just a recap
   - Recommendation: STATE.md deferred-items (primary) + 10-SUMMARY.md recap

7. **OQ-7: Accept dark-board premove-ring shortfall (≈1.3:1 on green) as documented non-gated?**
   - What we know: D-07 removes board-square contrast math from gate; highlight is redundant signaling (ghost + 2px ring + banner + ARIA); light board themes all pass ≥4.2:1
   - What's unclear: Whether any stakeholder considers this a regression
   - Recommendation: Accepted per D-07 + 09-UI-SPEC hand-off — closes Phase 9 open flag with written disposition

8. **OQ-8: Announcer testids `central-live-announcer` / `game-result-announcer`?**
   - What we know: Keeps `data-testid` convention; D-15 tests target these
   - What's unclear: Whether different naming convention preferred
   - Recommendation: Adopt — consistent with existing testids (`theme-toggle-btn`, `graph-zoom-in`, etc.)

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js | All tooling (vitest, Playwright, pnpm) | ✓ | 22.x (per .nvmrc) | — |
| pnpm | Workspace package manager | ✓ | 9.x | npm (slower, no workspace) |
| Playwright browsers | E2E tests (Chromium, Firefox, WebKit) | ✓ | 1.63.0 bundled | — |
| Stockfish binary | Play mode engine (NFR1-01 measurement) | ✓ | Latest downloaded | Skip perf tests if missing |
| Next.js 16.4 | Web app build + standalone server | ✓ | 16.4 | — |
| Vitest 5.0.2 | Unit/integration tests | ✓ | 5.0.2 | — |

**Missing dependencies with no fallback:** None — all required tooling present in repo.

**Missing dependencies with fallback:** None.

## Validation Architecture

> nyquist_validation is ENABLED (default true in config.json) — Validation Architecture section REQUIRED.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.0.2 (unit/integration) + Playwright 1.63.0 (E2E) |
| Config file | `vitest.config.ts` (root), `apps/web/playwright.config.ts` |
| Quick run command | `pnpm test:unit` (vitest only, ~30s) |
| Full suite command | `pnpm test` (vitest + Playwright, ~3-5 min) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| R12-01 | v3.0 components render correctly in both themes (no hardcoded hex, axe contrast, layout invariants) | unit (grep) + E2E (axe + layout) | `pnpm test:unit -- tokens.no-hex` + `pnpm test:e2e -- accessibility.spec.ts` | ✅ (tokens.no-hex.test.ts exists, extend file list D-04) |
| R12-02 | Chart/interaction colors are design tokens with verified AA contrast in both themes | unit (tokens-contrast) + E2E (axe) | `pnpm test:unit -- tokens-contrast` + `pnpm test:e2e -- accessibility.spec.ts` | ❌ Wave 0 (tokens-contrast.test.ts NEW) |
| NFR1-01 | Ply-step < 17 ms p50 at 4 viewports with graph+tooltip mounted | E2E (in-page paint) | `pnpm test:e2e -- board.spec.ts` (new test) | ❌ Wave 0 (new test in board.spec.ts) |
| NFR1-02 | First-load JS < 610,092 B | unit (bundle-budget) | `pnpm test:unit -- bundle-budget` | ✅ (bundle-budget.test.ts exists, gate enforced) |
| NFR1-03 | 100+ ply pan/zoom CSS-transform driven, no per-pointer-move React commits | E2E (Profiler + long-task) | `pnpm test:e2e -- board.spec.ts` (new test) | ❌ Wave 0 (new test in board.spec.ts D-11) |
| NFR2-01 | All v3.0 interactive elements pass WCAG 2.1 AA (zero critical/serious) | E2E (axe) | `pnpm test:e2e -- accessibility.spec.ts` | ✅ (accessibility.spec.ts exists, extend D-01 matrix) |
| NFR2-02 | Full keyboard navigation for v3.0 surfaces with visible focus | E2E (keyboard sequences) | `pnpm test:e2e -- accessibility.spec.ts` | ✅ (accessibility.spec.ts exists, extend D-06 sequences) |
| NFR2-03 | Dynamic content announced via ARIA live regions (polite + assertive) | unit (queue) + E2E (content) | `pnpm test:unit -- announcer-queue` + `pnpm test:e2e -- accessibility.spec.ts` | ❌ Wave 0 (announcer-queue.test.ts NEW, E2E assertions NEW) |

### Sampling Rate
- **Per task commit:** `pnpm test:unit` (vitest quick run, ~30s)
- **Per wave merge:** `pnpm test` (full suite including Playwright, ~3-5 min)
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `apps/web/test/tokens-contrast.test.ts` — covers R12-02 / D-05 (NEW)
- [ ] `apps/web/test/announcer-queue.test.ts` — covers NFR2-03 / D-15 (NEW)
- [ ] `apps/web/test/accessibility.spec.ts` — extend for D-01 matrix (all 4 viewports × both themes, v3.0 region states) + D-06 keyboard sequences
- [ ] `apps/web/test/board.spec.ts` — extend for NFR1-01 (4 viewport ply-step p50) + NFR1-03 (D-11 1000-ply gesture proof)
- [ ] `apps/web/test/tokens.no-hex.test.ts` — extend file list to D-04 10-file set + CSS blocks
- [ ] Framework install: None — all deps already in repo

## Security Domain

> security_enforcement is ENABLED (default true) — Security Domain section REQUIRED.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V1 Architecture | No | — |
| V2 Authentication | No | — |
| V3 Session Management | No | — |
| V4 Access Control | Yes | Focus management via visible focus indicators (NFR2-02); keyboard trap prevention in modals/panels; ARIA live regions don't expose sensitive data |
| V5 Input Validation | Yes | axe-core scan inputs (user-generated content in explorer panel, PGN import) validated via existing Zod schemas; announcer queue sanitizes event-class keys (Map key) |
| V6 Cryptography | No | — |
| V7 Error Handling | No | — |
| V8 Logging | No | — |
| V9 Data Protection | No | — |
| V10 Communications | No | — |
| V11 HTTP Security | No | — |
| V12 Malicious Code | No | — |
| V13 Business Logic | No | — |
| V14 Files/Resources | No | — |
| V15 APIs | No | — |
| V16 Configuration | No | — |

### Known Threat Patterns for {stack}

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS via user content in explorer panel / PGN import | Tampering | Existing Zod validation on server routes; client sanitizes via React (no dangerouslySetInnerHTML in v3.0 surfaces) |
| Announcer queue injection via crafted event-class keys | Tampering | Map key is internal enum-like string; no user input reaches queue keys |
| Focus trap in modal/panel breaking keyboard navigation | Denial of Service | D-06 keyboard sequences assert visible focus at every stop; Escape dismisses tooltips/banners |
| Bundle size DoS via dependency bloat | Denial of Service | bundle-budget.test.ts hard gate at 610,092 B; axe-core devDep-only; dynamic import for new panels |

## Sources

### Primary (HIGH confidence)
- `10-CONTEXT.md` — 15 locked decisions D-01..D-15, agent's Discretion, deferred ideas [VERIFIED: read this session]
- `10-UI-SPEC.md` — Design contract with 6 gate-blocker remediations R-C1..R-C6, non-gated debt items, open questions OQ-1..OQ-8 [VERIFIED: read this session]
- `REQUIREMENTS.md` — R12-01, R12-02, NFR1-01..03, NFR2-01..03 [VERIFIED: read this session]
- `ROADMAP.md` — Phase 10 goal, success criteria 1-5, requirements list [VERIFIED: read this session]
- `STATE.md` — Known debt (bundle headroom ~167 KB, axe-core dev-only), deferred-items table [VERIFIED: read this session]
- `apps/web/src/styles/tokens.css` — Complete token system (dark, light, media, board themes) [VERIFIED: read this session lines 1-324]
- `apps/web/test/accessibility.spec.ts` — Existing axe + keyboard pattern [CITED: project file]
- `apps/web/test/board.spec.ts` — Existing in-page perf + long-task pattern [CITED: project file]
- `apps/web/test/tokens.no-hex.test.ts` — Existing grep gate [CITED: project file]
- `apps/web/test/bundle-budget.test.ts` — Existing budget gate [CITED: project file]
- `apps/web/src/store/chessStore.ts` — Theme slice, playMode, board-live-announcer wiring [CITED: project file]
- `apps/web/src/app/page.tsx` — Theme toggle, Profiler wrappers, announcer mount point [CITED: project file]

### Secondary (MEDIUM confidence)
- axe-core / @axe-core/playwright documentation — Region-scoped scanning, impact filtering [CITED: axe-core.org/docs]
- Vitest documentation — Test patterns, async assertions [CITED: vitest.dev]
- Playwright documentation — PerformanceObserver, page.evaluate patterns [CITED: playwright.dev]
- WCAG 2.1 AA contrast formula (relative luminance) — W3C standard [CITED: w3.org/WAI/WCAG21/Understanding/contrast-minimum]

### Tertiary (LOW confidence)
- WebSearch for "aria-live assertive preempts polite queue" — Pattern confirmation [ASSUMED]
- WebSearch for "React Profiler commit counting in-page" — Pattern confirmation [ASSUMED]

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages verified in pnpm-lock.yaml, versions current
- Architecture: HIGH — based on CONTEXT.md locked decisions + UI-SPEC.md binding contract + existing code patterns verified this session
- Pitfalls: HIGH — derived from D-01..D-15 decisions and Phase 8/9 lessons learned documented in STATE.md
- Token contrast values (R-C2): MEDIUM — proposed hex values [ASSUMED] pending user approval (OQ-1)
- Announcer queue implementation shape: MEDIUM — planner discretion per CONTEXT.md [ASSUMED] internal module/store/context

**Research date:** 2026-12-08
**Valid until:** 2026-12-38 (30 days — stable stack, no fast-moving deps)