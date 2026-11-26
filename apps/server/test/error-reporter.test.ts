import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ErrorReporter,
  ConsoleErrorReporter,
  NoopErrorReporter,
  setErrorReporter,
  getErrorReporter,
} from '../src/errorReporter';
import { buildApp } from '../src/app';

describe('Error Reporting Hook', () => {
  let originalReporter: ErrorReporter;

  beforeEach(() => {
    originalReporter = getErrorReporter();
  });

  afterEach(() => {
    setErrorReporter(originalReporter);
  });

  it('spies on ErrorReporter.captureException during internal server error', async () => {
    const spy = {
      captureException: vi.fn(),
    };
    setErrorReporter(spy);

    const failingPool: any = {
      init: async () => {},
      dispose: async () => {},
      isReady: async () => true,
      totalEngines: 1,
      availableCount: 1,
      analyze: async () => {
        throw new Error('Database/Hardware Catastrophic Failure');
      },
    };

    const app = await buildApp({ customPool: failingPool });
    try {
      const res = await app.inject({
        method: 'POST',
        url: '/api/analyze-position',
        payload: {
          fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
          depth: 10,
        },
      });

      expect(res.statusCode).toBe(500);

      // Verify ErrorReporter was called with the error and context
      expect(spy.captureException).toHaveBeenCalledTimes(1);
      const [capturedErr, context] = spy.captureException.mock.calls[0];
      expect(capturedErr).toBeInstanceOf(Error);
      expect(context).toHaveProperty('reqId');
      expect(context).toHaveProperty('route', '/api/analyze-position');
    } finally {
      await app.close();
    }
  });

  it('ConsoleErrorReporter outputs structured JSON with error and context', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const reporter = new ConsoleErrorReporter();
      const testError = new Error('Test unhandled failure');
      reporter.captureException(testError, { jobId: 'job-abc-123' });

      expect(consoleSpy).toHaveBeenCalledTimes(1);
      const loggedJson = JSON.parse(consoleSpy.mock.calls[0][0]);
      expect(loggedJson.level).toBe('error');
      expect(loggedJson.type).toBe('unhandled_exception');
      expect(loggedJson.message).toBe('Test unhandled failure');
      expect(loggedJson.context.jobId).toBe('job-abc-123');
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it('NoopErrorReporter silently succeeds without output or error', () => {
    const noop = new NoopErrorReporter();
    expect(() => noop.captureException(new Error('Silent failure'))).not.toThrow();
  });
});
