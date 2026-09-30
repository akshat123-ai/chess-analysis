'use client';
import { useEffect } from 'react';
import { WasmStockfishEngine } from '../../../../../packages/engine/src/wasm';
import { AnalysisLimits } from '@chess/core';

declare global {
  interface Window {
    wasmEngine: WasmStockfishEngine;
    engineReady: boolean;
  }
}

export default function TestEngine() {
  useEffect(() => {
    (async () => {
      const engine = new WasmStockfishEngine();
      await engine.init();
      window.wasmEngine = engine;
      window.engineReady = true;
    })();
    return () => {
      if (window.wasmEngine) {
        window.wasmEngine.dispose();
      }
    };
  }, []);

  return <div id="ready">Engine Test Page</div>;
}
