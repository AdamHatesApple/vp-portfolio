import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Greek letter game was removed (2026-12); old links go to the Bible instead.
  async redirects() {
    return [
      { source: "/greek-letter-game", destination: "/bible", permanent: false },
      { source: "/greek-blocks", destination: "/bible", permanent: false },
    ];
  },
};

export default nextConfig;
