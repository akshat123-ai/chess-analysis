import type { NextConfig } from 'next';
import fs from 'node:fs';
import path from 'node:path';

const isE2E = process.env.NEXT_PUBLIC_E2E === '1';
const testEngineAppPath = path.join(__dirname, 'src', 'app', 'test-engine');
const testEngineHarnessPath = path.join(__dirname, 'test-harness', 'test-engine');

if (isE2E) {
  if (!fs.existsSync(testEngineAppPath) && fs.existsSync(testEngineHarnessPath)) {
    fs.cpSync(testEngineHarnessPath, testEngineAppPath, { recursive: true });
  }
} else {
  if (fs.existsSync(testEngineAppPath)) {
    fs.rmSync(testEngineAppPath, { recursive: true, force: true });
  }
}

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@chess/core', '@chess/engine'],
  productionBrowserSourceMaps: false,
  images: {
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E || '',
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || '',
  },
  devIndicators: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Embedder-Policy', value: 'credentialless' },
        ],
      },
    ];
  },
};

export default nextConfig;
