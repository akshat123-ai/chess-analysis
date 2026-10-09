import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@chess/core'],
  env: {
    NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E || '',
  },
};

export default nextConfig;
