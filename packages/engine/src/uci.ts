import { ChildProcess } from 'child_process';
import { EventEmitter } from 'events';

export interface UciInfo {
  depth?: number;
  scoreCp?: number;
  scoreMate?: number;
  pv?: string[];
  multipv?: number;
  nodes?: number;
  nps?: number;
  time?: number;
}

export interface UciCallbacks {
  onInfo?: (info: UciInfo) => void;
  onBestMove?: (bestMove: string, ponder?: string) => void;
  onReady?: () => void;
}

export class UciClient {
  private buffer: string = '';
  private isReadyState: boolean = false;
  private analyzingState: boolean = false;
  private isWhiteTurn: boolean = true;
  private callbacks: UciCallbacks;
  private sender: (cmd: string) => void;

  constructor(sender: (cmd: string) => void, callbacks: UciCallbacks = {}) {
    this.sender = sender;
    this.callbacks = callbacks;
  }

  public receive(data: string) {
    this.buffer += data;
    const lines = this.buffer.split(/\r?\n/);
    this.buffer = lines.pop() || '';

    for (const line of lines) {
      this.parseLine(line);
    }
  }

  private parseLine(line: string) {
    if (line === 'readyok') {
      this.isReadyState = true;
      if (this.callbacks.onReady) this.callbacks.onReady();
    } else if (line.startsWith('info ')) {
      const info = this.parseInfo(line);
      if (this.callbacks.onInfo) this.callbacks.onInfo(info);
    } else if (line.startsWith('bestmove ')) {
      this.analyzingState = false;
      const parts = line.split(' ');
      const bestMove = parts[1];
      const ponder = parts[2] === 'ponder' ? parts[3] : undefined;
      if (this.callbacks.onBestMove) this.callbacks.onBestMove(bestMove, ponder);
    }
  }

  public setTurn(isWhiteTurn: boolean) {
    this.isWhiteTurn = isWhiteTurn;
  }

  private parseInfo(line: string): UciInfo {
    const info: UciInfo = {};
    const tokens = line.split(' ');
    
    let isLowerBound = false;
    let isUpperBound = false;

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token === 'depth') info.depth = parseInt(tokens[++i], 10);
      else if (token === 'score') {
        const type = tokens[++i];
        if (type === 'cp') info.scoreCp = parseInt(tokens[++i], 10);
        else if (type === 'mate') info.scoreMate = parseInt(tokens[++i], 10);

        if (tokens[i + 1] === 'lowerbound') {
          isLowerBound = true;
          i++;
        } else if (tokens[i + 1] === 'upperbound') {
          isUpperBound = true;
          i++;
        }

        // Apply white perspective normalization ONE time here
        if (!this.isWhiteTurn) {
          if (info.scoreCp !== undefined) {
             info.scoreCp = -info.scoreCp;
             // flip bounds if side to move changes sign
             const lower: boolean = isLowerBound;
             const upper: boolean = isUpperBound;
             isLowerBound = upper;
             isUpperBound = lower;
          }
          if (info.scoreMate !== undefined) info.scoreMate = -info.scoreMate;
        }
      }
      else if (token === 'pv') {
        info.pv = tokens.slice(i + 1);
        break; // pv is always the last part of the line
      }
      else if (token === 'multipv') info.multipv = parseInt(tokens[++i], 10);
      else if (token === 'nodes') info.nodes = parseInt(tokens[++i], 10);
      else if (token === 'nps') info.nps = parseInt(tokens[++i], 10);
      else if (token === 'time') info.time = parseInt(tokens[++i], 10);
    }
    
    return info;
  }

  public sendCommand(cmd: string) {
    if (cmd.startsWith('go ')) {
      this.analyzingState = true;
    }
    this.sender(`${cmd}\n`);
  }

  public isReady(): boolean {
    return this.isReadyState;
  }

  public isAnalyzing(): boolean {
    return this.analyzingState;
  }

  public resetAnalyzingState(): void {
    this.analyzingState = false;
  }
}
