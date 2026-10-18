Save this message verbatim to `docs/UI_REDESIGN_PROMPT_B.md`. Do not ask me to run anything or confirm: I authorize edits, tests and commits in this local repo. Everything goes into `docs/ui/` (see below); print `docs/ui/FINAL_REPORT.md` in full as your reply (in parts if long). Never loosen an assertion. All chess logic stays in `@chess/core`.

Goal: make the UI look polished, consistent and close to a professional chess site (original look, no copied assets) by iterating with an honest critique loop that learns from its own mistakes. You must not declare success by assertion: each iteration needs fresh screenshots, a measured audit and a written critique.

# B0. Build the audit tool once
Create `scripts/ui-audit.mjs` (Playwright, real Chromium, production build) that, for a matrix of REAL-WINDOW viewports (1920x876, 1536x650, 1366x590, 1280x600, 1100x650, 1024x700, 820x1100, 390x700, 360x600), two themes (dark, light) and these states (initial, piece selected, mid-game from the Opera Game fixture analysed, import tab with results, play tab, board editor dialog open, promotion dialog, an error banner), saves screenshots to `docs/ui/iter-<N>/<state>-<viewport>-<theme>.png` and writes `docs/ui/iter-<N>/audit.json` with objective checks:
1. Styling active (body font not the default serif, theme tokens resolved, no element with the browser's default button look).
2. Clipping: any visible interactive element or any of the 64 squares whose bounding box leaves the viewport while not inside a scroll container (for widths of at least 1100 px and heights of at least 560 px, none allowed).
3. Overlaps between siblings, and overlap of the footer or fixed elements with the board.
4. Horizontal scroll; page vertical scroll where forbidden.
5. Contrast of every text node against its effective background (flag below 4.5:1, below 3:1 for large text and UI borders).
6. Minimum font size 12 px (14 px for body text on mobile); touch targets at least 44 px on viewports of 820 px and below.
7. Whitespace balance: the main content group is horizontally centred (left and right margins within 24 px of each other) and the gap between board and panel column is at most 64 px at 1920 px; no empty region larger than 25 percent of the viewport area inside the content area.
8. Fonts loaded (`document.fonts.check`), no failed requests, zero console errors or warnings, cumulative layout shift under 0.05 on load.
9. Every rule in `docs/ui/LESSONS.md` that has an automated check (see B2), run again.
The script exits non-zero if any blocking check fails.

# B1. The iteration loop (maximum 8 iterations; each iteration is one commit)
For N = 1, 2, 3, ...:
1. Rebuild (production) and run `scripts/ui-audit.mjs`. Keep all screenshots.
2. LOOK at the screenshots yourself (open and inspect each image with your image-viewing or browser tool; if you cannot view images, say so in the report and rely on the audit plus the checklist, and ask the owner for a visual check at the end). Write `docs/ui/iter-<N>/critique.md`:
   - A regression table: every defect from the previous iteration, with "fixed / still present / worse" and the screenshot filename proving it.
   - At least 10 NEW observations (even small ones) across: alignment, spacing consistency, visual hierarchy, colour harmony between page background and board panel, typography and hierarchy, text truncation, icon consistency, empty states, hover/focus/disabled states, panel consistency, board and piece quality, responsiveness at each viewport, dark and light themes. Each observation: severity (blocking / major / minor), viewport and state, screenshot file, suspected root cause.
   - A scored rubric (1 to 5) for: layout and fit, typography, colour and contrast, component polish, board and pieces, consistency, responsiveness, empty/error states, overall professional look. Be harsh; a 5 means nothing at all could be improved. Do not give a score you cannot justify with a screenshot.
3. Fix by ROOT CAUSE and systemically: change a token or a shared component, not one-off patches; no `!important`, no magic pixel constants. List every file changed and why.
4. Learn: append to `docs/ui/LESSONS.md` one entry per mistake: iteration, symptom, root cause, fix, the general RULE it teaches (for example "never size the board from viewport arithmetic; size it from its container"), and the automated check added to `scripts/ui-audit.mjs` or the Playwright suite that would catch it next time. At the start of every later iteration re-read the whole lessons file and run its checks first; a repeated mistake is a blocking finding and must be called out as a repeat.
5. Commit as `ui: iteration N` with the audit summary in the message body.

Stop when ALL of the following hold for two consecutive iterations: audit has zero blocking findings across the full matrix; rubric average at least 4.3 with no category below 4; no repeated mistakes. If you reach iteration 8 without meeting this, stop and list what is still wrong, honestly, with screenshots.

# B2. Make lessons permanent
Every lesson must map to a check that runs in `pnpm test` (Playwright, real Chromium) or `scripts/ui-audit.mjs`. Add the layout, contrast, clipping and styling-active checks as normal Playwright tests too (so CI and `pnpm test` run them) at 5 key viewports. Regenerate the screenshot baselines at the end (dark and light), masked for dynamic content.

# B3. Final report (`docs/ui/FINAL_REPORT.md`) and gate
Include: the rubric scores per iteration (table), the iteration-by-iteration list of defects found and fixed, the complete LESSONS.md, before (first iteration) and after (last iteration) screenshot file names for 1920x876, 1366x590, 1024x700 and 390x700 in dark and light, the final audit JSON summary, remaining known issues, and a short checklist for the owner to verify by eye. Run the full gate in a fresh clone (install, `pnpm engine:download`, lint, typecheck, test with count guard, `pnpm test:ref`, build, Playwright), `Get-Process *stockfish*`, update `test-baseline.json`, `README.md` and `docs/PROGRESS.md`, and commit as `ui: final polish and audit tooling`. Paste `git status` and `git log --oneline -5`. List every NOT DONE or BLOCKED item and every bug found with its guard test.
