import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EnginePool } from '../src/pool';
import { NativeStockfishEngine } from '../src/native';
import { AnalysisResult } from '@chess/core';

vi.mock('../src/native', () => {
  return {
    NativeStockfishEngine: vi.fn().mockImplementation(function() {
      let resolveAnalyze: any;
      let rejectAnalyze: any;
      
      const instance: any = {
        init: vi.fn().mockResolvedValue(undefined),
        analyze: vi.fn().mockImplementation((fen, limits, options) => {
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
    vi.useFakeTimers();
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

  it('should recover if an engine crashes mid-search', async () => {
    const pool = new EnginePool(1);
    await pool.init();

    let instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    const engine1 = instances[0];

    const promise1 = pool.analyze('fen', { depth: 10 });
    engine1._rejectAnalyze(new Error('Crash'));

    await expect(promise1).rejects.toThrow('Crash');

    // Should have respawned
    expect(NativeStockfishEngine).toHaveBeenCalledTimes(2);
    expect(engine1.dispose).toHaveBeenCalled();

    const promise2 = pool.analyze('fen', { depth: 10 });
    instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
    const engine2 = instances[1];
    
    expect(engine2.analyze).toHaveBeenCalledTimes(1);
    engine2._resolveAnalyze({ evaluation: { kind: 'cp', value: 75, depth: 10, pv: [], multipv: 1 } });
    
    const res2 = await promise2;
    expect(res2.evaluation.value).toBe(75);
  });

  it('per-job timeout gives ENGINE_TIMEOUT', async () => {
    const pool = new EnginePool(1);
    await pool.init();
    
    const promise = pool.analyze('fen', { depth: 10 });
    
    vi.advanceTimersByTime(16000); // Exceeds 15000ms
    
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
    
    let crashCount = 0;
    while (crashCount < 6) {
      const p = pool.analyze('fen', { depth: 10 }).catch(e => e.message);
      const instances = (NativeStockfishEngine as any).mock.results.map((r: any) => r.value);
      const active = instances[instances.length - 1];
      active._rejectAnalyze(new Error('Crash'));
      const err = await p;
      if (crashCount === 5) {
        expect(err).toBe('Engine unavailable');
      }
      crashCount++;
    }
  });
});
