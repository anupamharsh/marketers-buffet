import type { NextConfig } from "next";

/**
 * Test copy (round 2 suggested additions): Netlify branch deploys and deploy previews
 * build with CONTEXT other than "production". They are kept out of Google and say so.
 */
const TEST_COPY = Boolean(process.env.CONTEXT && process.env.CONTEXT !== "production") || process.env.TEST_COPY === "1";
const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_TEST_COPY: TEST_COPY ? "1" : "" },
  reactStrictMode: true,
  // Dev server only: lets other devices on the local network (and ngrok tunnels)
  // load hot-reload and dev scripts. Has no effect on the production build.
  allowedDevOrigins: ["192.168.*.*", "*.ngrok-free.app"],
  poweredByHeader: false,
  // Made-up share pictures draw the section's character from these files (src/lib/og.tsx).
  outputFileTracingIncludes: {
    "/blog/[slug]/opengraph-image": ["./public/characters/**/*.svg"],
    "/automations/[slug]/opengraph-image": ["./public/characters/**/*.svg"],
    "/ai-in-marketing/[slug]/opengraph-image": ["./public/characters/**/*.svg"],
    "/templates/[slug]/opengraph-image": ["./public/characters/**/*.svg"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Public "media" bucket in Supabase Storage (CMS images)
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" }],
  },
  // Routes from the first version of the site
  async redirects() {
    return [
      { source: "/cookie-policy", destination: "/cookies", permanent: true },
      { source: "/refund-policy", destination: "/refunds", permanent: true },
      { source: "/library", destination: "/templates", permanent: true },
      // Round 2 removed For you completely
      { source: "/for-you", destination: "/blog", permanent: true },
      // Round 2: AI in Marketing moved from /ai-edge. Old links keep working.
      { source: "/ai-edge", destination: "/ai-in-marketing", permanent: true },
      { source: "/ai-edge/:slug*", destination: "/ai-in-marketing/:slug*", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...(TEST_COPY ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // Private draft previews: never in search engines, never cached, link not sent onwards.
      {
        source: "/preview/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
