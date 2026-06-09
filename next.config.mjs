/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  experimental: {
    // pg and ioredis use native Node.js modules; treat them as external
    // so Next's bundler doesn't try to bundle them.
    serverComponentsExternalPackages: ["pg", "ioredis", "nodemailer"],
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;
