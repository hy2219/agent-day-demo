const nextConfig = {
  agentRules: false,
  experimental: {
    agentFeedback: false,
    agentUpgrade: false,
  },
  reactStrictMode: true,
  transpilePackages: ['@repo/ui'],
  serverExternalPackages: ['@github/copilot-sdk'],
};

export default nextConfig;
