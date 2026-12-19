import type { MetadataRoute } from "next";
import { listRaffles } from "@/lib/raffle-service";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://kolodraw.ng";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const raffles = await listRaffles({ status: "all" });

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/`,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: `${BASE_URL}/winners`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/host`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];

  const raffleRoutes: MetadataRoute.Sitemap = raffles
    .filter((r) => r.status === "active" || r.status === "drawn")
    .map((raffle) => ({
      url: `${BASE_URL}/raffles/${raffle.slug}`,
      lastModified: new Date(raffle.created_at),
      changeFrequency: raffle.status === "active" ? "hourly" : "monthly",
      priority: raffle.status === "active" ? 0.9 : 0.6,
    }));

  return [...staticRoutes, ...raffleRoutes];
}
