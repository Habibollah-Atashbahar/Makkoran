import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/context";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/fa/admin", "/en/admin", "/fa/business", "/en/business", "/fa/account", "/en/account"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
