'use client';
import React, { useState, Profiler, ProfilerOnRenderCallback } from 'react';
import { ChessBoard } from '../components/ChessBoard';
import { EvalBar } from '../components/EvalBar';
import { EvalGraph } from '../components/EvalGraph';
import { MoveArrowsLegend } from '../components/MoveArrows';
import { LinesPanel } from '../components/LinesPanel';
import { SummaryPanel } from '../components/SummaryPanel';
import { EngineControls } from '../components/EngineControls';
import { PositionDetailsPanel } from '../components/PositionDetailsPanel';
import { GameInputs } from '../components/GameInputs';
import { MoveList } from '../components/MoveList';
import dynamic from 'next/dynamic';

import { MultiGamePicker } from '../components/MultiGamePicker';
const BoardEditor = dynamic(() => import('../components/BoardEditor').then(m => m.BoardEditor), { ssr: false });
const AnalysisPanel = dynamic(() => import('../components/AnalysisPanel').then(m => m.AnalysisPanel), { ssr: false });
const ImportTab = dynamic(() => import('../components/ImportTab').then(m => m.ImportTab), { ssr: false });
const PlayPanel = dynamic(() => import('../components/PlayPanel').then(m => m.PlayPanel), { ssr: false });
import { useChessStore } from '../store/chessStore';
import fixtures from '../../../../tests/reference/fixtures.json';
import { ChevronDown, ChevronUp } from 'lucide-react';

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

type ActiveTab = 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import' | 'play';
const TABS: ActiveTab[] = ['summary', 'lines', 'engine', 'details', 'inputs', 'analysis', 'import', 'play'];

export default function Page() {
  const loadFen = useChessStore(s => s.loadFen);
  const loadPgn = useChessStore(s => s.loadPgn);
  const error = useChessStore(s => s.error);
  const clearError = useChessStore(s => s.clearError);
  const [selectedGame, setSelectedGame] = useState('');
  const [showEditor, setShowEditor] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('summary');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleTabKeyDown = (e: React.KeyboardEvent, currentTab: ActiveTab) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const idx = TABS.indexOf(currentTab);
      const nextTab = TABS[(idx + 1) % TABS.length];
      setActiveTab(nextTab);
      setIsCollapsed(false);
      const nextEl = document.querySelector<HTMLButtonElement>(`[data-testid="tab-${nextTab}"]`);
      nextEl?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const idx = TABS.indexOf(currentTab);
      const prevTab = TABS[(idx - 1 + TABS.length) % TABS.length];
      setActiveTab(prevTab);
      setIsCollapsed(false);
      const prevEl = document.querySelector<HTMLButtonElement>(`[data-testid="tab-${prevTab}"]`);
      prevEl?.focus();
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
    <div className="app-container bg-slate-50 text-slate-900 font-sans flex flex-col items-center">
      <header className="app-header text-center flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="text-left shrink min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 drop-shadow-sm leading-tight truncate">
              Chess Analysis
            </h1>
            <p className="app-header-desc text-slate-500 font-medium text-[10px] sm:text-[11px] hidden md:block">
              Interactive board, engine evaluation, and mistake navigation.
            </p>
          </div>

          {/* Game Picker & Editor Toggle */}
          <div className="app-header-controls flex items-center gap-1 sm:gap-2 bg-white px-1.5 py-0.5 rounded-lg shadow-sm border border-slate-200 shrink-0">
            <label className="font-semibold text-slate-700 text-xs whitespace-nowrap hidden md:inline">
              Fixture:
            </label>
            <select
              aria-label="Select Fixture"
              data-testid="fixture-picker-select"
              value={selectedGame}
              onChange={handleSelect}
              className="p-0.5 sm:p-1 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-xs max-w-[140px] sm:max-w-[200px] truncate"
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
            <button
              data-testid="toggle-board-editor-btn"
              onClick={() => setShowEditor(!showEditor)}
              className="bg-indigo-600 text-white px-2 py-0.5 rounded font-semibold hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 outline-none text-xs transition whitespace-nowrap"
            >
              {showEditor ? 'Close Board Editor' : 'Open Board Editor'}
            </button>
          </div>
        </div>
      </header>

      {error && (
        <div
          data-testid="error-banner"
          className="bg-red-100 border-l-4 border-red-500 text-red-700 p-2 rounded max-w-4xl w-full mb-1 shadow-sm flex items-center justify-between text-xs sm:text-sm shrink-0"
          role="alert"
        >
          <div>
            <p className="font-bold">Error</p>
            <p>{error}</p>
          </div>
          <button
            onClick={clearError}
            className="text-xs underline px-2 py-1 hover:text-red-900 transition focus:ring-2 focus:ring-red-500 outline-none rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="app-main">
        {/* Left Column: Board Area */}
        <section className="board-section">
          <MultiGamePicker />

          {showEditor ? (
            <BoardEditor onClose={() => setShowEditor(false)} />
          ) : (
            <>
              {/* Board and Eval Bar Row */}
              <div className="chess-board-row">
                <Profiler id="EvalBar" onRender={onProfilerRender}>
                  <EvalBar />
                </Profiler>
                <div className="flex-1 min-w-0 flex justify-center">
                  <Profiler id="ChessBoard" onRender={onProfilerRender}>
                    <ChessBoard />
                  </Profiler>
                </div>
              </div>

              {/* Eval Graph */}
              <div className="eval-graph-wrapper w-full max-w-2xl min-w-0">
                <Profiler id="EvalGraph" onRender={onProfilerRender}>
                  <EvalGraph />
                </Profiler>
              </div>
            </>
          )}
        </section>

        {/* Right Column: Side Panels (Tabs + Move List) */}
        <section className="side-panels-section" aria-hidden={showEditor ? 'true' : undefined}>
          {/* Collapsible Tabs for Panels */}
          <div className="side-panel-tabs bg-white border border-slate-200 rounded-xl shadow-md overflow-hidden">
            {/* Tab navigation headers */}
            <div className="side-panel-tab-bar flex items-center justify-between border-b border-slate-200 bg-slate-100/80 px-2 py-1 flex-nowrap gap-1 shrink-0 overflow-x-auto">
              <div role="tablist" aria-label="Analysis panels tabs" className="flex flex-nowrap gap-1 overflow-x-auto">
                <button
                  role="tab"
                  data-testid="tab-summary"
                  aria-selected={activeTab === 'summary'}
                  tabIndex={activeTab === 'summary' ? 0 : -1}
                  aria-label="Summary panel tab"
                  onClick={() => {
                    setActiveTab('summary');
                    setIsCollapsed(false);
                  }}
                  onKeyDown={e => handleTabKeyDown(e, 'summary')}
                  className={`px-2 py-0.5 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'summary' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Summary
                </button>
                <button
                  role="tab"
                  data-testid="tab-lines"
                  aria-selected={activeTab === 'lines'}
                  tabIndex={activeTab === 'lines' ? 0 : -1}
                  aria-label="Candidate lines panel tab"
                  onClick={() => {
                    setActiveTab('lines');
                    setIsCollapsed(false);
                  }}
                  onKeyDown={e => handleTabKeyDown(e, 'lines')}
                  className={`px-2 py-0.5 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'lines' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Lines
                </button>
                <button
                  role="tab"
                  data-testid="tab-engine"
                  aria-selected={activeTab === 'engine'}
                  tabIndex={activeTab === 'engine' ? 0 : -1}
                  aria-label="Engine controls tab"
                  onClick={() => {
                    setActiveTab('engine');
                    setIsCollapsed(false);
                  }}
                  onKeyDown={e => handleTabKeyDown(e, 'engine')}
                  className={`px-2 py-0.5 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'engine' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Engine
                </button>
                <button
                  role="tab"
                  data-testid="tab-details"
                  aria-selected={activeTab === 'details'}
                  tabIndex={activeTab === 'details' ? 0 : -1}
                  aria-label="Position details tab"
                  onClick={() => {
                    setActiveTab('details');
                    setIsCollapsed(false);
                  }}
                  onKeyDown={e => handleTabKeyDown(e, 'details')}
                  className={`px-2 py-0.5 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'details' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Details
                </button>
                <button
                  role="tab"
                  data-testid="tab-inputs"
                  aria-selected={activeTab === 'inputs'}
                  tabIndex={activeTab === 'inputs' ? 0 : -1}
                  aria-label="Game inputs tab"
                  onClick={() => {
                    setActiveTab('inputs');
                    setIsCollapsed(false);
                  }}
                  onKeyDown={e => handleTabKeyDown(e, 'inputs')}
                  className={`px-2 py-0.5 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'inputs' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Inputs
                </button>
                <button
                  role="tab"
                  data-testid="tab-analysis"
                  aria-selected={activeTab === 'analysis'}
                  tabIndex={activeTab === 'analysis' ? 0 : -1}
                  aria-label="Analysis panel tab"
                  onClick={() => {
                    setActiveTab('analysis');
                    setIsCollapsed(false);
                  }}
                  onKeyDown={e => handleTabKeyDown(e, 'analysis')}
                  className={`px-2 py-0.5 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'analysis' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Full Analysis
                </button>
                <button
                  role="tab"
                  data-testid="tab-import"
                  aria-selected={activeTab === 'import'}
                  tabIndex={activeTab === 'import' ? 0 : -1}
                  aria-label="Import games tab"
                  onClick={() => {
                    setActiveTab('import');
                    setIsCollapsed(false);
                  }}
                  onKeyDown={e => handleTabKeyDown(e, 'import')}
                  className={`px-2 py-0.5 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'import' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Import
                </button>
                <button
                  role="tab"
                  data-testid="tab-play"
                  aria-selected={activeTab === 'play'}
                  tabIndex={activeTab === 'play' ? 0 : -1}
                  aria-label="Play vs Stockfish tab"
                  onClick={() => {
                    setActiveTab('play');
                    setIsCollapsed(false);
                  }}
                  onKeyDown={e => handleTabKeyDown(e, 'play')}
                  className={`px-2 py-0.5 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'play' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Play
                </button>
              </div>

              {/* Collapse / Expand Toggle Button */}
              <button
                data-testid="toggle-panel-collapse"
                aria-label={isCollapsed ? 'Expand panel' : 'Collapse panel'}
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition outline-none focus:ring-2 focus:ring-blue-500"
              >
                {isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </button>
            </div>

            {/* Tab content body - all panels stay mounted */}
            <div className={`side-panel-tab-body p-3 bg-slate-900 text-white ${isCollapsed ? 'hidden' : 'block'}`} style={{ display: isCollapsed ? 'none' : 'block' }}>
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
            </div>
          </div>

          {/* Side Panel: Move List */}
          <aside className="side-panel-movelist w-full max-w-full">
            <Profiler id="MoveList" onRender={onProfilerRender}>
              <MoveList />
            </Profiler>
          </aside>
        </section>
      </main>

      <footer
        className="app-footer w-full max-w-6xl mt-1 pt-1 border-t border-slate-200 text-center text-[10px] sm:text-xs text-slate-500 pb-1 shrink-0"
        data-testid="attribution-footer"
      >
        Chess piece images ("Cburnett" set) created by Colin M. Burnett, used under the{' '}
        <a
          href="https://creativecommons.org/licenses/by-sa/3.0/"
          target="_blank"
          rel="noreferrer"
          className="text-blue-500 hover:underline mx-1 focus:ring-2 focus:ring-blue-500 outline-none rounded"
        >
          CC BY-SA 3.0
        </a>{' '}
        license.
      </footer>
    </div>
  );
}
