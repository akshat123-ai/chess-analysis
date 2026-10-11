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

type ActiveTab = 'summary' | 'lines' | 'engine' | 'details' | 'inputs' | 'analysis' | 'import';
const TABS: ActiveTab[] = ['summary', 'lines', 'engine', 'details', 'inputs', 'analysis', 'import'];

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
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-2 sm:p-4 md:p-8 flex flex-col items-center overflow-x-hidden w-full max-w-full">
      <header className="mb-4 sm:mb-6 text-center max-w-4xl w-full flex flex-col gap-3">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 drop-shadow-sm">
          Chess Analysis
        </h1>
        <p className="text-slate-500 font-medium text-xs sm:text-sm">
          Interactive board, engine evaluation, and mistake navigation.
        </p>

        {/* Game Picker */}
        <div className="bg-white p-3 sm:p-4 rounded-xl shadow border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 w-full min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 w-full sm:w-auto min-w-0">
            <label className="font-semibold text-slate-700 text-xs sm:text-sm whitespace-nowrap">
              Select Fixture:
            </label>
            <select
              aria-label="Select Fixture"
              data-testid="fixture-picker-select"
              value={selectedGame}
              onChange={handleSelect}
              className="p-1.5 sm:p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none text-xs sm:text-sm w-full sm:w-auto max-w-full min-w-0 truncate"
            >
              <option value="" disabled>
                -- Load from Reference Fixtures --
              </option>
              {fixtureList.map((f: ReferenceFixture, i: number) => (
                <option key={i} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <button
            data-testid="toggle-board-editor-btn"
            onClick={() => setShowEditor(!showEditor)}
            className="bg-indigo-600 text-white px-3 sm:px-4 py-1.5 sm:py-2 rounded font-semibold hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 outline-none text-xs sm:text-sm transition whitespace-nowrap"
          >
            {showEditor ? 'Close Board Editor' : 'Open Board Editor'}
          </button>
        </div>
      </header>

      {error && (
        <div
          data-testid="error-banner"
          className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded max-w-4xl w-full mb-4 shadow-sm flex items-center justify-between"
          role="alert"
        >
          <div>
            <p className="font-bold">Error</p>
            <p>{error}</p>
          </div>
          <button
            onClick={clearError}
            className="text-sm underline px-2 py-1 hover:text-red-900 transition focus:ring-2 focus:ring-red-500 outline-none rounded"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Left Column: Board, Eval Bar, Eval Graph & Tabs */}
        <section className="lg:col-span-2 flex flex-col items-center gap-4 sm:gap-6 w-full max-w-full min-w-0">
          <MultiGamePicker />

          {showEditor ? (
            <BoardEditor onClose={() => setShowEditor(false)} />
          ) : (
            <>
              {/* Board and Eval Bar Row */}
              <div className="flex gap-2 sm:gap-3 items-stretch justify-center w-full max-w-2xl min-w-0">
                <Profiler id="EvalBar" onRender={onProfilerRender}>
                  <EvalBar />
                </Profiler>
                <div className="flex-1 min-w-0 max-w-2xl">
                  <Profiler id="ChessBoard" onRender={onProfilerRender}>
                    <ChessBoard />
                  </Profiler>
                </div>
              </div>

              {/* Eval Graph */}
              <div className="w-full max-w-2xl min-w-0">
                <Profiler id="EvalGraph" onRender={onProfilerRender}>
                  <EvalGraph />
                </Profiler>
              </div>
            </>
          )}

          {/* Collapsible Tabs for Panels */}
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-md overflow-hidden">
            {/* Tab navigation headers */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100/80 px-2 py-1.5 flex-wrap gap-1">
              <div role="tablist" aria-label="Analysis panels tabs" className="flex flex-wrap gap-1">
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
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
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
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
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
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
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
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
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
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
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
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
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
                  className={`px-2.5 py-1 text-xs font-semibold rounded transition outline-none focus:ring-2 focus:ring-blue-500 ${
                    activeTab === 'import' && !isCollapsed
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Import
                </button>
              </div>

              {/* Collapse / Expand Toggle Button */}
              <button
                data-testid="toggle-panel-collapse"
                aria-label={isCollapsed ? 'Expand panel' : 'Collapse panel'}
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition outline-none focus:ring-2 focus:ring-blue-500"
              >
                {isCollapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
              </button>
            </div>

            {/* Tab content body - all panels stay mounted */}
            <div className={`p-3 bg-slate-900 text-white ${isCollapsed ? 'hidden' : 'block'}`} style={{ display: isCollapsed ? 'none' : 'block' }}>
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
            </div>
          </div>
        </section>

        {/* Right Column: Move List */}
        <aside className="h-[600px] lg:h-auto lg:min-h-0 flex flex-col w-full max-w-full">
          <Profiler id="MoveList" onRender={onProfilerRender}>
            <MoveList />
          </Profiler>
        </aside>
      </main>

      <footer
        className="w-full max-w-6xl mt-12 pt-4 border-t border-slate-200 text-center text-sm text-slate-500 pb-8"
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
