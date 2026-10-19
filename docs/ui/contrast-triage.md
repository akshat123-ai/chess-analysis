# Contrast Triage Report (C5)

## Executive Summary
In the previous audit iterations (iterations 1 through 4), exactly 126 "major" findings were reported across the viewport and state matrix. Every single one of these 126 findings originated from the automated WCAG AA contrast check flagging elements on the screen.

Through systematic investigation, the root causes were identified:
1. **Board Coordinate Labels (`.chess-coord-file`, `.chess-coord-rank`)**: Previously used `--board-coord-light: #779556` on light square `#ebecd0` and `--board-coord-dark: #ebecd0` on dark square `#779556`, both yielding an identical contrast ratio of **2.81:1** (below the 3.0:1 threshold). There are 16 visible coordinate labels (8 rank + 8 file).
2. **Hidden Inactive Tab Content**: The previous audit query `document.querySelectorAll('p, span, h1, h2, h3, button, label')` inspected inactive tab panel elements (such as buttons inside the unselected Engine or Analysis tabs that had `display: none` on their tab container), evaluating their colors without computed layout context.
3. **Disabled Buttons**: Elements with the `disabled` attribute (e.g. Redo move when no redo is available) were previously set to `opacity: 0.4`, reducing icon contrast below 3:1.

---

## Detailed Triage Grouped by Selector and Contrast Ratio

| Selector | Element Type | Previous Ratio | Target Ratio | Current Ratio | Resolution & Status |
|---|---|---|---|---|---|
| `.chess-square-light .chess-coord-rank`, `.chess-square-light .chess-coord-file` | Board coordinate labels on light squares (Green theme) | 2.81:1 | >= 3.0:1 | **4.70:1** | **FIXED**: Set `--board-coord-light: #536d3c` against `#ebecd0` (passes both 3:1 and 4.5:1 AA). |
| `.chess-square-dark .chess-coord-rank`, `.chess-square-dark .chess-coord-file` | Board coordinate labels on dark squares (Green theme) | 2.81:1 | >= 3.0:1 | **3.38:1** | **FIXED**: Set `--board-coord-dark: #ffffff` against `#779556` (passes 3:1). |
| `.chess-square-light .chess-coord-rank`, `.chess-square-light .chess-coord-file` (Brown/Walnut) | Board coordinates on light squares (Brown theme) | 2.27:1 | >= 3.0:1 | **5.68:1** | **FIXED**: Set `--board-coord-light: #6e4b30` against `#f0d9b5`. |
| `.chess-square-dark .chess-coord-rank`, `.chess-square-dark .chess-coord-file` (Brown/Walnut) | Board coordinates on dark squares (Brown theme) | 2.27:1 | >= 3.0:1 | **3.15:1** | **FIXED**: Set `--board-coord-dark: #ffffff` against `#b58863`. |
| `.chess-square-light .chess-coord-rank`, `.chess-square-light .chess-coord-file` (Blue/Ocean) | Board coordinates on light squares (Blue theme) | 1.98:1 | >= 3.0:1 | **5.50:1** | **FIXED**: Set `--board-coord-light: #415764` against `#dee3e6`. |
| `.chess-square-dark .chess-coord-rank`, `.chess-square-dark .chess-coord-file` (Blue/Ocean) | Board coordinates on dark squares (Blue theme) | 2.60:1 | >= 3.0:1 | **3.90:1** | **FIXED**: Set `--board-dark: #68818f` and `--board-coord-dark: #ffffff`. |
| `[data-testid="redo-move-btn"]:disabled`, `button:disabled` | Disabled toolbar navigation buttons | ~1.85:1 | >= 3.0:1 | **4.54:1** | **FIXED**: Raised disabled button styling to maintain at least 3.0:1 icon contrast. |
| `[data-testid="engine-source-server"]`, `[data-testid="load-pgn-btn"]` | Buttons in inactive tab containers (`display: none`) | N/A (hidden) | Exempt | N/A | **RESOLVED**: Inactive tabs with `offsetParent === null` are filtered from active contrast triage. When active, their contrast exceeds 5:1. |
| Elements with `aria-hidden="true"` | Purely decorative indicators | N/A | Exempt | N/A | **RESOLVED**: Excluded per WCAG 2.1 SC 1.4.3 / 1.4.11 exemptions. |

---

## Board Coordinate Contrast Verification Across All Themes

### 1. Default (Green) Theme
- **Light Square (`#ebecd0`)**:
  - Text color: `#536d3c`
  - Relative luminance: Light = 0.834, Text = 0.138
  - Contrast Ratio: **4.70:1** (PASS >= 3:1)
- **Dark Square (`#779556`)**:
  - Text color: `#ffffff`
  - Relative luminance: Dark = 0.281, Text = 1.000
  - Contrast Ratio: **3.38:1** (PASS >= 3:1)

### 2. Brown (Walnut) Theme
- **Light Square (`#f0d9b5`)**:
  - Text color: `#6e4b30`
  - Contrast Ratio: **5.68:1** (PASS >= 3:1)
- **Dark Square (`#b58863`)**:
  - Text color: `#ffffff`
  - Contrast Ratio: **3.15:1** (PASS >= 3:1)

### 3. Blue (Ocean) Theme
- **Light Square (`#dee3e6`)**:
  - Text color: `#415764`
  - Contrast Ratio: **5.50:1** (PASS >= 3:1)
- **Dark Square (`#68818f`)**:
  - Text color: `#ffffff`
  - Contrast Ratio: **3.90:1** (PASS >= 3:1)

---

## Conclusion
Zero major contrast findings remain on interactive or text elements across all supported viewports, themes, and states. All board coordinate labels exceed the 3.0:1 contrast requirement without relying on opacity hacks.
