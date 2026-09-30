import { EnginePool } from '@chess/engine';
import path from 'path';

// Resolve stockfish path relative to project root since this runs in Node server context
if (!process.env.STOCKFISH_PATH) {
  process.env.STOCKFISH_PATH = path.resolve(process.cwd(), '../../engines/stockfish.exe');
}

// Global variable to keep the pool across HMR in development
const globalForEngine = global as unknown as { enginePool: EnginePool };

export const enginePool =
  globalForEngine.enginePool || new EnginePool(2);

if (process.env.NODE_ENV !== 'production') globalForEngine.enginePool = enginePool;

// Initialize asynchronously if not ready
let isInitialized = false;
let initPromise: Promise<void> | null = null;

export const getReadyEnginePool = async () => {
  if (isInitialized) return enginePool;
  if (!initPromise) {
    initPromise = enginePool.init().then(() => {
      isInitialized = true;
    }).catch(err => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return enginePool;
};
