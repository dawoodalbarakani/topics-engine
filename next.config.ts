import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // SQL files are loaded at runtime by the SQLite migration runner.
  outputFileTracingIncludes: {
    "/*": ["./drizzle/sqlite/*.sql"],
  },
};

export default nextConfig;
