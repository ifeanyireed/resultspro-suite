import type { NextConfig } from "next";
import os from "os";
import path from "path";

function getLanDevOrigins(): string[] {
  const origins = new Set<string>(["*.nip.io", "*.sslip.io", "*.localhost", "*.*.localhost"]);
  const nets = os.networkInterfaces();
  for (const iface of Object.values(nets)) {
    for (const info of iface || []) {
      if (info.family === "IPv4" && !info.internal) {
        origins.add(info.address);
        origins.add(`${info.address}.nip.io`);
        origins.add(`*.${info.address}.nip.io`);
        origins.add(`*.*.${info.address}.nip.io`);
        origins.add(`**.${info.address}.nip.io`);
        origins.add(`${info.address}.sslip.io`);
        origins.add(`*.${info.address}.sslip.io`);
        origins.add(`*.*.${info.address}.sslip.io`);
        origins.add(`**.${info.address}.sslip.io`);
      }
    }
  }
  return Array.from(origins);
}

const nextConfig: NextConfig = {
  allowedDevOrigins: getLanDevOrigins(),
  transpilePackages: [
    "@classroompro",
    "@resultspro",
    "@tutorspro",
    "@puzzlepro"
  ],
  turbopack: {
    root: path.resolve(__dirname, "../../"),
    resolveAlias: {
      "@tabler/icons-react": "./node_modules/@tabler/icons-react",
      "framer-motion": "./node_modules/framer-motion",
      "gsap": "./node_modules/gsap",
      "axios": "./node_modules/axios",
      "zustand": "./node_modules/zustand",
      "@heroicons/react/24/outline": "./node_modules/@heroicons/react/24/outline",
      "@heroicons/react/24/solid": "./node_modules/@heroicons/react/24/solid",
      "@heroicons/react": "./node_modules/@heroicons/react",
      "hugeicons-react": "./node_modules/hugeicons-react",
    },
  },
  experimental: {
    externalDir: true,
  },
};

export default nextConfig;
