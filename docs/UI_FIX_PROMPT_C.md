Save this message verbatim to `docs/UI_FIX_PROMPT_C.md`. Do not ask me to run anything or confirm: I authorize edits, tests and commits in this local repo. Append raw output per item to `docs/ui/C_EVIDENCE.md`; print `docs/ui/C_FINAL.md` in full as your reply. NOT DONE only for steps you did not run; BLOCKED only for external reasons. Never loosen an assertion; do not lower a check's severity to pass. Keep every `data-testid`, `aria-label`, keyboard behaviour; all chess logic stays in `@chess/core`. No `!important`, no magic pixel constants.

# Defects seen on the owner's real screen (browser window content area about 1916 x 877)
D1. The board column does not fit: the top player strip is clipped under the app bar and the toolbar (Flip, Undo, Redo, New Game, Resign) is clipped at the bottom by the footer.
D2. The layout is not centered: the board starts near x=600 and the panels end near x=1900 (about 600 px empty on the left, about 16 px on the right).
D3. The tab bar shows only Summary, Lines, Engine, Details and a cut-off "Inp"; Inputs, Full Analysis, Import and Play are unreachable without hidden scrolling.
D4. The board shows the start position and "0 moves" but the move list shows "1. e4".
D5. The "White Win Chance" card is a thin strip with no graph, no empty state, and it duplicates the legend that is already under the move list.
D6. Card-inside-card nesting with large empty gaps in the Summary panel.
D7. The eval bar shows a stray "-" at the top and a "▼ W" label near the bottom.
D8. The footer attribution overlaps the board column.

# C0. Fix the audit first (it let D1 to D3 through)
1. In `scripts/ui-audit.mjs` add 1916x877 to the viewport matrix (and 1536x700, 1280x620). Remove the exemption for elements inside scroll containers. New rule: every element in this list must be FULLY visible inside the viewport AND inside every ancestor's clipping rectangle (walk all ancestors; any ancestor with overflow other than `visible` clips): the top player strip, the 64 squares, the bottom player strip, the toolbar buttons, the tab bar buttons, the eval bar, the app bar controls. Only descendants of an element marked `data-scroll-region` (panel bodies, move list) may be partly hidden, and the board column itself must not be a scroll region on viewports of at least 1100 x 560.
2. Add checks: horizontal centering of the content group (left margin and right margin within 24 px of each other at widths of at least 1100 px); no element's bounding box intersects the footer; all tab buttons are visible without scrolling at widths of at least 1100 px (or the extra tabs live in a visible "More" menu button that opens a menu with all remaining tabs); move-list item count equals the game's ply count (check on an empty game, after 3 moves, and on the Opera Game); the header text "N moves" equals the number of rows.
3. Prove the audit works: run it on the CURRENT code and show it FAILS for D1, D2, D3 and D4 (paste the failing lines). Only then start fixing.

# C1. Fix D1, D2, D8 (shell and layout)
- Make the shell a CSS grid with rows `[appbar auto] [main minmax(0,1fr)] [footer auto]` filling `100dvh`; the footer is in the grid (one slim line; move the full attribution into the About dialog and keep a short credit line plus link) and never overlays content.
- The board column is a flex column: player strip, board row (eval bar + board), player strip, toolbar. Size the board from the main area's container (container queries: side = min(width available for the board row minus eval bar and gaps, height available minus strips, toolbar and gaps); floor 320 px; cap 960 px). If the available height is below what 320 px needs, the PAGE may scroll vertically (not the column). Measure that strips, board and toolbar fit at 1916x877, 1536x700, 1366x590 (the page must not scroll at these), print the board size at each.
- Center the content group: `margin-inline: auto`, `max-width` about 1440 px, panel column 400 to 520 px, gap 24 to 32 px; at 1916 px wide margins within 24 px of each other. Find and remove whatever reserves the empty left column and say what it was.

# C2. Fix D3 (tabs)
Primary tabs visible at all desktop widths: Analysis (Summary), Lines, Play, Import, Inputs, plus a "More" menu for Engine, Details, Full Analysis (or the structure you judge best, keeping every existing `data-testid`). At panel width under 460 px use icon-only tabs with tooltips and accessible names. No clipped tab, no mystery scrollbar under the tab bar; keyboard arrows move between tabs; the active tab is always visible.

# C3. Fix D4 (state bug)
Find why the move list shows "1. e4" at the start position with "0 moves". Trace the store (preview rows? stale tree? placeholder?). Fix the cause, and add tests: empty game shows an empty state ("No moves yet. Play a move or load a game."), after 3 moves 3 rows, after undo the list matches, loading a PGN then clicking New Game empties it, and the count text always equals the number of rows.

# C4. Fix D5, D6, D7 (components)
- Eval graph card: always render a graph frame with a baseline at 50 percent and a placeholder message "Run analysis to see the evaluation curve" when there is no data; remove the duplicated legend from this card; minimum height 120 px.
- Remove card-in-card nesting: one surface per panel, consistent padding (16 px), empty states centered with an icon, a one-line explanation and one primary button; no more than 24 px of dead space below.
- Eval bar: remove the stray "-"; show the evaluation label inside the bar at the correct end (white side bottom, black side top), a clear start-position "0.0", and a small "W"/"B" side marker only if it is aligned and legible; screenshot at start, with +3.2, -3.2, M3 and -M3.
- Dev-only: set `devIndicators: false` in `next.config.ts` so the "N" badge disappears in dev.

# C5. Contrast triage (the last run left 126 "major" findings)
Group them by selector and ratio in `docs/ui/contrast-triage.md`. Fix every one that is not an element with the `disabled` attribute or `aria-hidden="true"`. Board coordinate labels are NOT decorative: raise them to at least 3:1 on both squares (try a tone from the board theme tokens, not opacity). Disabled buttons keep a readable state (at least 3:1 for the icon) even though WCAG exempts them. The audit must report zero major findings for contrast on interactive or text elements, otherwise explain each remaining item in the triage file with the selector and ratio.

# C6. Visual verification (no self-scoring)
Replace the 1 to 5 rubric with a binary checklist D1 to D8 plus N1 to N10 (new defects you find in this pass; each with viewport, state, screenshot name, root cause, pass condition measured by code). Take screenshots at 1916x877, 1536x700, 1366x590, 1024x700, 820x1100, 390x700, dark and light, states: initial, piece selected, Opera Game analysed (Summary tab), Play tab, Import tab, board editor. If you can view images, look at them and write what you see; if you cannot, say so explicitly in the report and I will check them. Crop and save close-ups of the board column, the tab bar and the eval bar. Regenerate screenshot baselines at the end. Add every lesson to `docs/ui/LESSONS.md` with an automated check, and a "repeated mistake" must be flagged.

# C7. Gate
Fresh clone gate (install, `pnpm engine:download`, lint, typecheck, test with count guard, `pnpm test:ref`, build, Playwright), `Get-Process *stockfish*`, update `test-baseline.json`, `README.md` and `docs/PROGRESS.md`, commit one commit per defect group (`ui: fix D1 D2 D8 layout`, `ui: fix D3 tabs`, ...), paste `git status` and `git log --oneline -8`. In `docs/ui/C_FINAL.md` include: the failing-audit proof from C0.3, the D1 to D8 and N1 to N10 checklist with PASS/FAIL, before and after screenshot file names for the four defects D1 to D4 at 1916x877, every NOT DONE or BLOCKED item, and every bug found with its guard test.
