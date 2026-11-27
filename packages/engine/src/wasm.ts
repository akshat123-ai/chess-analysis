import { ChessEngine, AnalysisResult, AnalysisVariation, AnalysisLimits, ChessPosition, terminalEvalWhitePerspective } from '@chess/core';
import { UciClient, UciInfo } from './uci';

declare global {
  interface Window {
    __liveWasmMsgCount?: number;
  }
}

/**
 * Detects if the current environment supports pthreads (SharedArrayBuffer + cross-origin isolation).
 * Returns true if pthreads are available, false otherwise.
 */
export function detectPthreadSupport(): boolean {
  if (typeof SharedArrayBuffer === 'undefined') {
    return false;
  }
  if (typeof Atomics === 'undefined') {
    return false;
  }
  if (typeof performance === 'undefined' || !performance.now) {
    // Atomics.wait requires high-res timer
    return false;
  }
  try {
    // Quick sanity check: try creating a small SharedArrayBuffer and using Atomics
    const sab = new SharedArrayBuffer(4);
    const view = new Int32Array(sab);
    Atomics.store(view, 0, 0);
    Atomics.wait(view, 0, 0, 1); // Should timeout immediately
    return true;
  } catch {
    return false;
  }
}

/**
 * Clamps the requested thread count to the profile's thread limit.
 * If pthreads are not supported, forces single-thread (1).
 */
export function clampThreads(requestedThreads: number, profileMaxThreads: number, pthreadsSupported: boolean): number {
  if (!pthreadsSupported) {
    return 1;
  }
  return Math.min(Math.max(requestedThreads, 1), profileMaxThreads);
}

// UCI options allowed to be set per-job (allowlist)
const UCI_ALLOWLIST = new Set([
  'MultiPV',
  'Hash',
  'Threads',
  'UCI_LimitStrength',
  'UCI_Elo',
  'Skill Level',
]);

export class WasmStockfishEngine implements ChessEngine {
  private worker: Worker | null = null;
  private client: UciClient | null = null;
  private currentAnalysisResolve: ((info: AnalysisResult) => void) | null = null;
  private currentInfo: UciInfo | null = null;
  private currentInfosByMultipv: Map<number, UciInfo> = new Map();
  private currentTurn: 'w' | 'b' = 'w';

  public async init(): Promise<void> {
    return new Promise((resolve) => {
      this.worker = new Worker('/stockfish.js');
      
      this.client = new UciClient(
        (cmd) => {
          this.worker?.postMessage(cmd);
        },
        {
          onReady: () => resolve(),
          onInfo: (info) => this.handleInfo(info),
          onBestMove: (bestMove, ponder) => this.handleBestMove(bestMove, ponder)
        }
      );

      this.worker.onmessage = (event) => {
        if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_E2E === '1') {
          window.__liveWasmMsgCount = (window.__liveWasmMsgCount || 0) + 1;
        }
        this.client!.receive(event.data + '\n');
      };

      this.client.sendCommand('uci');
      this.client.sendCommand('isready');
    });
  }

  private handleInfo(info: UciInfo) {
    if (!this.currentAnalysisResolve) return;
    const mp = info.multipv || 1;
    this.currentInfosByMultipv.set(mp, info);
    if (mp === 1) {
      this.currentInfo = info;
    }
  }

  private handleBestMove(bestMove: string, ponder?: string) {
    if (this.currentAnalysisResolve) {
      let kind: 'cp' | 'mate' = 'cp';
      let value = 0;
      let depth = 0;
      let pv: string[] = [];
      
      const topInfo = this.currentInfosByMultipv.get(1) || this.currentInfo;
      if (topInfo) {
        depth = topInfo.depth || 0;
        pv = topInfo.pv || [];
        
        if (topInfo.scoreCp !== undefined) {
          kind = 'cp';
          value = topInfo.scoreCp;
        } else if (topInfo.scoreMate !== undefined) {
          kind = 'mate';
          value = topInfo.scoreMate;
        }
      }

      const variations: AnalysisVariation[] = Array.from(this.currentInfosByMultipv.values())
        .sort((a, b) => (a.multipv || 1) - (b.multipv || 1))
        .map(inf => ({
          multipv: inf.multipv || 1,
          depth: inf.depth || depth,
          score: {
            kind: (inf.scoreCp !== undefined ? 'cp' : 'mate') as 'cp' | 'mate',
            value: inf.scoreCp !== undefined ? inf.scoreCp : (inf.scoreMate || 0),
            matedSide: (inf.scoreMate !== undefined ? (inf.scoreMate < 0 ? 'w' : (inf.scoreMate > 0 ? 'b' : undefined)) : undefined) as 'w' | 'b' | undefined,
          },
          pv: inf.pv || [],
        }));

      if (pv.length === 0 && bestMove && bestMove !== '(none)') {
        pv = [bestMove];
      }

      const result: AnalysisResult = {
        evaluation: {
          kind,
          value,
          depth,
          pv,
          multipv: 1
        },
        bestMove: bestMove && bestMove !== '(none)' ? bestMove : pv[0],
        variations,
        depth,
        multipv: variations.length || 1,
      };
      
      this.currentAnalysisResolve(result);
      this.currentAnalysisResolve = null;
      this.currentInfo = null;
      this.currentInfosByMultipv.clear();

      // Reset MultiPV to 1 after every job per UCI allowlist contract
      this.client?.sendCommand('setoption name MultiPV value 1');
    }
  }

  public async analyze(fen: string, limits: AnalysisLimits, options?: Record<string, string>): Promise<AnalysisResult> {
    if (!this.client || !this.worker) {
      throw new Error('Engine not initialized');
    }
    if (this.client.isAnalyzing()) {
      throw new Error('Engine is currently analyzing');
    }

    const pos = ChessPosition.fromFen(fen);
    const termEval = terminalEvalWhitePerspective(pos);
    if (termEval) {
      return { evaluation: termEval };
    }

    const parts = fen.split(' ');
    this.currentTurn = (parts[1] as 'w' | 'b') || 'w';
    this.client.setTurn(this.currentTurn === 'w');

    // Clamp multipv to 1..5 per spec
    const multipv = Math.min(5, Math.max(1, limits.multipv || 1));

    // Detect pthread support and clamp threads if provided
    const pthreadsSupported = detectPthreadSupport();
    let threadsToUse: number | undefined;
    if (options && options.Threads) {
      const requestedThreads = parseInt(options.Threads, 10);
      // Default profile max threads is 4 (Max profile)
      const profileMaxThreads = 4;
      threadsToUse = clampThreads(requestedThreads, profileMaxThreads, pthreadsSupported);
    }

    return new Promise((resolve) => {
      this.currentAnalysisResolve = resolve;
      this.currentInfo = null;
      
      // Set UCI options from allowlist only
      if (options) {
        for (const [key, value] of Object.entries(options)) {
          if (UCI_ALLOWLIST.has(key)) {
            // Use clamped thread value for Threads option
            if (key === 'Threads' && threadsToUse !== undefined) {
              this.client!.sendCommand(`setoption name Threads value ${threadsToUse}`);
            } else {
              this.client!.sendCommand(`setoption name ${key} value ${value}`);
            }
          }
        }
      }

      // Always set MultiPV explicitly before every job
      this.client!.sendCommand(`setoption name MultiPV value ${multipv}`);

      // Handle UCI_LimitStrength and UCI_Elo (in allowlist)
      if (options?.UCI_LimitStrength === 'true' || options?.UCI_LimitStrength === '1') {
        this.client!.sendCommand('setoption name UCI_LimitStrength value true');
        if (options.UCI_Elo) {
          this.client!.sendCommand(`setoption name UCI_Elo value ${options.UCI_Elo}`);
        }
      } else {
        this.client!.sendCommand('setoption name UCI_LimitStrength value false');
      }

      this.client!.sendCommand('ucinewgame');
      this.client!.sendCommand('isready');
      
      this.client!.sendCommand(`position fen ${fen}`);
      let goCmd = 'go';
      if (limits.depth !== undefined) goCmd += ` depth ${limits.depth}`;
      if (limits.nodes !== undefined) goCmd += ` nodes ${limits.nodes}`;
      if (limits.movetime !== undefined) goCmd += ` movetime ${limits.movetime}`;
      
      this.client!.sendCommand(goCmd);
    });
  }

  public async stop(): Promise<void> {
    if (this.client && this.client.isAnalyzing()) {
      this.client.sendCommand('stop');
      this.client.resetAnalyzingState();
    }
  }

  public async dispose(): Promise<void> {
    if (this.client) {
      this.client.sendCommand('quit');
    }
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

