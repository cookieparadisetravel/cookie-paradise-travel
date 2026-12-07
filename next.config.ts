import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/fit", destination: "/private-vietnam-tours", permanent: true }];
  },
};

export default nextConfig;
