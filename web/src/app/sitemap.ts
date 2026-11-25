import type { MetadataRoute } from "next";
import { FOODS } from "@/data/foods";
import { RECIPES } from "@/data/recipes";

export const dynamic = "force-static";

/** Public surface for search engines: landing, food guides, recipes. App pages need a profile and stay out. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://tinytable.app";
  const now = new Date();
  return [
    { url: base + "/", changeFrequency: "weekly", priority: 1 },
    { url: base + "/onboarding", changeFrequency: "monthly", priority: 0.6 },
    ...FOODS.map((f) => ({ url: base + "/foods/" + f.id, changeFrequency: "monthly" as const, priority: 0.8, lastModified: now })),
    ...RECIPES.map((r) => ({ url: base + "/recipes/" + r.id, changeFrequency: "monthly" as const, priority: 0.7, lastModified: now })),
  ];
}
