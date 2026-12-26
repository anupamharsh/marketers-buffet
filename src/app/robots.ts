import type { MetadataRoute } from "next";
import { site } from "@/content/site";

export default function robots(): MetadataRoute.Robots {
  // A test copy of the site stays out of search engines.
  if (process.env.NEXT_PUBLIC_TEST_COPY) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/account", "/admin", "/signin", "/preview/"] }],
    sitemap: `${site.url}/sitemap.xml`,
  };
}
