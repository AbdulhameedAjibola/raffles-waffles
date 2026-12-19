import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatNaira } from "@/components/Formatters";
import { RaffleDetailClient } from "@/components/RaffleDetailClient";
import { getCurrentUser } from "@/lib/auth";
import { getRaffleBySlug, listRaffles } from "@/lib/raffle-service";

export const dynamic = "force-dynamic";

export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  const raffles = await listRaffles({ status: "all" });
  return raffles.map((raffle) => ({
    slug: raffle.slug,
  }));
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const raffle = await getRaffleBySlug(slug, null);

  if (!raffle) {
    return {
      title: "Draw not found",
    };
  }

  return {
    title: `${raffle.title} — Enter for ${formatNaira(raffle.entry_fee_ngn)}`,
    description: `${raffle.description.slice(0, 155)} Hosted in ${raffle.city} by ${raffle.host_name}.`,
    openGraph: {
      title: `${raffle.title} — ${formatNaira(raffle.entry_fee_ngn)} / entry`,
      description: `Worth ${formatNaira(raffle.retail_value_ngn)}. Grab a ticket on KoloDraw for ${formatNaira(raffle.entry_fee_ngn)} before the countdown ends.`,
      images: [raffle.image_url],
    },
  };
}

export default async function RaffleDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const currentUser =
    process.env.STATIC_EXPORT === "1" ? null : await getCurrentUser();
  const raffle = await getRaffleBySlug(slug, currentUser?.id ?? null);

  if (!raffle) {
    notFound();
  }

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: raffle.title,
    description: raffle.description,
    image: raffle.image_url,
    category: raffle.category,
    offers: {
      "@type": "Offer",
      priceCurrency: "NGN",
      price: raffle.entry_fee_ngn,
      availability:
        raffle.status === "active"
          ? "https://schema.org/InStock"
          : "https://schema.org/SoldOut",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <RaffleDetailClient initialRaffle={raffle} />
    </>
  );
}
