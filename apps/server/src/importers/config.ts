import { getServerConfig } from '../config';

export interface ImporterConfig {
  lichessBaseUrl: string;
  chesscomBaseUrl: string;
  explorerBaseUrl: string;
  lichessToken?: string;
  userAgent: string;
  maxGames: number;
  timeoutMs: number;
  maxBytes: number;
  cacheTtlMs: number;
}

export function getImporterConfig(): ImporterConfig {
  const cfg = getServerConfig();
  return {
    lichessBaseUrl: cfg.LICHESS_BASE_URL,
    chesscomBaseUrl: cfg.CHESSCOM_BASE_URL,
    explorerBaseUrl: cfg.EXPLORER_BASE_URL,
    lichessToken: cfg.LICHESS_TOKEN,
    userAgent: cfg.IMPORT_USER_AGENT,
    maxGames: cfg.IMPORT_MAX_GAMES,
    timeoutMs: cfg.IMPORT_TIMEOUT_MS,
    maxBytes: cfg.IMPORT_MAX_BYTES,
    cacheTtlMs: cfg.IMPORT_CACHE_TTL_MS,
  };
}
