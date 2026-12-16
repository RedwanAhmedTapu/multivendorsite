import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  pageExtensions: ["ts", "tsx", "js", "jsx"],
   typescript: {
    ignoreBuildErrors: true, 
  },

  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
      },
      {
        protocol: "https",
        hostname: "example.com",
      },
      {
        protocol: "https",
        hostname: "api.finixmart.com.bd",
      },
      {
        protocol: "https",
        hostname: "cdn.finixmart.com",
      },
      {
        protocol: "https",
        hostname: "images.example.com",
      },
    ],
  },

  turbopack: {},

  // Local development only: EPS rejects plain-http callback URLs and its demo
  // account whitelists http://localhost:3000, so plan-checkout callbacks are
  // sent to the Next dev server and proxied here to the API. Production uses
  // an https BACKEND_URL and never takes this path.
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    const api = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
    return [
      { source: "/api/subscription-billing/:path*", destination: `${api}/subscription-billing/:path*` },
      { source: "/api/storage-payments/:path*", destination: `${api}/storage-payments/:path*` },
    ];
  },

};

export default nextConfig;
