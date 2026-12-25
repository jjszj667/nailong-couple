import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/daily/:date", destination: "/calendar/:date", permanent: false },
      { source: "/releases", destination: "/profile", permanent: false },
      { source: "/admin/places", destination: "/places", permanent: false },
      { source: "/admin/achievements", destination: "/achievements", permanent: false },
      { source: "/admin/checkins", destination: "/checkin", permanent: false },
      { source: "/admin/calendar", destination: "/calendar", permanent: false },
      { source: "/admin/moods", destination: "/#mood", permanent: false },
      { source: "/admin/announcements", destination: "/#note-board", permanent: false },
      { source: "/admin/mysteries", destination: "/admin/orders", permanent: false },
      { source: "/admin/storage", destination: "/admin/settings#storage", permanent: false },
      { source: "/admin/releases", destination: "/admin/settings", permanent: false },
    ];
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
