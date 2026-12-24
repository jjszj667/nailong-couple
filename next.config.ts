import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Inline a public code only for builds explicitly opting out of the proxy.
  env: {
    AMAP_LEGACY_CLIENT_CODE: process.env.NEXT_PUBLIC_AMAP_PROXY === "false"
      ? process.env.NEXT_PUBLIC_AMAP_SECURITY_CODE?.trim() || ""
      : "",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/nailong/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
    ];
  },
  devIndicators: false,
  experimental: {
    serverActions: {
      // A nine-photo memory upload is compressed client-side, but still needs
      // room for all WebP files, multipart boundaries, and other form fields.
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
