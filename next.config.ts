import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Accept-CH", value: "Sec-CH-UA-Mobile" },
          { key: "Vary", value: "User-Agent, Sec-CH-UA-Mobile" },
        ],
      },
    ];
  },
};

export default nextConfig;
