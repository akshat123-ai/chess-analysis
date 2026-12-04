# Phase 05: Annotation Layer + Side-by-Side Layout (Track B Layout) - Pattern Map

**Mapped:** 2026-12-01
**Files analyzed:** 11 new/modified files
**Analogs found:** 11 / 11

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `apps/web/src/features/annotations/AnnotationLayer.tsx` | component | request-response | `apps/web/src/features/annotations/AnnotationLayer.tsx` (existing) | exact |
| `apps/web/src/components/MoveArrows.tsx` | component | request-response | `apps/web/src/components/MoveArrows.tsx` (existing) | exact |
| `apps/web/src/components/MoveList.tsx` | component | request-response | `apps/web/src/components/MoveList.tsx` (existing) | exact |
| `apps/web/src/app/page.tsx` | route | request-response | `apps/web/src/app/page.tsx` (existing) | exact |
| `apps/web/src/store/chessStore.ts` | store | CRUD | `apps/web/src/store/chessStore.ts` (existing) | exact |
| `apps/web/src/styles/layout.css` | config | file-I/O | `apps/web/src/styles/layout.css` (existing) | exact |
| `packages/core/src/pgn.ts` | service | CRUD | `packages/core/src/pgn.ts` (existing) | exact |
| `packages/core/src/gametree.ts` | model | CRUD | `packages/core/src/gametree.ts` (existing) | exact |
| `packages/core/src/tree-utils.ts` | utility | transform | `packages/core/src/tree-utils.ts` (existing) | exact |
| `apps/web/src/components/ChessBoard.tsx` | component | request-response | `apps/web/src/components/ChessBoard.tsx` (existing) | exact |
| `packages/core/src/position.ts` | model | CRUD | `packages/core/src/position.ts` (existing) | exact |

## Pattern Assignments

### `apps/web/src/features/annotations/AnnotationLayer.tsx` (component, request-response)

**Analog:** `apps/web/src/features/annotations/AnnotationLayer.tsx`

**Imports pattern** (lines 1-3):
```typescript
import React from 'react';
import { useChessStore } from '../../store/chessStore';
```

**FEN normalization / position key pattern** (from `positionEval.ts` lines 7-9):
```typescript
export function normalizeFenKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}
```

**Color resolution with CSS custom properties + fallback** (lines 119-136):
```typescript
const resolveColor = (colorVar: string): string => {
  const fallbackMap: Record<string, string> = {
    '--accent': '#2563eb',       // blue-600
    '--success': '#22c55e',      // green-500
    '--warning': '#f59e0b',      // amber-500
    '--danger': '#ef4444',       // red-500
    '--board-dot': 'rgba(15, 23, 42, 0.76)',
    '--board-ring': 'rgba(15, 23, 42, 0.78)',
  };
  if (typeof window !== 'undefined') {
    const computed = getComputedStyle(document.documentElement).getPropertyValue(colorVar).trim();
    if (computed) return computed;
  }
  return fallbackMap[colorVar] || fallbackMap['--accent'];
};
```

**Arrow rendering with marker defs** (lines 44-79, 165-168):
```typescript
function renderArrow(
  from: { x: number; y: number },
  to: { x: number; y: number },
  color: string,
  markerId: string,
  testId: string,
  fromSq: string,
  toSq: string
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return null;

  const shorten = 28;
  const endX = to.x - (dx / len) * shorten;
  const endY = to.y - (dy / len) * shorten;

  return (
    <g key={testId} data-testid={testId} data-from={fromSq} data-to={toSq}>
      <line
        x1={from.x}
        y1={from.y}
        x2={endX}
        y2={endY}
        stroke={color}
        strokeWidth="14"
        strokeLinecap="round"
        markerEnd={`url(#${markerId})`}
        opacity="0.85"
      />
      <circle cx={from.x} cy={from.y} r="12" fill={color} opacity="0.85" />
    </g>
  );
}
```

**Highlight rendering (ring - existing)** (lines 81-107):
```typescript
function renderHighlight(
  center: { x: number; y: number },
  color: string,
  testId: string,
  square: string
) {
  return (
    <g key={testId} data-testid={testId} data-square={square}>
      <circle
        cx={center.x}
        cy={center.y}
        r="28"
        fill={color}
        opacity="0.35"
        stroke={color}
        strokeWidth="2"
      />
      <circle
        cx={center.x}
        cy={center.y}
        r="14"
        fill={color}
        opacity="0.55"
      />
    </g>
  );
}
```

**AnnotationControls color swatches + clear** (lines 216-284):
```typescript
const annotationColors = [
  { name: 'Blue', var: '--accent' },
  { name: 'Green', var: '--success' },
  { name: 'Amber', var: '--warning' },
  { name: 'Red', var: '--danger' },
];

const handleClearAll = () => {
  if (window.confirm('Clear all arrows and highlights? This cannot be undone.')) {
    clearAllAnnotations();
  }
};
```

**Square center calculation** (lines 7-22):
```typescript
function getSquareCenter(sq: string, flipped: boolean): { x: number; y: number } | null {
  const file = sq[0].toLowerCase();
  const rank = sq[1];
  const fileIdx = FILES.indexOf(file);
  const rankIdx = RANKS.indexOf(rank);
  if (fileIdx === -1 || rankIdx === -1) return null;

  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;

  return {
    x: (col + 0.5) * 100,
    y: (row + 0.5) * 100,
  };
}
```

---

### `apps/web/src/components/MoveArrows.tsx` (component, request-response)

**Analog:** `apps/web/src/components/MoveArrows.tsx`

**Imports pattern** (lines 1-2):
```typescript
import React from 'react';
import { uciToSquares, uciToSan } from '@chess/core';
```

**Arrow rendering with marker defs (engine arrows - hardcoded colors)** (lines 66-101, 109-130):
```typescript
const renderArrow = (
  from: { x: number; y: number },
  to: { x: number; y: number },
  color: string,
  markerId: string,
  testId: string,
  fromSq: string,
  toSq: string
) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return null;

  const shorten = 28;
  const endX = to.x - (dx / len) * shorten;
  const endY = to.y - (dy / len) * shorten;

  return (
    <g key={testId} data-testid={testId} data-from={fromSq} data-to={toSq}>
      <line
        x1={from.x}
        y1={from.y}
        x2={endX}
        y2={endY}
        stroke={color}
        strokeWidth="14"
        strokeLinecap="round"
        markerEnd={`url(#${markerId})`}
        opacity="0.85"
      />
      <circle cx={from.x} cy={from.y} r="12" fill={color} opacity="0.85" />
    </g>
  );
};
```

**MoveArrowsLegend with toggle chips** (lines 165-235):
```typescript
export const MoveArrowsLegend: React.FC<{
  fen: string;
  bestMoveUci?: string | null;
  playedMoveUci?: string | null;
  showBest: boolean;
  showPlayed: boolean;
  onToggleBest: () => void;
  onTogglePlayed: () => void;
}> = ({ ... }) => {
  const bestSan = bestMoveUci ? uciToSan(fen, bestMoveUci) : null;
  const playedSan = playedMoveUci ? uciToSan(fen, playedMoveUci) : null;
  const isDifferent = playedMoveUci && bestMoveUci && playedMoveUci.toLowerCase() !== bestMoveUci.toLowerCase();

  return (
    <div data-testid="arrow-legend" role="group" aria-label="Move Arrows Legend and Toggles" className="flex flex-wrap items-center gap-3 text-xs text-slate-300 py-1">
      {bestSan && (
        <div className="flex items-center gap-1.5">
          <button
            data-testid="toggle-best-arrow"
            aria-label={showBest ? 'Hide best move arrow' : 'Show best move arrow'}
            onClick={onToggleBest}
            className={`px-2 py-0.5 rounded font-semibold border transition-colors ${
              showBest
                ? 'bg-emerald-100 dark:bg-emerald-950/80 border-emerald-600 text-emerald-800 dark:text-emerald-300'
                : 'bg-[var(--surface-2)] border-[var(--surface-border)] text-[var(--text-secondary)]'
            }`}
          >
            {showBest ? '✓ Best' : 'Best'}
          </button>
          <span data-testid="best-arrow-label" className="font-bold text-emerald-800 dark:text-emerald-400">
            Best: {bestSan}
          </span>
        </div>
      )}
      {/* Played arrow chip */}
    </div>
  );
};
```

**Paint order in MoveArrowsOverlay** (lines 132-160): Played (amber) first, then Best (green) on top.

---

### `apps/web/src/components/MoveList.tsx` (component, request-response)

**Analog:** `apps/web/src/components/MoveList.tsx`

**Imports pattern** (lines 1-5):
```typescript
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useChessStore } from '../store/chessStore';
import { PlyNode, MoveClassification, CLASS_SYMBOLS, getCoachAdvice, CoachOutput, AnalysisVariation, ChessPosition, GameTree } from '@chess/core';
import { ChevronRight, ChevronLeft, SkipBack, SkipForward } from 'lucide-react';
```

**MoveSpan with selection + classification badge + tooltip** (lines 29-158):
```typescript
const MoveSpan = React.memo(
  ({ testId, label, san, path, classification, onSelect, variations, position, ecoCode }: MoveSpanProps) => {
    const pathKey = useMemo(() => path.join(','), [path]);
    const isSelected = useChessStore((s) => s.currentPath.length === path.length && s.currentPath.join(',') === pathKey);

    // Coach tooltip state
    const [showTooltip, setShowTooltip] = useState(false);
    const [coachAdvice, setCoachAdvice] = useState<CoachOutput | null>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      if (classification && position && variations && variations.length > 0) {
        const advice = getCoachAdvice({
          move: classification.playedUci,
          classification,
          position,
          variations,
          ecoCode,
        });
        setCoachAdvice(advice);
      } else {
        setCoachAdvice(null);
      }
    }, [classification, position, variations, ecoCode]);

    const symbol = classification ? CLASS_SYMBOLS[classification.class] || '' : '';
    const ariaLabel = classification
      ? `${label}${san} ${classification.class}${classification.provisional ? ' (provisional)' : ''}`
      : `${label}${san}`;

    return (
      <span
        data-testid={testId}
        aria-label={ariaLabel}
        onClick={() => onSelect(path)}
        className={`relative move-span cursor-pointer inline-flex items-center justify-between w-full px-2 py-0.5 rounded transition-colors ${
          isSelected
            ? 'selected-move bg-[var(--accent)] text-white font-semibold shadow-xs'
            : 'hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <span className="relative font-mono text-xs">
          <span className="sr-only">{label}</span>
          {san}
        </span>
        {classification && (
          <span
            data-testid={`move-class-${classification.ply}`}
            className={`text-[10px] font-semibold px-1 rounded flex items-center gap-0.5 shrink-0 ${
              classification.provisional
                ? 'border border-dashed border-amber-400 bg-amber-500/10 text-amber-400'
                : isSelected
                ? 'bg-white text-slate-900 font-bold'
                : 'bg-[var(--surface-3)] text-[var(--text-primary)]'
            }`}
          >
            <span>{classification.class}</span>
            <span>{symbol}</span>
          </span>
        )}
        {showTooltip && coachAdvice && (
          <div
            ref={tooltipRef}
            role="tooltip"
            aria-live="polite"
            data-testid="coach-tooltip"
            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 max-w-[280px] text-xs leading-snug"
            style={{
              background: 'var(--surface-2)',
              border: '1px solid var(--accent)',
              borderLeft: '3px solid var(--accent)',
              boxShadow: 'var(--shadow-md)',
              padding: 'var(--space-2) var(--space-3)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {coachAdvice.text}
            {coachAdvice.refutation && (
              <div className="mt-1 text-[11px] opacity-80 font-mono">
                {coachAdvice.refutation}
              </div>
            )}
          </div>
        )}
      </span>
    );
  },
  (prev, next) => (
    prev.testId === next.testId &&
    prev.label === next.label &&
    prev.san === next.san &&
    prev.classification?.class === next.classification?.class &&
    prev.classification?.provisional === next.classification?.provisional &&
    prev.onSelect === next.onSelect
  )
);
```

**Tree traversal to paired move rows** (lines 291-350):
```typescript
const rows = useMemo(() => {
  if (!tree || !tree.root || tree.root.children.length === 0) return [];
  const result: MoveRow[] = [];
  let current = tree.root;
  let currPath: number[] = [];
  let plyCounter = 0;
  while (current.children.length > 0) {
    const whiteChild = current.children[0];
    const whitePath = [...currPath, 0];
    plyCounter++;
    const whitePly = plyCounter;
    const whiteVariations = current.children.slice(1).map((v, i) => ({
      node: v,
      path: [...currPath, i + 1],
    }));
    // ... black move and variations
    result.push({ moveNumber: whiteChild.moveNumber, white: {...}, whiteVariations, black: {...}, blackVariations });
  }
  return result;
}, [tree]);
```

**Keyboard navigation** (lines 231-289):
```typescript
useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented) return;
    if (e.target instanceof HTMLElement && (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target.getAttribute('data-testid') === 'eval-graph' || Boolean(e.target.closest('[data-testid="eval-graph"]')))) {
      return;
    }
    const cp = currentPathRef.current;
    const tr = treeRef.current;
    const gtp = goToPathRef.current;
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (cp.length > 0) gtp(cp.slice(0, -1)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); let node = tr.root; for (const idx of cp) node = node.children[idx]; if (node.children.length > 0) gtp([...cp, 0]); }
    else if (e.key === 'Home') { e.preventDefault(); gtp([]); }
    else if (e.key === 'End') { e.preventDefault(); let node = tr.root; const p: number[] = []; while (node.children.length > 0) { p.push(0); node = node.children[0]; } gtp(p); }
    else if (e.key === 'ArrowUp') { if (cp.length > 0) { const lastIdx = cp[cp.length - 1]; if (lastIdx > 0) gtp([...cp.slice(0, -1), lastIdx - 1]); } }
    else if (e.key === 'ArrowDown') { if (cp.length > 0) { let node = tr.root; for (let i = 0; i < cp.length - 1; i++) node = node.children[cp[i]]; const lastIdx = cp[cp.length - 1]; if (lastIdx + 1 < node.children.length) gtp([...cp.slice(0, -1), lastIdx + 1]); } }
  };
  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, []);
```

**Navigation footer** (lines 518-590):
```typescript
<div className="bg-[var(--surface-2)] px-3 py-1.5 border-t border-[var(--surface-border)] flex items-center justify-between shrink-0">
  <div className="flex items-center gap-1">
    <button data-testid="nav-first" aria-label="First move" className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition" onClick={() => goToPath([])} title="First move (Home)"><SkipBack size={15} /></button>
    <button data-testid="nav-prev" ... onClick={() => { if (currentPath.length > 0) goToPath(currentPath.slice(0, -1)); }} title="Previous move (Left Arrow)"><ChevronLeft size={15} /></button>
  </div>
  <div data-testid="nav-counter" ... className="flex items-center justify-center px-2 py-0.5 rounded-md bg-[var(--surface-3)] border border-[var(--surface-border)] shadow-xs text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums select-none">
    <span>ply&nbsp;</span><span data-testid="current-ply" className="text-xs font-mono font-bold text-[var(--text-primary)] tabular-nums select-none">{currentPath.length}</span><span>&nbsp;/&nbsp;{totalPlies}</span>
  </div>
  <div className="flex items-center gap-1">
    <button data-testid="nav-next" ... title="Next move (Right Arrow)"><ChevronRight size={15} /></button>
    <button data-testid="nav-last" ... title="Last move (End)"><SkipForward size={15} /></button>
  </div>
</div>
```

---

### `apps/web/src/app/page.tsx` (route, request-response)

**Analog:** `apps/web/src/app/page.tsx`

**Imports pattern** (lines 1-38):
```typescript
'use client';
import React, { useState, Profiler, ProfilerOnRenderCallback, useEffect, useMemo } from 'react';
import { ChessBoard } from '../components/ChessBoard';
import { EvalBar } from '../components/EvalBar';
import { EvalGraph } from '../components/EvalGraph';
import { LinesPanel } from '../components/LinesPanel';
import { SummaryPanel } from '../components/SummaryPanel';
import { EngineControls } from '../components/EngineControls';
import { PositionDetailsPanel } from '../components/PositionDetailsPanel';
import { GameInputs } from '../components/GameInputs';
import { MoveList } from '../components/MoveList';
import { EcoBadge } from '../features/opening/EcoBadge';
import dynamic from 'next/dynamic';
import { MultiGamePicker } from '../components/MultiGamePicker';
import { AudioToggle } from '../features/audio/AudioToggle';
import { DrillMode } from '../features/drill/DrillMode';
import { useChessStore } from '../store/chessStore';
import fixtures from '../../../../tests/reference/fixtures.json';
import { Sun, Moon, Info, Palette, ChevronDown, ChevronUp, BarChart2, GitBranch, Cpu, FileCode, Zap, Upload, Swords, MoreHorizontal, Pencil, X, Volume2, VolumeX } from 'lucide-react';
```

**Tab system with "More" overflow menu** (lines 76-79, 212-543):
```typescript
type ActiveTab = 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play';
const TABS: ActiveTab[] = ['summary', 'lines', 'engine', 'details', 'inputs', 'analysis', 'import', 'play'];
const PRIMARY_TABS: ActiveTab[] = ['summary', 'lines', 'play', 'import', 'inputs'];
const MORE_TABS: ActiveTab[] = ['engine', 'details', 'analysis'];
```

**Header More button with dropdown** (lines 457-501):
```typescript
{(() => {
  const activeInMore = MORE_TABS.includes(activeTab);
  return (
    <button
      key="tab-more"
      data-testid={activeInMore ? `tab-${activeTab}` : 'tab-more-btn'}
      role="tab"
      aria-selected={activeInMore}
      tabIndex={activeInMore ? 0 : -1}
      aria-label={activeInMore ? `${TAB_LABELS[activeTab]} panel tab` : 'More tabs'}
      aria-haspopup="menu"
      aria-expanded={showMoreMenu}
      title={activeInMore ? TAB_LABELS[activeTab] : 'More panels'}
      onClick={() => setShowMoreMenu(!showMoreMenu)}
      className={`tab-more-btn inline-flex items-center justify-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-semibold transition outline-none shrink-0 cursor-pointer ${
        activeInMore
          ? 'bg-[var(--accent)] text-white shadow-xs font-bold'
          : showMoreMenu
          ? 'bg-[var(--surface-3)] text-[var(--text-primary)]'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
      }`}
    >
      {activeInMore ? (
        <>
          {TAB_ICONS[activeTab]}
          <span className="tab-label whitespace-nowrap text-xs select-none">{TAB_LABELS[activeTab]}</span>
        </>
      ) : (
        <>
          <MoreHorizontal size={14} aria-hidden="true" />
          <span className="tab-more-label text-xs">More</span>
        </>
      )}
    </button>
  );
})()}
```

**More menu dropdown** (lines 516-543):
```typescript
{showMoreMenu && (
  <div role="menu" data-testid="tab-more-menu" className="absolute right-2 top-full mt-1 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg shadow-xl z-30 p-1 flex flex-col min-w-[140px]">
    {MORE_TABS.map((t) => (
      <button
        key={`more-${t}`}
        role="menuitem"
        data-testid={activeTab === t ? `more-item-${t}` : `tab-${t}`}
        onClick={() => { setActiveTab(t); setIsCollapsed(false); setShowMoreMenu(false); }}
        className={`flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md text-left transition cursor-pointer ${
          activeTab === t
            ? 'bg-[var(--accent)] text-white font-semibold'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
        }`}
      >
        {TAB_ICONS[t]}
        <span>{TAB_LABELS[t]}</span>
      </button>
    ))}
  </div>
)}
```

**Dynamic imports for code-splitting** (lines 40-43):
```typescript
const BoardEditor = dynamic(() => import('../components/BoardEditor').then((m) => m.BoardEditor), { ssr: false });
const AnalysisPanel = dynamic(() => import('../components/AnalysisPanel').then((m) => m.AnalysisPanel), { ssr: false });
const ImportTab = dynamic(() => import('../components/ImportTab').then((m) => m.ImportTab), { ssr: false });
const PlayPanel = dynamic(() => import('../components/PlayPanel').then((m) => m.PlayPanel), { ssr: false });
```

**Store initialization effect** (lines 126-129):
```typescript
useEffect(() => {
  useChessStore.getState().initPreferences();
  useChessStore.getState().initializeFromStore();
}, []);
```

---

### `apps/web/src/store/chessStore.ts` (store, CRUD)

**Analog:** `apps/web/src/store/chessStore.ts`

**State interface pattern** (lines 102-246):
```typescript
export interface ChessState {
  tree: GameTree;
  trees: GameTree[];
  activeTreeIndex: number;
  currentPath: number[];
  positionCounts: Map<string, number>;
  error: string | null;
  pgn: string | null;
  flipped: boolean;
  resigned: 'w' | 'b' | null;

  // UI State
  activeTab: 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play';
  setActiveTab: (tab: ...) => void;

  // Annotation State (Wave 3 - Task 1)
  annotations: AnnotationState;

  // Actions
  loadPgn: (pgn: string) => void;
  goToPath: (path: number[]) => void;
  makeMove: (sanOrUci: string) => void;
  addArrow: (arrow: Omit<Arrow, 'id'>) => void;
  removeArrow: (id: string) => void;
  addHighlight: (highlight: Omit<SquareHighlight, 'id'>) => void;
  removeHighlight: (id: string) => void;
  clearAllAnnotations: () => void;
  setActiveColor: (color: string) => void;
  loadAnnotations: (record: GameAnalysisRecord | undefined) => void;
  saveAnnotationsToStore: () => Promise<void>;
  initializeFromStore: () => Promise<void>;
}
```

**Annotation actions with pruning** (lines 1374-1420):
```typescript
addArrow: (arrow: Omit<Arrow, 'id'>) => {
  set(s => {
    const newArrows = [...s.annotations.arrows];
    // Prune oldest if at max
    if (newArrows.length >= s.annotations.maxArrows) {
      newArrows.shift();
    }
    newArrows.push({ ...arrow, id: `arrow-${Date.now()}-${Math.random().toString(36).substring(2, 9)}` });
    return { annotations: { ...s.annotations, arrows: newArrows } };
  });
  // Persist to IndexedDB
  get().saveAnnotationsToStore();
},
```

**loadAnnotations migration pattern** (lines 1421-1439):
```typescript
loadAnnotations: (record: GameAnalysisRecord | undefined) => {
  if (record) {
    set(s => ({
      annotations: { ...s.annotations, arrows: record.annotations.arrows || [], highlights: record.annotations.highlights || [] }
    }));
    // Also restore full analysis data if available
    if (record.analysis) {
      const { evaluationsByFen, evaluationsByPly } = buildEvaluationMaps(
        get().tree,
        record.analysis.results
      );
      set({
        classification: record.analysis.classifications || [],
        summary: null,
        evaluationsByFen,
        evaluationsByPly,
      });
    }
  }
},
```

**saveAnnotationsToStore with IndexedDB** (lines 1441-1465):
```typescript
saveAnnotationsToStore: async () => {
  const state = get();
  const pgn = state.pgn;
  if (!pgn) return;

  const id = computePgnHash(pgn);
  const store = await createGameAnalysisStore();
  const existing = await store.get(id);

  const record: GameAnalysisRecord = {
    id,
    pgn,
    analysis: {
      results: Object.values(state.evaluationsByFen),
      classifications: state.classification,
    },
    annotations: {
      arrows: state.annotations.arrows,
      highlights: state.annotations.highlights,
    },
    savedAt: Date.now(),
  };

  await store.set(record);
},
```

**Position evaluation lookup** (from `positionEval.ts` lines 27-42):
```typescript
export function findEvaluationByFen(
  evaluationsByFen: Record<string, AnalysisResult> | undefined,
  fen: string | null | undefined
): AnalysisResult | null {
  if (!fen || !evaluationsByFen) return null;
  const exact = evaluationsByFen[fen];
  if (exact) return exact;

  const key = normalizeFenKey(fen);
  for (const candidateFen of Object.keys(evaluationsByFen)) {
    if (normalizeFenKey(candidateFen) === key) {
      return evaluationsByFen[candidateFen];
    }
  }
  return null;
}
```

**Zustand subscribe for cross-position WASM cleanup** (lines 1533-1573):
```typescript
useChessStore.subscribe((state, prev) => {
  const positionChanged =
    state.currentPath !== prev.currentPath ||
    state.tree !== prev.tree ||
    state.previewFen !== prev.previewFen ||
    state.previewPath !== prev.previewPath;
  if (!positionChanged) return;

  const currentFen = fenForState(state);
  const live = state.liveWasm;
  if (live && !sameFen(live.fen, currentFen)) {
    useChessStore.setState((s) =>
      s.liveWasm && !sameFen(s.liveWasm.fen, currentFen)
        ? {
            liveWasm: {
              ...s.liveWasm,
              fen: currentFen,
              eval: null,
              pv: [],
              pvSan: [],
            },
          }
        : {}
    );
  }
});
```

---

### `apps/web/src/styles/layout.css` (config, file-I/O)

**Analog:** `apps/web/src/styles/layout.css`

**Container-query board sizing pattern** (lines 42-44, 389-400):
```css
.app-main {
  container-type: size;
  container-name: main-area;
}

@container main-area (min-width: 1068px) {
  .chess-board-aspect {
    --eval-bar-total-w: 36px;
    --board-chrome-h: 136px;
    --panel-w: clamp(444px, 25vw, 480px);
    --layout-gap: 24px;
    --avail-w: calc(100cqw - var(--panel-w) - var(--layout-gap) - var(--eval-bar-total-w));
    --avail-h: calc(100cqh - var(--board-chrome-h));
    --calc-side: min(var(--avail-w), var(--avail-h));
    width: clamp(320px, var(--calc-side), 900px);
    height: clamp(320px, var(--calc-side), 900px);
  }
}
```

**Desktop two-column grid** (lines 92-105):
```css
@media (min-width: 1100px) and (min-height: 560px) {
  .main-content-group {
    display: grid;
    grid-template-columns: auto clamp(444px, 25vw, 480px);
    gap: 24px;
    width: fit-content;
    max-width: 1440px;
    margin-inline: auto;
    align-items: center;
    justify-content: center;
    height: 100%;
    min-height: 0;
    box-sizing: border-box;
  }
}
```

**Side panel flex with min-heights** (lines 158-196):
```css
.side-panel-tabs {
  flex: 1 1 50%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  container-type: inline-size;
  container-name: tab-panel;
}

.side-panel-movelist {
  flex: 1 1 50%;
  min-height: 140px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

@media (min-height: 700px) {
  .side-panel-movelist {
    min-height: 240px;
  }
}
```

**Mobile stacked layout** (lines 448-593):
```css
@media (max-width: 649px), (orientation: portrait) {
  .app-main {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    max-width: 650px;
    margin: 0 auto;
    gap: var(--space-2);
    overflow: hidden;
  }

  .side-panel-movelist {
    flex: 0 0 clamp(60px, 9vh, 85px);
    height: clamp(60px, 9vh, 85px);
    min-height: 0;
  }

  .app-footer {
    display: none;
  }
}
```

**Tab bar container query for compact labels** (lines 1148-1173):
```css
@container tab-panel (max-width: 439px) {
  .side-panel-tab-bar .tab-btn:not([aria-selected="true"]) .tab-label {
    display: none;
  }
  .side-panel-tab-bar .tab-more-btn:not([aria-selected="true"]) .tab-more-label {
    display: none;
  }
}

@container tab-panel (min-width: 440px) {
  .side-panel-tab-bar .tab-btn .tab-label { display: inline; }
  .side-panel-tab-bar .tab-more-btn .tab-more-label { display: inline; }
}
```

**Touch target compliance** (lines 1044-1070):
```css
@media (max-width: 820px) {
  .app-header button, .app-header select {
    min-height: 44px;
    min-width: 44px;
  }
  .board-toolbar button {
    min-height: 44px;
    min-width: 44px;
  }
  .side-panel-tab-bar button[role="tab"] {
    min-height: 44px;
  }
}
```

---

### `packages/core/src/pgn.ts` (service, CRUD)

**Analog:** `packages/core/src/pgn.ts`

**PGN parsing with comments/NAGs** (lines 118-130):
```typescript
const clock = move.commentDiag?.clk;
let commentStr = move.commentAfter || move.commentDiag?.comment || '';
if (move.commentDiag?.eval !== undefined) {
  commentStr = `[%eval ${move.commentDiag.eval}] ${commentStr}`.trim();
}
if (commentStr.length > MAX_PGN_COMMENT_LENGTH) {
  throw new InvalidPgnError(`Comment exceeds maximum length cap (${MAX_PGN_COMMENT_LENGTH})`);
}
const nags = move.nag ? move.nag.map((n: string) => parseInt(n.replace('$', ''), 10)) : [];
```

**PlyNode creation with comment/nags** (lines 137-151):
```typescript
const node: PlyNode = {
  san: moveResult.san,
  uci: moveResult.uci,
  fenBefore: currentPosition.fenStr,
  fenAfter,
  moveNumber: parentNode.color === 'b' ? parentNode.moveNumber + 1 : parentNode.moveNumber,
  color,
  comment: commentStr || undefined,
  clock,
  nags: nags.length > 0 ? nags : undefined,
  isTerminal: ts.terminal !== 'none',
  terminalState: ts.terminal,
  claimableDraw: ts.claimableDraw,
  children: []
};
```

**PGN export with comments/NAGs/variations** (lines 212-241):
```typescript
function serializeNode(node: PlyNode, isFirstOfVariation: boolean): string {
  let str = '';
  if (node.color === 'w' || isFirstOfVariation) {
    str += `${node.moveNumber}${node.color === 'w' ? '.' : '...'} `;
  }
  str += `${node.san} `;

  if (node.nags && node.nags.length > 0) {
    str += node.nags.map(n => `$${n}`).join(' ') + ' ';
  }

  const commentParts = [];
  if (node.comment) commentParts.push(node.comment);
  if (node.clock) commentParts.push(`[%clk ${node.clock}]`);

  if (commentParts.length > 0) {
    str += `{${commentParts.join(' ')}} `;
  }

  // variations (children > 1)
  for (let i = 1; i < node.children.length; i++) {
    str += `( ${serializeNode(node.children[i], true)}) `;
  }

  if (node.children[0]) {
    str += serializeNode(node.children[0], false);
  }

  return str;
}
```

---

### `packages/core/src/gametree.ts` (model, CRUD)

**Analog:** `packages/core/src/gametree.ts`

**PlyNode type with comment/nags** (lines 3-17):
```typescript
export interface PlyNode {
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  moveNumber: number;
  color: 'w' | 'b';
  comment?: string;
  clock?: string;
  nags?: number[];
  isTerminal: boolean;
  terminalState: TerminalState;
  claimableDraw: ClaimableDraw;
  children: PlyNode[];
}

export interface GameTree {
  headers: Record<string, string>;
  root: PlyNode;
}
```

---

### `packages/core/src/tree-utils.ts` (utility, transform)

**Analog:** `packages/core/src/tree-utils.ts`

**getNodeAtPath - immutable path traversal** (lines 7-16):
```typescript
export function getNodeAtPath(tree: GameTree, path: number[]): PlyNode {
  let current = tree.root;
  for (const index of path) {
    if (index < 0 || index >= current.children.length) {
      throw new Error(`Invalid path: index ${index} out of bounds at current node`);
    }
    current = current.children[index];
  }
  return current;
}
```

**addMove - immutable add with validation** (lines 63-105):
```typescript
export function addMove(
  node: PlyNode,
  sanOrUci: string,
  pathCounts?: Map<string, number>,
  validate: boolean = true
): { newChildren: PlyNode[], childIndex: number } {
  const position = ChessPosition.fromFen(node.fenAfter);
  const moveRes = position.applyMove(sanOrUci);
  const resultSan = moveRes.san;

  // Check if it already exists
  const existingIndex = node.children.findIndex(c => c.san === resultSan || c.uci === moveRes.uci);
  if (existingIndex !== -1) {
    return { newChildren: node.children, childIndex: existingIndex };
  }

  // Otherwise create it
  const fenAfter = moveRes.position.fenStr;
  const newCounts = pathCounts ? new Map(pathCounts) : new Map<string, number>();
  if (pathCounts) {
    const normalized = ChessPosition.normalizeFenForRepetition(fenAfter);
    newCounts.set(normalized, (newCounts.get(normalized) || 0) + 1);
  }

  const ts = moveRes.position.getTerminalState(newCounts.size > 0 ? newCounts : undefined);

  const childNode: PlyNode = {
    san: resultSan,
    uci: moveRes.uci,
    fenBefore: node.fenAfter,
    fenAfter: fenAfter,
    moveNumber: node.color === 'b' ? node.moveNumber + 1 : node.moveNumber,
    color: node.color === 'w' ? 'b' : 'w',
    isTerminal: ts.terminal !== 'none',
    terminalState: ts.terminal,
    claimableDraw: ts.claimableDraw,
    children: []
  };

  return {
    newChildren: [...node.children, childNode],
    childIndex: node.children.length
  };
}
```

---

### `apps/web/src/components/ChessBoard.tsx` (component, request-response)

**Analog:** `apps/web/src/components/ChessBoard.tsx`

**Right-click annotation handling** (lines 505-538, 555-578):
```typescript
// State for right-click annotation drag
const [annotationDragStart, setAnnotationDragStart] = useState<{ square: string; clientX: number; clientY: number } | null>(null);
const annotationDragStartRef = useRef<{ square: string; clientX: number; clientY: number } | null>(null);
annotationDragStartRef.current = annotationDragStart;

const addArrow = useChessStore((s) => s.addArrow);
const addHighlight = useChessStore((s) => s.addHighlight);
const activeColor = useChessStore((s) => s.annotations.activeColor);

const handleSquareDown = (e: React.PointerEvent, sq: string) => {
  if (promotionPendingRef.current) return;

  // Right-click (button 2) for annotations
  if (e.button === 2 && e.pointerType === 'mouse') {
    e.preventDefault(); // Prevent context menu
    setAnnotationDragStart({ square: sq, clientX: e.clientX, clientY: e.clientY });
    return;
  }
  // Left-click for normal piece interaction
  // ...
};

const handleSquareUp = (e: React.PointerEvent, sq: string) => {
  if (promotionPendingRef.current) return;

  // Handle right-click release for annotations
  if (e.button === 2 && annotationDragStartRef.current) {
    const start = annotationDragStartRef.current;
    const dx = e.clientX - start.clientX;
    const dy = e.clientY - start.clientY;
    const distance = Math.hypot(dx, dy);

    // Threshold: if drag distance < 10px, treat as click (highlight), else as drag (arrow)
    if (distance < 10) {
      // Right-click without drag -> toggle highlight
      addHighlight({ square: start.square, color: activeColor });
    } else {
      // Right-click drag -> draw arrow
      const endSquare = getSquareFromCoords(e.clientX, e.clientY);
      if (endSquare && endSquare !== start.square) {
        addArrow({ from: start.square, to: endSquare, color: activeColor });
      }
    }
    setAnnotationDragStart(null);
    return;
  }
  // Left-click drag release
  // ...
};
```

**Layer rendering order** (lines 928-936):
```typescript
<MoveArrowsOverlay
  fen={currentFen}
  bestMoveUci={bestMoveUci}
  playedMoveUci={playedMoveUci}
  flipped={flipped}
  showBest={showBestMoveArrow}
  showPlayed={showPlayedMoveArrow}
/>
<AnnotationLayer flipped={flipped} />
```
Note: MoveArrowsOverlay renders first (bottom), AnnotationLayer on top (user drawings paint above engine arrows).

---

### `packages/core/src/position.ts` (model, CRUD)

**Analog:** `packages/core/src/position.ts` (inferred from imports and usage)

**FEN normalization for repetition** (from `tree-utils.ts` lines 53-54):
```typescript
const normalized = ChessPosition.normalizeFenForRepetition(fenAfter);
```

**UCI to square parsing** (from `MoveArrows.tsx` lines 4-5, imported from `@chess/core`):
```typescript
import { uciToSquares, uciToSan } from '@chess/core';
```

**SAN generation** (from `tree-utils.ts` line 71):
```typescript
const resultSan = moveRes.san;
```

---

## Shared Patterns

### Per-FEN Annotation Keying & Migration
**Source:** `apps/web/src/store/positionEval.ts` (lines 7-9, 17-21) + `apps/web/src/store/chessStore.ts` (lines 1421-1439)

```typescript
// Normalize FEN to 4-field key (piece placement, side to move, castling, en passant)
export function normalizeFenKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ');
}

// Compare FENs by position-defining fields
export function sameFen(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return normalizeFenKey(a) === normalizeFenKey(b);
}

// Migration pattern in loadAnnotations
loadAnnotations: (record: GameAnalysisRecord | undefined) => {
  if (record) {
    set(s => ({
      annotations: { ...s.annotations, arrows: record.annotations.arrows || [], highlights: record.annotations.highlights || [] }
    }));
    // Attach legacy annotations to current position once, then write per-FEN map
  }
}
```

### Theme Token Color Resolution
**Source:** `apps/web/src/features/annotations/AnnotationLayer.tsx` (lines 119-136)

```typescript
const resolveColor = (colorVar: string): string => {
  const fallbackMap: Record<string, string> = {
    '--accent': '#2563eb',
    '--success': '#22c55e',
    '--warning': '#f59e0b',
    '--danger': '#ef4444',
    '--board-dot': 'rgba(15, 23, 42, 0.76)',
    '--board-ring': 'rgba(15, 23, 42, 0.78)',
  };
  if (typeof window !== 'undefined') {
    const computed = getComputedStyle(document.documentElement).getPropertyValue(colorVar).trim();
    if (computed) return computed;
  }
  return fallbackMap[colorVar] || fallbackMap['--accent'];
};
```

**Color tokens for annotations (exhaustive):**
- `--accent` (Blue) — default
- `--success` (Green)
- `--warning` (Amber)
- `--danger` (Red)

### Arrow Geometry Constants
**Source:** `apps/web/src/features/annotations/AnnotationLayer.tsx` (lines 58-61) + `apps/web/src/components/MoveArrows.tsx` (lines 80-83)

```typescript
const shorten = 28;      // Arrow end shortening so head doesn't overshoot
const strokeWidth = 14;  // Arrow shaft width
const startCircleR = 12; // Start circle radius
const opacity = 0.85;    // Arrow opacity
```

### Highlight Geometry (Ring)
**Source:** `apps/web/src/features/annotations/AnnotationLayer.tsx` (lines 89-104)

```typescript
// Ring = double circle
<circle cx={center.x} cy={center.y} r="28" fill={color} opacity="0.35" stroke={color} strokeWidth="2" />
<circle cx={center.x} cy={center.y} r="14" fill={color} opacity="0.55" />
```

### IndexedDB Persistence Pattern
**Source:** `apps/web/src/store/chessStore.ts` (lines 1441-1465) + `packages/core/src/game-analysis-store.ts`

```typescript
// Autosave with debounce
saveAnnotationsToStore: async () => {
  const state = get();
  const pgn = state.pgn;
  if (!pgn) return;

  const id = computePgnHash(pgn);
  const store = await createGameAnalysisStore();
  const record: GameAnalysisRecord = {
    id,
    pgn,
    analysis: { results: Object.values(state.evaluationsByFen), classifications: state.classification },
    annotations: { arrows: state.annotations.arrows, highlights: state.annotations.highlights },
    savedAt: Date.now(),
  };
  await store.set(record);
}
```

### Store Slice Organization
**Source:** `apps/web/src/store/chessStore.ts` (lines 80-93, 161-165, 392-405)

```typescript
// AnnotationState interface
export interface AnnotationState {
  arrows: Arrow[];
  highlights: SquareHighlight[];
  activeColor: string;
  maxArrows: 20;
  addArrow: (arrow: Omit<Arrow, 'id'>) => void;
  removeArrow: (id: string) => void;
  addHighlight: (highlight: Omit<SquareHighlight, 'id'>) => void;
  removeHighlight: (id: string) => void;
  clearAllAnnotations: () => void;
  setActiveColor: (color: string) => void;
  loadAnnotations: (record: GameAnalysisRecord | undefined) => void;
}

// Initial state
annotations: {
  arrows: [],
  highlights: [],
  activeColor: '--accent',
  maxArrows: 20,
  addArrow: () => {},
  removeArrow: () => {},
  addHighlight: () => {},
  removeHighlight: () => {},
  clearAllAnnotations: () => {},
  setActiveColor: () => {},
  loadAnnotations: () => {},
}
```

### E2E Test Patterns
**Source:** `apps/web/test/e2e/phase2-full-flow.spec.ts`

```typescript
// Wait for store to be exposed on window
await page.waitForFunction(() => Boolean((window as any).useChessStore), null, { timeout: 15000 });

// Load fixture via dropdown
await page.selectOption('[data-testid="fixture-picker-select"]', 'Opera Game');

// Inject mock classification
await page.evaluate(() => {
  const store = (window as any).useChessStore;
  store.getState().setAnalysisResults(mockClassification, mockSummary);
  store.setState({ evaluationsByFen: mockEvaluationsByFen });
});

// Verify IndexedDB persistence
const hasData = await page.evaluate(async () => {
  return new Promise((resolve) => {
    const request = indexedDB.open('chess-game-analysis', 1);
    request.onsuccess = () => { /* check store */ };
  });
});
```

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `packages/core/src/tree-utils.ts` (new tree mutations: promoteToMainline, promoteUp, deleteVariation, truncateFromNode) | utility | transform | No existing pure tree mutation helpers exist; `addMove` is the only immutable tree operation |

---

## Metadata

**Analog search scope:** `apps/web/src/**`, `packages/core/src/**`, `apps/web/test/**`
**Files scanned:** 15
**Pattern extraction date:** 2026-12-01