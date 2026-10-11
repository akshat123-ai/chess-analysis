import { ChessEngine, AnalysisResult, AnalysisLimits, ChessPosition, terminalEvalWhitePerspective } from '@chess/core';
import { UciClient, UciInfo } from './uci';

declare global {
  interface Window {
    __liveWasmMsgCount?: number;
  }
}

export class WasmStockfishEngine implements ChessEngine {
  private worker: Worker | null = null;
  private client: UciClient | null = null;
  private currentAnalysisResolve: ((info: AnalysisResult) => void) | null = null;
  private currentInfo: UciInfo | null = null;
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
    this.currentInfo = info;
  }

  private handleBestMove(bestMove: string, ponder?: string) {
    if (this.currentAnalysisResolve) {
      let kind: 'cp' | 'mate' = 'cp';
      let value = 0;
      let depth = 0;
      let pv: string[] = [];
      let multipv = 1;
      
      if (this.currentInfo) {
        depth = this.currentInfo.depth || 0;
        pv = this.currentInfo.pv || [];
        multipv = this.currentInfo.multipv || 1;
        
        if (this.currentInfo.scoreCp !== undefined) {
          kind = 'cp';
          value = this.currentInfo.scoreCp;
        } else if (this.currentInfo.scoreMate !== undefined) {
          kind = 'mate';
          value = this.currentInfo.scoreMate;
        }
      }

      const result: AnalysisResult = {
        evaluation: {
          kind,
          value,
          depth,
          pv,
          multipv
        }
      };
      
      this.currentAnalysisResolve(result);
      this.currentAnalysisResolve = null;
      this.currentInfo = null;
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

    return new Promise((resolve) => {
      this.currentAnalysisResolve = resolve;
      this.currentInfo = null;
      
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

