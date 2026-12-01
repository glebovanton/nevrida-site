import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  reactStrictMode: true,
  images: { unoptimized: true },
  experimental: {
    globalNotFound: true,
  },
};

export default (phase: string) => ({
  ...config,
  output: phase === PHASE_DEVELOPMENT_SERVER
      ? undefined
      : ("export" as const),
});
