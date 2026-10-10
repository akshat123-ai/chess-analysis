import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

// First-load JS budget for route '/': 600 KB uncompressed
export const FIRST_LOAD_JS_BUDGET_BYTES = 600 * 1024;

describe('Web Bundle Budget Verification', () => {
  it('enforces that initial first-load JS for "/" remains under the budget', () => {
    const manifestPath = path.resolve(__dirname, '../.next/build-manifest.json');
    expect(fs.existsSync(manifestPath), 'Next.js build manifest must exist (run next build)').toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    const chunks = new Set<string>([
      ...(manifest.rootMainFiles || []),
      ...(manifest.pagesChunkGroupBootstrapParams?.['/page']?.otherChunks || []),
      ...(manifest.polyfillFiles || []),
    ]);

    let totalBytes = 0;
    const chunkDetails: Record<string, number> = {};

    for (const chunk of chunks) {
      const chunkPath = path.resolve(__dirname, '../.next', chunk);
      if (fs.existsSync(chunkPath)) {
        const size = fs.statSync(chunkPath).size;
        totalBytes += size;
        chunkDetails[chunk] = size;
      }
    }

    console.log(`[BUNDLE BUDGET] Route "/" first-load JS size: ${(totalBytes / 1024).toFixed(2)} KB (budget: ${(FIRST_LOAD_JS_BUDGET_BYTES / 1024).toFixed(0)} KB)`);

    expect(totalBytes).toBeGreaterThan(0);
    expect(
      totalBytes,
      `First-load JS budget exceeded! Route '/' bundle is ${totalBytes} bytes, exceeding budget of ${FIRST_LOAD_JS_BUDGET_BYTES} bytes.`
    ).toBeLessThanOrEqual(FIRST_LOAD_JS_BUDGET_BYTES);
  });
});
