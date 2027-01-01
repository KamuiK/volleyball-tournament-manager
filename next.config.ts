import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep Next.js from adding its own instructions to AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Test sites only (D-39). Always set here, so that a build without it replaces the value and drops the test helpers.
  env: { NEXT_PUBLIC_TEST_HELPERS: process.env.NEXT_PUBLIC_TEST_HELPERS === "true" ? "true" : "" },
  // Former organizer pages, now tabs of one page (D-34).
  redirects: async () => [
    { source: "/organizer/group-matches", destination: "/organizer/matches?stage=groups", permanent: false },
    { source: "/organizer/knockout", destination: "/organizer/matches?stage=knockout", permanent: false }
  ]
};

export default nextConfig;
