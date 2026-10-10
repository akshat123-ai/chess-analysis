import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Measured first-load JS size with lazy loading: 554,629 bytes (541.63 KB)
// (Before lazy loading, initial first-load JS was ~765 KB).
// Budget is set to measured size plus 10%: Math.ceil(554629 * 1.10) = 610,092 bytes (595.79 KB).
export const MEASURED_FIRST_LOAD_JS_BYTES = 554629;
export const FIRST_LOAD_JS_BUDGET_BYTES = Math.ceil(MEASURED_FIRST_LOAD_JS_BYTES * 1.10);

describe('Web Bundle Budget Verification', () => {
  const manifestPath = path.resolve(__dirname, '../.next/build-manifest.json');

  beforeAll(() => {
    if (!fs.existsSync(manifestPath)) {
      console.log('[BUNDLE BUDGET] Next.js build manifest missing. Running next build...');
      const webRoot = path.resolve(__dirname, '..');
      execSync('npx next build', {
        cwd: webRoot,
        stdio: 'inherit',
        timeout: 180000,
        env: { ...process.env, NODE_ENV: 'production' },
      });
    }
  }, 180000);

  it('enforces that initial first-load JS for "/" remains under the budget', () => {
    expect(fs.existsSync(manifestPath), 'Next.js build manifest must exist').toBe(true);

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

    console.log(
      `[BUNDLE BUDGET] Route "/" first-load JS size: ${(totalBytes / 1024).toFixed(2)} KB (budget: ${(FIRST_LOAD_JS_BUDGET_BYTES / 1024).toFixed(2)} KB)`
    );

    expect(totalBytes).toBeGreaterThan(0);
    expect(
      totalBytes,
      `First-load JS budget exceeded! Route '/' bundle is ${totalBytes} bytes, exceeding budget of ${FIRST_LOAD_JS_BUDGET_BYTES} bytes.`
    ).toBeLessThanOrEqual(FIRST_LOAD_JS_BUDGET_BYTES);
  });
});
