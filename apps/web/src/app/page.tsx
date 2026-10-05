'use client';
import React, { useState, Profiler, ProfilerOnRenderCallback } from 'react';
import { ChessBoard } from '../components/ChessBoard';
import { GameInputs } from '../components/GameInputs';
import { MoveList } from '../components/MoveList';
import { MultiGamePicker } from '../components/MultiGamePicker';
import { BoardEditor } from '../components/BoardEditor';
import { AnalysisPanel } from '../components/AnalysisPanel';
import { useChessStore } from '../store/chessStore';
import fixtures from '../../../../tests/reference/fixtures.json';

const onProfilerRender: ProfilerOnRenderCallback = (
  id,
  phase,
  actualDuration,
  baseDuration,
  startTime,
  commitTime
) => {
  if (typeof window !== 'undefined') {
    if (!(window as any).__reactProfilerCommits) {
      (window as any).__reactProfilerCommits = [];
    }
    (window as any).__reactProfilerCommits.push({
      id,
      phase,
      actualDuration,
      baseDuration,
      startTime,
      commitTime,
    });
  }
};

export default function Page() {
  const { loadFen, loadPgn } = useChessStore();
  const [selectedGame, setSelectedGame] = useState('');
  const [showEditor, setShowEditor] = useState(false);

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedGame(val);
    const fixture = fixtures.find((f: any) => f.name === val);
    if (fixture) {
      if ('pgn' in fixture) loadPgn(fixture.pgn as string);
      else if ('fen' in fixture) loadFen(fixture.fen as string);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-4 md:p-8 flex flex-col items-center">
      <header className="mb-8 text-center max-w-4xl w-full flex flex-col gap-4">
        <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 drop-shadow-sm">
          Chess Analysis
        </h1>
        <p className="text-slate-500 font-medium">Interactive board, engine evaluation, and mistake navigation.</p>
        
        {/* Game Picker */}
        <div className="bg-white p-4 rounded-xl shadow border border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <label className="font-semibold text-slate-700 mr-4">Select Fixture:</label>
            <select 
              value={selectedGame}
              onChange={handleSelect}
              className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none w-full md:w-auto"
            >
              <option value="" disabled>-- Load from Reference Fixtures --</option>
              {fixtures.map((f: any, i: number) => (
                <option key={i} value={f.name}>{f.name}</option>
              ))}
            </select>
          </div>
          <button 
            onClick={() => setShowEditor(!showEditor)}
            className="bg-indigo-600 text-white px-4 py-2 rounded font-semibold hover:bg-indigo-700 transition"
          >
            {showEditor ? 'Close Board Editor' : 'Open Board Editor'}
          </button>
        </div>
      </header>

      <main className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Board */}
        <section className="lg:col-span-2 flex flex-col items-center gap-6">
          <MultiGamePicker />
          {showEditor ? (
            <BoardEditor onClose={() => setShowEditor(false)} />
          ) : (
            <Profiler id="ChessBoard" onRender={onProfilerRender}>
              <ChessBoard />
            </Profiler>
          )}
          <Profiler id="GameInputs" onRender={onProfilerRender}>
            <GameInputs />
          </Profiler>
          <Profiler id="AnalysisPanel" onRender={onProfilerRender}>
            <AnalysisPanel />
          </Profiler>
        </section>

        {/* Right Column: Move List */}
        <aside className="h-[600px] lg:h-auto lg:min-h-0 flex flex-col">
          <Profiler id="MoveList" onRender={onProfilerRender}>
            <MoveList />
          </Profiler>
        </aside>

      </main>

      <footer className="w-full max-w-6xl mt-12 pt-4 border-t border-slate-200 text-center text-sm text-slate-500 pb-8" data-testid="attribution-footer">
        Chess piece images ("Cburnett" set) created by Colin M. Burnett, used under the 
        <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline mx-1">CC BY-SA 3.0</a> 
        license.
      </footer>
    </div>
  );
}
