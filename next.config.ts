import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
