# Phase 06 — UI Review

**Audited:** 2026-12-04
**Baseline:** `06-UI-SPEC.md` (design contract, draft)
**Screenshots:** not captured (no dev server on 3000/5173/8080 → code-only audit)
**Interaction captures:** off (`interaction_capture: false`)

> Code-only audit. All interaction findings are code-derived; no live captures or screenshots were taken. Dev-server capture was attempted and none was reachable, so visual verification is by source/class analysis, not by rendered pixel.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Every CTA/empty/error/toast string matches the contract exactly; a declared "Loading share…" spinner copy is missing and a degraded share leaks a raw `DEGRADED:<url>` sentinel into the global error banner. |
| 2. Visuals | 2/4 | Share toast is `absolute top-2 right-2` with **no positioned ancestor** → anchors to the viewport and gets clipped by the `overflow-hidden` card, instead of scoping to the panel; coach-card a11y + separators + title size off. |
| 3. Color | 2/4 | Classification badges collapse to `X-400` in **both** themes (spec mandates 600-series in light); share-toast action links use forbidden `--accent` as small text instead of `--primary`. |
| 4. Typography | 2/4 | New Coach Card breaks the 12/14/16px + 400/600 contract: 14px/700 badge, `text-[11px]` refutation below the 12px floor, 12px body. |
| 5. Spacing | 3/4 | Predominantly on-token 4px-multiple spacing; a few odd-px control paddings (`p-1.5`=6px, `px-2.5`=10px) fall off the declared scale. |
| 6. Experience Design | 2/4 | Auto-pause (D-16), empty coach copy, invalid-hash banner and disabled nav all present; but the declared loading state, "Start Game Review" disabled-when-empty, and the degraded-share subtle toast are all missing/leaking. |

**Overall: 14/24**

---

## Top 3 Priority Fixes

1. **Scope the share toast to the panel (Visaals, WARNING).** `ReviewPanel.tsx:194–221` and `SummaryPanel.tsx:521–535` render the toast as `absolute top-2 right-2 z-50`, but the entire ancestor chain (`.review-panel`, `.side-panel-tab-body`, `.side-panel-tabs`, `.side-panels-section`) is `position: static` — so the toast resolves against the viewport ICB and is clipped by the card's `overflow-hidden`. **User impact:** the "Link copied" / "Clipboard blocked. Link ready — press Ctrl+C" / "Game too long for URL" toast never appears where intended. **Fix:** add `position: relative` to `.review-panel` (and `.side-panel-tab-body` for the SummaryPanel toast) in `layout.css`, or wrap each toast in a `relative` container, so it anchors to the panel.

2. **Fix light-mode classification-badge contrast (Color, WARNING).** `CoachCard.tsx` `getClassColor` (L16–37) returns `text-emerald-400 dark:text-emerald-400` etc. — the same `X-400` value in **both** themes. The UI-SPEC badge table (L133–141) requires the **600-series in light** (`text-emerald-600`/`text-sky-600`/…). **User impact:** on white `--surface-1`, `emerald-400`/`amber-400`/`red-400` badges fail WCAG AA, making every light-mode coach card's classification label hard to read. **Fix:** split the mapping to `text-emerald-600 dark:text-emerald-400` (and same for every class), matching the MoveList-on-surface-3 600-in-light pattern.

3. **Stop a degraded share from flashing the red global error banner (Experience/Copywriting, WARNING).** `chessStore.ts:587` sets `error: 'DEGRADED:' + result.url` on a degraded-but-successful share; the global `error-banner` (`page.tsx:575–584`) renders that string verbatim as **"Error: DEGRADED:<url>"** for 3s (store L589–594 clears it). No code intercepts the `DEGRADED:` prefix. **User impact:** a successful link copy is followed by a scary red "Error:" banner exposing an internal sentinel + raw URL. **Fix:** route `DEGRADED:` to the intended subtle non-blocking toast (or drop the sentinel), keeping it out of the destructive-styled global error banner.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

**Matches contract (verified):**
- All CTA/empty/error/toast strings are exact: `Start Game Review` (SummaryPanel L348, ReviewPanel n/a), `Share Link` (L334/L234, SummaryPanel L358), `Game Review` (ReviewPanel L225), `No analysis available for this position.` (CoachCard L54), `1×/1.5×/2×` (ReviewPanel L331–344), `Ply {c} / {t}` (L286), `Critical Moment {c} of {t}` (L289), `Link copied` (L143), `Clipboard blocked. Link ready — press Ctrl+C` (L145), `Game too long for URL — use Download .pgn` (L152), `Unsupported share format. The link may be from an older version.` (page.tsx L151), `Exit Review` (L242), `Show Best Line` (CoachCard L118), `Retry Mistake` (CoachCard L129). Sentence case, no exclamation — tone compliant.

**Findings:**
- **WARNING — missing declared loading copy.** UI-SPEC UI Considerations (L322) declares *"loading | lz-string lazy load | ✅ covered | Shows 'Loading share…' spinner during dynamic import."* No such string or spinner exists. `ReviewPanel.tsx handleShare` (L138–182) and `SummaryPanel.tsx` do `await buildShareUrl()` with no button-disable/in-progress state; the "Loading share…" copy is absent.
- **WARNING — degraded-share sentinel leak.** `chessStore.ts:587` `error: 'DEGRADED:' + result.url` → global `error-banner` (`page.tsx:583` `{error}`) shows a raw `DEGRADED:<url>` string in a red "Error:" banner. Not user-facing copy.
- **Minor — separators.** Phase-accuracy row uses `·` (`&middot;`, SummaryPanel L317/321) and Performance Elo uses none; UI-SPEC display format (L267/283) shows `|`. (Visual, cross-listed under Pillar 2.)

### Pillar 2: Visuals (2/4)

- **WARNING — share toast anchors to the viewport, not the panel.** `ReviewPanel.tsx:194–221` and `SummaryPanel.tsx:521–535` use `absolute top-2 right-2 z-50`. Verified ancestor chain is all static: `.review-panel` (`layout.css:1262–1264`, no position), `.side-panel-tab-body` (`layout.css:886`/`page.tsx:758`), `.side-panel-tabs` card (`page.tsx:633`, `overflow-hidden`, static), `.side-panels-section` (`page.tsx:620`, static). The only `relative` nearby is `.side-panel-tab-bar` (`page.tsx:635`), a sibling — not an ancestor. So the toast resolves against the viewport ICB and is clipped by the card's `overflow-hidden`. The spec intends a panel-scoped toast ("Opening Review Panel or share toast must not change the page scroll height," L176).
- **WARNING — coach-card a11y attribute.** `CoachCard.tsx:73–74` uses `role="article"` + `aria-label={...}`. UI-SPEC L341 requires `aria-labelledby` pointing to the classification badge (`coach-card-class-badge`). Fix: `aria-labelledby="coach-card-class-badge"` (give the badge an id) instead of `aria-label`.
- **Minor — Review Panel title size.** `ReviewPanel.tsx:225` `text-sm`(14px)/`font-semibold`. UI-SPEC Typography: "Review Panel title" = Heading 16px/600 (`--font-base`). (Cross-listed under Pillar 4.)
- **Minor — separators inconsistent.** `·` in SummaryPanel, none in ReviewPanel (`L248–268`), spec `|` (see Pillar 1).
- **Minor — icon-only buttons missing `title`.** `ReviewPanel.tsx:297–326` prev/next ply buttons carry `aria-label` but not `title`; UI-SPEC L339 says icon-only buttons carry **both** `aria-label` and `title`.

### Pillar 3: Color (2/4)

- **WARNING — light-mode badge contrast.** `CoachCard.tsx` `getClassColor` (L16–37) returns `X-400` in both light and dark (e.g. L20 `text-emerald-400 dark:text-emerald-400`). UI-SPEC badge table (L133–141) mandates 600-series in light (`text-emerald-600`, `text-sky-600`, `text-blue-600`, `text-violet-600`, `text-amber-600`, `text-orange-600`, `text-red-600`, `text-rose-600`). On white `--surface-1`, the 400-series fails WCAG AA. (MoveList reuses 400 on `--surface-3` chips L1353–1359 — pre-existing, out of scope; the Coach Card badges on `--surface-1` are new and non-compliant.)
- **WARNING — share-toast action links use `--accent` as small text.** `ReviewPanel.tsx:206` & `:215` and `SummaryPanel.tsx:533` use `text-[var(--accent)]` (`#2563eb`) for the toast's "Download .pgn"/"Undo" links. UI-SPEC L145–146: accent as small text is ~3.2:1 → **forbidden**; "Interactive text links (share toast …) use `--primary`." Fix: `text-[var(--primary)]` (token exists in `tokens.css`).
- **Accent fill/border usage is compliant:** active tab fill (`page.tsx:745` `bg-[var(--accent)]`), speed-chip active (`ReviewPanel.tsx:340` `bg-[var(--accent)]`), focus ring (`tokens.css` `--focus-ring`), and `.coach-card` left border accent are all within the reserved-for list. No accent overuse beyond the toast-link violation above.
- Note: SummaryPanel's pre-existing critical-moment labels use `text-amber-500 dark:text-amber-300` (L464) / `text-rose-500` (L467) — pre-existing Phase 5 (frozen `critical-moments` testid), out of scope.

### Pillar 4: Typography (2/4)

UI-SPEC allows exactly **12/14/16px** and **400/600** on new Phase 6 elements; "Do not introduce 500/700/800"; "No new size below 12px."

- **WARNING — CoachCard badge size + weight.** `CoachCard.tsx:82` `font-mono font-bold text-sm` = 14px/700. UI-SPEC "Label" role (L92) = 12px/600 for "Classification badges." Violates both size (14 vs 12) and weight (700 vs 600, "no 700 on new elements" L97).
- **WARNING — sub-12px refutation/motif.** `CoachCard.tsx:103` & `:106` `text-[11px]` (and the same pattern in `SummaryPanel.tsx:482/487`). UI-SPEC L102 "No new size below 12px." 11px is below the floor.
- **WARNING — coach body text under-sized.** `CoachCard.tsx:99` `text-xs`(12px). UI-SPEC "Body" role (L91) = 14px/400 for "Coach Card text." 12px is off-scale.
- **Minor — Review Panel title** 14px vs 16px heading (cross-listed under Pillar 2).
- Weights otherwise: `font-semibold`(600) on buttons/labels is compliant; the only 700 on a new element is the badge.

### Pillar 5: Spacing (3/4)

- UI-SPEC L81: "New spacing introduced by Phase 6: none. All surfaces reuse existing token values." 4px-multiple rule (L71) with only 44/32/48px exceptions.
- **On-scale (good):** `.coach-card` padding `p-4`=16px (`layout.css:1271`), header/control `p-3`/`px-3 py-2`=12px/8px (`ReviewPanel.tsx:224/285/295`), coach `gap-3`=12px, chip `gap-1`=4px — all 4px multiples.
- **WARNING (minor) — odd-px control paddings on new buttons.** `ReviewPanel.tsx:307/322` `p-1.5`=6px (prev/next ply) and `:230/:239` `px-2.5`=10px (Share/Exit buttons). 6px and 10px are odd and not in the UI-SPEC Exceptions list (44/32/48) — off the declared scale. Minor; recommend `p-2`(8px) / `px-2.5→px-3`(12px) or `px-2`(8px).
- (Pre-existing `px-2 py-0.5`/`gap-1.5` on class-count chips, L401/L412, are out of scope.)

### Pillar 6: Experience Design (2/4)

**Present & compliant:**
- Auto-pause (D-16) triggers all confirmed: board move (`chessStore.ts:828`), enter drill (`:1380`), tab switch (`:353`).
- Empty: coach "No analysis available for this position." (CoachCard L54).
- Error: invalid hash → "Unsupported share format…" banner (page.tsx L151); TOO_LONG → "Game too long for URL — use Download .pgn" toast (ReviewPanel L150–152).
- Disabled: prev/next ply `disabled` + `disabled:opacity-40` (ReviewPanel L306/321/307/322).
- Reduced-motion: `globals.css:88` `@media (prefers-reduced-motion: reduce)`; board `ChessBoard.tsx:103` gates transforms.

**Missing / defective:**
- **WARNING — declared loading state not implemented.** UI-SPEC UI Considerations L322 claims a "Loading share…" spinner during lz-string dynamic import; the share buttons (`ReviewPanel.tsx:227–235`, `SummaryPanel.tsx:350–359`) never disable or show in-progress state during `await buildShareUrl()`. No loading affordance, and the button is re-clickable mid-flight.
- **WARNING — "Start Game Review" not disabled when empty.** UI-SPEC L320: button disabled when `totalPlies === 0`. `SummaryPanel.tsx:338–349` renders the button with **no `disabled` attribute** — it fires `setReviewMode({active:true, currentPly:0})` even with no game.
- **WARNING — degraded share leaks to destructive banner.** `chessStore.ts:584–596` sets the global `error` on a successful-but-degraded share; the intended "subtle non-blocking toast" was not built, so the red `error-banner` flashes `Error: DEGRADED:<url>` (cross-listed under Pillar 1/3).
- **Minor — coach-card a11y** `aria-label` vs `aria-labelledby` (Pillar 2) affects screen-reader labelling of the new region.

---

## Registry Safety

Not run — no registry. `shadcn_initialized: false` in UI-SPEC, no third-party registry blocks declared, and no `components.json` in `apps/web`. Registry safety is not applicable to this phase.

---

## Files Audited

- `apps/web/src/components/ReviewPanel.tsx` (share handler L138–182, toast L194–221, phase/Elo row L248–268, progress L285–292, nav + speed chips L295–345)
- `apps/web/src/components/CoachCard.tsx` (empty state L48–57, badge/`getClassColor` L16–37/80–86, swing L87–92, coach text + refutation L96–108, buttons L111–132, a11y L71–76)
- `apps/web/src/components/SummaryPanel.tsx` (start/share buttons L336–360, phase-accuracy row L312–326, performance-elo row L328–334, share toast L520–535, critical-moment list L433–515)
- `apps/web/src/app/page.tsx` (review-tab mount L811–815, tabs card / section structure L620/633/635/758, global error-banner L575–590, PGN-menu share toast L499–552, invalid-hash banner L151)
- `apps/web/src/store/chessStore.ts` (reviewMode slice L565–569, `buildShareUrl` L571–597 incl. DEGRADED L584–594, `loadFromShareHash` L598+, D-16 auto-pause L828/1380, tab-switch pause L353–354)
- `apps/web/src/styles/layout.css` (`.review-panel` L1262–1264, `.coach-card` L1270–1276, `.side-panel-tab-body` L886/1327, `.side-panel-movelist` L179–190, `.main-content-group` L77–87)
- `apps/web/src/styles/tokens.css` (`--primary` / `--accent` / spacing + typography token defs)
- `apps/web/src/components/MoveList.tsx` (pre-existing badge color pattern L1353–1359, out of scope — reference only)
- `apps/web/src/app/globals.css` (reduced-motion L88), `apps/web/src/features/drill/DrillMode.tsx` (Retry Mistake a11y L56–72, reference)
