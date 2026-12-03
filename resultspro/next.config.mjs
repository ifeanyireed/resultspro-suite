import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    root: path.resolve(__dirname, '..'),
    resolveAlias: {
      '@tabler/icons-react': './node_modules/@tabler/icons-react',
      'framer-motion': './node_modules/framer-motion',
    },
  },
};

export default nextConfig;
