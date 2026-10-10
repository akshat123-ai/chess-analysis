import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@chess/core'],
  images: {
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E || '',
  },
};

export default nextConfig;
