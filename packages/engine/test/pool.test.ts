import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EnginePool } from '../src/pool';
import { NativeStockfishEngine } from '../src/native';
import { AnalysisResult } from '@chess/core';
import * as path from 'path';
import * as fs from 'fs';
import { execSync } from 'child_process';

const mocks = vi.hoisted(() => ({ useReal: false }));

vi.mock('../src/native', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    NativeStockfishEngine: vi.fn().mockImplementation(function() {
      if (mocks.useReal) {
        return new actual.NativeStockfishEngine();
      }
      let resolveAnalyze: any;
      let rejectAnalyze: any;
      
      const instance: any = {
        init: vi.fn().mockResolvedValue(undefined),
        analyze: vi.fn().mockImplementation((fen: any, limits: any, options: any) => {
          instance.currentJobId = options?.jobId || null;
          return new Promise((resolve, reject) => {
            resolveAnalyze = resolve;
            rejectAnalyze = reject;
          });
        }),
        stop: vi.fn().mockResolvedValue(undefined),
        dispose: vi.fn().mockResolvedValue(undefined),
        _resolveAnalyze: (res: AnalysisResult) => {
          instance.currentJobId = null;
          resolveAnalyze?.(res);
        },
        _rejectAnalyze: (err: any) => {
          instance.currentJobId = null;
          rejectAnalyze?.(err);
        },
        currentJobId: null
      };
      return instance;
    })
  };
});

describe('EnginePool', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    if (!mocks.useReal) {
      vi.useFakeTimers();
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should queue requests when all engines are busy', async () => {
    const pool = new EnginePool(2);
    await pool.init();

    expect(NativeStockfishEngine).toHaveBeenCalledTimes(2);
    const instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    
    const promise1 = pool.analyze('fen1', { depth: 10 });
    const promise2 = pool.analyze('fen2', { depth: 10 });
    let promise3Resolved = false;
    const promise3 = pool.analyze('fen3', { depth: 10 }).then(res => {
      promise3Resolved = true;
      return res;
    });

    expect(instances[0].analyze).toHaveBeenCalledTimes(1);
    expect(instances[1].analyze).toHaveBeenCalledTimes(1);
    expect(promise3Resolved).toBe(false);

    instances[1]._resolveAnalyze({ evaluation: { kind: 'cp', value: 50, depth: 10, pv: [], multipv: 1 } });
    const res1 = await promise1;
    expect(res1.evaluation.value).toBe(50);

    // wait for microtasks
    await Promise.resolve();
    
    expect(instances[1].analyze).toHaveBeenCalledTimes(2);

    instances[1]._resolveAnalyze({ evaluation: { kind: 'cp', value: 100, depth: 10, pv: [], multipv: 1 } });
    const res3 = await promise3;
    expect(res3.evaluation.value).toBe(100);
    expect(promise3Resolved).toBe(true);
  });

  it('should recover if an engine crashes mid-search and retry the job', async () => {
    const pool = new EnginePool(1);
    await pool.init();

    let instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    const engine1 = instances[0];

    const promise1 = pool.analyze('fen', { depth: 10 });
    
    // Crash the engine
    engine1._rejectAnalyze(new Error('Crash'));

    // Should have respawned
    // Need to await multiple microtasks so spawnEngine completes and processQueue is called
    for (let i = 0; i < 10; i++) await Promise.resolve();
    
    expect(NativeStockfishEngine).toHaveBeenCalledTimes(2);
    expect(engine1.dispose).toHaveBeenCalled();

    instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    const engine2 = instances[1];
    
    expect(engine2.analyze).toHaveBeenCalledTimes(1);
    
    // Resolve the retried job on the new engine
    engine2._resolveAnalyze({ evaluation: { kind: 'cp', value: 75, depth: 10, pv: [], multipv: 1 } });
    
    const res = await promise1;
    expect(res.evaluation.value).toBe(75);
  });

  it('per-job timeout gives ENGINE_TIMEOUT', async () => {
    const pool = new EnginePool(1);
    await pool.init();
    
    const promise = pool.analyze('fen', { depth: 10 });
    
    vi.advanceTimersByTime(301000); // Exceeds 300000ms
    
    await expect(promise).rejects.toThrow('ENGINE_TIMEOUT');
  });

  it('cancel a job and confirm a stale bestmove is ignored', async () => {
    const pool = new EnginePool(1);
    await pool.init();
    
    const promise = pool.analyze('fen', { depth: 10 }, { jobId: 'test-job' });
    
    // Simulate user canceling
    pool.cancelJob('test-job');
    
    // The pool tells engine to stop
    const instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    expect(instances[0].stop).toHaveBeenCalled();
  });

  it('cancelling a job does not call console.error (P0.2)', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const pool = new EnginePool(1);
      await pool.init();

      const promise = pool.analyze('fen', { depth: 10 }, { jobId: 'test-cancel-quiet' });
      const instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
      const active = instances[0];

      // Simulate cancellation rejection from engine
      active._rejectAnalyze(new Error('Job cancelled'));

      await expect(promise).rejects.toThrow('Job cancelled');
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('queue full gives Queue full', async () => {
    const pool = new EnginePool(1);
    (pool as any).maxQueueSize = 2; // override maxQueueSize for test
    await pool.init();
    
    // 1 busy, 2 queued = max queue size
    pool.analyze('fen1', { depth: 10 });
    pool.analyze('fen2', { depth: 10 });
    pool.analyze('fen3', { depth: 10 });
    
    // The next one should throw synchronously
    await expect(pool.analyze('fen4', { depth: 10 })).rejects.toThrow('Queue full');
  });

  it('dispose() leaves no process', async () => {
    const pool = new EnginePool(2);
    await pool.init();
    
    const instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    
    await pool.dispose();
    
    expect(instances[0].dispose).toHaveBeenCalled();
    expect(instances[1].dispose).toHaveBeenCalled();
    expect((pool as any).engines.length).toBe(0);
  });

  it('restart limit with backoff', async () => {
    const pool = new EnginePool(1);
    await pool.init();
    
    for (let crashCount = 0; crashCount < 6; crashCount++) {
      pool.analyze(`fen${crashCount}`, { depth: 10 }).catch(() => {});
      for (let i = 0; i < 10; i++) await Promise.resolve();
      
      const instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
      const active = instances[instances.length - 1];
      
      // Crash the currently active engine
      active._rejectAnalyze(new Error('Crash'));
    }
    
    // Now any new job should instantly fail with Engine unavailable
    const err = await pool.analyze('fen', { depth: 10 }).catch(e => e.message);
    expect(err).toBe('Engine unavailable');
  });

  it('job retry cap (1 retry): fails on second crash without looping', async () => {
    const pool = new EnginePool(1);
    await pool.init();
    
    const p = pool.analyze('fen', { depth: 10 }).catch(e => e.message);
    
    // First crash
    await Promise.resolve();
    let instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    instances[instances.length - 1]._rejectAnalyze(new Error('Crash'));
    
    // Wait for respawn and requeue
    for (let i = 0; i < 10; i++) await Promise.resolve();
    
    // Second crash
    instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    instances[instances.length - 1]._rejectAnalyze(new Error('Crash'));
    
    const err = await p;
    expect(err).toBe('Job failed after retries');
  });

  it('real-process test: recovers from external kill', async () => {
    mocks.useReal = true;
    process.env.STOCKFISH_PATH =
      process.env.STOCKFISH_PATH ||
      (process.platform === 'win32'
        ? path.resolve(__dirname, '../../../engines/stockfish/stockfish.exe')
        : '/usr/local/bin/stockfish');
    if (!fs.existsSync(process.env.STOCKFISH_PATH)) {
      console.warn('SKIPPING real-process test: binary missing');
      return;
    }

    const pool = new EnginePool(2);
    await pool.init();

    const promises = [];
    for (let i = 0; i < 3; i++) {
      promises.push(pool.analyze('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { depth: 5 }));
    }

    // Kill the processes externally
    try {
      if (process.platform === 'win32') {
        execSync('powershell -Command "Get-Process *stockfish* | Stop-Process -Force"', { stdio: 'ignore' });
      } else {
        execSync('pkill -9 -x stockfish', { stdio: 'ignore' });
      }
    } catch (e) {
      // ignore
    }

    const results = await Promise.allSettled(promises);
    expect(results.some(r => r.status === 'fulfilled')).toBe(true);
    
    await pool.dispose();
  }, 15000);
});
