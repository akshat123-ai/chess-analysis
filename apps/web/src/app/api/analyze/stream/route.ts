import { NextRequest } from 'next/server';
import { EnginePool, AnalysisOrchestrator } from '@chess/engine';
import { AnalysisCache } from '@chess/core';

// Global singletons for development hot-reloading
const globalForAnalysis = globalThis as unknown as {
  enginePool: EnginePool | undefined;
  analysisCache: AnalysisCache | undefined;
};

const enginePool = globalForAnalysis.enginePool ?? new EnginePool(2);
const analysisCache = globalForAnalysis.analysisCache ?? new AnalysisCache(1000);

if (process.env.NODE_ENV !== 'production') {
  globalForAnalysis.enginePool = enginePool;
  globalForAnalysis.analysisCache = analysisCache;
}

// Ensure pool is initialized
let poolInitialized = false;
async function ensurePool() {
  if (!poolInitialized) {
    await enginePool.init();
    poolInitialized = true;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { positions, depth = 12 } = await req.json();

    if (!positions || !Array.isArray(positions)) {
      return new Response(JSON.stringify({ error: 'Positions array is required' }), { status: 400 });
    }

    await ensurePool();

    const orchestrator = new AnalysisOrchestrator(enginePool, analysisCache);

    const stream = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(new TextEncoder().encode(`event: start\ndata: ${JSON.stringify({ total: positions.length })}\n\n`));

          const generator = orchestrator.analyzePositions(positions, { depth });
          for await (const res of generator) {
            const data = JSON.stringify(res);
            controller.enqueue(new TextEncoder().encode(`event: result\ndata: ${data}\n\n`));
          }

          controller.enqueue(new TextEncoder().encode(`event: done\ndata: {}\n\n`));
          controller.close();
        } catch (err: any) {
          controller.enqueue(new TextEncoder().encode(`event: error\ndata: ${err.message}\n\n`));
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
      },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
