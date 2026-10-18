# UI Critique — Iteration 1

**Audit Run**: 2026-10-18 | **Screenshots Captured**: 144 / 144 | **Audit Blocking Findings**: 4 | **Major**: 126 | **Minor**: 48

---

## 1. Regression / Baseline Resolution Table

| Baseline Issue (Prompt A) | Status | Proof Screenshot | Notes |
|---|---|---|---|
| Page unstyled / default serif font / no CSS | **FIXED** | `initial-1920x876-dark.png` | Styling active, Inter font family loaded, dark/light theme tokens active. |
| Board overflows bottom of window | **FIXED** | `initial-1920x876-dark.png` | Rank 1 to 8 fully visible on 1920x876 and 1366x590; no page vertical scroll. |
| Footer overlaps board | **FIXED** | `initial-1920x876-dark.png` | Footer pinned cleanly to bottom edge with CC-BY-SA attribution; zero board overlap. |
| Title/fixture row takes ~250px | **FIXED** | `initial-1920x876-dark.png` | Slim 48px app bar with integrated title, fixture selector, board editor toggle, and controls. |
| Board on left, panels off screen | **FIXED** | `initial-1920x876-dark.png` | Side-by-side grid layout on viewports >= 1100px. |
| Default grey browser buttons | **FIXED** | `initial-1920x876-dark.png` | Custom button system with semantic tokens (`--surface-2`, `--surface-hover`). |
| Missing EvalBar and Player Strips | **FIXED** | `initial-1920x876-dark.png` | Vertical eval bar with advantage pill; top/bottom player cards with material diffs. |

---

## 2. New Observations (14 Detailed Findings)

### Obs 1 (Blocking): Board Editor clipping on short viewports (1366x590, 1280x600)
- **Severity**: Blocking
- **Viewport & State**: `1366x590`, `1280x600` | `board_editor`
- **Screenshot**: `board_editor-1366x590-dark.png`, `board_editor-1280x600-dark.png`
- **Symptom**: Bottom action buttons ("Cancel", "Load Position") clip outside the viewport bounds (bottom coordinate 616px > 590px).
- **Root Cause**: `BoardEditor.tsx` uses a fixed 400px board with large fixed padding and lacks internal vertical scrolling (`max-h-full overflow-y-auto`) on short screens.

### Obs 2 (Major): Mobile board collapses into a single giant rook
- **Severity**: Major / Visual Blocker
- **Viewport & State**: `390x700`, `360x600`, `820x1100` | `initial`, `piece_selected`, `analysed`
- **Screenshot**: `initial-390x700-dark.png`, `initial-820x1100-dark.png`
- **Symptom**: On mobile and portrait viewports, the board displays a single massive black rook covering the entire board area instead of an 8x8 grid.
- **Root Cause**: In `layout.css`, `@container (min-width: 0px)` defined `display: grid; grid-template-columns: repeat(8, minmax(0, 1fr))`. When mobile media queries reset `.board-container-area` to `container-type: normal`, container query matching ceased, falling back to `display: block` where all 64 squares collapsed onto square a8.

### Obs 3 (Major): Board Editor hardcoded white card in dark theme
- **Severity**: Major
- **Viewport & State**: `1920x876` | `board_editor` (dark theme)
- **Screenshot**: `board_editor-1920x876-dark.png`
- **Symptom**: The dialog background is hardcoded `bg-white` with `text-slate-800` and `border-slate-200`. In dark theme, this produces a glaring white rectangle that disrupts visual hierarchy.
- **Root Cause**: Lack of semantic CSS variables in `BoardEditor.tsx`. It needs `--surface-1`, `--surface-border`, `--text-primary`, and `--surface-2`.

### Obs 4 (Major): Invisible form controls inside Board Editor
- **Severity**: Major
- **Viewport & State**: `1920x876` | `board_editor` (dark & light)
- **Screenshot**: `board_editor-1920x876-dark.png`
- **Symptom**: In `BoardEditor.tsx`, the "Side to Move" select box and "Castling Rights" checkbox labels have near-zero contrast (white text on white background or light grey on white).
- **Root Cause**: Global CSS overrides or inherited font colors clashing with unthemed native select/input elements.

### Obs 5 (Major): Player strips and toolbar width mismatch with board
- **Severity**: Major
- **Viewport & State**: `1920x876`, `1366x590` | `initial`
- **Screenshot**: `initial-1920x876-dark.png`, `initial-1366x590-dark.png`
- **Symptom**: The top player strip ("Black 1500"), bottom player strip ("White 1500"), and bottom toolbar ("Flip", "Undo", etc.) stretch to `max-w-[900px]` while the board is ~520px wide, causing the player names and avatars to float far off to the left of the board.
- **Root Cause**: `player-strip-top`, `player-strip-bottom`, and `board-toolbar` have `w-full` inside an unconstrained column rather than being bound to the board's width (`width: fit-content` on `chess-board-wrapper`).

### Obs 6 (Major): Asymmetrical whitespace and left void on widescreen
- **Severity**: Major
- **Viewport & State**: `1920x876`, `1366x590` | `initial`
- **Screenshot**: `initial-1920x876-dark.png`, `initial-1366x590-dark.png`
- **Symptom**: Large empty black space on the far left of the board. Board section has `align-items: flex-end`, pushing the board right next to the panel column while leaving an empty void on the left.
- **Root Cause**: Premature right-alignment in `.board-section`. The main content group should center the board and panels together as a balanced unit.

### Obs 7 (Major): Compact desktop toolbar cut off (1024x700)
- **Severity**: Major
- **Viewport & State**: `1024x700` | `initial`
- **Screenshot**: `initial-1024x700-dark.png`
- **Symptom**: The bottom toolbar buttons ("Flip", "Undo", "Redo", "New Game", "Resign") are cut off vertically at the bottom of the screen.
- **Root Cause**: In `layout.css`, compact two-column mode at 1024x700 did not account for the toolbar height in `--board-chrome-h` calculations.

### Obs 8 (Minor): Collapsed eval graph when no game is loaded
- **Severity**: Minor
- **Viewport & State**: `1920x876` | `initial`
- **Screenshot**: `initial-1920x876-dark.png`
- **Symptom**: The eval graph shows a thin 2px line and legend with no chart body or baseline indication.
- **Root Cause**: EvalGraph component renders a flat line when evaluation history is empty rather than an empty-state chart grid.

### Obs 9 (Minor): Mobile touch targets below 44px
- **Severity**: Minor
- **Viewport & State**: `390x700`, `360x600` | `initial`
- **Screenshot**: `initial-390x700-dark.png`
- **Symptom**: Header icon buttons (theme toggle, info dialog) and tab buttons have tap heights of ~28px-32px.
- **Root Cause**: Padding is `p-1.5` on all viewports without a responsive mobile minimum size (`min-h-[44px] min-w-[44px]` on screens <= 820px).

### Obs 10 (Minor): Piece selected state styling subtlety
- **Severity**: Minor
- **Viewport & State**: `1920x876` | `piece_selected`
- **Screenshot**: `piece_selected-1920x876-dark.png`
- **Symptom**: When a piece is selected, the yellow highlight is somewhat faint against the green squares, and legal move dots could be more prominent with higher contrast.
- **Root Cause**: `--board-selected` uses `rgba(247, 247, 105, 0.55)` which blends into the light square.

### Obs 11 (Minor): Promotion dialog alignment
- **Severity**: Minor
- **Viewport & State**: `1920x876` | `promotion`
- **Screenshot**: `promotion-1920x876-dark.png`
- **Symptom**: Promotion dialog cards overlay on top of the file without an explicit backdrop shadow, reducing visual separation.
- **Root Cause**: Missing backdrop filter / modal elevation tokens.

### Obs 12 (Minor): Tab labels on mobile overflow or truncate
- **Severity**: Minor
- **Viewport & State**: `360x600` | `initial`
- **Screenshot**: `initial-360x600-dark.png`
- **Symptom**: On narrow 360px screens, the 7 tab items in the segmented control require horizontal scrolling with partial cutoff.
- **Root Cause**: Segmented control has no responsive compact mode (e.g. icon-only or condensed padding on mobile).

### Obs 13 (Minor): Disjointed move history header styling
- **Severity**: Minor
- **Viewport & State**: `1920x876` | `initial`
- **Screenshot**: `initial-1920x876-dark.png`
- **Symptom**: The "MOVE HISTORY" card has a separate header bar from the tabs card with inconsistent border styling and badge font sizes.
- **Root Cause**: Two different card wrappers without shared card component tokens.

### Obs 14 (Minor): Alpha compositing in contrast check
- **Severity**: Minor
- **Viewport & State**: All viewports | All states
- **Screenshot**: `audit.json` contrast check
- **Symptom**: Semi-transparent backgrounds (like `rgba(255, 255, 255, 0.08)`) were evaluated without alpha compositing against underlying surfaces.
- **Root Cause**: Contrast calculation formula in `scripts/ui-audit.mjs` needed layer blending for semi-transparent surfaces.

---

## 3. Scored Rubric (1 to 5) — Iteration 1

| Category | Score (1-5) | Justification & Screenshot Evidence |
|---|:---:|---|
| **Layout and Fit** | **2.5** | Rank 1-8 visible on desktop, but BoardEditor clips outside window at 1366x590 (`board_editor-1366x590-dark.png`), and compact toolbar is half-cut at 1024x700 (`initial-1024x700-dark.png`). |
| **Typography** | **3.8** | Inter font loads cleanly across the app, tabular numerals active on plies/clocks. Minor legibility issues on BoardEditor form labels. |
| **Colour and Contrast** | **3.0** | Core theme tokens are rich and harmonious in both dark and light modes, but BoardEditor hardcodes light mode inside dark mode (`board_editor-1920x876-dark.png`). |
| **Component Polish** | **3.2** | Side tabs and move list look modern, but player strips and toolbar do not align to board width (`initial-1920x876-dark.png`). |
| **Board and Pieces** | **3.0** | Desktop board rendering with Cburnett/Merida pieces looks crisp with drop shadows, but mobile board is completely broken with a single giant rook (`initial-390x700-dark.png`). |
| **Consistency** | **3.0** | Header and panels follow unified styling, but BoardEditor is completely inconsistent with the rest of the application. |
| **Responsiveness** | **2.2** | Desktop 1920 and 1536 work well, but mobile (390, 360) and tablet (820) fail board rendering; 1366x590 and 1280x600 clip editor dialog. |
| **Empty / Error States** | **3.8** | Empty state cards in summary and move list are informative with icons; error banner is prominent and dismissible. |
| **Overall Professional Look** | **3.0** | Major leap from unstyled baseline, but mobile rendering bug and dialog clipping prevent it from feeling like a tier-1 chess site. |

**Rubric Average**: **3.06 / 5.0** (Target: >= 4.3 with no category < 4)
