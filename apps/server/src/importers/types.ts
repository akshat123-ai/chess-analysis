export interface GameSummary {
  id: string;
  white: string;
  black: string;
  result: string;
  date: string;
  timeControl: string;
  sourceUrl: string;
  parseStatus: 'valid' | 'unsupported variant' | 'unparseable';
  errorCode?: string;
  errorMessage?: string;
  pgn: string;
}

export interface ListGamesQuery {
  username: string;
  max?: number;
  since?: number;
  until?: number;
  perfType?: string;
  year?: number;
  month?: number;
}

export interface GameSource {
  readonly name: string;
  listGames(query: ListGamesQuery): Promise<GameSummary[]>;
  getPgn(id: string): Promise<string>;
}

export interface ChesscomArchiveMonth {
  year: number;
  month: number;
  url: string;
}

export class ImportError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400,
    public retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ImportError';
  }
}
