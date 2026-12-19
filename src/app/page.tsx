import { MarketplaceClient } from "@/components/MarketplaceClient";
import { listDrawWinners, listRaffles } from "@/lib/raffle-service";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const raffles = listRaffles({ status: "all" });
  const recentWinners = listDrawWinners().slice(0, 3);

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Live KoloDraw raffle draws",
    itemListElement: raffles
      .filter((r) => r.status === "active")
      .slice(0, 10)
      .map((raffle, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: raffle.title,
        url: `/raffles/${raffle.slug}`,
      })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <MarketplaceClient
        initialRaffles={raffles}
        recentWinners={recentWinners}
      />
    </>
  );
}
