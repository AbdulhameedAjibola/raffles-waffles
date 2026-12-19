import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, MapPin, Sparkles, Trophy } from "lucide-react";
import { formatNaira } from "@/components/Formatters";
import { WinnerVerificationBadge } from "@/components/WinnerVerificationBadge";
import { assetUrl } from "@/lib/asset-url";
import { listDrawWinners } from "@/lib/raffle-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recent winners — Real people winning real prizes",
  description:
    "See who just won phones, laptops, gadgets, and gifts on KoloDraw from tickets starting at ₦50. Enter a live draw today and you could be next.",
};

export default async function WinnersPage() {
  const winners = await listDrawWinners();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-6 border-b border-border-subtle pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-primary">
            <Trophy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>KoloDraw winners wall</span>
          </p>
          <h1 className="mt-2 font-display text-[clamp(1.85rem,3.4vw,2.65rem)] font-bold leading-tight tracking-[-0.025em] text-text-primary">
            Real people. Real prizes. Every draw has a winner.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-text-secondary">
            Every time a countdown hits zero, one lucky ticket takes the prize
            home — no matter how small the entry fee was. Check out our latest
            winners below, then grab your own ticket in a live draw.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-[10px] bg-accent-primary px-5 py-3 text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover"
          >
            <span>Enter a live draw</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <Link
            href="/host"
            className="inline-flex items-center gap-2 rounded-[10px] border border-border-strong bg-surface px-5 py-3 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-subtle"
          >
            <span>Host your own draw</span>
          </Link>
        </div>
      </header>

      {winners.length === 0 ? (
        <div className="mt-10 rounded-[14px] border border-border-subtle bg-surface p-10 text-center">
          <Trophy
            className="mx-auto h-8 w-8 text-text-muted"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <h2 className="mt-3 font-display text-lg font-bold text-text-primary">
            Our next winner is about to be announced
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Live draws are open right now from ₦50 a ticket. Pick your prize and
            get in before the timer runs out.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-[10px] bg-accent-primary px-4 py-2.5 text-sm font-semibold text-accent-primary-fg hover:bg-accent-primary-hover"
          >
            <span>Explore live draws</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {winners.map((item) => (
            <article
              key={item.draw.id}
              className="grid gap-6 rounded-[14px] border border-border-subtle bg-surface p-5 lg:grid-cols-12"
            >
              <div className="flex flex-col gap-4 sm:flex-row lg:col-span-5">
                <Link
                  href={`/raffles/${item.raffle.slug}`}
                  className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[10px] bg-surface-subtle sm:w-44"
                >
                  <img
                    src={assetUrl(item.raffle.image_url)}
                    alt={item.raffle.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </Link>

                <div className="flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-text-muted">
                      {item.raffle.category}
                    </p>
                    <h2 className="mt-1 font-display text-lg font-bold leading-snug text-text-primary">
                      <Link
                        href={`/raffles/${item.raffle.slug}`}
                        className="hover:text-accent-primary"
                      >
                        {item.raffle.title}
                      </Link>
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                        {item.raffle.city}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        Hosted by {item.raffle.host_name}
                        {item.raffle.host_verified && (
                          <BadgeCheck
                            className="h-3.5 w-3.5 text-accent-primary"
                            strokeWidth={2}
                            aria-label="Verified host"
                          />
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs">
                    <div>
                      <span className="text-text-muted">Prize worth: </span>
                      <span className="font-mono font-semibold tabular-nums text-text-primary">
                        {formatNaira(item.raffle.retail_value_ngn)}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-muted">Won with a </span>
                      <span className="font-mono font-semibold tabular-nums text-accent-primary">
                        {formatNaira(item.raffle.entry_fee_ngn)} ticket
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-center lg:col-span-7">
                <WinnerVerificationBadge drawResult={item.draw} />
              </div>
            </article>
          ))}
        </div>
      )}

      <section className="mt-12 rounded-[14px] border border-accent-primary/25 bg-accent-subtle/50 p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-primary">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>Your turn next</span>
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-text-primary">
              Want to see your name on this page?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
              Draws are live right now for an iPhone 17 Pro Max (₦100/ticket),
              PlayStation 5 Slim, plush teddy bears, and more. Grab a ticket in
              seconds before registration closes.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] bg-accent-primary px-6 py-3.5 text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover"
          >
            <span>Browse live draws</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
