import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "192.168.100.49",
    "192.168.100.49:4004",
    "192.168.100.72",
    "192.168.100.72:4004",
    "192.168.100.88",
    "192.168.100.88:4004",
    "192.168.100.174",
    "192.168.100.174:4004",
    "localhost",
    "127.0.0.1",
  ],
  images: {
    unoptimized: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    turbopackPluginRuntimeStrategy: "forceWorkerThreads",
  },
  turbopack: {
    resolveAlias: {
      "@tabler/icons-react": "./node_modules/@tabler/icons-react",
      "framer-motion": "./node_modules/framer-motion",
    },
  },
};

export default nextConfig;
