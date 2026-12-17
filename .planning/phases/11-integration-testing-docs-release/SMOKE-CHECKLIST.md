# v3.0.0 Release Smoke Checklist (D-10)

**Date:** 2026-12-17
**Environment:** Production standalone build (`apps/web/.next/standalone`, `NEXT_PUBLIC_E2E=1`), in-process Fastify test server on `3001` (same topology Playwright's webServer uses). Native Stockfish engine pool.
**Status:** ⏳ PENDING human sign-off — this checklist is BLOCKING before the v3.0.0 tag.

## How to run

```powershell
cd "D:\app\Chess App\chess engine\apps\web"
$env:NEXT_PUBLIC_E2E='1'; $env:NEXT_PUBLIC_API_URL='http://localhost:3001'
pnpm run build
node .next/standalone/apps/web/server.js
# Server at http://localhost:3000
```

Record PASS/FAIL for each flow below. A flow is **PASS** only if every sub-step holds.

---

## Flow 1: Analysis → Review

| # | Step | Result | Notes |
|---|------|--------|-------|
| 1.1 | Load a PGN (e.g., Opera Game) via Import tab or paste | ☐ | |
| 1.2 | Run analysis (Stockfish) — wait for completion banner | ☐ | |
| 1.3 | Enter Review Mode (Review tab) | ☐ | |
| 1.4 | Navigate critical moments via arrow keys / MoveList | ☐ | |
| 1.5 | Eval graph updates; hover tooltip shows SAN/eval/win%/classification/coach | ☐ | |
| 1.6 | Critical markers stay visible + clickable while panning/zooming | ☐ | |
| 1.7 | ARIA announces "Jumped to move N" / "Critical moment: …" | ☐ | |
| 1.8 | Theme toggle (dark ↔ light) works, no visual regressions | ☐ | |

## Flow 2: Play Mode with premove

| # | Step | Result | Notes |
|---|------|--------|-------|
| 2.1 | Play tab → start as White vs Stockfish | ☐ | |
| 2.2 | Make first move (e4), wait for Stockfish reply | ☐ | |
| 2.3 | During "thinking" (`isThinking`), click a legal premove (e.g., Nf3) | ☐ | |
| 2.4 | Ghost piece (`premove-ghost`) appears at destination; origin highlighted | ☐ | |
| 2.5 | On engine reply, premove auto-executes | ☐ | |
| 2.6 | ARIA announces "Premove executed: …"; board updates correctly | ☐ | |
| 2.7 | Queue another premove, press Escape → ghost disappears, "Premove cancelled" | ☐ | |
| 2.8 | In-check gate: at a check position, premove input is rejected | ☐ | |

## Flow 3: Import

| # | Step | Result | Notes |
|---|------|--------|-------|
| 3.1 | Import tab → search Lichess by game ID or URL (network) | ☐ | |
| 3.2 | Load game → analysis runs automatically | ☐ | |
| 3.3 | Board shows loaded position; eval graph populated; Review mode accessible | ☐ | |
| 3.4 | Chess.com unsupported-variant rejection notice (if exercised) | ☐ | |

---

## Verdict

- **Blockers found:** _none recorded_
- **Non-blocker issues:** _none recorded_
- **Final verdict:** ⏳ **PENDING — requires human confirmation of all 3 flows before tagging v3.0.0**

> To close the release gate: confirm every ☐ above is checked PASS, then mark the verdict
> **"Release Ready"** and tag `v3.0.0`. Any FAIL is a blocker and must be triaged first.
