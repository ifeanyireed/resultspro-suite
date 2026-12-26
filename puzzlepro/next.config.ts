import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: true,
  turbopack: {
    resolveAlias: {
      "@tabler/icons-react": "./node_modules/@tabler/icons-react",
      "framer-motion": "./node_modules/framer-motion",
    },
  },
  async headers() {
    return [
      {
        source: '/images/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/:file(.*\\.(?:svg|png|jpg|jpeg|webp|woff2|mp4))',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/controls/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
      {
        source: '/schools/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
      {
        source: '/families/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
      {
        source: '/embed/:path*',
        headers: [{ key: 'Content-Security-Policy', value: 'frame-ancestors *' }],
      },
    ];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'learn2earnhq.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'puzzlepro.learn2earnhq.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.learn2earnhq.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'resultspro.ng',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.resultspro.ng',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.resultspro.ng',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
