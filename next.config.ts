import type { NextConfig } from "next";

// The parts of webpack's config this file touches. Next passes webpack's Configuration but types
// the hook's argument as `any`; webpack itself isn't a direct dependency to import types from.
interface WebpackConfig {
  resolve: {
    alias?: Record<string, string | false | string[]>;
    fallback?: Record<string, string | false>;
  };
}

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  // Typechecking runs via fast native `tsgo` (`npm run typecheck`) so Next.js doesn't spawn a heavy duplicate tsc worker
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  webpack: (config: WebpackConfig) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@stripe/stripe-js": false,
      "@farcaster/mini-app-solana": false,
    };
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      os: false,
      path: false,
      crypto: false,
    };
    return config;
  },
};

export default nextConfig;
