import { ChessEngine, AnalysisResult, AnalysisLimits } from '@chess/core';
import { NativeStockfishEngine } from './native';

export class EnginePool implements ChessEngine {
  private maxWorkers: number;
  private engines: NativeStockfishEngine[] = [];
  private availableEngines: NativeStockfishEngine[] = [];
  private queue: Array<{
    fen: string,
    limits: AnalysisLimits,
    options?: Record<string, string>,
    resolve: (info: AnalysisResult) => void,
    reject: (err: any) => void,
    jobId: string,
    timeoutId: ReturnType<typeof setTimeout>
  }> = [];
  
  private maxQueueSize = 100;
  private jobTimeoutMs = 300000;
  private crashes = 0;
  private lastCrashTime = 0;
  private nextJobId = 1;

  constructor(maxWorkers: number = 2) {
    this.maxWorkers = maxWorkers;
  }

  public async init(): Promise<void> {
    for (let i = 0; i < this.maxWorkers; i++) {
      await this.spawnEngine();
    }
  }

  private async spawnEngine(): Promise<void> {
    const engine = new NativeStockfishEngine();
    await engine.init();
    this.engines.push(engine);
    this.availableEngines.push(engine);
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
      if ((engine as any).currentJobId === jobId) {
        engine.stop().catch(() => {});
      }
    }
  }

  private async executeJob(engine: NativeStockfishEngine, fen: string, limits: AnalysisLimits, options: Record<string, string>): Promise<AnalysisResult> {
    return new Promise((resolve, reject) => {
      const executeAsync = async () => {
        let timeoutId: ReturnType<typeof setTimeout> | null = null;
        
        (engine as any).currentJobId = options?.jobId;
        const onDone = () => {
          (engine as any).currentJobId = undefined;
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

          const now = Date.now();
          if (now - this.lastCrashTime > 10000) {
            this.crashes = 1;
          } else {
            this.crashes++;
          }
          this.lastCrashTime = now;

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
}
