import type { NextConfig } from "next";
import { pandawPath } from "./app/pandaw-river-cruises/cruises";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/fit", destination: "/private-vietnam-tours", permanent: true },
      { source: "/pandaw-cruises", destination: pandawPath, permanent: true },
      { source: "/pandaw-cruises/:path+", destination: `${pandawPath}/:path*`, permanent: true },
    ];
  },
};

export default nextConfig;
