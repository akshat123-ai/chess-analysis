import { buildApp, setupGracefulShutdown, gracefulShutdown } from './app';
import { getServerConfig } from './config';
import { getErrorReporter } from './errorReporter';

const start = async () => {
  const config = getServerConfig();

  process.on('uncaughtException', (err) => {
    getErrorReporter().captureException(err, { type: 'uncaughtException' });
    console.error(JSON.stringify({
      level: 'fatal',
      event: 'uncaught_exception',
      error: err instanceof Error ? err.message : String(err),
      timestamp: new Date().toISOString(),
    }));
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    getErrorReporter().captureException(reason, { type: 'unhandledRejection' });
    console.error(JSON.stringify({
      level: 'fatal',
      event: 'unhandled_rejection',
      error: reason instanceof Error ? reason.message : String(reason),
      timestamp: new Date().toISOString(),
    }));
    process.exit(1);
  });

  try {
    const app = await buildApp();
    setupGracefulShutdown(app);

    // Support Windows IPC message for testing graceful shutdown
    process.on('message', (msg) => {
      if (msg === 'shutdown' || msg === 'SIGTERM') {
        gracefulShutdown(app, 'SIGTERM').catch(() => process.exit(1));
      }
    });

    await app.listen({ port: config.PORT, host: config.HOST });
    app.log.info({
      event: 'server_started',
      port: config.PORT,
      host: config.HOST,
      poolSize: config.ENGINE_POOL_SIZE,
      threads: config.effectiveStockfishThreads,
      hash: config.STOCKFISH_HASH,
      numaPolicy: config.STOCKFISH_NUMA_POLICY,
    }, `Server listening on ${config.HOST}:${config.PORT}`);
  } catch (err: unknown) {
    getErrorReporter().captureException(err, { type: 'startup_error' });
    console.error(err);
    process.exit(1);
  }
};

start();
