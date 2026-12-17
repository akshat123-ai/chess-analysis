import { z } from 'zod';
import path from 'path';
import os from 'os';

export const SECRET_ENV_VARS = ['LICHESS_TOKEN', 'METRICS_TOKEN'] as const;

const rawConfigSchema = z.object({
  PORT: z.coerce.number().int().min(1, 'Must be >= 1').max(65535, 'Must be <= 65535').default(3001),
  HOST: z.string().default('0.0.0.0'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'], {
    errorMap: () => ({ message: 'Must be one of fatal, error, warn, info, debug, trace, silent' }),
  }).default('info'),
  STOCKFISH_PATH: z.string().default(() => {
    return process.platform === 'win32'
      ? path.resolve(__dirname, '../../../engines/stockfish/stockfish.exe')
      : '/usr/local/bin/stockfish';
  }),
  ENGINE_POOL_SIZE: z.coerce.number().int().min(1, 'Must be >= 1').max(32, 'Must be <= 32').default(2),
  STOCKFISH_THREADS: z.coerce.number().int().min(1, 'Must be >= 1').max(64, 'Must be <= 64').default(1),
  STOCKFISH_HASH: z.coerce.number().int().min(1, 'Must be >= 1').max(16384, 'Must be <= 16384').default(16),
  STOCKFISH_NUMA_POLICY: z.string().default('none'),
  DEEP_ANALYSIS_DEPTH: z.coerce.number().int().min(10, 'Must be >= 10').max(30, 'Must be <= 30').default(18),
  MAX_DEPTH_CAP: z.coerce.number().int().min(10, 'Must be >= 10').max(50, 'Must be <= 50').default(30),
  MAX_BODY_LIMIT: z.coerce.number().int().min(1024, 'Must be >= 1024').max(52428800, 'Must be <= 52428800').default(5242880),
  JOB_TTL_MS: z.coerce.number().int().min(1000, 'Must be >= 1000').max(3600000, 'Must be <= 3600000').default(300000),
  CACHE_SIZE: z.coerce.number().int().min(10, 'Must be >= 10').max(50000, 'Must be <= 50000').default(1000),
  CACHE_DIR: z.string().default('.cache'),
  RATE_LIMIT_GLOBAL_MAX: z.coerce.number().int().min(1, 'Must be >= 1').max(100000, 'Must be <= 100000').default(1000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000, 'Must be >= 1000').max(3600000, 'Must be <= 3600000').default(60000),
  SSE_HEARTBEAT_MS: z.coerce.number().int().min(1000, 'Must be >= 1000').max(60000, 'Must be <= 60000').default(15000),
  SSE_MAX_CONCURRENT_PER_IP: z.coerce.number().int().min(1, 'Must be >= 1').max(100, 'Must be <= 100').default(5),
  IMPORT_MAX_GAMES: z.coerce.number().int().min(1, 'Must be >= 1').max(200, 'Must be <= 200').default(50),
  IMPORT_TIMEOUT_MS: z.coerce.number().int().min(500, 'Must be >= 500').max(60000, 'Must be <= 60000').default(10000),
  IMPORT_MAX_BYTES: z.coerce.number().int().min(1024, 'Must be >= 1024').max(52428800, 'Must be <= 52428800').default(5242880),
  IMPORT_CACHE_TTL_MS: z.coerce.number().int().min(0, 'Must be >= 0').max(3600000, 'Must be <= 3600000').default(600000),
  IMPORT_USER_AGENT: z.string().default('ChessAnalysisApp/1.0 (contact: admin@chessanalysis.local)'),
  LICHESS_BASE_URL: z.string().url('Must be a valid URL').refine(u => u.startsWith('http://') || u.startsWith('https://'), 'Must use http or https protocol').default('https://lichess.org'),
  CHESSCOM_BASE_URL: z.string().url('Must be a valid URL').refine(u => u.startsWith('http://') || u.startsWith('https://'), 'Must use http or https protocol').default('https://api.chess.com'),
  EXPLORER_BASE_URL: z.string().url('Must be a valid URL').refine(u => u.startsWith('http://') || u.startsWith('https://'), 'Must use http or https protocol').default('https://explorer.lichess.ovh'),
  LICHESS_TOKEN: z.string().min(1, 'Must not be empty if provided').optional(),
  METRICS_TOKEN: z.string().min(1, 'Must not be empty if provided').optional(),
  TRUST_PROXY: z.preprocess((val) => {
    if (val === 'true' || val === true) return true;
    if (val === 'false' || val === false) return false;
    return val;
  }, z.union([z.boolean(), z.string()])).default(true),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(100, 'Must be >= 100').max(30000, 'Must be <= 30000').default(5000),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000, 'Must be >= 1000').max(300000, 'Must be <= 300000').default(15000),
  HEADERS_TIMEOUT_MS: z.coerce.number().int().min(1000, 'Must be >= 1000').max(300000, 'Must be <= 300000').default(16000),
  CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(1000, 'Must be >= 1000').max(300000, 'Must be <= 300000').default(15000),
  KEEP_ALIVE_TIMEOUT_MS: z.coerce.number().int().min(1000, 'Must be >= 1000').max(300000, 'Must be <= 300000').default(10000),
  MAX_CONNECTIONS: z.coerce.number().int().min(1, 'Must be >= 1').max(50000, 'Must be <= 50000').optional(),
  ENABLE_TEST_ROUTES: z.preprocess((val) => val === '1' || val === true || val === 'true', z.boolean()).default(false),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

export type ServerConfig = z.infer<typeof rawConfigSchema> & {
  effectiveStockfishThreads: number;
};

export class ConfigValidationError extends Error {
  public readonly issues: Array<{ field: string; message: string }>;

  constructor(issues: Array<{ field: string; message: string }>) {
    const formatted = issues.map(i => `  - ${i.field}: ${i.message}`).join('\n');
    super(`Invalid environment configuration:\n${formatted}`);
    this.name = 'ConfigValidationError';
    this.issues = issues;
  }
}

let cachedConfig: ServerConfig | null = null;

export function validateConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const result = rawConfigSchema.safeParse(env);

  if (!result.success) {
    const secretSet = new Set<string>(SECRET_ENV_VARS);
    const issues = result.error.issues.map(issue => {
      const field = issue.path.join('.') || 'CONFIG';
      let message = issue.message;

      // Ensure secret values are NEVER echoed into error messages
      if (secretSet.has(field)) {
        message = `${message} (value redacted)`;
      } else {
        // Redact any occurrences of secret variable values that might leak in custom messages
        for (const secretVar of SECRET_ENV_VARS) {
          const secretVal = env[secretVar];
          if (secretVal && secretVal.length > 0 && message.includes(secretVal)) {
            message = message.split(secretVal).join('[REDACTED]');
          }
        }
      }

      return { field, message };
    });

    throw new ConfigValidationError(issues);
  }

  // Post-validation calculations (e.g. CPU core capping)
  const availableCpu = os.availableParallelism ? os.availableParallelism() : os.cpus().length;
  const effectiveStockfishThreads = Math.max(1, Math.min(result.data.STOCKFISH_THREADS, availableCpu));

  const finalConfig: ServerConfig = {
    ...result.data,
    LICHESS_BASE_URL: result.data.LICHESS_BASE_URL.replace(/\/+$/, ''),
    CHESSCOM_BASE_URL: result.data.CHESSCOM_BASE_URL.replace(/\/+$/, ''),
    EXPLORER_BASE_URL: result.data.EXPLORER_BASE_URL.replace(/\/+$/, ''),
    effectiveStockfishThreads,
  };

  return finalConfig;
}

export function getServerConfig(): ServerConfig {
  if (process.env.VITEST === 'true' || process.env.NODE_ENV === 'test') {
    return validateConfig(process.env);
  }
  if (!cachedConfig) {
    cachedConfig = validateConfig(process.env);
  }
  return cachedConfig;
}

export function resetServerConfig(): void {
  cachedConfig = null;
}
