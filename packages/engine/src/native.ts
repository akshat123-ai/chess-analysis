import { ChildProcess, spawn } from 'child_process';
import { ChessEngine, AnalysisResult, AnalysisVariation, AnalysisLimits, ChessPosition, terminalEvalWhitePerspective } from '@chess/core';
import { UciClient, UciInfo } from './uci';

export interface NativeEngineOptions {
  stockfishPath?: string;
  threads?: number;
  hash?: number;
  numaPolicy?: string;
  onGoCommand?: () => void;
  /** Env floor for Threads (STOCKFISH_THREADS), default 1 */
  envFloorThreads?: number;
  /** Env floor for Hash (STOCKFISH_HASH), default 16 */
  envFloorHash?: number;
  /** Profile max threads for per-job clamping (default 4) */
  profileMaxThreads?: number;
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

export class NativeStockfishEngine implements ChessEngine {
  private client: UciClient | null = null;
  private process: ChildProcess | null = null;
  private currentAnalysisResolve: ((info: AnalysisResult) => void) | null = null;
  private currentAnalysisReject: ((err: unknown) => void) | null = null;
  private currentAnalysisInfo: Partial<AnalysisResult> = {};
  private currentInfo: UciInfo | null = null;
  private currentInfosByMultipv: Map<number, UciInfo> = new Map();
  private currentTurn: 'w' | 'b' = 'w';
  public currentJobId: string | null = null;
  private engineOptions: NativeEngineOptions;
  private readyWaiters: Array<() => void> = [];

  constructor(options: NativeEngineOptions = {}) {
    this.engineOptions = options;
  }

  public isAlive(): boolean {
    return Boolean(this.process && !this.process.killed);
  }

  public async init(): Promise<void> {
    const stockfishPath = this.engineOptions.stockfishPath || process.env.STOCKFISH_PATH;
    if (!stockfishPath) {
      throw new Error('STOCKFISH_PATH environment variable is not set');
    }

    return new Promise((resolve, reject) => {
      this.process = spawn(stockfishPath, [], { stdio: ['pipe', 'pipe', 'pipe'] });

      this.process.on('error', (err) => {
        reject(err);
      });
      this.process.on('exit', (code, signal) => {
        this.client?.resetAnalyzingState();
        this.flushReadyWaiters();
        if (this.currentAnalysisReject) {
          this.currentAnalysisReject(new Error(`Process exited with code ${code} signal ${signal}`));
          this.currentAnalysisResolve = null;
          this.currentAnalysisReject = null;
        }
      });
      this.process.stdin?.on('error', () => {});

      this.client = new UciClient(
        (cmd) => {
          if (this.process?.stdin && !this.process.killed) {
            try {
              this.process.stdin.write(cmd);
            } catch {
              // Ignore EPIPE
            }
          }
        },
        {
          onReady: () => this.flushReadyWaiters(),
          onInfo: (info) => this.handleInfo(info),
          onBestMove: (bestMove, ponder) => this.handleBestMove(bestMove, ponder)
        }
      );

      this.process.stdout?.on('data', (data) => {
        this.client!.receive(data.toString());
      });

      this.readyWaiters.push(resolve);
      this.client.sendCommand('uci');
      if (this.engineOptions.threads !== undefined) {
        this.client.sendCommand(`setoption name Threads value ${this.engineOptions.threads}`);
      }
      if (this.engineOptions.hash !== undefined) {
        this.client.sendCommand(`setoption name Hash value ${this.engineOptions.hash}`);
      }
      if (this.engineOptions.numaPolicy !== undefined) {
        this.client.sendCommand(`setoption name NumaPolicy value ${this.engineOptions.numaPolicy}`);
      }
      this.client.sendCommand('isready');
    });
  }

  private flushReadyWaiters() {
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    for (const waiter of waiters) {
      waiter();
    }
  }

  private waitForReady(): Promise<void> {
    if (!this.client) return Promise.resolve();
    return new Promise((resolve) => {
      this.readyWaiters.push(resolve);
      this.client!.sendCommand('isready');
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
      let multipv = 1;
      
      const topInfo = this.currentInfosByMultipv.get(1) || this.currentInfo;
      if (topInfo) {
        depth = topInfo.depth || 0;
        pv = topInfo.pv || [];
        multipv = topInfo.multipv || 1;
        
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
      this.currentAnalysisReject = null;
      this.currentInfo = null;
      this.currentInfosByMultipv.clear();
      this.currentJobId = null;

      // Reset MultiPV to 1 after every job per UCI allowlist contract
      this.client?.sendCommand('setoption name MultiPV value 1');
    }
  }

  public async analyze(fen: string, limits: AnalysisLimits, options?: Record<string, string>): Promise<AnalysisResult> {
    if (!this.client) {
      throw new Error('Engine not initialized');
    }
    if (this.client.isAnalyzing() || this.currentAnalysisResolve) {
      throw new Error('Engine is currently analyzing');
    }

    const pos = ChessPosition.fromFen(fen);
    const termEval = terminalEvalWhitePerspective(pos);
    if (termEval) {
      return { evaluation: termEval };
    }

    const parts = fen.split(' ');
    this.currentTurn = (parts[1] as 'w' | 'b') || 'w';
    this.client!.setTurn(this.currentTurn === 'w');
    this.currentJobId = options?.jobId || null;

    // Clamp multipv to 1..5 per spec (limits.multipv is source of truth; options.MultiPV is legacy fallback)
    const requested = limits.multipv ?? (options?.MultiPV !== undefined ? parseInt(options.MultiPV, 10) : undefined);
    const multipv = Math.min(5, Math.max(1, requested || 1));

    // Clamp threads if provided and profileMaxThreads is set
    const profileMaxThreads = this.engineOptions.profileMaxThreads ?? 4;
    let threadsToUse: number | undefined;
    if (options && options.Threads) {
      const requestedThreads = parseInt(options.Threads, 10);
      // For native engine, we clamp to profileMaxThreads (pthreads are always available in native)
      threadsToUse = Math.min(Math.max(requestedThreads, 1), profileMaxThreads);
    }

    return new Promise((resolve, reject) => {
      this.currentAnalysisResolve = resolve;
      this.currentAnalysisReject = reject;
      this.currentInfo = null;
      this.currentInfosByMultipv.clear();

      // Set UCI options from allowlist only (skip MultiPV — handled explicitly below)
      if (options) {
        for (const [key, value] of Object.entries(options)) {
          if (UCI_ALLOWLIST.has(key) && key !== 'MultiPV') {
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

      // Clear hash via ucinewgame and wait for readyok before sending position/go
      // (prevents Stockfish 19 from racing/hanging on go after ucinewgame/setoption)
      this.client!.sendCommand('ucinewgame');
      void this.waitForReady().then(() => {
        if (this.currentAnalysisResolve !== resolve || !this.client) return;
        this.client.sendCommand(`position fen ${fen}`);
        let goCmd = 'go';
        if (limits.depth !== undefined) goCmd += ` depth ${limits.depth}`;
        if (limits.nodes !== undefined) goCmd += ` nodes ${limits.nodes}`;
        if (limits.movetime !== undefined) goCmd += ` movetime ${limits.movetime}`;
        
        this.engineOptions.onGoCommand?.();
        this.client.sendCommand(goCmd);
      });
    });
  }

  public async stop(): Promise<void> {
    if (this.client && this.client.isAnalyzing()) {
      this.client.sendCommand('stop');
      this.client.resetAnalyzingState();
      if (this.currentAnalysisReject) {
        this.currentAnalysisReject(new Error('Job cancelled'));
        this.currentAnalysisResolve = null;
        this.currentAnalysisReject = null;
      }
      this.currentInfosByMultipv.clear();
    }
  }

  public async dispose(): Promise<void> {
    if (this.client) {
      this.client.sendCommand('quit');
    }
    if (this.process) {
      this.process.kill();
    }
    this.flushReadyWaiters();
    if (this.currentAnalysisReject) {
      this.currentAnalysisReject(new Error('Engine disposed'));
      this.currentAnalysisResolve = null;
      this.currentAnalysisReject = null;
    }
    this.currentInfosByMultipv.clear();
  }
}
