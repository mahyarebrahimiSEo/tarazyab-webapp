import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // Enables minimal production Docker standalone container
  productionBrowserSourceMaps: false, // Doc 04: Never expose TS source maps in prod
  poweredByHeader: false, // Doc 04: Hide X-Powered-By header
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
