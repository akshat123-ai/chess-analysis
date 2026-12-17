import { ImportError } from './types';
import { getImporterConfig } from './config';

export class SerialQueue {
  private tail: Promise<unknown> = Promise.resolve();

  enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.tail.then(task, task);
    this.tail = next.then(
      () => {},
      () => {}
    );
    return next;
  }
}

interface CacheEntry {
  data: string;
  contentType: string;
  expiresAt: number;
}

export interface FetchOptions {
  upstreamName: string;
  url: string;
  headers?: Record<string, string>;
  expectedContentType?: string;
  cacheKey?: string;
  isGameLookup?: boolean;
}

export class SafeFetcher {
  private static instance: SafeFetcher;
  private queues = new Map<string, SerialQueue>();
  private cache = new Map<string, CacheEntry>();
  private inFlight = new Map<string, Promise<{ text: string; contentType: string }>>();
  private maxCacheEntries = 500;

  static getInstance(): SafeFetcher {
    if (!SafeFetcher.instance) {
      SafeFetcher.instance = new SafeFetcher();
    }
    return SafeFetcher.instance;
  }

  // Clear cache and queues for testing
  reset(): void {
    this.cache.clear();
    this.inFlight.clear();
    this.queues.clear();
  }

  private getQueue(upstreamName: string): SerialQueue {
    let q = this.queues.get(upstreamName);
    if (!q) {
      q = new SerialQueue();
      this.queues.set(upstreamName, q);
    }
    return q;
  }

  async fetch(options: FetchOptions): Promise<{ text: string; contentType: string }> {
    const config = getImporterConfig();
    const cacheKey = options.cacheKey || options.url;

    // 1. Check in-memory cache
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { text: cached.data, contentType: cached.contentType };
    }

    // 2. In-flight request deduplication
    const existingInFlight = this.inFlight.get(cacheKey);
    if (existingInFlight) {
      return existingInFlight;
    }

    // 3. Serial queue per upstream
    const queue = this.getQueue(options.upstreamName);
    const fetchPromise = queue.enqueue(() => this.executeFetchWithRetries(options, config));

    this.inFlight.set(cacheKey, fetchPromise);

    try {
      const result = await fetchPromise;
      if (config.cacheTtlMs > 0) {
        if (this.cache.size >= this.maxCacheEntries) {
          const firstKey = this.cache.keys().next().value;
          if (firstKey) this.cache.delete(firstKey);
        }
        this.cache.set(cacheKey, {
          data: result.text,
          contentType: result.contentType,
          expiresAt: Date.now() + config.cacheTtlMs,
        });
      }
      return result;
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  private async executeFetchWithRetries(
    options: FetchOptions,
    config: ReturnType<typeof getImporterConfig>,
    retriesLeft = 2
  ): Promise<{ text: string; contentType: string }> {
    const targetUrl = new URL(options.url);
    const allowedHostname = targetUrl.hostname;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);

    const headers: Record<string, string> = {
      'User-Agent': config.userAgent,
      ...(options.headers || {}),
    };

    let response: Response;
    try {
      response = await fetch(options.url, {
        method: 'GET',
        headers,
        signal: controller.signal,
        redirect: 'manual', // Prevent silent redirects to different hosts
      });
    } catch (err: unknown) {
      clearTimeout(timer);
      const error = err as Error;
      if (error?.name === 'AbortError') {
        throw new ImportError('IMPORT_TIMEOUT', `Request timed out after ${config.timeoutMs}ms`, 504);
      }
      throw new ImportError('UPSTREAM_UNAVAILABLE', `Network error contacting ${options.upstreamName}: ${error?.message || String(err)}`, 502);
    }

    // Check manual redirect
    if ([301, 302, 307, 308].includes(response.status)) {
      clearTimeout(timer);
      const location = response.headers.get('location');
      if (!location) {
        throw new ImportError('UPSTREAM_UNAVAILABLE', 'Redirect without Location header', 502);
      }
      const redirectUrl = new URL(location, options.url);
      if (redirectUrl.hostname !== allowedHostname) {
        throw new ImportError('UPSTREAM_UNAVAILABLE', `Redirect to foreign host ${redirectUrl.hostname} rejected`, 502);
      }
      // Same host redirect: follow with decrement
      if (retriesLeft > 0) {
        return this.executeFetchWithRetries({ ...options, url: redirectUrl.toString() }, config, retriesLeft - 1);
      }
      throw new ImportError('UPSTREAM_UNAVAILABLE', 'Too many redirects', 502);
    }

    // Handle 429 Too Many Requests
    if (response.status === 429) {
      clearTimeout(timer);
      const retryHeader = response.headers.get('retry-after');
      let retryAfterSec = 60;
      if (retryHeader) {
        const parsed = parseInt(retryHeader, 10);
        if (!isNaN(parsed) && parsed > 0) {
          retryAfterSec = parsed;
        } else {
          const date = Date.parse(retryHeader);
          if (!isNaN(date)) {
            retryAfterSec = Math.max(1, Math.ceil((date - Date.now()) / 1000));
          }
        }
      }

      if (retriesLeft > 0) {
        // In testing, backoff might be short or simulated
        const waitMs = Math.min(retryAfterSec * 1000, 2000); // cap retry delay in server process
        await new Promise(r => setTimeout(r, waitMs));
        return this.executeFetchWithRetries(options, config, retriesLeft - 1);
      }

      throw new ImportError(
        'UPSTREAM_RATE_LIMITED',
        `Upstream ${options.upstreamName} rate limit exceeded. Retry after ${retryAfterSec} seconds.`,
        429,
        retryAfterSec
      );
    }

    // Handle 404 / 410
    if (response.status === 404 || response.status === 410) {
      clearTimeout(timer);
      const errCode = options.isGameLookup ? 'GAME_NOT_FOUND' : 'USER_NOT_FOUND';
      throw new ImportError(errCode, `${options.isGameLookup ? 'Game' : 'User'} not found on ${options.upstreamName}`, 404);
    }

    // Handle 401 / 403 — upstream rejected our credentials
    if (response.status === 401 || response.status === 403) {
      clearTimeout(timer);
      throw new ImportError(
        'UPSTREAM_AUTH_FAILED',
        `Upstream ${options.upstreamName} rejected credentials (HTTP ${response.status})`,
        502
      );
    }

    // Handle 5xx
    if (response.status >= 500) {
      clearTimeout(timer);
      throw new ImportError('UPSTREAM_UNAVAILABLE', `Upstream ${options.upstreamName} returned status ${response.status}`, 502);
    }

    // Non-200 statuses
    if (!response.ok) {
      clearTimeout(timer);
      throw new ImportError('UPSTREAM_BAD_RESPONSE', `Upstream returned unexpected status ${response.status}`, 502);
    }

    const contentType = response.headers.get('content-type') || '';
    if (options.expectedContentType && !contentType.toLowerCase().includes(options.expectedContentType.toLowerCase())) {
      clearTimeout(timer);
      throw new ImportError('UPSTREAM_BAD_RESPONSE', `Expected content-type ${options.expectedContentType}, received ${contentType}`, 502);
    }

    // Stream and enforce max bytes cap
    let accumulatedText = '';
    let totalBytes = 0;

    try {
      if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            totalBytes += value.byteLength;
            if (totalBytes > config.maxBytes) {
              await reader.cancel();
              clearTimeout(timer);
              throw new ImportError(
                'IMPORT_TOO_LARGE',
                `Response exceeded maximum allowed size of ${config.maxBytes} bytes`,
                413
              );
            }
            accumulatedText += decoder.decode(value, { stream: true });
          }
        }
        accumulatedText += decoder.decode(); // flush
      } else {
        accumulatedText = await response.text();
        if (Buffer.byteLength(accumulatedText) > config.maxBytes) {
          clearTimeout(timer);
          throw new ImportError(
            'IMPORT_TOO_LARGE',
            `Response exceeded maximum allowed size of ${config.maxBytes} bytes`,
            413
          );
        }
      }
    } catch (err: unknown) {
      clearTimeout(timer);
      if (err instanceof ImportError) throw err;
      const error = err as Error;
      if (error?.name === 'AbortError') {
        throw new ImportError('IMPORT_TIMEOUT', `Request timed out after ${config.timeoutMs}ms`, 504);
      }
      throw new ImportError('UPSTREAM_BAD_RESPONSE', `Failed reading upstream response: ${error?.message || String(err)}`, 502);
    } finally {
      clearTimeout(timer);
    }

    if (!accumulatedText.trim() && options.isGameLookup) {
      throw new ImportError('UPSTREAM_BAD_RESPONSE', `Upstream returned empty body`, 502);
    }

    return { text: accumulatedText, contentType };
  }
}
