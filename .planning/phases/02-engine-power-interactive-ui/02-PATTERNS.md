# Phase 2: Engine Power + Interactive UI — Pattern Map

**Mapped:** 2026-11-26
**Files analyzed:** 21 new/modified code files (from CONTEXT.md "Files to Create / Modify")
**Analogs found:** 17 / 21 (4 are new-by-design; closest partial analogs noted)

All analog paths below are git-tracked source (verified via `git ls-files` from repo root
`D:/app/Chess App/chess engine`). No mirror/ignored paths are referenced.

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `packages/core/src/profiles.ts` | domain/config (const module) | transform | CONTEXT.md Item 1 supplies the exact code; structural analog `packages/core/src/classification/config.ts` | exact (spec-provided) |
| `packages/core/src/coach.ts` (+ `packages/core/test/coach.test.ts`) | service (pure rules) | transform | `packages/core/src/classification/classify.ts`, `classification/rules.ts` | exact |
| `apps/web/src/features/drill/` | feature UI (sandbox + judgment) | request-response + event-driven (drill loop) | `chessStore.ts` `PlayModeState` + `previewFen` overlay + `AnalysisPanel.tsx` `mistakePlies` nav | partial |
| `apps/web/src/features/annotations/` (incl. `game-analysis` IDB store) | feature UI + persistent store | CRUD (IndexedDB) + request-response | `packages/core/src/cache-backend-web.ts`, `MoveArrows.tsx`, `BoardEditor.tsx` | exact (store), role-match (UI) |
| `apps/web/src/features/audio/` | service (Web Audio synth) | event-driven (move/capture/check) | **none — no audio code exists in repo (verified by glob)** | none |
| `apps/web/src/features/opening/` (ECO badge + lazy eco import) | feature UI | transform (path → opening) | lazy subpath infra: `chessStore.ts:19`, `packages/core/src/index.ts:15`; `EvalBar.tsx` as small-component analog | partial |
| `apps/web/src/features/profiles/` (profile selector UI + persistence) | feature UI + config | request-response (drives analysis/WASM) | `EngineControls.tsx` selector pattern + `chessStore.ts` `initPreferences` | role-match |
| `apps/server` CORP header on API responses | config/security | request-response | `apps/server/src/app.ts:103` `HELMET_SECURITY_HEADERS` | exact |
| `packages/core/src/index.ts` (export profiles/coach) | re-export barrel | n/a | itself (`index.ts:15` eco-exclusion comment is the precedent) | exact |
| `apps/web/next.config.ts` (COOP/COEP headers) | config | n/a | itself (`next.config.ts:19-30`) + RESEARCH.md Pattern 1 | exact |
| `apps/web/src/components/EngineControls.tsx` | component | request-response | itself; extend with profile + MultiPV selectors | exact |
| `apps/web/src/components/LinesPanel.tsx` | component | request-response (MultiPV render) | itself; `MultiPvLine` from `classification/types.ts:30-34` | exact |
| `apps/web/src/components/ChessBoard.tsx` | component (board render + annotations) | transform (path → squares) | itself (`classBadge` on `SquareProps`) + `MoveArrows.tsx` overlay | exact |
| `apps/web/src/components/AnalysisPanel.tsx` | component (drill entry, coach surface) | request-response + event-driven (SSE) | itself (`mistakePlies`, fetch/SSE) | exact |
| `apps/web/src/components/SummaryPanel.tsx` | component (coach surface) | request-response | itself (`mistakePlies` nav + global keys) | exact |
| `apps/web/src/components/MoveList.tsx` | component (coach tooltip surface) | request-response | itself (badge + `data-testid="move-class-${ply}"`) | exact |
| `packages/engine/src/wasm.ts` | service (engine adapter) | event-driven (worker msgs) + streaming | itself; pthread build = new, wiring extends `init()`/`dispose()` | exact |
| `apps/web/src/store/chessStore.ts` | store | request-response + event-driven | itself; multipv body at `:428-433`, `PlayModeState` at `:22-29` | exact |
| `apps/web/src/styles/layout.css` | CSS (piece slide anims) | transform | itself (`.chess-piece-animated`, `:698-714`) | exact |
| `apps/server/src/app.ts` | config/security | request-response | itself (`:103, :117-124, :191, :221`) | exact |
| Game header / ECO badge host (`apps/web/src/app/page.tsx`) | view composition | transform | `page.tsx:35-38` dynamic imports, `:117-128` mount-time init | partial |

---

## Pattern Assignments

### Area 1 — Engine Profiles (`packages/core/src/profiles.ts` + `apps/web/src/features/profiles/` + `EngineControls.tsx`)

**Role/domain:** config constants in `@chess/core` (settings, not chess rules — invariant-safe); UI selector in web.

**Copy the exact type/constant set from CONTEXT.md Item 1** (locked):

```typescript
// packages/core/src/profiles.ts (CONTEXT.md lines 45-65 — use verbatim)
export interface EngineProfile {
  id: 'quick' | 'standard' | 'deep' | 'max';
  name: string;
  depth: number;        // server analysis depth target
  multipv: number;      // 1..5
  hashMb: number;       // UCI Hash
  threads: number;      // UCI Threads
  movetimeMs: number;   // live-play / drill movetime
}

export const ENGINE_PROFILES: Record<EngineProfile['id'], EngineProfile> = {
  quick:    { id: 'quick',    name: 'Quick',    depth: 12, multipv: 1, hashMb: 16,  threads: 1, movetimeMs: 100 },
  standard: { id: 'standard', name: 'Standard', depth: 16, multipv: 2, hashMb: 32,  threads: 2, movetimeMs: 250 },
  deep:     { id: 'deep',     name: 'Deep',     depth: 20, multipv: 3, hashMb: 64,  threads: 4, movetimeMs: 500 },
  max:      { id: 'max',      name: 'Max',      depth: 24, multipv: 5, hashMb: 128, threads: 4, movetimeMs: 1000 },
};

export const DEFAULT_ANALYSIS_PROFILE: EngineProfile['id'] = 'standard';
```

Structural analog for "thresholds + factory" style is `packages/core/src/classification/config.ts`
(`createClassificationConfig()` factory, `packages/core/src/classification/classify.ts:36`
`config: ClassificationConfig = createClassificationConfig()` default-param idiom — use the same
default-param idiom for `clampProfile(profileId, overrides)` helpers).

**Export:** add to `packages/core/src/index.ts` following `index.ts:1-14` style:
```typescript
// packages/core/src/index.ts (current lines 1-15 — eco excluded by subpath, see line 15 comment)
export * from './cache';
export * from './cache-backend-web';
export * from './classification';
// ...
// Note: eco is exported via package.json "exports" subpath "./eco"
```
Add `export * from './profiles';` and `export * from './coach';` — keep eco on the subpath.

**Wiring — web → server analysis (multiPV + profile depth):** the request body is at
`apps/web/src/store/chessStore.ts:425-434`:
```typescript
// chessStore.ts:425-434 — startServerAnalysis; add profile depth/multipv here
const res = await fetch(`${apiUrl}/api/analyze-game`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    positions,
    quickDepth,
    deepDepth,
    pgn: state.pgn || undefined,
  }),
});
```
Server side is already wired — no server schema change needed for multipv:
- `apps/server/src/app.ts:588` accepts `multipv` on the game-analysis route;
- `app.ts:35,56` zod schema `multipv: z.number().int().min(1).max(5).optional()`;
- `apps/server/src/jobStore.ts:182-200` clamps `Math.min(5, Math.max(1, config.multipv ?? 2))`
  and passes `{ MultiPV: multipv.toString() }` to quick + deep passes.
Mirror the `options?: { quickDepth?, deepDepth? }` param shape (`chessStore.ts:400`) when the
profile drives values — add e.g. `multipv?: number` to that options object and to the body.

**Wiring — web → live WASM:** `WasmStockfishEngine.analyze()` builds the `go` command from
`AnalysisLimits` (`packages/engine/src/wasm.ts:176-182`):
```typescript
// wasm.ts:176-182
this.client!.sendCommand(`position fen ${fen}`);
let goCmd = 'go';
if (limits.depth !== undefined) goCmd += ` depth ${limits.depth}`;
if (limits.nodes !== undefined) goCmd += ` nodes ${limits.nodes}`;
if (limits.movetime !== undefined) goCmd += ` movetime ${limits.movetime}`;
this.client!.sendCommand(goCmd);
```
Profile `Hash`/`Threads` go through the UCI allowlist (`wasm.ts:10-18`):
```typescript
// wasm.ts:10-18 — per-job setoption allowlist (Phase 1 discipline)
const UCI_ALLOWLIST = new Set([
  'MultiPV',
  'Hash',
  'Threads',
  'UCI_LimitStrength',
  'UCI_Elo',
  'Skill Level',
]);
```
**Do not add new option names outside this allowlist** (Phase 1 MultiPV reset discipline,
correctness invariant — reset after job).

**Persistence (localStorage):** copy the dashed `chess-*` key convention from
`chessStore.ts:858-911` (`initPreferences`):
```typescript
// chessStore.ts:858-871 (initPreferences — mount-time, SSR-safe)
const savedTheme = localStorage.getItem('chess-theme');
// ...
localStorage.setItem('chess-theme', theme);
```
CONTEXT locks the profile key as `chess.engineProfile` (dotted, explicit in CONTEXT Item 1) —
use that exact key; call `initPreferences()`-style load only on client mount
(`apps/web/src/app/page.tsx:117-120`: `useEffect(() => { useChessStore.getState().initPreferences(); }, [])`
to avoid SSR hydration mismatch).

**UI selector:** extend `EngineControls.tsx` — see Area 2 below (same component).

---

### Area 2 — `EngineControls.tsx` (profile selector + MultiPV 1-5 + drill-retry entry)

**Analog:** `apps/web/src/components/EngineControls.tsx` (itself — modify in place).

**Component shape** (lines 16-31):
```typescript
// EngineControls.tsx:16-31 — memo + Props interface + E2E counter
export const EngineControls = React.memo<EngineControlsProps>(({
  statusOverride,
  progressOverride,
  failedCountOverride,
  errorOverride,
  onStartAnalysis,
  onCancelAnalysis,
  onStartLiveWasm,
  onStopLiveWasm,
}) => {
  const storeIsAnalyzing = useChessStore(s => s.isAnalyzing);
  // one selector hook per store field — never `useChessStore()` bare
  ...
```
**Override-beats-store resolution** (lines 41-45) — copy this for any new prop-driven field
(profile, multipv):
```typescript
// EngineControls.tsx:41-45
const status = statusOverride !== undefined ? statusOverride : storeAnalysisStatus;
```
**Callback-beats-store-action delegation** (lines 70-88) — new profile/multipv change handlers
should follow `handleStart`/`handleCancel` shape: optional prop callback first, store action fallback.

**Root element conventions** (lines 94-99):
```typescript
// EngineControls.tsx:94-99
<div
  data-testid="engine-controls"
  role="region"
  aria-label="Engine Analysis Controls"
  className="bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg p-4 text-[var(--text-primary)] shadow-md flex flex-col gap-4"
>
```
Design tokens only (`var(--surface-1)`, `var(--surface-border)`, `var(--text-primary)`).
New segmented profile control + MultiPV stepper: follow the existing button class string at
`ChessBoard.tsx:658` (`p-1.5 rounded hover:bg-[var(--surface-hover)] active:scale-95 ...
transition-all flex items-center gap-1 text-xs font-semibold outline-none focus:ring-2
focus:ring-[var(--accent)] cursor-pointer`), icons from `lucide-react` (import style
`ChessBoard.tsx:7`), `data-testid` on every interactive element.

MultiPV selector state: add `analysisMultiPv` to `chessStore.ts` `ChessState` following the
`deepPassDepth` field + setter pair (`chessStore.ts:63` field, `:101` action `setDeepPassDepth`),
default 2 (matches `jobStore.ts:185` server default).

---

### Area 3 — `LinesPanel.tsx` (MultiPV mirror chip, click-to-preview)

**Analog:** `apps/web/src/components/LinesPanel.tsx` (itself — modify in place).

**Data type** (lines 12-17) already matches `MultiPvLine`
(`packages/core/src/classification/types.ts:30-34`):
```typescript
// LinesPanel.tsx:12-17
export interface CandidateLine {
  multipv: number;
  depth: number;
  score: Evaluation;
  pv: string[];
}
```
**candidateLines resolution memo** (lines 56-107) — copy the fallback chain for any new
line-level data (e.g. per-line win%): live WASM first, then `evaluationsByFen`/`evaluationsByPly`
cache, then single-eval fallback:
```typescript
// LinesPanel.tsx:56-73 (abridged)
const candidateLines: CandidateLine[] = useMemo(() => {
  if (!isActive) return [];
  if (propLines) return propLines;
  if (storeLiveWasm && storeLiveWasm.isRunning && storeLiveWasm.eval) {
    return [{ multipv: 1, depth: storeLiveWasm.depth, score: storeLiveWasm.eval, pv: storeLiveWasm.pv || [] }];
  }
  const cached = storeEvaluationsByFen?.[baseFen] || storeEvaluationsByPly?.[storeCurrentPath.length];
  // ... variations[] → CandidateLine[] map
}, [propLines, storeLiveWasm, storeEvaluationsByFen, storeEvaluationsByPly, baseFen, storeCurrentPath]);
```
**Header chip row** — the MultiPV mirror chip goes in the existing header flex (lines 118-127):
```typescript
// LinesPanel.tsx:118-127
<div className="flex justify-between items-center mb-2">
  <h3 className="text-xs uppercase tracking-wider font-bold text-[var(--text-secondary)]">
    Engine Candidate Moves (MultiPV)
  </h3>
  {candidateLines.length > 0 && (
    <span className="text-[11px] text-[var(--text-muted)]">{candidateLines.length} line...</span>
  )}
</div>
```
**Click-to-preview / buttons:** copy the preview-banner button pattern (lines 129-149):
`btn-secondary text-xs px-2.5 py-1` class, `data-testid` + `aria-label` on each button, and the
existing store actions `setPreview`/`clearPreview`/`addPreviewAsVariation`
(`chessStore.ts:91-93` actions; selectors at `LinesPanel.tsx:37-40`).
`pvToSan` for SAN rendering comes from `@chess/core` (`LinesPanel.tsx:7` import).

---

### Area 4 — Game Header / ECO Badge (`apps/web/src/features/opening/` + `page.tsx` host)

**Analog:** partial — no game-header component exists; small-component analog `EvalBar.tsx`;
composition host `apps/web/src/app/page.tsx`.

**Lazy subpath import (locked Phase 1 pattern, bundle-safe):**
```typescript
// packages/core/src/index.ts:15 — eco deliberately NOT re-exported
// Note: eco is exported via package.json "exports" subpath "./eco"
```
```typescript
// packages/core/src/eco/index.ts:92 — signature to call (takes FEN array, async)
export async function detectGameOpening(fens: string[]): Promise<(OpeningInfo & { ply: number }) | null> {
```
In the web feature: `const { detectGameOpening } = await import('@chess/core/eco');`
precedent for type-only subpath import: `chessStore.ts:19`
`import type { WasmStockfishEngine } from '@chess/engine/wasm';`.
Test analog: `packages/core/test/eco.test.ts:174-205` (`detectGameOpening([])` → null,
FEN-array fixtures) — mirror deterministic fixtures in the opening-feature test.

**Derive FENs from current path** with `getNodeAtPath(storeTree, storeCurrentPath)`
(`EvalBar.tsx:46-47` idiom: `node.fenAfter || node.fenBefore`). Recompute on `currentPath`
change (useMemo dep), badge hidden on null result or past opening depth.

**Component host + mount-time side effects:** `page.tsx:35-38` dynamic-import pattern and
`:117-128` mount-time init/theme-sync effects:
```typescript
// page.tsx:35-38
const BoardEditor = dynamic(() => import('../components/BoardEditor').then((m) => m.BoardEditor), { ssr: false });
// page.tsx:117-120
useEffect(() => { useChessStore.getState().initPreferences(); }, []);
```
New `EcoBadge` (in `features/opening/`) mounts in the page header strip next to the board row
(`ChessBoard.tsx:725-745` composes `EvalBar` + board; the header slot is the panel/toolbar area
above it in `page.tsx`). Badge as small memo component: copy `EvalBar.tsx:13-19`
(props interface + `React.memo`) and root markup `EvalBar.tsx:124-134`
(`data-testid` + `role` + `aria-label` + token classes).

---

### Area 5 — ChessBoard Annotations (right-click arrows + square highlights)

**Analog:** `apps/web/src/components/ChessBoard.tsx` (modify) + `MoveArrows.tsx` (reuse overlay
infra) + `BoardEditor.tsx` (dialog/right-interaction analog) + `layout.css` (piece classes).

**Per-square badge infra** (generalize existing `classBadge` to per-selected-movelinear
destination — CONTEXT Item 7):
```typescript
// ChessBoard.tsx:12-28 — SquareProps (classBadge at line 28)
interface SquareProps {
  square: string;
  piece: { type: string; color: 'w' | 'b' } | undefined;
  pieceSet: 'cburnett' | 'merida' | 'spatial' | 'chessnut';
  // ...
  classBadge?: { class: string; symbol: string; provisional?: boolean } | null;
}
// ChessBoard.tsx:138-148 — badge render
{classBadge && (
  <span ... aria-label={`${classBadge.class}${classBadge.provisional ? ' (provisional)' : ''}`}>
    {classBadge.symbol}
  </span>
)}
// ChessBoard.tsx:175-176 — memo custom compare MUST be extended for any new square prop
prev.classBadge?.class === next.classBadge?.class &&
prev.classBadge?.provisional === next.classBadge?.provisional
```
Badge source today is current-ply classification only (`ChessBoard.tsx:755-759` builds
`symbol: CLASS_SYMBOLS[currentClassification.class]`, passed at `:784`). Generalize: compute the
badge from the classification data of the selected movelinear's destination square.

**Overlay coordinate math** — reuse `getSquareCenter` with flip handling for arrow endpoints:
```typescript
// MoveArrows.tsx:18-33
function getSquareCenter(sq: string, flipped: boolean): { x: number; y: number } | null {
  // ...
  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;
  return { x: (col + 0.5) * 100, y: (row + 0.5) * 100 };
}
```
Overlay mount inside the board (SVG layer over the ranks grid):
```typescript
// ChessBoard.tsx:736-743
<MoveArrowsOverlay
  fen={currentFen}
  bestMoveUci={bestMoveUci}
  playedMoveUci={playedMoveUci}
  flipped={flipped}
  showBest={showBestMoveArrow}
  showPlayed={showPlayedMoveArrow}
/>
```
Annotation overlays (user arrows/highlights) mount in the same layer; toggle-state pattern =
`showBestMoveArrow`/`showPlayedMoveArrow` store fields + legend (`MoveArrowsLegend`,
`ChessBoard.tsx:714-722`).

**Dialog/interaction conventions** (right-click panel, ESC-close, focus restore):
```typescript
// BoardEditor.tsx:9-24
export const BoardEditor: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { loadFen } = useChessStore();
  const prevFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    prevFocusRef.current = document.activeElement as HTMLElement;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); prevFocusRef.current?.focus(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);
```
Dialog root: `role="dialog" aria-modal="true"` + `aria-label` (`BoardEditor.tsx:97-102`).

**Annotation colors:** design-token set only (CONTEXT Item 5) — use the `var(--board-*)`
token family already in `layout.css:690-734` (`--board-coord-light/dark`, `--board-dot`).

**Phase 2 scope boundary:** right-click arrows + highlights only; circles/squares, PGN-comment
export, URL share persistence are Phase 5/6 — do not build them.

---

### Area 6 — IndexedDB `game-analysis` Store (`apps/web/src/features/annotations/`)

**Analog:** `packages/core/src/cache-backend-web.ts` (Phase 1 native-IDB wrapper; copy structure
verbatim, new DB/store/caps per CONTEXT Item 4).

**Class + availability fallback** (lines 9-29):
```typescript
// cache-backend-web.ts:9-29
export class IndexedDBPersistentCache implements PersistentCacheBackend {
  private db: IDBDatabase | null = null;
  private readonly dbName = 'ChessAnalysisCache';
  private readonly storeName = 'entries';
  private readonly version = 1;
  private isAvailable: boolean = true;

  async init(): Promise<void> {
    if (typeof indexedDB === 'undefined') { this.isAvailable = false; return; }
    try { this.db = await this.openDB(); } catch { this.isAvailable = false; this.db = null; }
  }
```
**openDB + upgrade hook** (lines 31-50):
```typescript
// cache-backend-web.ts:31-50 (abridged)
private openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(this.dbName, this.version);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(this.storeName)) {
        db.createObjectStore(this.storeName, { keyPath: 'key' });
      }
    };
    request.onsuccess = (event) => { resolve((event.target as IDBDatabase).result); };
    request.onerror = () => { reject(new Error('IndexedDB open failed')); };
  });
}
```
**Read (silent-fail to `undefined`)** (lines 59-81) and **write (silent-fail + timestamps)**
(lines 83-105):
```typescript
// cache-backend-web.ts:83-105 (abridged) — set() wraps readwrite tx, silent onerror
const entry = { key, value, created_at: Date.now(), accessed_at: Date.now() };
const request = store.put(entry);
request.onsuccess = () => resolve();
request.onerror = () => resolve(); // Silent failure
```
**getAll listing for eviction** (lines 107-129), **close** (lines 131-137), **Noop fallback +
factory** (lines 144-170) — copy all:
```typescript
// cache-backend-web.ts:144-150, 156-170
export class NoopPersistentCache implements PersistentCacheBackend { /* all ops no-op */ }
export async function createPersistentCacheBackend(): Promise<PersistentCacheBackend> { /* availability probe */ }
```

**New store deltas (locked in CONTEXT Item 4):**
```typescript
// dbName: 'chess-game-analysis', store: 'games'
interface GameAnalysisRecord {
  key: string;                    // SHA-1/xxHash of normalized PGN
  pgn: string;
  analysis?: { results: AnalysisResult[]; classifications: MoveClassification[] };
  annotations: { arrows: Arrow[]; highlights: Square[] };
  savedAt: number;
}
```
- Caps: 200 games / 50 MB / 30-day TTL; on `QuotaExceededError` evict oldest-first
  (`entries()`/`getAll` → sort by `savedAt` → `delete` loop — same eviction envelope as Phase 1).
- Autosave on analysis completion + annotation change (debounce ~1s); hydrate on game load by PGN hash.
- Native IDB only — zero external deps (bundle + NFR constraints).
- Keep `AnalysisResult`/`MoveClassification` imports from `@chess/core` types
  (`cache-backend-web.ts:1-2` import style).

---

### Area 7 — Retry Mistake Drill (`apps/web/src/features/drill/`)

**Analog (composite, partial):** `chessStore.ts` `PlayModeState` + `previewFen` sandbox +
`AnalysisPanel.tsx` `mistakePlies` nav. No drill sandbox exists yet.

**Sandbox-without-mutating-GameTree** — the `previewFen`/`previewPath` mechanism is the existing
pattern for ephemeral position overlays:
```typescript
// chessStore.ts:54-55
previewPath: string[] | null;
previewFen: string | null;
// EvalBar.tsx:47-55 — resolving an ephemeral FEN over the node
const currentFen = storePreviewFen || node.fenAfter || node.fenBefore || START_FEN;
```
Drill loads `fenBefore` of the mistake into this kind of overlay (CONTEXT Item 6: "`GameTree` is
not mutated (sandbox overlay on `ChessBoard`)"). Actions: `setPreview`/`clearPreview`
(`chessStore.ts:91-92`).

**"Play out from here" handoff** — `PlayModeState` infra:
```typescript
// chessStore.ts:22-29
export interface PlayModeState {
  active: boolean;
  userColor: 'w' | 'b';
  strength: number;
  movetime: number;
  isThinking: boolean;
  gameResult: string | null;
}
// chessStore.ts:113-117 — actions
startPlayGame: (options: { userColor: 'w' | 'b' | 'random'; strength: number; movetime: number }) => Promise<void>;
stopPlayGame: () => void;
undoPlayMovePair: () => void;
requestEnginePlayMove: () => Promise<void>;
// defaults at chessStore.ts:154-161 (strength: 1500, movetime: 0.5)
```
The drill's "Play out from here" hands off here from the drill position, using the active
profile's `movetimeMs`/strength (CONTEXT Item 1 defaults).

**Entry + mistake navigation (reuse, don't reimplement):**
```typescript
// AnalysisPanel.tsx:67-96 — mistakePlies memo + next/prev nav (wrap-around)
const mistakePlies = useMemo(() => {
  const list = effectiveSummary?.classifications || effectiveSummary?.criticalMoments || [] /* or classification */;
  return list.filter(c => ['Mistake', 'Blunder', 'Missed Win'].includes(c.class))
    .map(c => c.ply).sort((a, b) => a - b);
}, [effectiveSummary, effectiveClassification]);
const target = next !== undefined ? next : mistakePlies[0];
goToPath(Array(target).fill(0));
```
Identical logic lives in `SummaryPanel.tsx:46-82` (with `useCallback` + global keys
`'m'/']'` and `'M'/'['` at `SummaryPanel.tsx:84-100`). The drill entry button sits beside this
nav in `AnalysisPanel` (button pattern `AnalysisPanel.tsx:291,300` — disabled when
`mistakePlies.length === 0`).

**Judgment data (deterministic — no new engine work):** the mistake's `MoveClassification`
carries everything needed:
```typescript
// packages/core/src/classification/types.ts:65-79
export interface MoveClassification {
  ply: number;
  color: 'w' | 'b';
  playedUci: string;
  class: MoveClass;
  winPctBefore: number;
  winPctAfter: number;
  winPctLoss: number;
  accuracy: number;
  cpLoss: number;
  flags: ClassificationFlags;
  reliability: 'high' | 'medium' | 'low';
  bestUci?: string;          // ← Hint highlights this move's from-square
  provisional?: boolean;
}
```
Solved = user move ∈ {Best, Excellent, Good} **or** within ≤30cp / ≤5 win% of best line
(derive from `bestUci` line's `MultiPvLine.score`/`pv`, `types.ts:30-34`); worse → "Try again" +
snap back to `fenBefore` + **Hint** (highlight `bestUci` from-square, reuse `getSquareCenter`
from Area 5) + **Show Solution**. Exit returns to the analysis ply (`goToPath`).

**SSE/request pattern if any re-fetch is needed** (shouldn't be — judgment is local):
`AnalysisPanel.tsx:98-144` fetch + `EventSource` named-event pattern
(`start`/`progress`/`classification`/`summary` listeners with `JSON.parse` + try/catch ignore).

---

### Area 8 — Coach (`packages/core/src/coach.ts` + tests)

**Analog:** `packages/core/src/classification/classify.ts` + `classification/rules.ts` +
`classification/types.ts` (all in `@chess/core` — zero chess rules in web, locked invariant).

**Function shape to mirror** (pure exported function + default config param):
```typescript
// classification/classify.ts:33-37
export function classifyMove(
  input: MoveClassificationInput,
  ply: number,
  config: ClassificationConfig = createClassificationConfig()
): MoveClassification {
```
Coach input = the classification record + optional ECO book data:
```typescript
// classification/types.ts:43-52
export interface MoveClassificationInput {
  fenBefore: string;
  fenAfter: string;
  before: PositionEvalContext;
  after?: PositionEvalContext;
  playedUci: string;
  color: 'w' | 'b';
  legalMoveCount: number;
  provisional?: boolean;
}
// classification/types.ts:54-63 — flags the coach reasons over
export interface ClassificationFlags {
  forced: boolean; onlyMove: boolean; mateCreated: boolean; mateLost: boolean;
  mateDelayed: boolean; needsDeeperAnalysis: boolean; decidedPosition: boolean;
  evalDisagreement?: boolean;
}
```
**Threshold config idiom** (CONTEXT: drill judgment ≤30cp / ≤5 win% thresholds):
```typescript
// classification/types.ts:81-89
export interface ClassificationConfig {
  bestLoss: number;      // default 0.5
  excellentLoss: number; // default 2.0
  goodLoss: number;      // default 5.0
  inaccuracyLoss: number; mistakeLoss: number; blunderLoss: number;
  // rule switches + parameter thresholds follow (lines 90-99)
}
```
Create `createCoachConfig()` the same way (`createClassificationConfig`, used as default param at
`classify.ts:36`).

**Book-move category** reuses the lazy ECO detector:
`packages/core/src/eco/index.ts:92` `detectGameOpening(fens: string[])` — coach (in core) may
import `./eco` directly (same package; the subpath-only rule applies to the **web** bundle).

**Material/position helpers to reuse** rather than reparse FEN:
```typescript
// classification/rules.ts:5-36
const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export function getMaterialBalance(fen: string, color: 'w' | 'b'): number { ... }
```
Tactical motif checks (fork/pin/skew) belong in `coach.ts` as pure functions over
`ChessPosition` (`packages/core/src/position.ts`), exactly as `rules.ts` operates on FEN +
position data — no web-side chess logic.

**Surfaces (web):** tooltip target = existing MoveList badge
(`apps/web/src/components/MoveList.tsx:43-60` — `data-testid={`move-class-${classification.ply}`}`,
`id={`class-label-${classification.ply}`}`, `aria-label` includes class + symbol; provisional
badge at `:58-60`). Coach text renders: R7 tooltips (MoveList), SummaryPanel (prop pattern
`SummaryPanel.tsx:12-32` — prop-overrides-store), drill feedback (Area 7).

**Export:** `packages/core/src/index.ts` add `export * from './coach';` (keep eco subpath-only).

**Tests:** deterministic fixtures in `packages/core/test/coach.test.ts` — analog
`packages/core/test/eco.test.ts:174-205` (describe/it, null-result and fixture-result cases).

---

### Area 9 — Web Audio (`apps/web/src/features/audio/`)

**No analog** (verified: no audio files, no Web Audio code in `apps/` or `packages/` src).
Design constraints from CONTEXT Item 8: synthesized oscillators (move/capture/check + blunder
buzz in drill), zero audio files, enabled by default, first playback gated on user gesture,
1-click header Mute persisted in `localStorage`.

Skeleton to implement (reference, not copied from repo):
```typescript
// features/audio/audio.ts (reference)
let ctx: AudioContext | null = null;
let muted = false; // hydrate from localStorage on mount (Area 1 persistence pattern)
function ensureContext(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  ctx ??= new AudioContext(); // construct only inside/after a user gesture
  return ctx;
}
// oscillator/noise envelope per event: move (short blip), capture (lower thud + noise),
// check (double tone), blunder (low buzz). Resume ctx if 'suspended'.
```
- Mute key: `chess-audio-muted` (dashed `chess-*` convention per Area 1; enabled-by-default =
  key absent/`false`). Set/read in one place; header toggle button in `page.tsx` toolbar using
  the `ChessBoard.tsx:658` button class + `lucide` `Volume2`/`VolumeX` icons.
- Gesture gating: first `makeMove`/click is the user gesture — lazily create/resume `AudioContext`
  there (analog: mount-time lazy init idiom of `initPreferences`, `chessStore.ts:858`).
- Keep it a passive event consumer (store/panel fires `play('move'|'capture'|'check'|'blunder')`);
  zero chess logic in the web audio module (invariant).

---

### Area 10 — CSS Piece-Animation + Motion Budget

**Analog:** `apps/web/src/styles/layout.css` + `ChessBoard.tsx:132`.

```css
/* layout.css:698-714 — piece rendering + reduced-motion gate (copy this gate for slide anims) */
.chess-piece {
  width: 92%; height: 92%;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.35));
}
@media (prefers-reduced-motion: no-preference) {
  .chess-piece-animated {
    transition: transform var(--duration-fast) var(--ease-default);
  }
}
```
```typescript
// ChessBoard.tsx:132 — where the class is applied to the piece element
className={`chess-piece chess-piece-animated ${...}`}
```
- Slide from→destination: `transform`-based only (no Framer Motion); reuse CSS custom properties
  `--duration-fast` / `--ease-default` and `will-change` where set (precedent `layout.css:725`
  `will-change: left, top`).
- `prefers-reduced-motion: reduce` → slides disabled (existing gate above does exactly this).
- <17 ms ply-step render budget: enforce/verify with the E2E Profiler instrumentation
  (`apps/web/src/app/page.tsx:48-69` — `onProfilerRender` pushes to
  `window.__reactProfilerCommits` under `NEXT_PUBLIC_E2E=1`).
- Layout unchanged this phase (R9 70/30 stays Phase 5) — animations must not reflow.

---

### Area 11 — COOP/COEP Headers + WASM Worker/Pthread

**Analog:** `apps/web/next.config.ts` (extend in place) + `apps/server/src/app.ts` (header
sync) + `packages/engine/src/wasm.ts` (worker lifecycle).

**next.config.ts — insert `async headers()` into the existing config object**
(current config at lines 19-30; RESEARCH.md Pattern 1, lines 129-144, supplies the locked shape):
```typescript
// next.config.ts:19-30 (current — add headers() inside this object)
const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@chess/core', '@chess/engine'],
  productionBrowserSourceMaps: false,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E || '' },
  devIndicators: false,
};
```
```typescript
// RESEARCH.md:129-144 — locked header set (Credentialless COEP keeps :3001 fetch/SSE working)
async headers() {
  return [{
    source: '/(.*)',
    headers: [
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      { key: 'Cross-Origin-Embedder-Policy', value: 'credentialless' },
    ],
  }];
}
```
⚠ `apps/web/AGENTS.md`: this Next version may differ from your knowledge — verify the
`headers()` API in `node_modules/next/dist/docs/` before coding.

**Server CORP (belt-and-suspenders, CONTEXT Item 2):** the server ALREADY emits a security
header set through three places — keep them in sync:
```typescript
// app.ts:103-115 — single source constant (already includes COOP + CORP: same-origin + OAC)
export const HELMET_SECURITY_HEADERS: Record<string, string> = {
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'origin-agent-cluster': '?1',
  // ...
};
// app.ts:117-124 — ensureSecurityHeaders applies it per reply
// app.ts:191-199 — raw-socket error writer replays the same constant as header lines
// app.ts:221-223 — helmet register ({ contentSecurityPolicy: false })
```
Add/override `Cross-Origin-Resource-Policy: cross-origin` on API responses so a future move to
`require-corp` is safe; if you change the constant's CORP value, verify all three emitters
(constant, `ensureSecurityHeaders`, raw-socket writer) still agree.

**WASM worker lifecycle to extend** — `packages/engine/src/wasm.ts`:
```typescript
// wasm.ts:28-53 — init(): worker + UciClient wiring (E2E msg counter embedded)
public async init(): Promise<void> {
  return new Promise((resolve) => {
    this.worker = new Worker('/stockfish.js');
    this.client = new UciClient((cmd) => { this.worker?.postMessage(cmd); }, {
      onReady: () => resolve(),
      onInfo: (info) => this.handleInfo(info),
      onBestMove: (bestMove, ponder) => this.handleBestMove(bestMove, ponder)
    });
    this.worker.onmessage = (event) => {
      if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
        window.__liveWasmMsgCount = (window.__liveWasmMsgCount || 0) + 1;
      }
      this.client!.receive(event.data + '\n');
    });
    this.client.sendCommand('uci');
    this.client.sendCommand('isready');
  });
}
// wasm.ts:186-201 — stop()/dispose(): 'stop' + resetAnalyzingState; 'quit' + worker.terminate()
```
Pthread work (locked CONTEXT Item 2):
- Ship pthread build alongside `/stockfish.js`+`.wasm`; in `init()` select the build URL at
  `new Worker(...)` (line 30).
- Runtime detect: `typeof SharedArrayBuffer !== 'undefined'` (+ `window.crossOriginIsolated`
  when present) → pthread build; else fall back to single-thread with `Threads` clamped to 1.
- Clamp profile `threads` to the active build's cap (Area 1 profiles).
- MultiPV accumulation per variant is already in place: `handleInfo` keys by
  `info.multipv` (`wasm.ts:55-62`), `handleBestMove` builds `variations[]`
  (`wasm.ts:85-96`) — reuse unchanged.

**Verification (locked):** Playwright asserts (a) `:3001` analysis + SSE complete under new
headers, (b) SharedArrayBuffer-enabled vs disabled scenarios both pass (E2E harness copy logic:
`next.config.ts:5-17`).

---

## Shared Patterns

### 1. E2E instrumentation (all new web components + worker)
**Source:** `LinesPanel.tsx:32-34`, `EvalBar.tsx:20-22`, `SummaryPanel.tsx:23-25`,
`wasm.ts:43-48`, `page.tsx:48-69`; harness wiring `next.config.ts:5-17`.
```typescript
if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
  window.__renderedLinesPanel = ((window.__renderedLinesPanel || 0) + 1);
}
```
Every new memo component gets its `__rendered<Name>` counter + `data-testid` + `role` +
`aria-label` on its root.

### 2. Component conventions (all web components)
**Source:** `EngineControls.tsx:16-31,94-99`; `EvalBar.tsx:13-19,215`.
- `React.memo<Props>` + exported `Props` interface + `displayName` (`EvalBar.tsx:215`).
- One store selector per `useChessStore(s => s.field)` call — never bare `useChessStore()`.
- Prop-overrides-store resolution (`EngineControls.tsx:41-45`).
- Design tokens only: `var(--surface-*)`, `var(--text-*)`, `var(--accent)`, `var(--board-*)`.
- `lucide-react` icons with `size` + `aria-hidden="true"` (`ChessBoard.tsx:7`).

### 3. Zustand store conventions
**Source:** `chessStore.ts:140-161, 396-444`.
- Module-level singletons for engine/event handles: `activeWasmEngine`, `activeEventSource`
  (`:140-141`).
- Action bodies: guard (`if (state.isAnalyzing) return;`), stop-conflicting-mode
  (`stopLiveWasm` before server analysis, `:404-407`), `set({...})` batched state, `try/throw`
  with `res.text()` error propagation (`:436-439`).
- New drill/profile/annotation fields follow the `deepPassDepth` field+setter pair style
  (`:63, :101`).

### 4. localStorage persistence
**Source:** `chessStore.ts:858-911` (`chess-theme`, `chess-board-theme`, `chess-piece-set`),
mounted via `page.tsx:117-120` `initPreferences()`. New keys: `chess.engineProfile` (locked
dotted key), `chess-audio-muted` (dashed convention), game-analysis store is IDB not LS.

### 5. Lazy subpath imports (bundle budget 595.79 KB)
**Source:** `packages/core/src/index.ts:15`, `chessStore.ts:19`, `page.tsx:35-38`
(`dynamic(..., { ssr: false })`). ECO loads via `@chess/core/eco` only; heavy feature panels may
follow the `dynamic()` pattern.

### 6. White-perspective eval invariant
**Source:** `packages/core/src/evaluation.ts` (`terminalEvalWhitePerspective`), used at
`wasm.ts:1` and `classify.ts:2`. All new UI data (drill judgment, coach, badges) stays in
white-perspective; convert only at display.

---

## Anti-Patterns (avoid)

1. **Mutating `GameTree` for drill/annotations** — use `previewFen`/sandbox overlays
   (`chessStore.ts:54-55`); CONTEXT Item 6 locks "GameTree is not mutated".
2. **Chess rules in `@chess/web`** — profiles, coach, ECO, drill judgment all live in
   `@chess/core` (locked invariant).
3. **A second engine-cache DB** — `chess-game-analysis` is deliberately separate from the Phase 1
   `ChessAnalysisCache`/`entries` DB; never merge them.
4. **`require-corp` COEP** — would block `:3001` SSE; locked choice is `credentialless`.
5. **UCI options outside the allowlist** — `wasm.ts:10-18`; per-job `setoption` must be reset
   after the job (Phase 1 MultiPV reset discipline, correctness invariant).
6. **Layout changes** — R9 70/30 split stays Phase 5; new components must be layout-agnostic
   (CONTEXT Item 8).
7. **Server header edits in one place only** — `HELMET_SECURITY_HEADERS` feeds `ensureSecurityHeaders`
   AND the raw-socket error writer (`app.ts:191`); changing one emitter silently desyncs the others.
8. **Audio files / Framer Motion** — bundle cap + NFR1; synthesis + CSS transforms only.
9. **Reading store bare** — `useChessStore()` without selectors re-renders on any field; always
   select per field (Area 2/Shared 2).
10. **SSR-hydrating localStorage reads** — read LS only in mount-time effects
    (`page.tsx:117-120` pattern).

## Conventions Checklist

- [ ] New files: `apps/web/src/features/<name>/` for features; shared panels stay in `apps/web/src/components/`
- [ ] Core additions (`profiles.ts`, `coach.ts`) in `packages/core/src/`, pure functions, exported via `index.ts`
- [ ] Component: `React.memo` + `displayName` + exported Props + `data-testid`/`role`/`aria-label` root
- [ ] Store: one selector per hook; prop-overrides-store; field+setter pairs
- [ ] Design tokens only; `lucide` icons; `btn-secondary`/section-header class strings
- [ ] White-perspective evals everywhere
- [ ] E2E: `NEXT_PUBLIC_E2E` counters on every new component; Playwright assertions per CONTEXT
- [ ] Unit tests: deterministic fixtures in `packages/core/test/` (analog `eco.test.ts:174-205`);
      caps/eviction tests for the game-analysis store; `vitest.config.mts` / `apps/web/vitest.config.mjs`
- [ ] localStorage keys: `chess.engineProfile` (locked), `chess-audio-muted`; mount-time init
- [ ] IDB: native wrapper + Noop fallback + factory (copy `cache-backend-web.ts` structure)
- [ ] WASM: allowlist-only UCI options; build detection + `Threads` clamp in `init()`
- [ ] Server: sync all three header emitters (`app.ts:103, :117, :191, :221`)
- [ ] Verify this Next version's `headers()` API in `node_modules/next/dist/docs/` (AGENTS.md warning)
- [ ] `prefers-reduced-motion` gate on all new motion; <17 ms ply-step budget (Profiler, E2E)

## No Analog Found

| File | Role | Data Flow | Reason / guidance |
|---|---|---|---|
| `apps/web/src/features/audio/` | service | event-driven | No Web Audio code exists anywhere (glob-verified). Use the reference skeleton in Area 9; persistence via Shared 4 |
| `apps/web/src/features/drill/` | feature UI | request-response + event-driven | No drill sandbox yet. Compose from `PlayModeState` + `previewFen` overlay + `mistakePlies` nav (Area 7) |
| `apps/web/src/features/opening/` | feature UI | transform | Web has never consumed `@chess/core/eco`. Use lazy-subpath infra (Shared 5) + `EvalBar` small-component shape (Area 4) |
| Game header / ECO badge host in `page.tsx` | view | transform | No header component exists. Slot into the page toolbar/board-row composition (`page.tsx:35-38, 117-128`) |

## Metadata

**Analog search scope:** `apps/web/src` (components, store, styles, app), `packages/core/src`,
`packages/engine/src`, `apps/server/src`, `.planning/phases/02-*` docs
**Files scanned:** 18 web components + store + 2 CSS/entry files + core/classification + eco +
engine/wasm + server/app.ts + 4 phase docs
**All analog paths verified git-tracked** (`git ls-files` from `D:/app/Chess App/chess engine`)
**Pattern extraction date:** 2026-11-26

---

## PATTERNS COMPLETE
