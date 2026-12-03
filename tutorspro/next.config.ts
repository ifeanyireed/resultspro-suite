import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    resolveAlias: {
      "@tabler/icons-react": "./node_modules/@tabler/icons-react",
      "framer-motion": "./node_modules/framer-motion",
    },
  },
};

export default nextConfig;
