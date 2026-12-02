/**
 * Shared test server lifecycle helper for E2E specs that need a local Fastify server.
 *
 * Provides EADDRINUSE retry logic and proper connection cleanup so specs do not
 * hang on Windows (keep-alive sockets) or fail when a previous worker's port
 * has not been released yet.
 */
import { buildApp, disposePool } from '../../server/src/app';

/** The real Fastify instance type produced by buildApp (no extra deps needed). */
export type TestFastifyInstance = Awaited<ReturnType<typeof buildApp>>;

export interface TestServerOptions {
  /** Port to bind to (default: 3001) */
  port?: number;
  /** Host to bind to (default: '0.0.0.0') */
  host?: string;
  /** Maximum time to retry on EADDRINUSE (default: 10000ms) */
  maxRetryMs?: number;
  /** Base delay between retries (default: 200ms) */
  baseRetryDelayMs?: number;
  /** Environment variables to set before building the app (left set while the server runs) */
  env?: Record<string, string>;
}

/**
 * Starts a test Fastify server with EADDRINUSE retry logic.
 *
 * @returns The started Fastify instance
 * @throws If the server cannot start within maxRetryMs
 */
export async function startTestServer(options: TestServerOptions = {}): Promise<TestFastifyInstance> {
  const {
    port = 3001,
    host = '0.0.0.0',
    maxRetryMs = 10000,
    baseRetryDelayMs = 200,
    env = {},
  } = options;

  // Apply environment variables before building the app. They are intentionally
  // left set while the server runs (config may be read lazily); callers restore
  // anything they need to in afterAll.
  for (const [key, value] of Object.entries(env)) {
    process.env[key] = value;
  }

  const startTime = Date.now();
  let attempt = 0;
  let lastError: unknown = null;

  // The first attempt always runs; retries continue only within maxRetryMs.
  while (attempt === 0 || Date.now() - startTime < maxRetryMs) {
    let candidate: TestFastifyInstance | null = null;
    try {
      candidate = await buildApp();
      await candidate.listen({ port, host });
      return candidate;
    } catch (e) {
      // Clean up the half-built server instance before retrying
      if (candidate) {
        try {
          await candidate.close();
        } catch {
          // Ignore cleanup errors
        }
      }

      if ((e as NodeJS.ErrnoException)?.code === 'EADDRINUSE') {
        lastError = e;
        // Exponential backoff with jitter
        const delay = baseRetryDelayMs * Math.pow(2, attempt) + Math.random() * 50;
        await new Promise((resolve) => setTimeout(resolve, delay));
        attempt++;
        continue;
      }

      // Non-EADDRINUSE error - rethrow immediately
      throw e;
    }
  }

  throw new Error(
    `Port ${port} is already in use (EADDRINUSE) after ${maxRetryMs}ms of retries. ` +
      `Ensure no existing server instance is running before launching E2E tests.`,
    { cause: lastError }
  );
}

/**
 * Stops a test Fastify server with proper connection cleanup.
 *
 * Calls closeAllConnections() if available (Node 18.2+), then close(),
 * then disposes the engine pool. Without closeAllConnections(), keep-alive
 * sockets from the browser can keep the worker alive after the suite ends.
 */
export async function stopTestServer(server: TestFastifyInstance | null): Promise<void> {
  if (!server) return;

  try {
    // Gracefully close all active keep-alive connections without waiting
    // for their timeouts. This prevents hanging processes on Windows.
    if (server.server && typeof server.server.closeAllConnections === 'function') {
      server.server.closeAllConnections();
    }
  } catch {
    // Ignore errors from closeAllConnections
  }

  try {
    await server.close();
  } catch {
    // Ignore errors from close
  }

  try {
    await disposePool();
  } catch {
    // Ignore errors from disposePool
  }
}

/**
 * Starts an already-created Node.js http.Server (used for fake upstreams).
 *
 * @param server - The http.Server instance to start
 * @param port - Port to bind to
 * @param host - Host to bind to (default: '127.0.0.1')
 * @returns The started server
 */
export async function startFakeUpstreamServer(
  server: import('http').Server,
  port: number,
  host = '127.0.0.1'
): Promise<import('http').Server> {
  return new Promise((resolve, reject) => {
    const onError = (e: Error) => reject(e);
    server.once('error', onError);
    server.listen(port, host, () => {
      server.removeListener('error', onError);
      resolve(server);
    });
  });
}

/**
 * Stops a fake upstream HTTP server, closing active connections too.
 */
export async function stopFakeUpstreamServer(server: import('http').Server | null): Promise<void> {
  if (!server) return;
  try {
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
  } catch {
    // Ignore
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
