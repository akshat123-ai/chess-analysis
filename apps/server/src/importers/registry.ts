import { GameSource } from './types';
import { LichessSource } from './lichess';
import { ChesscomSource } from './chesscom';
import { resetServerConfig } from '../config';

export class ImporterRegistry {
  private sources = new Map<string, GameSource>();

  register(source: GameSource): void {
    this.sources.set(source.name.toLowerCase(), source);
  }

  get(name: string): GameSource | undefined {
    return this.sources.get(name.toLowerCase());
  }

  getAll(): GameSource[] {
    return Array.from(this.sources.values());
  }
}

let defaultRegistry: ImporterRegistry | null = null;

export function getDefaultRegistry(): ImporterRegistry {
  if (!defaultRegistry) {
    defaultRegistry = new ImporterRegistry();
    defaultRegistry.register(new LichessSource());
    defaultRegistry.register(new ChesscomSource());
  }
  return defaultRegistry;
}

export function resetDefaultRegistry(): void {
  defaultRegistry = null;
  resetServerConfig();
}
