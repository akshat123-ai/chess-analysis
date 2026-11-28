import { ChessEngine, AnalysisResult, AnalysisLimits } from '@chess/core';
import { NativeStockfishEngine, NativeEngineOptions } from './native';

export interface EnginePoolOptions extends NativeEngineOptions {
  stockfishPath?: string;
  onEngineSpawn?: () => void;
  onEngineCrash?: (err: unknown) => void;
  onEngineRestart?: () => void;
  engineFactory?: (options: NativeEngineOptions) => NativeStockfishEngine;
  /** Profile max threads for per-job clamping (default 4) */
  profileMaxThreads?: number;
}

export class EnginePool implements ChessEngine {
  private maxWorkers: number;
  private options: EnginePoolOptions;
  private engines: NativeStockfishEngine[] = [];
  private availableEngines: NativeStockfishEngine[] = [];
  private queue: Array<{
    fen: string,
    limits: AnalysisLimits,
    options?: Record<string, string>,
    resolve: (info: AnalysisResult) => void,
    reject: (err: unknown) => void,
    jobId: string,
    timeoutId: ReturnType<typeof setTimeout>
  }> = [];
  
  private maxQueueSize = 100;
  private jobTimeoutMs = 300000;
  private crashes = 0;
  private _totalCrashes = 0;
  private _totalRestarts = 0;
  private _totalInvocations = 0;
  private _invocationsByPass: Record<string, number> = { quick: 0, deep: 0 };
  private lastCrashTime = 0;
  private nextJobId = 1;

  constructor(maxWorkers: number = 2, options: EnginePoolOptions = {}) {
    this.maxWorkers = maxWorkers;
    this.options = options;
  }

  public async init(): Promise<void> {
    for (let i = 0; i < this.maxWorkers; i++) {
      await this.spawnEngine();
    }
  }

  private async spawnEngine(): Promise<void> {
    const engineOpts: NativeEngineOptions = {
      stockfishPath: this.options.stockfishPath,
      threads: this.options.threads,
      hash: this.options.hash,
      numaPolicy: this.options.numaPolicy,
      profileMaxThreads: this.options.profileMaxThreads ?? 4,
      onGoCommand: () => {
        this._totalInvocations++;
      },
    };
    const engine = this.options.engineFactory
      ? this.options.engineFactory(engineOpts)
      : new NativeStockfishEngine(engineOpts);
    await engine.init();
    this.engines.push(engine);
    this.availableEngines.push(engine);
    if (this.options.onEngineSpawn) {
      this.options.onEngineSpawn();
    }
  }

  public async analyze(fen: string, limits: AnalysisLimits, options?: Record<string, string>, signal?: AbortSignal): Promise<AnalysisResult> {
    if (signal?.aborted) {
      throw new Error('Job cancelled');
    }

    if (this.queue.length >= this.maxQueueSize) {
      throw new Error('Queue full');
    }

    const jobId = options?.jobId || (this.nextJobId++).toString();
    const optionsWithJob = { ...options, jobId };
    
    if (signal) {
      signal.addEventListener('abort', () => {
        this.cancelJob(jobId);
      });
    }

    if (this.availableEngines.length > 0) {
      const engine = this.availableEngines.pop()!;
      return this.executeJob(engine, fen, limits, optionsWithJob);
    }

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        const idx = this.queue.findIndex(q => q.jobId === jobId);
        if (idx !== -1) {
          this.queue.splice(idx, 1);
          reject(new Error('ENGINE_TIMEOUT'));
        }
      }, this.jobTimeoutMs);

      this.queue.push({ fen, limits, options: optionsWithJob, resolve, reject, jobId, timeoutId });
    });
  }

  public cancelJob(jobId: string) {
    const idx = this.queue.findIndex(q => q.jobId === jobId);
    if (idx !== -1) {
      clearTimeout(this.queue[idx].timeoutId);
      this.queue[idx].reject(new Error('Job cancelled'));
      this.queue.splice(idx, 1);
    }
    // If the job is currently running on an engine, the engine itself handles cancellation via the job token
    for (const engine of this.engines) {
      if (engine.currentJobId === jobId) {
        engine.stop().catch(() => {});
      }
    }
  }

  private async executeJob(engine: NativeStockfishEngine, fen: string, limits: AnalysisLimits, options: Record<string, string>): Promise<AnalysisResult> {
    return new Promise((resolve, reject) => {
      const executeAsync = async () => {
        let timeoutId: ReturnType<typeof setTimeout> | null = null;
        
        engine.currentJobId = options?.jobId || null;
        const onDone = () => {
          engine.currentJobId = null;
          if (timeoutId) clearTimeout(timeoutId);
          if (!this.availableEngines.includes(engine) && this.engines.includes(engine)) {
            this.availableEngines.push(engine);
            this.processQueue();
          }
        };

        timeoutId = setTimeout(() => {
          engine.stop().catch(() => {});
          reject(new Error('ENGINE_TIMEOUT'));
          onDone(); // Engine will eventually finish and become available
        }, this.jobTimeoutMs);

        const pass = options?.pass === 'deep' ? 'deep' : 'quick';
        this._invocationsByPass[pass] = (this._invocationsByPass[pass] || 0) + 1;

        try {
          const result = await engine.analyze(fen, limits, options);
          resolve(result);
          onDone();
        } catch (err) {
          if (timeoutId) clearTimeout(timeoutId);
          
          if ((err as Error).message === 'Job cancelled') {
            console.debug?.('Engine job cancelled in pool');
            reject(err);
            onDone();
            return;
          }

          console.error('Engine error in pool:', err);

          this._totalCrashes++;
          const now = Date.now();
          if (now - this.lastCrashTime > 10000) {
            this.crashes = 1;
          } else {
            this.crashes++;
          }
          this.lastCrashTime = now;
          if (this.options.onEngineCrash) {
            this.options.onEngineCrash(err);
          }

          this.engines = this.engines.filter(e => e !== engine);
          await engine.dispose().catch(() => {});
          
          const retries = Number(options.retries || 0);
          const jobFailed = retries >= 1;
          
          if (jobFailed) {
            reject(new Error('Job failed after retries'));
          }
          
          if (this.crashes > 5) {
            if (!jobFailed) reject(new Error('Engine unavailable'));
            // clear queue
            for (const item of this.queue) {
              clearTimeout(item.timeoutId);
              item.reject(new Error('Engine unavailable'));
            }
            this.queue = [];
          } else {
            this._totalRestarts++;
            if (this.options.onEngineRestart) {
              this.options.onEngineRestart();
            }
            await this.spawnEngine().catch(() => {});
            
            if (!jobFailed) {
              const jobId = options.jobId || '';
              const newTimeoutId = setTimeout(() => {
                const idx = this.queue.findIndex(q => q.jobId === jobId);
                if (idx !== -1) {
                  this.queue.splice(idx, 1);
                  reject(new Error('ENGINE_TIMEOUT'));
                }
              }, this.jobTimeoutMs);
              const nextOptions = { ...options, retries: String(retries + 1) };
              this.queue.unshift({ fen, limits, options: nextOptions, resolve, reject, jobId, timeoutId: newTimeoutId });
            }
            this.processQueue();
          }
        }
      };
      
      executeAsync().catch(reject);
    });
  }

  private processQueue() {
    if (this.queue.length > 0 && this.availableEngines.length > 0) {
      const item = this.queue.shift()!;
      clearTimeout(item.timeoutId);
      const engine = this.availableEngines.pop()!;
      
      this.executeJob(engine, item.fen, item.limits, item.options || {})
        .then(item.resolve)
        .catch(item.reject);
    }
  }

  public async stop(): Promise<void> {
    for (const engine of this.engines) {
      await engine.stop();
    }
  }

  public async dispose(): Promise<void> {
    for (const engine of this.engines) {
      await engine.dispose();
    }
    this.engines = [];
    this.availableEngines = [];
    
    for (const item of this.queue) {
      clearTimeout(item.timeoutId);
      item.reject(new Error('Engine pool destroyed'));
    }
    this.queue = [];
  }

  public get busyCount(): number {
    return this.engines.length - this.availableEngines.length;
  }

  public get queueLength(): number {
    return this.queue.length;
  }

  public get totalEngines(): number {
    return this.engines.length;
  }

  public get availableCount(): number {
    return this.availableEngines.length;
  }

  public get totalCrashes(): number {
    return this._totalCrashes;
  }

  public get totalRestarts(): number {
    return this._totalRestarts;
  }

  public get totalInvocations(): number {
    return this._totalInvocations;
  }

  public get invocationsByPass(): { quick: number; deep: number } {
    return {
      quick: this._invocationsByPass.quick || 0,
      deep: this._invocationsByPass.deep || 0,
    };
  }

  public async isReady(): Promise<boolean> {
    return this.engines.length > 0 && this.engines.some(e => e.isAlive());
  }
}
