import { describe, it, expect } from 'vitest';
import nextConfig from '../next.config';

describe('Next.js Security Headers', () => {
  describe('async headers()', () => {
    it('returns headers array', async () => {
      const headersFn = nextConfig.headers;
      expect(typeof headersFn).toBe('function');
      const headers = await headersFn!();
      expect(Array.isArray(headers)).toBe(true);
    });

    it('contains COOP header with same-origin', async () => {
      const headersFn = nextConfig.headers;
      const headers = await headersFn!();
      const coopHeader = headers.find(h => 
        h.headers.some(hdr => hdr.key === 'Cross-Origin-Opener-Policy')
      );
      expect(coopHeader).toBeDefined();
      const coopValue = coopHeader!.headers.find(hdr => hdr.key === 'Cross-Origin-Opener-Policy')!.value;
      expect(coopValue).toBe('same-origin');
    });

    it('contains COEP header with credentialless', async () => {
      const headersFn = nextConfig.headers;
      const headers = await headersFn!();
      const coepHeader = headers.find(h => 
        h.headers.some(hdr => hdr.key === 'Cross-Origin-Embedder-Policy')
      );
      expect(coepHeader).toBeDefined();
      const coepValue = coepHeader!.headers.find(hdr => hdr.key === 'Cross-Origin-Embedder-Policy')!.value;
      expect(coepValue).toBe('credentialless');
    });

    it('applies to all routes (.*)', async () => {
      const headersFn = nextConfig.headers;
      const headers = await headersFn!();
      const allRoutesHeader = headers.find(h => h.source === '/(.*)');
      expect(allRoutesHeader).toBeDefined();
    });

    it('has exactly the required security headers', async () => {
      const headersFn = nextConfig.headers;
      const headers = await headersFn!();
      expect(headers.length).toBe(1); // Only one entry for /(.*)
      
      const headerKeys = headers[0].headers.map(h => h.key);
      expect(headerKeys).toContain('Cross-Origin-Opener-Policy');
      expect(headerKeys).toContain('Cross-Origin-Embedder-Policy');
      expect(headerKeys.length).toBe(2); // Exactly these two
    });
  });
});