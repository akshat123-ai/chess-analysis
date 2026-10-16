import { ChildProcess, spawn } from 'child_process';
import { ChessEngine, AnalysisResult, AnalysisVariation, AnalysisLimits, ChessPosition, terminalEvalWhitePerspective } from '@chess/core';
import { UciClient, UciInfo } from './uci';

export interface NativeEngineOptions {
  stockfishPath?: string;
  threads?: number;
  hash?: number;
  numaPolicy?: string;
  onGoCommand?: () => void;
}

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
        if (this.currentAnalysisReject) {
          this.currentAnalysisReject(new Error(`Process exited with code ${code} signal ${signal}`));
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
          onReady: () => resolve(),
          onInfo: (info) => this.handleInfo(info),
          onBestMove: (bestMove, ponder) => this.handleBestMove(bestMove, ponder)
        }
      );

      this.process.stdout?.on('data', (data) => {
        this.client!.receive(data.toString());
      });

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
    }
  }

  public async analyze(fen: string, limits: AnalysisLimits, options?: Record<string, string>): Promise<AnalysisResult> {
    if (!this.client) {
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
    this.client!.setTurn(this.currentTurn === 'w');
    this.currentJobId = options?.jobId || null;

    return new Promise((resolve, reject) => {
      this.currentAnalysisResolve = resolve;
      this.currentAnalysisReject = reject;
      this.currentInfo = null;
      
      if (options) {
        for (const [key, value] of Object.entries(options)) {
          if (key !== 'jobId' && key !== 'retries' && key !== 'pass' && key !== 'UCI_LimitStrength' && key !== 'UCI_Elo') {
            this.client!.sendCommand(`setoption name ${key} value ${value}`);
          }
        }
      }

      if (options?.UCI_LimitStrength === 'true' || options?.UCI_LimitStrength === '1') {
        this.client!.sendCommand('setoption name UCI_LimitStrength value true');
        if (options.UCI_Elo) {
          this.client!.sendCommand(`setoption name UCI_Elo value ${options.UCI_Elo}`);
        }
      } else {
        this.client!.sendCommand('setoption name UCI_LimitStrength value false');
      }

      // Clear hash (isready is a good way to wait, but sendCommand just writes)
      // Actually, standard way is ucinewgame
      this.client!.sendCommand('ucinewgame');
      this.client!.sendCommand('isready');
      
      this.client!.sendCommand(`position fen ${fen}`);
      let goCmd = 'go';
      if (limits.depth !== undefined) goCmd += ` depth ${limits.depth}`;
      if (limits.nodes !== undefined) goCmd += ` nodes ${limits.nodes}`;
      if (limits.movetime !== undefined) goCmd += ` movetime ${limits.movetime}`;
      
      this.engineOptions.onGoCommand?.();
      this.client!.sendCommand(goCmd);
    });
  }

  public async stop(): Promise<void> {
    if (this.client && this.client.isAnalyzing()) {
      this.client.sendCommand('stop');
      if (this.currentAnalysisReject) {
        this.currentAnalysisReject(new Error('Job cancelled'));
        this.currentAnalysisResolve = null;
        this.currentAnalysisReject = null;
      }
    }
  }

  public async dispose(): Promise<void> {
    if (this.client) {
      this.client.sendCommand('quit');
    }
    if (this.process) {
      this.process.kill();
    }
    if (this.currentAnalysisReject) {
      this.currentAnalysisReject(new Error('Engine disposed'));
      this.currentAnalysisResolve = null;
      this.currentAnalysisReject = null;
    }
  }
}
