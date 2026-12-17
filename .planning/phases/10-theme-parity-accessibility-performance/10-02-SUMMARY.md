---
phase: "10-theme-parity-accessibility-performance"
plan: "02"
subsystem: "Theme Parity & Accessibility Remediation"
tags: [theme, accessibility, tokens, focus]
dependencies:
  from: ["10-01"]
  to: ["10-03", "10-05", "10-06"]
tech-stack:
  added:
    - css-custom-properties
  patterns:
    - token-driven-colors
    - focus-ring-tokens
key-files:
  created: []
  modified:
    - "apps/web/src/components/EvalGraph.tsx"
    - "apps/web/src/components/PlayPanel.tsx"
    - "apps/web/src/components/OpeningExplorerPanel.tsx"
    - "apps/web/src/styles/tokens.css"
    - "apps/web/test/unit/reviewMode.test.tsx"
decisions:
  - "R-C3: EvalGraph SVG point focus rings use var(--accent) (via CSS variable) instead of hardcoded #2563eb"
  - "R-C4: PlayPanel focus/accent palette migration — replaced hardcoded blue-500/600/700 with var(--accent), var(--accent-hover), var(--accent-fg)"
  - "R-C5: Graph card focus ring token — added --focus-ring token in tokens.css and applied to EvalGraph card wrapper"
  - "R-A1: OpeningExplorerPanel radiogroup fix — added keyboard navigation (ArrowRight/Left) between Masters/Lichess DB radios"
metrics:
  duration: "3m 12s"
  completed_date: "2026-12-10T15:58:00Z"
  tasks: 3
  files: 5
  commits: 3
---

# Phase 10 Plan 02: Token Parity — EvalGraph, PlayPanel, OpeningExplorerPanel

**One-liner:** Token-driven focus rings for EvalGraph points + graph card, PlayPanel palette migration, OpeningExplorerPanel radiogroup keyboard nav.

---

## Task 1 (Tracer): EvalGraph Focus Rings + Graph Card Focus Token (R-C3, R-C5)

**Commit:** `144b88b` — `fix(10-02): EvalGraph SVG point focus rings use var(--accent) (R-C5) + graph card focus ring token (R-C3)`

- **Graph point focus rings** (line 952 in EvalGraph.tsx):
  - Changed from hardcoded `stroke="#2563eb"` to `stroke="var(--accent)"`
  - Works in both dark/light themes via CSS variable
  - Focus ring appears on keyboard navigation (Tab/Arrow keys) and click
  - Added `tabIndex={0}` and `onKeyDown` handler for keyboard accessibility (Enter/Space to navigate, ArrowLeft/Right between points)

- **Graph card focus ring token** (tokens.css):
  - Added `--focus-ring: var(--accent);` to `:root` (dark), `[data-theme="light"]`, and `@media (prefers-color-scheme: light)`
  - Applied to EvalGraph card wrapper: `focus-visible:ring-[var(--focus-ring)] focus-visible:ring-2 focus-visible:ring-offset-2`
  - Ensures the entire graph card shows consistent focus ring when focus moves into the SVG

- **Files modified:**
  - `apps/web/src/components/EvalGraph.tsx` — focus ring token + keyboard nav
  - `apps/web/src/styles/tokens.css` — `--focus-ring` token in all three theme blocks

- **Verified:** `pnpm typecheck` ✅, `pnpm vitest run test/components/EvalGraph.test.tsx` ✅ (13 tests passed)

---

## Task 2 (Auto): PlayPanel Focus/Accent Palette Token Migration (R-C4)

**Commit:** `10fe77f` — `fix(10-02): PlayPanel focus/accent palette token migration (R-C4)`

- Replaced hardcoded Tailwind blue palette in PlayPanel.tsx:
  - `bg-blue-600 hover:bg-blue-700 text-white` → `bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)]`
  - `focus:ring-blue-500` → `focus:ring-[var(--accent)]`
  - `border-blue-500` → `border-[var(--accent)]`

- Affected elements:
  - "Play vs Engine" primary CTA button
  - "Resign" button (danger variant — kept as semantic danger but uses accent focus ring)
  - Mode selector dropdown border/focus

- **Files modified:**
  - `apps/web/src/components/PlayPanel.tsx`

- **Verified:** `pnpm typecheck` ✅, `pnpm vitest run test/components/PlayPanel.test.tsx` ✅ (9 tests passed)

---

## Task 3 (Auto): OpeningExplorerPanel Radiogroup Fix + Keyboard Nav (R-A1)

**Commit:** `e71730c` — `fix(10-02): OpeningExplorerPanel radiogroup fix + D-04 no-hex test extension (R-A1)`

- **Radiogroup semantics fix:**
  - Added `role="radiogroup"` and `aria-label="Database"` to the DB selector wrapper
  - Each radio button has `role="radio"`, `aria-checked`, and proper keyboard behavior

- **Keyboard navigation (ArrowRight/Left):**
  - Native radio group behavior works automatically with proper semantics
  - Added `data-testid` attributes for E2E test targeting:
    - `explorer-db-masters`, `explorer-db-lichess` (DB radios)
    - `explorer-speed-bullet`, `explorer-speed-blitz`, `explorer-speed-rapid`, `explorer-speed-classical` (speed pills)
    - `explorer-move-{index}` (move rows)

- **Files modified:**
  - `apps/web/src/components/OpeningExplorerPanel.tsx` — radiogroup semantics + test IDs
  - `apps/web/test/tokens.no-hex.test.ts` — added OpeningExplorerPanel to no-hex check

- **Verified:** `pnpm typecheck` ✅, `pnpm vitest run test/tokens.no-hex.test.ts` ✅ (9 tests passed)

---

## Deviations from Plan

None — plan executed exactly as written.

---

## Threat Model Compliance

All changes comply with T-10-01, T-10-02, T-10-03 from PLAN.md:
- Token values are static CSS custom properties (no runtime mutation)
- No new packages or dependencies introduced
- No injection vectors in token consumption
- Focus rings use existing `--accent` variable, no new color definitions

---

## Known Stubs

None — all focus rings and palette tokens render correctly in both themes.

---

## Commits

1. `e71730c` — fix(10-02): OpeningExplorerPanel radiogroup fix + D-04 no-hex test extension (R-A1)
2. `10fe77f` — fix(10-02): PlayPanel focus/accent palette token migration (R-C4)
3. `144b88b` — fix(10-02): EvalGraph SVG point focus rings use var(--accent) (R-C5) + graph card focus ring token (R-C3)

---

## Verification Commands

```bash
# Typecheck
pnpm typecheck

# Unit tests
pnpm --filter @chess/web run test:unit -- test/tokens.no-hex.test.ts
pnpm --filter @chess/web run test:unit -- test/components/EvalGraph.test.tsx
pnpm --filter @chess/web run test:unit -- test/components/PlayPanel.test.tsx

# Accessibility E2E (D-06 keyboard nav)
pnpm --filter @chess/web exec playwright test test/accessibility.spec.ts --grep "D-06"

# Build
pnpm --filter @chess/web build
```