import type { NextConfig } from "next";

const isStaticExport = process.env.STATIC_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/raffles-waffles";

const nextConfig: NextConfig = isStaticExport
  ? {
      output: "export",
      basePath,
      trailingSlash: true,
      images: {
        unoptimized: true,
      },
    }
  : {
      images: {
        unoptimized: true,
      },
    };

export default nextConfig;
