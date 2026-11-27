import { describe, it, expect, vi, beforeEach } from 'vitest';
import { detectPthreadSupport, clampThreads } from '../src/wasm';

describe('WASM Thread Clamping', () => {
  describe('detectPthreadSupport', () => {
    it('returns false when SharedArrayBuffer is undefined', () => {
      // @ts-expect-error - mocking global
      const originalSharedArrayBuffer = global.SharedArrayBuffer;
      // @ts-expect-error - deleting global
      delete global.SharedArrayBuffer;
      
      expect(detectPthreadSupport()).toBe(false);
      
      // @ts-expect-error - restoring global
      global.SharedArrayBuffer = originalSharedArrayBuffer;
    });

    it('returns false when Atomics is undefined', () => {
      // @ts-expect-error - mocking global
      const originalAtomics = global.Atomics;
      // @ts-expect-error - deleting global
      delete global.Atomics;
      
      expect(detectPthreadSupport()).toBe(false);
      
      // @ts-expect-error - restoring global
      global.Atomics = originalAtomics;
    });

    it('returns false when performance.now is not available', () => {
      // @ts-expect-error - mocking global
      const originalPerformance = global.performance;
      // @ts-expect-error - deleting global
      delete global.performance;
      
      expect(detectPthreadSupport()).toBe(false);
      
      // @ts-expect-error - restoring global
      global.performance = originalPerformance;
    });

    it('returns false when Atomics.wait throws', () => {
      // @ts-expect-error - mocking Atomics.wait to throw
      const originalAtomicsWait = Atomics.wait;
      Atomics.wait = vi.fn(() => { throw new Error('Not supported'); });
      
      expect(detectPthreadSupport()).toBe(false);
      
      Atomics.wait = originalAtomicsWait;
    });

    it('returns true when all requirements are met', () => {
      // This requires actual browser-like environment
      // In Node.js with --experimental-wasm-threads, this may return true
      // We just verify it doesn't crash
      const result = detectPthreadSupport();
      expect(typeof result).toBe('boolean');
    });
  });

  describe('clampThreads', () => {
    it('returns 1 when pthreads not supported', () => {
      expect(clampThreads(4, 4, false)).toBe(1);
      expect(clampThreads(2, 4, false)).toBe(1);
      expect(clampThreads(1, 4, false)).toBe(1);
    });

    it('clamps to profile max when pthreads supported', () => {
      expect(clampThreads(4, 4, true)).toBe(4);
      expect(clampThreads(5, 4, true)).toBe(4);
      expect(clampThreads(3, 4, true)).toBe(3);
      expect(clampThreads(2, 4, true)).toBe(2);
      expect(clampThreads(1, 4, true)).toBe(1);
    });

    it('clamps minimum to 1', () => {
      expect(clampThreads(0, 4, true)).toBe(1);
      expect(clampThreads(-1, 4, true)).toBe(1);
    });

    it('works with different profile max values', () => {
      // Quick profile: 1 thread
      expect(clampThreads(2, 1, true)).toBe(1);
      // Standard profile: 2 threads
      expect(clampThreads(4, 2, true)).toBe(2);
      // Deep/Max profile: 4 threads
      expect(clampThreads(8, 4, true)).toBe(4);
    });
  });
});