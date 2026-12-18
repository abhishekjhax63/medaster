/** @type {import('next').NextConfig} */

// Where the browser's same-origin `/api/*` requests are proxied to.
// Keeping calls same-origin avoids mixed-content / private-network blocking
// when the site is served over HTTPS (e.g. a hosted preview) while the API
// runs on plain HTTP locally.
const API_ORIGIN =
  process.env.API_ORIGIN ?? process.env.API_PUBLIC_URL ?? 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Workspace packages ship raw TypeScript — let Next compile them.
  transpilePackages: [
    '@medaster/design-system',
    '@medaster/api-client',
    '@medaster/shared-types',
    '@medaster/validation',
  ],
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  // Proxy API traffic through the web origin so the browser never has to reach
  // a cross-origin / plain-HTTP API directly.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` }];
  },
  webpack: (config) => {
    // Allow `.js` specifiers inside workspace packages to resolve to their `.ts`
    // sources (ESM-style imports are used across the monorepo).
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
    };
    return config;
  },
};

export default nextConfig;
