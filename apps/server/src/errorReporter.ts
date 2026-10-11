export interface ErrorContext {
  reqId?: string;
  jobId?: string;
  route?: string;
  [key: string]: unknown;
}

export interface ErrorReporter {
  captureException(err: Error | unknown, context?: ErrorContext): void;
}

export class ConsoleErrorReporter implements ErrorReporter {
  captureException(err: Error | unknown, context?: ErrorContext): void {
    const errorDetails = err instanceof Error ? { message: err.message, stack: err.stack } : { error: String(err) };
    console.error(JSON.stringify({
      level: 'error',
      type: 'unhandled_exception',
      ...errorDetails,
      context: context || {},
      timestamp: new Date().toISOString(),
    }));
  }
}

export class NoopErrorReporter implements ErrorReporter {
  captureException(_err: Error | unknown, _context?: ErrorContext): void {
    // No-op for tests or default silent behavior
  }
}

let activeErrorReporter: ErrorReporter = new ConsoleErrorReporter();

export function setErrorReporter(reporter: ErrorReporter): void {
  activeErrorReporter = reporter;
}

export function getErrorReporter(): ErrorReporter {
  return activeErrorReporter;
}
