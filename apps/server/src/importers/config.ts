export interface ImporterConfig {
  lichessBaseUrl: string;
  chesscomBaseUrl: string;
  lichessToken?: string;
  userAgent: string;
  maxGames: number;
  timeoutMs: number;
  maxBytes: number;
  cacheTtlMs: number;
}

export function getImporterConfig(): ImporterConfig {
  const maxGamesRaw = parseInt(process.env.IMPORT_MAX_GAMES || '50', 10);
  const maxGames = Math.min(200, Math.max(1, isNaN(maxGamesRaw) ? 50 : maxGamesRaw));

  const timeoutMsRaw = parseInt(process.env.IMPORT_TIMEOUT_MS || '10000', 10);
  const timeoutMs = Math.max(500, isNaN(timeoutMsRaw) ? 10000 : timeoutMsRaw);

  const maxBytesRaw = parseInt(process.env.IMPORT_MAX_BYTES || '5242880', 10);
  const maxBytes = Math.max(1024, isNaN(maxBytesRaw) ? 5242880 : maxBytesRaw);

  const cacheTtlMsRaw = parseInt(process.env.IMPORT_CACHE_TTL_MS || '600000', 10);
  const cacheTtlMs = Math.max(0, isNaN(cacheTtlMsRaw) ? 600000 : cacheTtlMsRaw);

  return {
    lichessBaseUrl: (process.env.LICHESS_BASE_URL || 'https://lichess.org').replace(/\/+$/, ''),
    chesscomBaseUrl: (process.env.CHESSCOM_BASE_URL || 'https://api.chess.com').replace(/\/+$/, ''),
    lichessToken: process.env.LICHESS_TOKEN || undefined,
    userAgent:
      process.env.IMPORT_USER_AGENT ||
      'ChessAnalysisApp/1.0 (contact: admin@chessanalysis.local)',
    maxGames,
    timeoutMs,
    maxBytes,
    cacheTtlMs,
  };
}
