import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Mapas oficiales de las regiones (ver src/lib/region-maps.ts).
    remotePatterns: [new URL("https://images.wikidexcdn.net/mwuploads/wikidex/**")],
    qualities: [75, 85],
  },
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
