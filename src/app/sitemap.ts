import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/shop";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl()}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl()}/book`, changeFrequency: "daily", priority: 0.9 },
  ];
}
