import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@chess/core', '@chess/engine']
};

export default nextConfig;
