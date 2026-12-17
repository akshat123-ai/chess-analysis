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
import { ReviewPanel } from '../components/ReviewPanel';
import { EcoBadge } from '../features/opening/EcoBadge';
import dynamic from 'next/dynamic';
import { MultiGamePicker } from '../components/MultiGamePicker';
import { AudioToggle } from '../features/audio/AudioToggle';
import { DrillMode } from '../features/drill/DrillMode';
import { useChessStore, centralAnnouncer } from '../store/chessStore';
import fixtures from '../../../../tests/reference/fixtures.json';
import { PlyNode, MoveClassification, CLASS_SYMBOLS, getCoachAdvice, CoachOutput, AnalysisVariation, ChessPosition, GameTree, promoteToMainline, promoteUp, deleteVariation, truncateFromNode, exportPgnWithAnnotations, normalizeFenKey } from '@chess/core';
import {
  Sun,
  Moon,
  Info,
  Palette,
  ChevronDown,
  ChevronUp,
  BarChart2,
  GitBranch,
  Cpu,
  FileCode,
  Zap,
  Upload,
  Swords,
  MoreHorizontal,
  Pencil,
  X,
  Volume2,
  VolumeX,
  ClipboardCopy,
  Download,
  Share2,
  List,
  Search,
} from 'lucide-react';

const BoardEditor = dynamic(() => import('../components/BoardEditor').then((m) => m.BoardEditor), { ssr: false });
const AnalysisPanel = dynamic(() => import('../components/AnalysisPanel').then((m) => m.AnalysisPanel), { ssr: false });
const ImportTab = dynamic(() => import('../components/ImportTab').then((m) => m.ImportTab), { ssr: false });
const PlayPanel = dynamic(() => import('../components/PlayPanel').then((m) => m.PlayPanel), { ssr: false });
const OpeningExplorerPanel = dynamic(() => import('../components/OpeningExplorerPanel').then((m) => m.OpeningExplorerPanel), { ssr: false });

interface ReferenceFixture {
  name: string;
  pgn?: string;
  fen?: string;
}

const fixtureList = fixtures as ReferenceFixture[];

const onProfilerRender: ProfilerOnRenderCallback = (
  id,
  phase,
  actualDuration,
  baseDuration,
  startTime,
  commitTime
) => {
  if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
    if (!window.__reactProfilerCommits) {
      window.__reactProfilerCommits = [];
    }
    window.__reactProfilerCommits.push({
      id,
      phase,
      actualDuration,
      baseDuration,
      startTime,
      commitTime,
    });
  }
};

type ActiveTab = 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play' | 'review' | 'explorer';
const TABS: ActiveTab[] = ['summary', 'lines', 'engine', 'details', 'inputs', 'analysis', 'import', 'play', 'review', 'explorer'];
const PRIMARY_TABS: ActiveTab[] = ['summary', 'lines', 'play', 'import', 'inputs', 'review'];
const MORE_TABS: ActiveTab[] = ['engine', 'details', 'analysis', 'explorer'];

const TAB_ICONS: Record<ActiveTab, React.ReactNode> = {
  summary: <BarChart2 size={13} aria-hidden="true" />,
  lines: <GitBranch size={13} aria-hidden="true" />,
  engine: <Cpu size={13} aria-hidden="true" />,
  details: <Info size={13} aria-hidden="true" />,
  inputs: <FileCode size={13} aria-hidden="true" />,
  analysis: <Zap size={13} aria-hidden="true" />,
  import: <Upload size={13} aria-hidden="true" />,
  play: <Swords size={13} aria-hidden="true" />,
  review: <List size={13} aria-hidden="true" />,
  explorer: <Search size={13} aria-hidden="true" />,
};

const TAB_LABELS: Record<ActiveTab, string> = {
  summary: 'Summary',
  lines: 'Lines',
  engine: 'Engine',
  details: 'Details',
  inputs: 'Inputs',
  analysis: 'Full Analysis',
  import: 'Import',
  play: 'Play',
  review: 'Review',
  explorer: 'Opening Explorer',
};

export default function Page() {
  const loadFen = useChessStore((s) => s.loadFen);
  const loadPgn = useChessStore((s) => s.loadPgn);
  const error = useChessStore((s) => s.error);
  const clearError = useChessStore((s) => s.clearError);
  const drillActive = useChessStore((s) => s.drill.active);
  const drill = useChessStore((s) => s.drill);
  const theme = useChessStore((s) => s.theme);
  const toggleTheme = useChessStore((s) => s.toggleTheme);
  const boardTheme = useChessStore((s) => s.boardTheme);
  const setBoardTheme = useChessStore((s) => s.setBoardTheme);
  const pieceSet = useChessStore((s) => s.pieceSet);
  const setPieceSet = useChessStore((s) => s.setPieceSet);
  const tree = useChessStore((s) => s.tree);
  const annotationsByFen = useChessStore((s) => s.annotations.annotationsByFen);

  const [selectedGame, setSelectedGame] = useState('');
  const [showEditor, setShowEditor] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showPgnMenu, setShowPgnMenu] = useState(false);
  const [pgnShareToast, setPgnShareToast] = useState<{ message: string; action?: { label: string; onClick: () => void } } | null>(null);
  const pgnShareToastTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeTab = useChessStore((s) => s.activeTab);
  const setActiveTab = useChessStore((s) => s.setActiveTab);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Initialize preferences on client mount to prevent SSR hydration mismatch
  useEffect(() => {
    useChessStore.getState().initPreferences();
    // R11: a #s= share hash takes over initial load — restore the shared game,
    // ply and annotations; anything unparsable surfaces the UI-SPEC banner.
    // Otherwise fall back to the most recent locally saved game.
    const shareHash = typeof window !== 'undefined' ? window.location.hash : '';
    if (shareHash.startsWith('#s=')) {
      useChessStore
        .getState()
        .loadFromShareHash(shareHash)
        .catch(() => {
          useChessStore.setState({
            error: 'Unsupported share format. The link may be from an older version.',
          });
        });
    } else {
      useChessStore.getState().initializeFromStore();
    }
  }, []);

  // Cleanup PGN-menu share toast timeout on unmount
  useEffect(() => {
    return () => {
      if (pgnShareToastTimer.current) clearTimeout(pgnShareToastTimer.current);
    };
  }, []);

  // Central announcer regions (Phase 10, D-12/D-13, NFR2-03): the two
  // sr-only live regions rendered below are wired to the store's
  // coalescing queue. The polite region receives the rAF-batched queue
  // (engine moves, graph navigation); the assertive region is reserved
  // for game results and preempts the polite tail immediately.
  const announcerPoliteRef = React.useRef<HTMLDivElement>(null);
  const announcerAssertiveRef = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    centralAnnouncer.mount(announcerPoliteRef.current, announcerAssertiveRef.current);
    return () => centralAnnouncer.mount(null, null);
  }, []);

  // TOO_LONG fallback: download the annotated PGN (same filename rule as
  // SummaryPanel's triggerDownloadPgnFallback).
  const triggerDownloadPgnFallback = () => {
    const state = useChessStore.getState();
    const pgn = exportPgnWithAnnotations(state.tree, state.annotations.annotationsByFen);
    if (!pgn) return;
    const whiteName = (state.tree.headers.White || 'White').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || 'White';
    const blackName = (state.tree.headers.Black || 'Black').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || 'Black';
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = `${whiteName}-${blackName}-${dateStr}.pgn`;
    const blob = new Blob([pgn], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Expose store for E2E tests (run on client only)
  if (typeof window !== 'undefined') {
    window.useChessStore = useChessStore;
  }

  // Sync theme attributes to root element
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.setAttribute('data-board-theme', boardTheme);
    }
  }, [theme, boardTheme]);

  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const checkNarrow = () => {
      setIsNarrow(typeof window !== 'undefined' && window.innerWidth < 600);
    };
    checkNarrow();
    window.addEventListener('resize', checkNarrow);
    return () => window.removeEventListener('resize', checkNarrow);
  }, []);

  const [panelWidth, setPanelWidth] = useState<number>(500);
  const tabsContainerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tabsContainerRef.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setPanelWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(tabsContainerRef.current);
    return () => observer.disconnect();
  }, []);

  const KEYBOARD_NAV_ORDER: ActiveTab[] = ['summary', 'lines', 'engine', 'details', 'inputs', 'analysis', 'import', 'play', 'review', 'explorer'];

  const handleTabKeyDown = (e: React.KeyboardEvent, currentTab: ActiveTab) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const idx = KEYBOARD_NAV_ORDER.indexOf(currentTab);
      const nextTab = KEYBOARD_NAV_ORDER[(idx + 1) % KEYBOARD_NAV_ORDER.length];
      setActiveTab(nextTab);
      setIsCollapsed(false);
      setShowMoreMenu(false);
      if (MORE_TABS.includes(nextTab)) {
        const moreBtn = document.querySelector<HTMLButtonElement>('.tab-more-btn');
        if (moreBtn) {
          moreBtn.setAttribute('data-testid', `tab-${nextTab}`);
          moreBtn.setAttribute('aria-label', `${TAB_LABELS[nextTab]} panel tab`);
          moreBtn.focus();
        }
      } else {
        const nextEl = document.querySelector<HTMLButtonElement>(`[data-testid="tab-${nextTab}"]`);
        nextEl?.focus();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const idx = KEYBOARD_NAV_ORDER.indexOf(currentTab);
      const prevTab = KEYBOARD_NAV_ORDER[(idx - 1 + KEYBOARD_NAV_ORDER.length) % KEYBOARD_NAV_ORDER.length];
      setActiveTab(prevTab);
      setIsCollapsed(false);
      setShowMoreMenu(false);
      if (MORE_TABS.includes(prevTab)) {
        const moreBtn = document.querySelector<HTMLButtonElement>('.tab-more-btn');
        if (moreBtn) {
          moreBtn.setAttribute('data-testid', `tab-${prevTab}`);
          moreBtn.setAttribute('aria-label', `${TAB_LABELS[prevTab]} panel tab`);
          moreBtn.focus();
        }
      } else {
        const prevEl = document.querySelector<HTMLButtonElement>(`[data-testid="tab-${prevTab}"]`);
        prevEl?.focus();
      }
    }
  };

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedGame(val);
    const fixture = fixtureList.find((f: ReferenceFixture) => f.name === val);
    if (fixture) {
      if ('pgn' in fixture && fixture.pgn) loadPgn(fixture.pgn);
      else if ('fen' in fixture && fixture.fen) loadFen(fixture.fen);
    }
  };

  return (
    <div className="app-container h-[100dvh] max-h-[100dvh] overflow-hidden bg-[var(--surface-0)] text-[var(--text-primary)]">
      {/* Central ARIA announcer regions (Phase 10, D-12/D-13/D-15, NFR2-03).
          sr-only: visually hidden with zero layout/paint cost (protects the
          D-03 layout invariants). Polite region: coalescing queue for engine
          moves and user-initiated graph navigation. Assertive region: game
          results only — preempts the polite tail immediately. */}
      <div
        ref={announcerPoliteRef}
        data-testid="central-live-announcer"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />
      <div
        ref={announcerAssertiveRef}
        data-testid="game-result-announcer"
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      />

      {/* Slim Top App Bar */}
      <header className="app-header h-12 min-h-12 max-h-12 px-2 sm:px-4 bg-[var(--surface-1)] border-b border-[var(--surface-border)] shadow-sm flex items-center justify-between shrink-0 z-30">
        {/* Left: Original Wordmark & Icon */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <svg
            className="w-6 h-6 sm:w-7 sm:h-7 text-[var(--accent)] shrink-0"
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M7 26h18M9 22h14M10 18h12M11 14h10" />
            <path d="M16 4v4M12 8h8M14 4h4" />
            <circle cx="16" cy="11" r="2" fill="currentColor" />
          </svg>
          <div className="flex items-baseline gap-1 min-w-0">
            <h1 className="font-extrabold text-xs sm:text-base tracking-tight text-[var(--text-primary)] font-sans truncate max-w-[52px] sm:max-w-none m-0">
              Chess Analysis
            </h1>
            <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] tracking-wider hidden md:inline">
              Engine
            </span>
          </div>
        </div>

        {/* Center / Right: Controls in DOM order for accessibility */}
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Fixture Selector: First focusable element in header */}
          <div className="flex items-center gap-1">
            <label htmlFor="fixture-picker-select" className="sr-only">
              Select Fixture
            </label>
            <select
              id="fixture-picker-select"
              aria-label="Select Fixture"
              data-testid="fixture-picker-select"
              value={selectedGame}
              onChange={handleSelect}
              className="h-8 py-1 px-1 sm:px-2 border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-primary)] rounded-md outline-none text-xs max-w-[65px] sm:max-w-[170px] truncate cursor-pointer hover:bg-[var(--surface-hover)] transition"
            >
              <option value="" disabled>
                -- Load Fixture --
              </option>
              {fixtureList.map((f: ReferenceFixture, i: number) => (
                <option key={i} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Board Editor Toggle Button: Second focusable element in header (secondary with icon) */}
          <button
            data-testid="toggle-board-editor-btn"
            onClick={() => setShowEditor(!showEditor)}
            className="btn-secondary h-8 px-2 sm:px-2.5 rounded-md border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] font-medium text-xs transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer shadow-none"
            title={showEditor ? 'Close Board Editor' : 'Open Board Editor'}
          >
            <Pencil size={13} aria-hidden="true" />
            <span>{showEditor ? 'Close Board Editor' : 'Open Board Editor'}</span>
          </button>

          {/* Piece Set Selector */}
          <div className="hidden lg:flex items-center gap-1">
            <label htmlFor="piece-set-select" className="sr-only">
              Piece Set
            </label>
            <select
              id="piece-set-select"
              aria-label="Select Piece Set"
              data-testid="piece-set-select"
              tabIndex={-1}
              value={pieceSet}
              onChange={(e) => setPieceSet(e.target.value as 'cburnett' | 'merida' | 'spatial' | 'chessnut')}
              className="h-8 py-1 px-2 border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-primary)] rounded-md outline-none text-xs cursor-pointer hover:bg-[var(--surface-hover)] transition"
              title="Piece Set"
            >
              <option value="cburnett">Pieces: Cburnett</option>
              <option value="merida">Pieces: Merida</option>
              <option value="spatial">Pieces: Spatial</option>
              <option value="chessnut">Pieces: Chessnut</option>
            </select>
          </div>

          {/* Board Theme Selector */}
          <div className="hidden lg:flex items-center gap-1">
            <label htmlFor="board-theme-select" className="sr-only">
              Board Theme
            </label>
            <select
              id="board-theme-select"
              aria-label="Select Board Theme"
              data-testid="board-theme-select"
              tabIndex={-1}
              value={boardTheme}
              onChange={(e) => setBoardTheme(e.target.value as 'green' | 'brown' | 'blue')}
              className="h-8 py-1 px-2 border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-primary)] rounded-md outline-none text-xs cursor-pointer hover:bg-[var(--surface-hover)] transition"
              title="Board Color"
            >
              <option value="green">Board: Green</option>
              <option value="brown">Board: Walnut</option>
              <option value="blue">Board: Ocean</option>
            </select>
          </div>

          {/* Dark / Light Theme Toggle Button */}
          <button
            data-testid="theme-toggle-btn"
            tabIndex={-1}
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
          </button>

          {/* Audio Mute Toggle */}
          <AudioToggle />

          {/* About & Licenses Dialog Button */}
          <button
            data-testid="about-dialog-btn"
            tabIndex={-1}
            onClick={() => setShowAbout(true)}
            aria-label="About and Licenses"
            className="h-8 px-2 sm:px-2.5 rounded-md border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
            title="About and Licenses"
          >
            <Info size={15} aria-hidden="true" />
            <span className="hidden sm:inline">About</span>
          </button>

          {/* Header More (PGN) Button */}
          <div className="relative">
            <button
              data-testid="header-more-btn"
              tabIndex={-1}
              onClick={() => setShowPgnMenu((prev) => !prev)}
              aria-label="More actions"
              aria-haspopup="menu"
              aria-expanded={showPgnMenu}
              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[var(--surface-border)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition cursor-pointer"
              title="PGN actions"
            >
              <MoreHorizontal size={15} aria-hidden="true" />
            </button>

            {showPgnMenu && (
              <div
                data-testid="pgn-menu"
                role="menu"
                className="absolute right-0 top-full mt-1 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg shadow-xl z-50 p-1 flex flex-col min-w-[160px]"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Copy PGN */}
                <button
                  data-testid="pgn-menu-copy"
                  role="menuitem"
                  onClick={async () => {
                    try {
                      const pgnText = exportPgnWithAnnotations(tree, annotationsByFen);
                      await navigator.clipboard.writeText(pgnText);
                      setShowPgnMenu(false);
                    } catch {
                      // ignore clipboard errors in tests
                    }
                  }}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition cursor-pointer"
                >
                  <ClipboardCopy size={14} aria-hidden="true" />
                  <span>Copy PGN</span>
                </button>

                {/* Download .pgn */}
                <button
                  data-testid="pgn-menu-download"
                  role="menuitem"
                  onClick={() => {
                    try {
                      const pgnText = exportPgnWithAnnotations(tree, annotationsByFen);
                      const headers = tree.headers || {};
                      const white = (headers['White'] || 'Unknown').replace(/[^A-Za-z0-9-]/g, '');
                      const black = (headers['Black'] || 'Unknown').replace(/[^A-Za-z0-9-]/g, '');
                      const today = new Date().toISOString().slice(0, 10);
                      let filename = `${white}-${black}-${today}.pgn`;
                      if (filename.length > 24) filename = filename.slice(0, 24);
                      const blob = new Blob([pgnText], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = filename;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    } catch {
                      // ignore download errors
                    }
                    setShowPgnMenu(false);
                  }}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition cursor-pointer"
                >
                  <Download size={14} aria-hidden="true" />
                  <span>Download .pgn</span>
                </button>

                {/* Share Link */}
                <button
                  data-testid="pgn-menu-share-link"
                  role="menuitem"
                  onClick={async () => {
                    setShowPgnMenu(false);
                    try {
                      const url = await useChessStore.getState().buildShareUrl();
                      try {
                        await navigator.clipboard.writeText(url);
                        setPgnShareToast({ message: 'Link copied' });
                      } catch {
                        setPgnShareToast({ message: 'Clipboard blocked. Link ready — press Ctrl+C' });
                      }
                      if (pgnShareToastTimer.current) clearTimeout(pgnShareToastTimer.current);
                      pgnShareToastTimer.current = setTimeout(() => setPgnShareToast(null), 3000);
                    } catch (err) {
                      const msg = err instanceof Error ? err.message : String(err);
                      if (msg === 'TOO_LONG') {
                        // Persist until the user acts — mirrors SummaryPanel's TOO_LONG toast.
                        setPgnShareToast({
                          message: 'Game too long for URL — use Download .pgn',
                          action: { label: 'Download .pgn', onClick: () => { triggerDownloadPgnFallback(); setPgnShareToast(null); } },
                        });
                      } else {
                        useChessStore.setState({ error: msg });
                      }
                    }
                  }}
                  className="flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition cursor-pointer"
                >
                  <Share2 size={14} aria-hidden="true" />
                  <span>Share Link</span>
                </button>
              </div>
            )}

            {/* PGN-menu share toast (same feedback as SummaryPanel/ReviewPanel) */}
            {pgnShareToast && (
              <div
                data-testid="pgn-share-toast"
                className="absolute right-0 top-full mt-1 z-50 bg-[var(--surface-2)] border border-[var(--surface-border)] text-[var(--text-primary)] text-xs px-3 py-2 rounded-lg shadow-lg"
                role="status"
                aria-live="polite"
              >
                {pgnShareToast.message}
                {pgnShareToast.action && (
                  <button
                    data-testid="pgn-share-toast-action"
                    onClick={pgnShareToast.action.onClick}
                    className="ml-2 text-[var(--accent)] underline cursor-pointer"
                  >
                    {pgnShareToast.action.label}
                  </button>
                )}
                {!pgnShareToast.action && pgnShareToast.message === 'Link copied' && (
                  <button
                    data-testid="pgn-share-toast-action"
                    onClick={() => setPgnShareToast(null)}
                    className="ml-2 text-[var(--accent)] underline cursor-pointer"
                  >
                    Undo
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Close PGN menu on outside click / Escape */}
      {/* PGN menu click-away backdrop — must sit BELOW the header (z-30):
          the menu lives inside the header's stacking context, so a backdrop
          above z-30 would swallow clicks on the menu items themselves. */}
      {showPgnMenu && (
        <div
          className="fixed inset-0 z-20"
          onClick={() => setShowPgnMenu(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') setShowPgnMenu(false); }}
          role="presentation"
        />
      )}

      {/* Error Toast / Banner */}
      {/* DEGRADED: shares are a success with a note — route them to a subtle
          neutral banner instead of the destructive red error banner. */}
      {error && error.startsWith('DEGRADED:') ? (
        <div
          data-testid="degraded-share-banner"
          className="bg-[var(--surface-2)] border border-[var(--surface-border)] text-[var(--text-secondary)] px-4 py-2 mx-4 mt-2 rounded-lg shadow-md flex items-center justify-between text-xs shrink-0 z-20"
          role="status"
        >
          <div className="flex items-center gap-2">
            <span className="font-semibold">Note:</span>
            <span>Share link shortened — some details omitted to fit the URL.</span>
          </div>
          <button
            onClick={clearError}
            className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline ml-3 transition cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : error ? (
        <div
          data-testid="error-banner"
          className="bg-red-100 dark:bg-[#2d1215] border border-red-300 dark:border-red-900/60 text-red-800 dark:text-red-200 px-4 py-2 mx-4 mt-2 rounded-lg shadow-md flex items-center justify-between text-xs shrink-0 z-20"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <span className="font-bold">Error:</span>
            <span>{error}</span>
          </div>
          <button
            onClick={clearError}
            className="text-xs font-semibold text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-white underline ml-3 transition cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* App Main Content Area */}
      <main className="app-main flex-1 min-h-0 w-full overflow-hidden">
        <div className="main-content-group">
          {/* Left Column: Board Area */}
          <section className="board-section flex flex-col items-center justify-center h-full min-h-0">
            <MultiGamePicker />

            {showEditor ? (
              <BoardEditor onClose={() => setShowEditor(false)} />
            ) : (
              <div className="flex flex-col items-center justify-center h-full w-full min-h-0">
                <Profiler id="ChessBoard" onRender={onProfilerRender}>
                  <ChessBoard />
                </Profiler>
              </div>
            )}
            
            {/* Drill Mode Overlay - renders when drill is active */}
            {drillActive && (
              <div key="drill-dialog" className="absolute inset-0 z-40 flex items-center justify-center bg-[var(--surface-0)]/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Retry Mistake Drill">
                <DrillMode />
              </div>
            )}
          </section>

          {/* Right Column: Side Panels (Eval Graph + Tabs + Move List) */}
          <section className={`side-panels-section flex-col h-full min-h-0 overflow-hidden ${showEditor ? 'editor-open' : 'flex'}`} aria-hidden={showEditor ? 'true' : undefined}>
          {/* Eval Graph (tabIndex=0 for keyboard test) — the opening badge shares its header row */}
          <div className="eval-graph-wrapper w-full shrink-0">
            <Profiler id="EvalGraph" onRender={onProfilerRender}>
              <EvalGraph
                headerAccessory={
                  <EcoBadge maxWidth={Math.max(96, Math.min(280, panelWidth - 260))} />
                }
              />
            </Profiler>
          </div>

          {/* Card: Collapsible Tabs & Analysis Panels */}
          <div ref={tabsContainerRef} className="side-panel-tabs flex flex-col bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-xl shadow-md overflow-hidden">
            {/* Tab Navigation Header (Segmented Control) */}
            <div data-compact-tabs={panelWidth < 440 ? 'true' : 'false'} className="side-panel-tab-bar flex items-center justify-between border-b border-[var(--surface-border)] bg-[var(--surface-2)] px-2 py-1 flex-nowrap gap-1 shrink-0 overflow-x-hidden relative">
              <div role="tablist" data-scroll-region="true" aria-label="Analysis panels tabs" className="flex flex-nowrap gap-1 items-center min-w-0 flex-1 overflow-x-hidden">
                {PRIMARY_TABS.map((t) => {
                  const isCurrent = activeTab === t;
                  return (
                    <button
                      key={t}
                      role="tab"
                      data-testid={`tab-${t}`}
                      aria-selected={isCurrent}
                      tabIndex={isCurrent ? 0 : -1}
                      aria-label={`${TAB_LABELS[t]} panel tab`}
                      title={TAB_LABELS[t]}
                      onClick={() => {
                        setActiveTab(t);
                        setIsCollapsed(false);
                        setShowMoreMenu(false);
                      }}
                      onKeyDown={(e) => handleTabKeyDown(e, t)}
                      className={`tab-btn flex-1 h-8 inline-flex items-center justify-center gap-1.5 px-2 text-xs font-semibold rounded-md outline-none shrink-0 cursor-pointer ${
                        isCurrent
                          ? 'bg-[var(--accent)] text-white shadow-xs font-bold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      {TAB_ICONS[t]}
                      <span className="tab-label whitespace-nowrap text-xs select-none">
                        {TAB_LABELS[t]}
                      </span>
                    </button>
                  );
                })}

                {/* More Panels Menu Button (renders as active tab if selected) */}
                {(() => {
                  const activeInMore = MORE_TABS.includes(activeTab);
                  return (
                    <button
                      key="tab-more"
                      data-testid={activeInMore ? `tab-${activeTab}` : 'tab-more-btn'}
                      role="tab"
                      aria-selected={activeInMore}
                      tabIndex={activeInMore ? 0 : -1}
                      aria-label={
                        activeInMore
                          ? `${TAB_LABELS[activeTab]} panel tab`
                          : 'More tabs'
                      }
                      aria-haspopup="menu"
                      aria-expanded={showMoreMenu}
                      title={activeInMore ? TAB_LABELS[activeTab] : 'More panels'}
                      onClick={() => setShowMoreMenu(!showMoreMenu)}
                      onKeyDown={(e) => {
                        handleTabKeyDown(e, activeInMore ? activeTab : 'inputs');
                      }}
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
                          <span className="tab-label whitespace-nowrap text-xs select-none">
                            {TAB_LABELS[activeTab]}
                          </span>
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
              </div>

              {/* Collapse / Expand Toggle Button */}
              <button
                data-testid="toggle-panel-collapse"
                aria-label={isCollapsed ? 'Expand panel' : 'Collapse panel'}
                title={isCollapsed ? 'Expand panel' : 'Collapse panel'}
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="p-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition outline-none cursor-pointer shrink-0 ml-1"
              >
                {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              </button>

              {showMoreMenu && (
                <div
                  role="menu"
                  data-testid="tab-more-menu"
                  className="absolute right-2 top-full mt-1 bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-lg shadow-xl z-30 p-1 flex flex-col min-w-[140px]"
                >
                  {MORE_TABS.map((t) => (
                    <button
                      key={`more-${t}`}
                      role="menuitem"
                      data-testid={activeTab === t ? `more-item-${t}` : `tab-${t}`}
                      onClick={() => {
                        setActiveTab(t);
                        setIsCollapsed(false);
                        setShowMoreMenu(false);
                      }}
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
            </div>

            {/* Tab Content Body */}
            <div
              data-scroll-region="true"
              className={`side-panel-tab-body p-3 bg-[var(--surface-1)] text-[var(--text-primary)] ${isCollapsed ? 'hidden' : 'block'}`}
              style={{ display: isCollapsed ? 'none' : 'block' }}
            >
              <div className={activeTab === 'summary' ? 'block' : 'hidden'} style={{ display: activeTab === 'summary' ? 'block' : 'none' }}>
                <Profiler id="SummaryPanel" onRender={onProfilerRender}>
                  <SummaryPanel />
                </Profiler>
              </div>
              <div className={activeTab === 'lines' ? 'block' : 'hidden'} style={{ display: activeTab === 'lines' ? 'block' : 'none' }}>
                <Profiler id="LinesPanel" onRender={onProfilerRender}>
                  <LinesPanel isActive={activeTab === 'lines' && !isCollapsed} />
                </Profiler>
              </div>
              <div className={activeTab === 'engine' ? 'block' : 'hidden'} style={{ display: activeTab === 'engine' ? 'block' : 'none' }}>
                <Profiler id="EngineControls" onRender={onProfilerRender}>
                  <EngineControls />
                </Profiler>
              </div>
              <div className={activeTab === 'details' ? 'block' : 'hidden'} style={{ display: activeTab === 'details' ? 'block' : 'none' }}>
                <Profiler id="PositionDetailsPanel" onRender={onProfilerRender}>
                  <PositionDetailsPanel isActive={activeTab === 'details' && !isCollapsed} />
                </Profiler>
              </div>
              <div className={activeTab === 'inputs' ? 'block' : 'hidden'} style={{ display: activeTab === 'inputs' ? 'block' : 'none' }}>
                <Profiler id="GameInputs" onRender={onProfilerRender}>
                  <GameInputs />
                </Profiler>
              </div>
              <div className={activeTab === 'analysis' ? 'block' : 'hidden'} style={{ display: activeTab === 'analysis' ? 'block' : 'none' }}>
                <Profiler id="AnalysisPanel" onRender={onProfilerRender}>
                  <AnalysisPanel />
                </Profiler>
              </div>
              <div className={activeTab === 'import' ? 'block' : 'hidden'} style={{ display: activeTab === 'import' ? 'block' : 'none' }}>
                <Profiler id="ImportTab" onRender={onProfilerRender}>
                  <ImportTab
                    onSwitchToInputs={() => setActiveTab('inputs')}
                    onGameLoaded={() => setActiveTab('summary')}
                  />
                </Profiler>
              </div>
              <div className={activeTab === 'play' ? 'block' : 'hidden'} style={{ display: activeTab === 'play' ? 'block' : 'none' }}>
                <Profiler id="PlayPanel" onRender={onProfilerRender}>
                  <PlayPanel
                    onAnalyzeGame={() => {
                      setActiveTab('analysis');
                      setIsCollapsed(false);
                    }}
                  />
                </Profiler>
              </div>
              <div className={activeTab === 'review' ? 'block' : 'hidden'} style={{ display: activeTab === 'review' ? 'block' : 'none' }}>
                <Profiler id="ReviewPanel" onRender={onProfilerRender}>
                  <ReviewPanel />
                </Profiler>
              </div>
              <div className={activeTab === 'explorer' ? 'block' : 'hidden'} style={{ display: activeTab === 'explorer' ? 'block' : 'none' }}>
                <Profiler id="OpeningExplorerPanel" onRender={onProfilerRender}>
                  <OpeningExplorerPanel isActive={activeTab === 'explorer' && !isCollapsed} />
                </Profiler>
              </div>
            </div>
          </div>

          {/* Card: Move List */}
          <aside className="side-panel-movelist w-full max-w-full min-h-0 flex-1">
            <Profiler id="MoveList" onRender={onProfilerRender}>
              <MoveList />
            </Profiler>
          </aside>
        </section>
        </div>
      </main>

      {/* About & Licenses Modal Dialog */}
      {showAbout && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="About Chess Analysis Engine"
          data-testid="about-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setShowAbout(false)}
        >
          <div
            className="bg-[var(--surface-1)] border border-[var(--surface-border)] rounded-2xl shadow-2xl max-w-lg w-full p-6 text-[var(--text-primary)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--surface-border)]">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Info size={18} className="text-[var(--accent)]" /> About & Licenses
              </h2>
              <button
                onClick={() => setShowAbout(false)}
                className="p-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs text-[var(--text-secondary)] leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
              <div>
                <h3 className="font-semibold text-[var(--text-primary)] text-sm mb-1">Chess Piece Sets</h3>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong className="text-[var(--text-primary)]">Cburnett Set:</strong> Designed by Colin M.L. Burnett. Dual-licensed under Creative Commons Attribution-ShareAlike 3.0 (CC BY-SA 3.0) and GNU Free Documentation License (GFDL).
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Merida Set:</strong> Vector pieces designed by Armando Hernandez Marroquin. Licensed under GNU General Public License v2.0+ (GPLv2+).
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Spatial Set:</strong> Vector pieces designed by Maurizio Monge. Licensed under MIT License (https://github.com/maurimo/chess-art).
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Chessnut Set:</strong> Vector pieces designed by Alexis Luengas. Licensed under Apache License 2.0 (https://github.com/LexLuengas/chessnut-pieces).
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-semibold text-[var(--text-primary)] text-sm mb-1">Engine & Fonts</h3>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong className="text-[var(--text-primary)]">Stockfish 19 Lite WASM:</strong> Official Stockfish engine WebAssembly build, GNU General Public License v3.0 (GPLv3).
                  </li>
                  <li>
                    <strong className="text-[var(--text-primary)]">Inter Variable Font:</strong> Designed by Rasmus Andersson, self-hosted via @fontsource-variable/inter under the SIL Open Font License 1.1 (OFL-1.1).
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-[var(--surface-border)] flex justify-end">
              <button
                onClick={() => setShowAbout(false)}
                className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-white font-medium text-xs hover:bg-[var(--accent-hover)] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attribution Footer: Slim single line in grid row 3 (height <= 28px) */}
      <footer
        className="app-footer w-full h-6 max-h-7 px-4 text-center text-[11px] text-[var(--text-muted)] shrink-0 flex items-center justify-center gap-1.5 select-none"
        data-testid="attribution-footer"
      >
        <span>
          Pieces: Cburnett (<a
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
          >CC BY-SA 3.0</a>)
        </span>
        <span aria-hidden="true"> · </span>
        <button
          type="button"
          onClick={() => setShowAbout(true)}
          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline cursor-pointer"
        >
          About & Licenses
        </button>
      </footer>
    </div>
  );
}
