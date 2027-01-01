import type { MetadataRoute } from "next";
import { pandawAwardsPath, pandawPath } from "./pandaw-river-cruises/cruises";

const siteUrl = "https://cookieparadisetravel.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl}/qa`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/southern-vietnam`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${siteUrl}/vietnam-north-to-south`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/northern-vietnam`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/stories/hmong-batik`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${siteUrl}/winter-vietnam`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/give-vietnam`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/khao-sat-thi-truong-my`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/why-vietnam`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}/vietnam-tour-faq`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${siteUrl}/vietnam-trip-planning`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${siteUrl}/private-vietnam-tours`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteUrl}${pandawPath}`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}${pandawAwardsPath}`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${siteUrl}/vietnam`, changeFrequency: "weekly", priority: 0.9 },
    {
      url: siteUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/privacy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
