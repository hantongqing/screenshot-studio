import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pagesBuild = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";

const nextConfig = {
  outputFileTracingRoot: __dirname,
  ...(pagesBuild && {
    output: "export",
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  }),
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
