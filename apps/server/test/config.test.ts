import { describe, it, expect, beforeEach } from 'vitest';
import { validateConfig, resetServerConfig, ConfigValidationError } from '../src/config';

describe('Central Config Validation (Zod)', () => {
  beforeEach(() => {
    resetServerConfig();
  });

  it('validates default config when no env vars are set', () => {
    const config = validateConfig({});
    expect(config.PORT).toBe(3001);
    expect(config.HOST).toBe('0.0.0.0');
    expect(config.CORS_ORIGINS).toBe('http://localhost:3000');
    expect(config.LOG_LEVEL).toBe('info');
    expect(config.ENGINE_POOL_SIZE).toBe(2);
    expect(config.STOCKFISH_THREADS).toBe(1);
    expect(config.STOCKFISH_HASH).toBe(16);
    expect(config.STOCKFISH_NUMA_POLICY).toBe('none');
    expect(config.DEEP_ANALYSIS_DEPTH).toBe(18);
    expect(config.MAX_DEPTH_CAP).toBe(30);
    expect(config.MAX_BODY_LIMIT).toBe(5242880);
    expect(config.JOB_TTL_MS).toBe(300000);
    expect(config.CACHE_SIZE).toBe(1000);
    expect(config.RATE_LIMIT_GLOBAL_MAX).toBe(1000);
    expect(config.RATE_LIMIT_WINDOW_MS).toBe(60000);
    expect(config.SSE_HEARTBEAT_MS).toBe(15000);
    expect(config.SSE_MAX_CONCURRENT_PER_IP).toBe(5);
    expect(config.IMPORT_MAX_GAMES).toBe(50);
    expect(config.IMPORT_TIMEOUT_MS).toBe(10000);
    expect(config.IMPORT_MAX_BYTES).toBe(5242880);
    expect(config.IMPORT_CACHE_TTL_MS).toBe(600000);
    expect(config.LICHESS_BASE_URL).toBe('https://lichess.org');
    expect(config.CHESSCOM_BASE_URL).toBe('https://api.chess.com');
    expect(config.LICHESS_TOKEN).toBeUndefined();
    expect(config.METRICS_TOKEN).toBeUndefined();
    expect(config.SHUTDOWN_TIMEOUT_MS).toBe(5000);
    expect(config.NODE_ENV).toBe('development');
    expect(config.effectiveStockfishThreads).toBeGreaterThanOrEqual(1);
  });

  it('validates custom valid configuration', () => {
    const config = validateConfig({
      PORT: '8080',
      HOST: '127.0.0.1',
      CORS_ORIGINS: 'https://chess.mycompany.org',
      LOG_LEVEL: 'debug',
      STOCKFISH_PATH: '/custom/bin/stockfish',
      ENGINE_POOL_SIZE: '4',
      STOCKFISH_THREADS: '2',
      STOCKFISH_HASH: '128',
      STOCKFISH_NUMA_POLICY: 'none',
      DEEP_ANALYSIS_DEPTH: '20',
      MAX_DEPTH_CAP: '35',
      MAX_BODY_LIMIT: '10485760',
      JOB_TTL_MS: '600000',
      CACHE_SIZE: '2000',
      RATE_LIMIT_GLOBAL_MAX: '500',
      RATE_LIMIT_WINDOW_MS: '30000',
      SSE_HEARTBEAT_MS: '10000',
      SSE_MAX_CONCURRENT_PER_IP: '10',
      IMPORT_MAX_GAMES: '100',
      IMPORT_TIMEOUT_MS: '15000',
      IMPORT_MAX_BYTES: '10485760',
      IMPORT_CACHE_TTL_MS: '300000',
      IMPORT_USER_AGENT: 'CustomApp/2.0',
      LICHESS_BASE_URL: 'https://custom-lichess.org/',
      CHESSCOM_BASE_URL: 'https://custom-chesscom.org/',
      LICHESS_TOKEN: 'lip_validToken123',
      METRICS_TOKEN: 'secret-bearer-metrics-token',
      TRUST_PROXY: '127.0.0.1',
      SHUTDOWN_TIMEOUT_MS: '10000',
      NODE_ENV: 'production',
    });

    expect(config.PORT).toBe(8080);
    expect(config.HOST).toBe('127.0.0.1');
    expect(config.LOG_LEVEL).toBe('debug');
    expect(config.ENGINE_POOL_SIZE).toBe(4);
    expect(config.STOCKFISH_THREADS).toBe(2);
    expect(config.STOCKFISH_HASH).toBe(128);
    expect(config.LICHESS_BASE_URL).toBe('https://custom-lichess.org');
    expect(config.CHESSCOM_BASE_URL).toBe('https://custom-chesscom.org');
    expect(config.LICHESS_TOKEN).toBe('lip_validToken123');
    expect(config.METRICS_TOKEN).toBe('secret-bearer-metrics-token');
    expect(config.NODE_ENV).toBe('production');
  });

  describe('Invalid environment variables validation', () => {
    it('fails fast on invalid PORT (out of range)', () => {
      expect(() => validateConfig({ PORT: '70000' })).toThrowError(ConfigValidationError);
      expect(() => validateConfig({ PORT: '0' })).toThrowError(ConfigValidationError);
      expect(() => validateConfig({ PORT: 'not-a-number' })).toThrowError(ConfigValidationError);
    });

    it('fails fast on invalid LOG_LEVEL', () => {
      expect(() => validateConfig({ LOG_LEVEL: 'verbose' as any })).toThrowError(/LOG_LEVEL/);
    });

    it('fails fast on invalid ENGINE_POOL_SIZE', () => {
      expect(() => validateConfig({ ENGINE_POOL_SIZE: '0' })).toThrowError(/ENGINE_POOL_SIZE/);
      expect(() => validateConfig({ ENGINE_POOL_SIZE: '35' })).toThrowError(/ENGINE_POOL_SIZE/);
    });

    it('fails fast on invalid STOCKFISH_THREADS', () => {
      expect(() => validateConfig({ STOCKFISH_THREADS: '0' })).toThrowError(/STOCKFISH_THREADS/);
      expect(() => validateConfig({ STOCKFISH_THREADS: '100' })).toThrowError(/STOCKFISH_THREADS/);
    });

    it('fails fast on invalid STOCKFISH_HASH', () => {
      expect(() => validateConfig({ STOCKFISH_HASH: '0' })).toThrowError(/STOCKFISH_HASH/);
      expect(() => validateConfig({ STOCKFISH_HASH: '20000' })).toThrowError(/STOCKFISH_HASH/);
    });

    it('fails fast on invalid DEEP_ANALYSIS_DEPTH', () => {
      expect(() => validateConfig({ DEEP_ANALYSIS_DEPTH: '5' })).toThrowError(/DEEP_ANALYSIS_DEPTH/);
      expect(() => validateConfig({ DEEP_ANALYSIS_DEPTH: '35' })).toThrowError(/DEEP_ANALYSIS_DEPTH/);
    });

    it('fails fast on invalid MAX_DEPTH_CAP', () => {
      expect(() => validateConfig({ MAX_DEPTH_CAP: '8' })).toThrowError(/MAX_DEPTH_CAP/);
      expect(() => validateConfig({ MAX_DEPTH_CAP: '60' })).toThrowError(/MAX_DEPTH_CAP/);
    });

    it('fails fast on invalid MAX_BODY_LIMIT', () => {
      expect(() => validateConfig({ MAX_BODY_LIMIT: '500' })).toThrowError(/MAX_BODY_LIMIT/);
    });

    it('fails fast on invalid JOB_TTL_MS', () => {
      expect(() => validateConfig({ JOB_TTL_MS: '500' })).toThrowError(/JOB_TTL_MS/);
    });

    it('fails fast on invalid CACHE_SIZE', () => {
      expect(() => validateConfig({ CACHE_SIZE: '5' })).toThrowError(/CACHE_SIZE/);
    });

    it('fails fast on invalid RATE_LIMIT_GLOBAL_MAX', () => {
      expect(() => validateConfig({ RATE_LIMIT_GLOBAL_MAX: '0' })).toThrowError(/RATE_LIMIT_GLOBAL_MAX/);
    });

    it('fails fast on invalid RATE_LIMIT_WINDOW_MS', () => {
      expect(() => validateConfig({ RATE_LIMIT_WINDOW_MS: '500' })).toThrowError(/RATE_LIMIT_WINDOW_MS/);
    });

    it('fails fast on invalid SSE_HEARTBEAT_MS', () => {
      expect(() => validateConfig({ SSE_HEARTBEAT_MS: '500' })).toThrowError(/SSE_HEARTBEAT_MS/);
    });

    it('fails fast on invalid SSE_MAX_CONCURRENT_PER_IP', () => {
      expect(() => validateConfig({ SSE_MAX_CONCURRENT_PER_IP: '0' })).toThrowError(/SSE_MAX_CONCURRENT_PER_IP/);
      expect(() => validateConfig({ SSE_MAX_CONCURRENT_PER_IP: '200' })).toThrowError(/SSE_MAX_CONCURRENT_PER_IP/);
    });

    it('fails fast on invalid IMPORT_MAX_GAMES', () => {
      expect(() => validateConfig({ IMPORT_MAX_GAMES: '0' })).toThrowError(/IMPORT_MAX_GAMES/);
      expect(() => validateConfig({ IMPORT_MAX_GAMES: '500' })).toThrowError(/IMPORT_MAX_GAMES/);
    });

    it('fails fast on invalid IMPORT_TIMEOUT_MS', () => {
      expect(() => validateConfig({ IMPORT_TIMEOUT_MS: '100' })).toThrowError(/IMPORT_TIMEOUT_MS/);
    });

    it('fails fast on invalid URLs (LICHESS_BASE_URL, CHESSCOM_BASE_URL)', () => {
      expect(() => validateConfig({ LICHESS_BASE_URL: 'not-a-url' })).toThrowError(/LICHESS_BASE_URL/);
      expect(() => validateConfig({ CHESSCOM_BASE_URL: 'ftp://bad' })).toThrowError(/CHESSCOM_BASE_URL/);
    });

    it('fails fast on invalid SHUTDOWN_TIMEOUT_MS', () => {
      expect(() => validateConfig({ SHUTDOWN_TIMEOUT_MS: '50' })).toThrowError(/SHUTDOWN_TIMEOUT_MS/);
      expect(() => validateConfig({ SHUTDOWN_TIMEOUT_MS: '50000' })).toThrowError(/SHUTDOWN_TIMEOUT_MS/);
    });

    it('fails fast on invalid NODE_ENV', () => {
      expect(() => validateConfig({ NODE_ENV: 'staging' as any })).toThrowError(/NODE_ENV/);
    });
  });

  describe('Secrets not echoed in error messages', () => {
    it('never prints secret values in error messages when validation fails', () => {
      const SECRET_TOKEN = 'lip_superSecretLichessToken987654321';
      const METRICS_SECRET = 'bearer_superSecretMetricsToken999';

      try {
        validateConfig({
          PORT: 'invalid-port',
          LOG_LEVEL: 'invalid-level' as any,
          LICHESS_TOKEN: '', // Invalid: empty string
          METRICS_TOKEN: '', // Invalid: empty string
        });
        expect.unreachable('Should have thrown ConfigValidationError');
      } catch (err: any) {
        expect(err).toBeInstanceOf(ConfigValidationError);
        const errMsg = err.message;
        
        // Assert field names are reported
        expect(errMsg).toContain('PORT');
        expect(errMsg).toContain('LOG_LEVEL');
        expect(errMsg).toContain('LICHESS_TOKEN');
        expect(errMsg).toContain('METRICS_TOKEN');

        // Assert secret values are NEVER echoed into the error message
        expect(errMsg).not.toContain(SECRET_TOKEN);
        expect(errMsg).not.toContain(METRICS_SECRET);
        expect(errMsg).toContain('(value redacted)');
      }
    });

    it('never prints secret values when other variables fail and valid secrets are present in env', () => {
      const SECRET_TOKEN = 'lip_superSecretLichessToken987654321';
      const METRICS_SECRET = 'bearer_superSecretMetricsToken999';

      try {
        validateConfig({
          PORT: 'invalid-port',
          LICHESS_TOKEN: SECRET_TOKEN,
          METRICS_TOKEN: METRICS_SECRET,
        });
        expect.unreachable('Should have thrown ConfigValidationError');
      } catch (err: any) {
        expect(err).toBeInstanceOf(ConfigValidationError);
        const errMsg = err.message;

        expect(errMsg).toContain('PORT');
        // Secret values are not in error message
        expect(errMsg).not.toContain(SECRET_TOKEN);
        expect(errMsg).not.toContain(METRICS_SECRET);
      }
    });
  });
});
