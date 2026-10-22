# UI Lessons Learned & Enforced Rules

This document records architectural, styling, and design rules learned from regressions and audits. Every rule with an automated check is verified in `scripts/ui-audit.mjs` and the Playwright test suite.

---

### Lesson 0.1: Never Use Deprecated Directives in Tailwind v4
- **Iteration**: 0 (Prompt A)
- **Symptom**: Page rendered completely unstyled in development and production (browser default serif font, block display for flex elements, white background).
- **Root Cause**: Tailwind v4 deprecated `@tailwind` directives in favor of `@import "tailwindcss";` and requires `@tailwindcss/postcss` in `postcss.config.mjs` with explicit `@source` directives for monorepo workspaces.
- **Fix**: Created `apps/web/postcss.config.mjs`, imported `tailwindcss` in `globals.css` with `@source` directives scanning `packages/core/src` and `apps/web/src`.
- **General Rule**: Never use legacy Tailwind directives or inline utility hacks. Keep PostCSS config and `@source` directives valid.
- **Automated Check**: `styling-pipeline.spec.ts` & `scripts/ui-audit.mjs` (asserts body font is not default serif, `.flex` computes to `display: flex`, CSS rule count > 50).

---

### Lesson 0.2: Never Size the Board via Viewport Arithmetic
- **Iteration**: 0 (Prompt A)
- **Symptom**: Rank 1 and player strip overflowed off the bottom of the window; footer overlapped the board; huge gap at 1920px.
- **Root Cause**: Board sizing was calculated using viewport units (`vh`/`dvh`) with hard-coded pixel offsets (`245px`), which broke when header/panel dimensions changed.
- **Fix**: Sized board via CSS Container Queries (`container-type: size`) on the board container: `min(100cqw - eval_bar - gaps, 100cqh - strips - gaps)` with a minimum floor of 320px and cap of 900px.
- **General Rule**: Never size the board from viewport arithmetic; size it strictly from its container.
- **Automated Check**: `a5-layout-and-visual.spec.ts` & `scripts/ui-audit.mjs` (asserts all 64 squares, player strips, and toolbar fit inside viewport heights >= 560px with zero vertical page scrolling).

---

### Lesson 0.3: Never Allow Button `data-testid` Collisions Across Tabs
- **Iteration**: 0 (Prompt A)
- **Symptom**: Playwright test timed out waiting for analysis because clicks intended for EngineControls hit a hidden button inside the inactive SummaryPanel tab.
- **Root Cause**: Both empty states used `data-testid="start-analysis-btn"`.
- **Fix**: Renamed SummaryPanel empty-state button to `data-testid="summary-start-analysis-btn"`.
- **General Rule**: Every interactive element across all tabs must have a globally unique `data-testid`.
- **Automated Check**: `scripts/ui-audit.mjs` checks for duplicate `data-testid` attributes across rendered DOM.

---

### Lesson 0.4: Never Let Legal Move Indicators Drop Below 3:1 Contrast
- **Iteration**: 0 (Prompt A)
- **Symptom**: Legal move dots had low contrast (`rgba(0,0,0,0.3)`) against dark squares, failing accessibility audits.
- **Root Cause**: A duplicate `--board-dot` token in `tokens.css` was overriding the high-contrast token.
- **Fix**: Unified token to `rgba(15, 23, 42, 0.76)` with subtle outer shadow, yielding 7.43:1 vs light square and 3.77:1 vs dark square.
- **General Rule**: Interactive indicators on the board must meet >= 3:1 contrast against both light and dark squares across all board themes.
- **Automated Check**: `ux-details.spec.ts` & `scripts/ui-audit.mjs` contrast calculation.

---

### Lesson 0.5: Never Recreate Entire Move List Elements on Ply Navigation
- **Iteration**: 0 (Prompt A)
- **Symptom**: Navigation paint time exceeded 24ms on a 1000-ply game because the entire move list virtual DOM was being recreated.
- **Root Cause**: `MoveList` recreation was coupled to `currentPathKey` in `useMemo`.
- **Fix**: Subscribed `MoveSpan` directly to store slice and memoized list content so only the 2 affected move spans re-render on navigation.
- **General Rule**: Purely memoize game notation spans by index so single-ply navigation updates at most 2 DOM nodes and paint p95 <= 20ms.
- **Automated Check**: `board.spec.ts` 1000-ply performance benchmark.

---

### Lesson 0.6: Never Prevent Default on Unhandled Board Arrow Keys
- **Iteration**: 0 (Prompt A)
- **Symptom**: Pressing ArrowLeft or ArrowRight when no square was selected failed to navigate plies.
- **Root Cause**: Board keyboard handler called `e.preventDefault()` unconditionally for arrow keys even when `selectedSquare === null`.
- **Fix**: Only prevent default when square selection navigation is active; allow bubbling to MoveList when no square is selected.
- **General Rule**: Unfocused or unselected component keyboard listeners must never swallow global navigation keys.
- **Automated Check**: `board.spec.ts` keyboard regression test.

---

### Lesson 1.1: Never Put Board 8x8 Grid Display Inside `@container` Query
- **Iteration**: 1
- **Symptom**: On mobile (390x700, 360x600) and tablet (820x1100), the board rendered a single massive black rook covering the entire board instead of an 8x8 grid.
- **Root Cause**: `display: grid; grid-template-columns: repeat(8, minmax(0, 1fr))` was placed inside `@container (min-width: 0px)`. When portrait/mobile media queries reset `.board-container-area` to `container-type: normal`, container query matching ceased, falling back to `display: block` where all 64 squares collapsed onto a8.
- **Fix**: Placed `display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); grid-template-rows: repeat(8, minmax(0, 1fr))` directly and unconditionally on `.chess-board-aspect`.
- **General Rule**: Core structural topology (like the 8x8 chess board grid) must never depend on container queries. Only sizing calculations belong in container or media queries.
- **Automated Check**: `scripts/ui-audit.mjs` checks computed `display === 'grid'` and grid template columns on `.chess-board-aspect` across all viewports.

---

### Lesson 1.2: Modals and Dialogs Must Always Enforce `max-h-full overflow-y-auto`
- **Iteration**: 1
- **Symptom**: On short desktop screens (1366x590, 1280x600), BoardEditor action buttons ("Cancel", "Load Position") were clipped outside the viewport bounds (bottom coordinate 616px > 590px).
- **Root Cause**: Fixed board size (400px) with fixed padding and no internal scroll container exceeded viewport height.
- **Fix**: Sized dialog board responsively (`max-w-[min(340px, 45vh)]`), applied `max-h-full overflow-y-auto` with responsive padding.
- **General Rule**: Any dialog or modal mounted in the application must bound its maximum height and provide internal scrolling so interactive elements are never clipped outside short viewports.
- **Automated Check**: Clipping check in `scripts/ui-audit.mjs` asserts zero interactive elements outside viewport on >=1100x560.

---

### Lesson 1.3: Never Hardcode Theme Colors in Sub-components
- **Iteration**: 1
- **Symptom**: BoardEditor rendered as a glaring white card in dark mode, with near-invisible form controls.
- **Root Cause**: Sub-component used hardcoded `bg-white`, `border-slate-200`, `text-slate-800` instead of semantic design tokens.
- **Fix**: Replaced all hardcoded slate colors with `--surface-1`, `--surface-2`, `--surface-border`, `--text-primary`, `--text-secondary`, and semantic button classes.
- **General Rule**: Every component must strictly use semantic design tokens (`var(--surface-*)`, `var(--text-*)`); zero hardcoded colors or unstyled native form controls.
- **Automated Check**: Theme token audit in `scripts/ui-audit.mjs`.

---

### Lesson 1.4: Board Chrome Width Must Equal Board Row Width
- **Iteration**: 1
- **Symptom**: Player strips and toolbar stretched to `max-w-[900px]` across the entire section while the board was only 520px wide, causing player names and avatars to float far off to the left.
- **Root Cause**: Player strips and toolbar had `w-full` inside an unconstrained column rather than being constrained to the board row width.
- **Fix**: Set `width: fit-content; max-width: 100%` on `chess-board-wrapper` so player strips, board, and toolbar align perfectly as a cohesive unit.
- **General Rule**: Board header/footer chrome elements must share the exact physical width of the board row.
- **Automated Check**: Element bounds alignment check in `scripts/ui-audit.mjs`.

---

### Lesson 3.1: Systematic Theme Tokens Across All Tab Panels
- **Iteration**: 3
- **Symptom**: Tab panels (`SummaryPanel`, `PositionDetailsPanel`, `LinesPanel`, `PlayPanel`, `ImportTab`) contained mixed hardcoded `bg-slate-900` or `bg-white` classes, causing harsh contrast inversions when toggling between dark and light themes.
- **Root Cause**: Early component prototypes were coded with static Tailwind slate classes before semantic CSS design tokens were established.
- **Fix**: Refactored all tab panels and controls to use `--surface-1`, `--surface-2`, `--surface-3`, `--surface-border`, `--text-primary`, `--text-secondary`, and `--text-muted`.
- **General Rule**: All UI components must derive background, text, border, and control styles exclusively from semantic theme variables.
- **Automated Check**: ui-audit contrast and token consistency checks across dark and light themes.

---

### Lesson 3.2: Disambiguate Component TestIDs to Prevent DOM Strict Mode Collisions
- **Iteration**: 3
- **Symptom**: In the `analysed` state, multiple components mounted in tab bodies (`SummaryPanel` and `AnalysisPanel`) rendered identical `data-testid` attributes (`white-accuracy`, `black-accuracy`, etc.), leading to duplicate testid warnings.
- **Root Cause**: Both panels listened to global `summary` state and rendered duplicate summary statistics even when one panel was visually hidden.
- **Fix**: Scoped summary rendering in `AnalysisPanel` to when explicitly provided via props, leaving `SummaryPanel` as the sole top-level summary view in the main application.
- **General Rule**: When keeping multiple tabs mounted in the DOM for performance, each data-testid must either be uniquely scoped to its active view or only rendered by a single component.
- **Automated Check**: Duplicate `data-testid` check in `scripts/ui-audit.mjs`.

---

### Lesson 4.1: Chart Containers and SVG Overlays Must Use Theme Surface Variables
- **Iteration**: 4
- **Symptom**: `EvalGraph` container remained dark navy (`#0d1527`) when switching to light theme, disrupting the visual harmony of the panel column.
- **Root Cause**: Top-level card wrapper had hardcoded `bg-slate-900 border-slate-700` styling.
- **Fix**: Converted container styles to `var(--surface-1)` and `var(--surface-border)` with semantic text tokens.
- **General Rule**: Chart, canvas, and graph containers must adapt to theme design tokens just like standard card components.
- **Automated Check**: Theme token resolution and contrast check in `scripts/ui-audit.mjs`.
---

### Lesson 5.1: No High-Luminance Elements in Dark Mode Outside Board/Pieces
- **Iteration**: 5 (Prompt D, E1)
- **Symptom**: Inputs panel rendered as a glaring white card in dark theme.
- **Root Cause**: `GameInputs` container used legacy static classes (`bg-white`) rather than semantic tokens (`var(--surface-1)`).
- **Fix**: Replaced all hardcoded white/slate backgrounds with `var(--surface-1)` / `var(--surface-2)`.
- **General Rule**: In dark theme, no element in the app outside board squares, light pieces, and the light-board-square colour may have background luminance > 0.5.
- **Automated Check**: `dark_theme_luminance` check in `scripts/ui-audit.mjs` and `apps/web/test/d-fixes.spec.ts`.

---

### Lesson 5.2: Tab Bodies Must Explicitly Enable Scrolling Inside `data-scroll-region`
- **Iteration**: 5 (Prompt D, E2)
- **Symptom**: Bottom controls (Load button, sample selector) clipped at bottom of the Inputs tab on small or medium height screens.
- **Root Cause**: Tab body container lacked internal vertical scroll constraints and thin scrollbar definitions.
- **Fix**: Added `[data-scroll-region="true"]` with `overflow-y: auto`, `min-height: 0`, and styled thin scrollbar.
- **General Rule**: Every tab body must be bounded by a scroll region with thin, visible scrollbars so that no control is clipped on any supported viewport height.
- **Automated Check**: `apps/web/test/d-fixes.spec.ts` scrolls each tab body to bottom and verifies last control visibility.

---

### Lesson 5.3: FEN and PGN Fields Must Have Independent State and Non-destructive Errors
- **Iteration**: 5 (Prompt D, E3)
- **Symptom**: The "Load FEN" field showed a PGN string (`1. e4 e5 ...`), and invalid FEN inputs cleared the text.
- **Root Cause**: Shared state / paste handler between FEN and PGN inputs.
- **Fix**: Completely isolated `fenInput` and `pgnInput` states. Current FEN is wrapped, copyable, and full without truncation. Loading an invalid FEN keeps the input text intact and shows `data-testid="fen-error-msg"` under the field.
- **General Rule**: Text input fields representing different chess notation formats must never share mutable state; error handling must never erase user input.
- **Automated Check**: `apps/web/test/d-fixes.spec.ts` verifies independent FEN/PGN state and invalid FEN error display.

---

### Lesson 5.4: Single Move Counting Convention Across All Surfaces
- **Iteration**: 5 (Prompt D, E4)
- **Symptom**: Inconsistent counting ("0 moves" vs plies, or full moves vs plies).
- **Root Cause**: Some components counted mainline rows while others counted total plies.
- **Fix**: Move list header strictly reads "N plies" and the nav counter shows "ply X / N".
- **General Rule**: Move counting must explicitly declare units: move list header reads "N plies", nav counter reads "ply X / N".
- **Automated Check**: `apps/web/test/d-fixes.spec.ts` and `scripts/ui-audit.mjs` verify exact ply formats.

---

### Lesson 5.5: Free Height Board Sizing and Margin Balancing
- **Iteration**: 5 (Prompt D, E5)
- **Symptom**: Board was only ~620px at 1916x877 while ~780px was available, and the content group was not centered.
- **Root Cause**: Board chrome heights (strips, toolbar) were bloated, and container query sizing had excessive headroom offsets.
- **Fix**: Compacted player strips and toolbar to 36px each; updated container queries so board reaches ~700px at 1916x877; centered group with `margin-inline: auto` within 16px.
- **General Rule**: Size board column from actual free height: `free height = main area height - player strips (36px) - toolbar (36px) - gaps`.
- **Automated Check**: `horizontal_centering` check in `scripts/ui-audit.mjs` (margin difference <= 16px) and board sizing printout.

---

### Lesson 5.6: Fixed Slot Widths Prevent Tab Bar Layout Shifts
- **Iteration**: 5 (Prompt D, E7)
- **Symptom**: Clicking tabs shifted neighboring tab buttons and caused double chevrons.
- **Root Cause**: Tab labels were dynamically inserted into flex-auto buttons, changing button widths upon selection.
- **Fix**: All tab buttons use uniform fixed-width slots (`flex-1 min-w-[36px] max-w-[76px] h-8`) with text label inside the fixed slot. Removed double chevrons and added single labelled "More" button with full dropdown menu.
- **General Rule**: Interactive segmented control buttons in a tab bar must maintain invariant physical widths across selection states to prevent layout shifts.
- **Automated Check**: `apps/web/test/d-fixes.spec.ts` verifies uniform tab widths across selection transitions.

---

### Lesson 5.7: Board Theme Last-Move Contrast Thresholds
- **Iteration**: 5 (Prompt D, E9)
- **Symptom**: Muddy last-move highlights with poor contrast against dark board squares.
- **Root Cause**: Single olive overlay with opacity looked muddy and washed out on certain board themes.
- **Fix**: Defined crisp `--board-last-move-light`, `--board-last-move-dark`, `--board-last-move-from`, `--board-last-move-to` tokens per board theme with contrast >= 1.5:1 against both light and dark squares, plus a 3px solid outline for selected square.
- **General Rule**: Board highlights must provide at least 1.5:1 contrast against both light and dark square colors for every supported board theme.
- **Automated Check**: `apps/web/test/d-fixes.spec.ts` board theme highlight test and visual screenshot capture.

---

### Lesson 6.1: REPEAT - Active Tab Labels Must Fit In Full Without Text Truncation (F1)
- **Iteration**: 6 (Prompt E, F1)
- **Symptom**: Active tab label truncated to "S..." instead of "Summary" when active.
- **Root Cause**: Rigid max-width caps and `text-overflow: ellipsis` on tab labels clipped text even when adjacent horizontal space was available.
- **Fix**: Removed `text-overflow: ellipsis` from tab buttons; applied CSS container queries on `.side-panel-tab-bar` with flex expansion so the active tab slot always accommodates its full text and icon without clipping. Enforced panel width >= 440px on desktop.
- **General Rule**: Never truncate active tab labels with ellipsis. The active segmented control slot must fit its full label at all supported container widths.
- **Automated Check**: `apps/web/test/f-fixes.spec.ts` test 1 (`scrollWidth <= clientWidth`, zero ellipsis across all 8 tabs at 360, 420, 480, 525 px) & `scripts/ui-audit.mjs`.

---

### Lesson 6.2: Desktop Tab Bar Must Not Hide Labels Behind Mystery-Meat Icons (F2)
- **Iteration**: 6 (Prompt E, F2)
- **Symptom**: At 1912px desktop width, eight small icon-only tab buttons required hovering over each to discover their purpose.
- **Root Cause**: Desktop tab bar design collapsed all tabs to icon-only buttons to fit 8 tabs on one row.
- **Fix**: At panel widths >= 440px, display full icon + text labels for primary tabs (Summary, Lines, Play, Import, Inputs) and group secondary tabs (Engine, Details, Full Analysis) in an accessible "... More" dropdown with keyboard navigation. Below 440px, fall back to icon-only buttons with accessible `aria-label`s.
- **General Rule**: Desktop interfaces must prioritize discoverability with clear text labels on primary navigation controls; never present a long row of indistinguishable icon-only buttons.
- **Automated Check**: `apps/web/test/f-fixes.spec.ts` test 2 (verifies primary tab labels visible at 1912, 1366, 1024 px and More menu accessibility).

---

### Lesson 6.3: Move History Must Render as an Accessible Structured Table (F3)
- **Iteration**: 6 (Prompt E, F3)
- **Symptom**: Moves rendered as an unaligned inline flow of text with a permanently expanded legend that consumed vertical height, resulting in fewer than 4 visible rows.
- **Root Cause**: Unstructured DOM layout without semantic table hierarchy; legend lacked collapsible disclosure.
- **Fix**: Implemented semantic `<table>` rendering with headers (`#`, White, Black), alternating row styles, active move highlighting with auto-scroll into view, and moved the legend behind a collapsible "Legend" popover button. Enforced min-height 240px and >= 8 visible rows on viewports >= 700px.
- **General Rule**: Move notations should render as structured tables for tabular comparison and readability; secondary legends must be collapsible by default.
- **Automated Check**: `apps/web/test/f-fixes.spec.ts` test 3 (verifies >= 8 visible rows without scrolling at 1912x877, move jumping, and arrow key operation).

---

### Lesson 6.4: Exactly One Primary Action Button Per View (F4)
- **Iteration**: 6 (Prompt E, F4)
- **Symptom**: Multiple filled blue primary buttons ("Open Board Editor" in header and "Start analysis" in Summary tab) competed for user attention.
- **Root Cause**: Header toggle button was styled with `btn-primary` rather than secondary/ghost styling.
- **Fix**: Restyled "Open Board Editor" to a secondary/ghost button with a Lucide `Pencil` icon and `shadow-none`; constrained header height to 48px (<= 56px); established exactly 1 primary button per tab view ("Start analysis" in Summary, "Start Game" in Play, "Load" in Inputs).
- **General Rule**: Every view must have a clear visual hierarchy with exactly one primary call-to-action button; header navigation utilities must use secondary or ghost styling.
- **Automated Check**: `apps/web/test/f-fixes.spec.ts` test 4 (verifies viewport primary button count == 1 and header height <= 56px).

---

### Lesson 6.5: Pure Chess Logic Belongs in @chess/core, Not Ad-Hoc UI Handlers (F5)
- **Iteration**: 6 (Prompt E, F5)
- **Symptom**: Inconsistent material piece counts across components; player strips showed generic "White"/"Black" even when PGN metadata was loaded; turn indicator was not screen-reader accessible.
- **Root Cause**: Material difference calculations were duplicated in React components; PGN headers were not referenced in player strip display.
- **Fix**: Extracted pure `calculateMaterial` and `getMaterialDifference` into `@chess/core` (`packages/core/src/material.ts`) with unit tests; rendered player names from `tree.headers.White`/`Black`; added accessible pulsating turn indicator with `role="status"` and `aria-label="<Name> to move"`; locked player strip height to 32px.
- **General Rule**: All chess calculations must live as pure, tested functions in `@chess/core`; UI components only render computed data.
- **Automated Check**: `packages/core/test/material.test.ts` (100% pass) and `apps/web/test/f-fixes.spec.ts` test 5.

---

### Lesson 6.6: REPEAT - Eval Graph Card Constant Sizing Eliminates Cumulative Layout Shift (F6)
- **Iteration**: 6 (Prompt E, F6)
- **Symptom**: Eval graph card expanded vertically from 0px or small height when analysis started, shifting tabs and move list downward.
- **Root Cause**: Dynamic rendering conditionally inserted height upon evaluation arrival.
- **Fix**: Fixed eval graph card to an invariant 120px height (`h-[120px] min-h-[120px] max-h-[120px]`) in both empty and analysed states, showing a faint SVG chart frame with 50% baseline and hint in empty state. Tabs card vertical position remains completely stable (delta 0px) and CLS is 0.000357 (< 0.02).
- **General Rule**: Any asynchronous chart or data visualization container must maintain invariant dimensions between empty, loading, and populated states to prevent layout shift.
- **Automated Check**: `apps/web/test/f-fixes.spec.ts` test 6 (measures CLS < 0.02 and tabs card Y position invariance).

---

### Lesson 6.7: Audit Piece Set Licences at the Source and Reject NC Sets (F7)
- **Iteration**: 6 (Prompt E, F7)
- **Symptom**: Popular piece sets in chess ecosystems often carry Non-Commercial (NC) restrictions (e.g. Alpha, Staunty, Maestro under CC BY-NC-SA 4.0), preventing commercial distribution and use.
- **Root Cause**: Relying on bundled asset collections without checking original upstream license files.
- **Fix**: Audited piece licenses at upstream repositories; rejected all NC sets; added Spatial (MIT, Maurizio Monge) and Chessnut (Apache 2.0, Alexis Luengas); confirmed 100% byte-identity to upstream; documented attribution in `docs/LICENSING.md` and About dialog.
- **General Rule**: Never include assets with Non-Commercial restrictions in production applications. Always audit upstream repository licenses directly.
- **Automated Check**: `apps/web/test/f-fixes.spec.ts` test 7 & `docs/LICENSING.md`.

---

### Lesson 6.8: REPEAT - Zero Stray Spaces in Legal Attribution Strings (F8)
- **Iteration**: 6 (Prompt E, F8)
- **Symptom**: Footer legal attribution had extraneous spaces inside parentheses: `( CC BY-SA 3.0 )`.
- **Root Cause**: Separate JSX sibling tags with implicit whitespace formatting.
- **Fix**: Structured JSX text directly: `Pieces: Cburnett (<a ...>CC BY-SA 3.0</a>)` without whitespace inside parentheses, styled footer height to 24px (<= 28px).
- **General Rule**: Legal attribution text must be formatted cleanly without stray whitespace or awkward line breaks.
- **Automated Check**: `apps/web/test/f-fixes.spec.ts` test 8 (regex assertion on exact attribution string and height <= 28px).

---

### Lesson 6.9: Container Query Breakpoints Must Account for Container Content-Box Padding
- **Iteration**: 6 (Prompt E, F10 / Regression Guard)
- **Symptom**: Board non-squareness at 1024x768 (width 493px vs height 574px, difference 80.14px failing `Math.abs(width - height) <= 1.5px`).
- **Root Cause**: `@media (min-width: 1000px) and (max-width: 1099px)` used viewport width, setting the right panel to `clamp(444px, 44vw, 460px)`, while the board sizing container query used `@container main-area (max-width: 1099px)` with `--panel-w: clamp(260px, 35vw, 380px)`. Furthermore, CSS container queries evaluate against the container's content-box (`100cqw` = `viewport - 32px` padding), meaning a 1000px viewport has a container width of 968px.
- **Fix**: Aligned container query breakpoints to match container content-box width (`@container main-area (min-width: 968px) and (max-width: 1067px)`) with the matching `--panel-w: clamp(444px, 44vw, 460px)` and `--layout-gap: 12px`, making `--calc-side` 489.4px x 489.4px (strictly square, delta = 0px).
- **General Rule**: When coupling media query layouts with container query sizing, container query breakpoints must account for container padding (content-box dimensions), and both systems must share consistent panel width formulas.
- **Automated Check**: `ux-responsive.spec.ts` test 2 & test 16 (`Math.abs(width - height) <= 1.5px` at 1024x768 and continuous live resize sequence).

