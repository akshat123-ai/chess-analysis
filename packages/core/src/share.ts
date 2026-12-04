import type { GameClassificationSummary } from './classification/types';
import type { Arrow, SquareHighlight } from './game-analysis-store';

export interface SharePayload {
  v: 1;
  pgn: string;
  ply: number;
  ann?: Record<string, { arrows: Arrow[]; highlights: SquareHighlight[] }>;
  summary?: GameClassificationSummary;
}

/**
 * Compress a share payload to an encoded URI component using lz-string.
 * Lazy-loaded at call site to keep main bundle small.
 */
export async function buildSharePayload(payload: SharePayload): Promise<string> {
  const { compressToEncodedURIComponent } = await import('lz-string');
  return compressToEncodedURIComponent(JSON.stringify(payload));
}

/**
 * Parse and validate a share URL hash fragment.
 * Returns null for any malformed input — never throws.
 */
export async function parseSharePayload(hash: string): Promise<SharePayload | null> {
  if (!hash.startsWith('#s=')) return null;
  const compressed = hash.slice(3);
  if (!compressed) return null;

  let decompress: (s: string) => string;
  try {
    const mod = await import('lz-string');
    decompress = mod.decompressFromEncodedURIComponent;
  } catch (e) {
    // Only suppress decompression failures, not module load failures (WR-05)
    if (e instanceof Error && e.name === 'ChunkLoadError') throw e;
    return null;
  }

  const json = decompress(compressed);
  if (!json) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    'v' in parsed &&
    (parsed as Record<string, unknown>).v === 1 &&
    typeof (parsed as Record<string, unknown>).pgn === 'string' &&
    typeof (parsed as Record<string, unknown>).ply === 'number'
  ) {
    return parsed as SharePayload;
  }

  return null;
}

/**
 * Build a share URL with graceful degradation.
 * Tries full payload first, then strips optional fields until under maxUrlLength.
 */
export async function buildShareUrlWithDegradation(
  basePayload: Omit<SharePayload, 'v'>,
  maxUrlLength = 2000
): Promise<{ url: string; degraded: boolean; tooLong: boolean }> {
  const prefix = typeof window !== 'undefined'
    ? window.location.origin + window.location.pathname
    : '';

  // Stage 1: full payload
  const stage1: SharePayload = { v: 1, ...basePayload };

  // Stage 2: strip summary
  const stage2: SharePayload = { v: 1, ...basePayload, summary: undefined };

  // Stage 3: strip summary and ann
  const stage3: SharePayload = { v: 1, ...basePayload, summary: undefined, ann: undefined };

  // Stage 4: only pgn + ply
  const stage4: SharePayload = { v: 1, pgn: basePayload.pgn, ply: basePayload.ply };

  const stages: SharePayload[] = [stage1, stage2, stage3, stage4];

  for (let i = 0; i < stages.length; i++) {
    const compressed = await buildSharePayload(stages[i]);
    const url = prefix + '#s=' + compressed;
    if (url.length <= maxUrlLength) {
      return { url, degraded: i > 0, tooLong: false };
    }
  }

  return { url: '', degraded: true, tooLong: true };
}