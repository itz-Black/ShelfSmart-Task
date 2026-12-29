import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep better-sqlite3 as a native Node.js package rather than bundling it.
  serverExternalPackages: ["better-sqlite3"],
  // Scope tracing to this repository even when parent folders contain a lockfile.
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
