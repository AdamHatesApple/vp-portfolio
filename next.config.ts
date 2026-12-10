import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the Strong's lookup reads the dictionaries and every book (for the distribution bars) at request time
  outputFileTracingIncludes: {
    "/api/strongs/*": ["./data/bible/strongs-*.json", "./data/bible/wlc/*.json", "./data/bible/rp2018/*.json"],
  },
  // The Greek letter game was removed (2026-12); old links go to the Bible instead.
  async redirects() {
    return [
      { source: "/greek-letter-game", destination: "/bible", permanent: false },
      { source: "/greek-blocks", destination: "/bible", permanent: false },
    ];
  },
};

export default nextConfig;
