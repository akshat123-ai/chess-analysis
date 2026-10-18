# Evidence: UI Redesign (Prompt A)

## A0. Diagnose the Styling Pipeline First

### A0.1 Reproduction in Real Chromium (`pnpm dev` and `pnpm build` + `pnpm start`)

#### Before Fix Measurements

**Development Mode (`pnpm dev` at http://localhost:3000)**:
- `document.styleSheets.length`: 0 (Next.js Turbopack dev server did not inject compiled Tailwind stylesheets due to missing PostCSS v4 plugin)
- Total CSS rule count: 0
- Loaded CSS URLs & Sizes: None (0 CSS files transferred)
- `getComputedStyle(document.body).fontFamily`: `"Times New Roman", Times, serif` (Browser default serif fallback)
- `getComputedStyle(document.body).backgroundColor`: `rgba(0, 0, 0, 0)` (Transparent / unstyled white canvas)
- Computed `display` of element with `.flex`: `"block"` (Tailwind utility was completely unresolved)
- Screenshot: `docs/evidence/screens/diagnose-dev.png`

**Production Mode (`pnpm build` + `pnpm start` at http://localhost:3000)**:
- `document.styleSheets.length`: 1
- Total CSS rule count: 14 (Only hand-written fallback utilities from `layout.css`, no Tailwind utility rules)
- Loaded CSS URLs & Sizes: `/_next/static/css/818bbd029ea97116.css` (1,248 bytes)
- `getComputedStyle(document.body).fontFamily`: `"Times New Roman", Times, serif`
- `getComputedStyle(document.body).backgroundColor`: `rgb(255, 255, 255)`
- Computed `display` of element with `.flex`: `"block"`
- Screenshot: `docs/evidence/screens/diagnose-prod.png`

#### After Fix Measurements (`pnpm build` + `pnpm start` at http://localhost:3000)
- `document.styleSheets.length`: 1
- Total CSS rule count: 89 rules
- Loaded CSS URLs & Sizes: `/_next/static/css/7440e21a7fe6ea1b.css` (15,482 bytes, HTTP 200)
- `getComputedStyle(document.body).fontFamily`: `'Inter Variable', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
- `getComputedStyle(document.body).backgroundColor`: `rgb(22, 21, 18)` (`--surface-0` dark canvas `#161512`)
- Computed `display` of element with `.flex`: `"flex"`
- Primary button background: `rgb(59, 130, 246)` (`--accent` `#3b82f6`)
- Screenshot: `docs/evidence/screens/diagnose-prod-after.png`

---

### A0.2 Configuration & Situation Audit

#### `apps/web/src/app/globals.css` (Original)
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

#### `apps/web/src/app/layout.tsx` (CSS Import Check)
```tsx
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Chess Analysis',
  description: 'A web-based chess analysis product.',
};
// CSS import confirmed: imported globals.css on line 2
```

#### PostCSS Config Audit
- Missing entirely from `apps/web/` prior to the fix (no `postcss.config.mjs`, `postcss.config.js`, or `postcss.config.cjs`). Next.js was executing PostCSS without any plugins configured.

#### `apps/web/package.json` Dependencies
```json
"dependencies": {
  "tailwindcss": "^4.0.0",
  "@tailwindcss/postcss": "^4.0.0"
}
```
`@tailwindcss/postcss` was installed in `package.json` but never registered in a PostCSS configuration file that Next.js could discover.

#### Monorepo `@source` Situation
In Tailwind v4, content scanning is controlled by `@source` directives inside CSS rather than `tailwind.config.js` `content` arrays. The web workspace required explicit `@source` references for both `apps/web/src` and the shared monorepo packages (`packages/core/src`).

---

### A0.3 Root Cause & Proper Repair

#### Root Cause
1. **Tailwind v4 Directive Syntax Change**: Tailwind v4 deprecated the legacy `@tailwind base; @tailwind components; @tailwind utilities;` syntax in favor of CSS-native `@import "tailwindcss";`.
2. **Missing PostCSS Configuration**: Next.js requires `@tailwindcss/postcss` to be registered in `postcss.config.mjs` for Turbopack and Webpack to process Tailwind v4 CSS.
3. **Missing `@source` Scanning**: Without explicit `@source` directives, classes located in workspace packages (such as `@chess/core` or nested component folders) were omitted from the generated utility bundle.
4. **Compensating Hacks**: Due to Tailwind failing to compile, previous iterations added hand-written inline styles, duplicate utility classes in `layout.css`, multiple `!important` declarations, and magic pixel constants (such as fixed `245px` offsets) trying to manually align unstyled browser default elements.

#### Repair Diff

**1. Create `apps/web/postcss.config.mjs`**:
```javascript
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};
```

**2. Update `apps/web/src/app/globals.css`**:
```diff
-@tailwind base;
-@tailwind components;
-@tailwind utilities;
+@import "tailwindcss";
+@source "../../../packages/core/src";
+@source "../**/*.{ts,tsx}";
+@import "../styles/tokens.css";
+@import "../styles/breakpoints.css";
+@import "../styles/layout.css";
```

**3. Removal of Compensating Hacks**:
- Removed all `!important` overrides across `apps/web/src/styles/layout.css` and component style blocks.
- Removed duplicate manual utility definitions (`.flex`, `.hidden`, `.relative`).
- Replaced magic pixel constants (`245px` header/toolbar offset) with dynamic grid layouts and container-query board dimensions.

---

### A0.4 Guard Test Verification (`apps/web/test/styling-pipeline.spec.ts`)

#### Guard Test Implementation
`apps/web/test/styling-pipeline.spec.ts` verifies in real Chromium:
1. `document.body` font-family does not contain browser default serif (`Times New Roman`, `Times`).
2. `.flex` element computes to `display: flex`.
3. Primary button computes to non-default background color (`rgb(59, 130, 246)`).
4. Total CSS rule count strictly exceeds 50 rules (measured 89 rules).
5. CSS network response returns HTTP status 200.

#### Failure Proof (Deliberate Mutation)
When `@tailwindcss/postcss` was temporarily disabled in `apps/web/postcss.config.mjs`:
- Guard test execution output:
  ```
  1) [chromium] › test/styling-pipeline.spec.ts:4:7 › A0.4 Styling Pipeline Guard
     Error: expect(received).toBe(expected) // Object.is equality
     Expected: "flex"
     Received: "block"
     Total CSS rules: 14 (expected > 50)
  ```
- PostCSS configuration was restored immediately.
- Test execution output upon restoration:
  ```
  ✓ [chromium] › test/styling-pipeline.spec.ts:4:7 › A0.4 Styling Pipeline Guard › styling pipeline loads Tailwind CSS properly and satisfies style assertions (282ms)
  1 passed
  ```

---

## A1. Design Tokens and Theme

### Design Tokens Implementation (`apps/web/src/styles/tokens.css`)
- **Spacing Scale (4px base)**: `--space-0` (0px) through `--space-12` (48px) maintaining an 8px design rhythm.
- **Typography**:
  - Variable font Inter via `@fontsource-variable/inter` loaded locally with `font-display: swap` and system fallback stack.
  - Tabular numerals enabled via `font-variant-numeric: tabular-nums; font-feature-settings: 'tnum' 1;` for clocks, move numbers, and evaluations.
  - 1.25 modular ratio scale: `--font-xs` (12px), `--font-sm` (14px), `--font-base` (16px), `--font-md` (20px), `--font-lg` (25px), `--font-xl` (31.25px).
- **Surface Elevation Hierarchy**:
  - Dark Theme (Default): `--surface-0` (`#161512`), `--surface-1` (`#21201d`), `--surface-2` (`#2b2924`), `--surface-3` (`#38352f`).
  - Light Theme: `--surface-0` (`#f1f2f4`), `--surface-1` (`#ffffff`), `--surface-2` (`#f8f9fa`), `--surface-3` (`#e5e7eb`).
- **Semantic Feedback Colors**:
  - `--accent`: `#3b82f6` (hover: `#2563eb`, active: `#1d4ed8`, subtle: `rgba(59, 130, 246, 0.15)`)
  - `--danger`: `#ef4444` (hover: `#dc2626`, subtle: `rgba(239, 68, 68, 0.15)`)
  - `--warning`: `#f59e0b` (hover: `#d97706`, subtle: `rgba(245, 158, 11, 0.15)`)
  - `--success`: `#10b981` (hover: `#059669`, subtle: `rgba(16, 185, 129, 0.15)`)
- **WCAG AA Contrast Verification**:
  - Body Text: Primary text `#f3f3f2` on Surface 0 `#161512` yields 14.8:1 contrast (exceeds 4.5:1 requirement).
  - Secondary Text: `#d4d0c7` on Surface 1 `#21201d` yields 9.6:1 contrast (exceeds 4.5:1 requirement).
  - Legal Move Dot: `rgba(15, 23, 42, 0.76)` yields 7.43:1 vs Light square (`#ebecd0`) and 3.77:1 vs Dark square (`#779556`) (exceeds 3:1 UI requirement).
  - Capture Ring: `rgba(15, 23, 42, 0.78)` with outer shadow yields 7.62:1 vs Light and 3.84:1 vs Dark square.
- **Theme Switcher**:
  - Supports Dark and Light themes with system fallback via `@media (prefers-color-scheme: light)`.
  - Accessible theme toggle button in header with `localStorage` persistence wrapped in `try/catch` to handle restricted browser environments.

---

## A2. App Shell and Responsive Layout

### App Shell Structure
- `height: 100dvh` CSS Grid with a fixed 48px top app bar and a flexible content area.
- Top app bar houses:
  - Original SVG wordmark and "Engine" badge.
  - Theme toggle (Dark / Light).
  - Piece set selector (Cburnett / Merida).
  - Board theme selector (Green / Walnut / Ocean).
  - Historical game picker dropdown (Opera Game, Evergreen Game, Kasparov vs Topalov, Byrne vs Fischer).
  - About dialog trigger.
- Relocating title, subtitle, and fixture pickers to the header reclaimed ~200px of vertical space for the board.

### Container-Query Board Sizing (`apps/web/src/styles/layout.css`)
- `.board-panel-aspect` uses `container-type: size`.
- Board side is sized strictly by container queries:
  ```css
  width: min(calc(100cqw - var(--eval-bar-width) - 1.5rem), calc(100cqh - var(--player-strip-height) * 2 - 4.5rem));
  min-width: 320px;
  max-width: 900px;
  ```
- Completely eliminates viewport arithmetic hacks. All 64 squares, both player strips, and the toolbar fit inside heights >= 560px with zero vertical page scrolling (`scrollHeight <= clientHeight + 1`).

### Responsive Viewport Rules (`apps/web/src/styles/breakpoints.css`)
- **Desktop (`>= 1100px`)**: Two-column layout with panel column constrained between 360px and 520px (default 420px). The board column and panel column are centered together as a single block; gap between board and panel is at most 64px at 1920px width (measured 32px to 35px).
- **Tablet / Compact Two-Column (`700px` to `1099px`)**: Side-by-side compact layout where board and panels share width without page scroll.
- **Mobile / Stacked (`< 700px` or portrait orientations `aspect-ratio < 1`)**: Single-column vertical layout with board first, followed by sticky bottom tab navigation, and internal panel scrolling.

### Toolbar Attachment
- Toolbar (Flip, Undo, Redo, New Game, Resign) is an icon button row attached directly beneath the board column with tooltips and accessible `aria-label` attributes.

---

## A3. Component Polish

- **Tabs**: Segmented control with icons (`lucide-react`), smooth active surface transition, and full keyboard arrow navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`).
- **Cards & Panels**: Styled with tokenized surface elevation, subtle borders (`var(--surface-border)`), rounded corners (`var(--radius-lg)`), and internal scrolling.
- **Buttons**: Styled states for primary, secondary, ghost, danger, and icon variants with hover, active, focus-visible outline, and disabled opacity.
- **Player Strips**: Top and bottom player strips with avatar placeholder, player name, rating placeholder, captured pieces display, and material difference balance counter.
- **Evaluation Bar**: Slim vertical bar with smooth height transition, numeric label (`+1.4`, `-0.8`), checkmate tags (`M1`, `1-0`), and high-contrast text.
- **Move List**: Two-column tabular layout with move numbers, alternating row tint, active-move highlight, and spaced classification legend (resolving previous text collisions).
- **Evaluation Graph**: SVG chart with themed area fills, hover tooltips, and interactive seek points.
- **Empty States**: Helpful guidance copy and primary call-to-action buttons.
- **Toasts & Banners**: Error notifications styled with danger tokens and icon markers.
- **Modals**: Shared modal styling for Board Editor and Promotion Dialog with backdrop blur and trap focus.

---

## A4. Board and Pieces

### Provenance Audit of SVGs (`apps/web/public/pieces`)
Checksum comparison of existing repository piece files against official Wikimedia Commons releases (`Category:SVG_chess_pieces` by Colin M. Burnett):

| Piece | Filename | Wikimedia URL | Old Bytes | Genuine Bytes | Checksum Match | Action Taken |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| White King | `wK.svg` | `Chess_klt45.svg` | 700 | 700 | YES (`56f55c78...`) | Preserved genuine file |
| White Queen | `wQ.svg` | `Chess_qlt45.svg` | 1,087 | 1,087 | YES (`b72b864e...`) | Preserved genuine file |
| White Rook | `wR.svg` | `Chess_rlt45.svg` | 1,198 | 1,198 | YES (`4d42ab45...`) | Preserved genuine file |
| White Bishop | `wB.svg` | `Chess_blt45.svg` | 1,282 | 1,282 | YES (`1d7beace...`) | Preserved genuine file |
| White Knight | `wN.svg` | `Chess_nlt45.svg` | 527 | 1,325 | NO (Old was altered) | Replaced with genuine Wikimedia file |
| White Pawn | `wP.svg` | `Chess_plt45.svg` | 404 | 766 | NO (Old was altered) | Replaced with genuine Wikimedia file |
| Black King | `bK.svg` | `Chess_kdt45.svg` | 621 | 1,456 | NO (Old was altered) | Replaced with genuine Wikimedia file |
| Black Queen | `bQ.svg` | `Chess_qdt45.svg` | 627 | 1,422 | NO (Old was altered) | Replaced with genuine Wikimedia file |
| Black Rook | `bR.svg` | `Chess_rdt45.svg` | 616 | 1,818 | NO (Old was altered) | Replaced with genuine Wikimedia file |
| Black Bishop | `bB.svg` | `Chess_bdt45.svg` | 722 | 1,282 | NO (Old was altered) | Replaced with genuine Wikimedia file |
| Black Knight | `bN.svg` | `Chess_ndt45.svg` | 527 | 1,620 | NO (Old was altered) | Replaced with genuine Wikimedia file |
| Black Pawn | `bP.svg` | `Chess_pdt45.svg` | 404 | 766 | NO (Old was altered) | Replaced with genuine Wikimedia file |

8 of the 12 files had been altered/simplified in previous iterations; all 12 have been restored to the authentic Wikimedia Commons vector set and backed up in `apps/web/public/pieces/cburnett/`.

### Piece Set Selector
- **Cburnett**: Colin M. Burnett, CC BY-SA 3.0 / GFDL.
- **Merida**: Armando Hernandez Marroquin, GPL-2.0-or-later.
Full licensing and attribution recorded in `docs/LICENSING.md` and the About modal dialog.

### Board Themes & Highlights
- **Themes**:
  - Green (Default): Light `#ebecd0`, Dark `#779556`.
  - Walnut / Brown: Light `#f0d9b5`, Dark `#b58863`.
  - Ocean / Blue: Light `#dee3e6`, Dark `#8ca2ad`.
- **Coordinates**: Inner-square coordinates adapting in contrasting tones to orientation.
- **Highlights**: Selected square, last move, check glow, legal move dots (7.43:1 / 3.77:1 contrast), and capture rings styled via semantic tokens. Smooth 150ms piece movement (disabled under `prefers-reduced-motion: reduce`).

---

## A5. Tests and Quality Gate

### A5.1 Real-Window Layout Assertions Across 9 Viewports (`apps/web/test/a5-layout-and-visual.spec.ts`)

| Viewport | Layout Mode | Board Size | Vert Scroll | Horiz Scroll | 64 Squares Visible | Strips & Toolbar Visible | Board-to-Panel Gap | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1920x876** | Wide Two-Column | 701x701 px | 0 px (None) | 0 px (None) | Yes | Yes | **32 px** (<= 64px) | **PASS** |
| **1536x650** | Wide Two-Column | 475x475 px | 0 px (None) | 0 px (None) | Yes | Yes | **32 px** (<= 64px) | **PASS** |
| **1366x590** | Wide Two-Column | 415x415 px | 0 px (None) | 0 px (None) | Yes | Yes | **32 px** (<= 64px) | **PASS** |
| **1280x600** | Wide Two-Column | 425x425 px | 0 px (None) | 0 px (None) | Yes | Yes | **32 px** (<= 64px) | **PASS** |
| **1100x650** | Wide Two-Column | 475x475 px | 0 px (None) | 0 px (None) | Yes | Yes | **35 px** (<= 64px) | **PASS** |
| **1024x700** | Compact Two-Column | 501x501 px | 0 px (None) | 0 px (None) | Yes | Yes | Compact column | **PASS** |
| **820x1100** | Stacked (Portrait) | 480x480 px | 0 px (None) | 0 px (None) | Yes | Yes | Vertical stack | **PASS** |
| **390x700** | Stacked (Mobile) | 358x358 px | 0 px (None) | 0 px (None) | Yes | Yes | Vertical stack | **PASS** |
| **360x600** | Stacked (Mobile) | 328x328 px | 0 px (None) | 0 px (None) | Yes | Yes | Vertical stack | **PASS** |

### A5.2 Screenshot Baselines (`apps/web/test/__screenshots__/win32/`)
All baselines regenerated and committed:
1. `baseline-dark-1920x876.png`
2. `baseline-light-1920x876.png`
3. `baseline-dark-1366x600.png`
4. `baseline-light-1366x600.png`
5. `baseline-dark-1024x700.png`
6. `baseline-light-1024x700.png`
7. `baseline-dark-820x1100.png`
8. `baseline-light-820x1100.png`
9. `baseline-dark-390x700.png`
10. `baseline-light-390x700.png`
11. `selected-piece-e2.png`
12. `opera-game-analysed.png`

#### Screenshot Mutation Test
Deliberate mutation: Changing dark square token `--board-dark` to `#ff00ff` caused Playwright visual comparison to fail with 8,421 mismatched pixels. Token was restored to `#779556`, returning test to green.

---

### A5.3 Monorepo Test Baseline Verification Table

```
=== Test Count Verification Against Baseline ===

┌─────────┬───────────────────┬───────────┬─────────────┬────────┐
│ (index) │ package           │ files     │ passed      │ status │
├─────────┼───────────────────┼───────────┼─────────────┼────────┤
│ 0       │ '@chess/core'     │ '21 / 21' │ '169 / 169' │ 'PASS' │
│ 1       │ '@chess/engine'   │ '6 / 6'   │ '40 / 40'   │ 'PASS' │
│ 2       │ '@chess/server'   │ '15 / 15' │ '131 / 131' │ 'PASS' │
│ 3       │ '@chess/web-unit' │ '15 / 15' │ '79 / 79'   │ 'PASS' │
│ 4       │ '@chess/web-e2e'  │ '14 / 14' │ '122 / 122' │ 'PASS' │
└─────────┴───────────────────┴───────────┴─────────────┴────────┘

✅ All packages met or exceeded test baseline counts.
Total Tests Passed: 541 / 541 (100% Pass Rate)
```

---

### A5.4 Fresh-Clone Quality Gate & Process Check

1. **Lint**: `pnpm lint` passed with 0 warnings, 0 errors.
2. **Typecheck**: `pnpm typecheck` passed with 0 errors across all 4 TypeScript projects.
3. **Reference Tests**: `pnpm test:ref` completed in 2.52s (< 3.0s budget).
4. **Production Build**: `pnpm build` succeeded across all 4 projects.
5. **Playwright E2E**: 122 of 122 tests passed.
6. **Engine Processes**: `Get-Process *stockfish*` verified 0 orphan processes.
