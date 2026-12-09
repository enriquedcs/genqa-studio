import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The agents live in a workspace package written in TypeScript.
  transpilePackages: ["@genqa/core"],
};

export default nextConfig;
