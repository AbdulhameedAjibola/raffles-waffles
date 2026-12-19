"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  Trophy,
} from "lucide-react";
import {
  KOLOPASS_FEE_NGN,
  RAFFLE_CATEGORIES,
  type RaffleSort,
  type RaffleSummary,
  type WinnerLedgerItem,
} from "@/lib/types";
import { assetUrl } from "@/lib/asset-url";
import { CountdownTimer } from "./CountdownTimer";
import { formatCompactNaira, formatNaira } from "./Formatters";
import { RaffleCard } from "./RaffleCard";

interface MarketplaceClientProps {
  initialRaffles: RaffleSummary[];
  recentWinners: WinnerLedgerItem[];
}

type StatusFilter = "active" | "drawn" | "all";

export function MarketplaceClient({
  initialRaffles,
  recentWinners,
}: MarketplaceClientProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [sort, setSort] = useState<RaffleSort>("ending_soon");

  const featuredRaffle = useMemo(() => {
    const active = initialRaffles.filter((r) => r.status === "active");
    return (
      active.find((r) => r.title.toLowerCase().includes("iphone")) ??
      active[0] ??
      initialRaffles[0] ??
      null
    );
  }, [initialRaffles]);

  const filteredRaffles = useMemo(() => {
    const query = search.trim().toLowerCase();

    const matches = initialRaffles.filter((raffle) => {
      if (statusFilter !== "all" && raffle.status !== statusFilter) {
        return false;
      }
      if (category !== "All" && raffle.category !== category) {
        return false;
      }
      if (query) {
        const haystack = `${raffle.title} ${raffle.description} ${raffle.city} ${raffle.category} ${raffle.host_name}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    const sorted = [...matches];
    switch (sort) {
      case "lowest_fee":
        sorted.sort(
          (a, b) =>
            a.entry_fee_ngn - b.entry_fee_ngn ||
            new Date(a.ends_at).getTime() - new Date(b.ends_at).getTime()
        );
        break;
      case "most_entries":
        sorted.sort((a, b) => b.tickets_sold - a.tickets_sold);
        break;
      case "newest":
        sorted.sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        break;
      case "ending_soon":
      default:
        sorted.sort((a, b) => {
          const statusRankA = a.status === "active" ? 0 : 1;
          const statusRankB = b.status === "active" ? 0 : 1;
          if (statusRankA !== statusRankB) return statusRankA - statusRankB;
          return new Date(a.ends_at).getTime() - new Date(b.ends_at).getTime();
        });
        break;
    }

    return sorted;
  }, [initialRaffles, search, category, statusFilter, sort]);

  const liveCount = useMemo(
    () => initialRaffles.filter((r) => r.status === "active").length,
    [initialRaffles]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {featuredRaffle && (
        <section
          aria-labelledby="hero-heading"
          className="grid items-center gap-8 border-b border-border-subtle pb-12 lg:grid-cols-12 lg:gap-10"
        >
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-primary">
              Featured live draw · {featuredRaffle.city}
            </p>
            <h1
              id="hero-heading"
              className="mt-2.5 font-display text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.08] tracking-[-0.025em] text-text-primary"
            >
              Pay ₦500/month. Get entered into every raffle automatically.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-text-secondary">
              Join KoloPass to get <strong className="font-semibold text-text-primary">1 free ticket in every live draw</strong>{" "}
              — including this{" "}
              <strong className="font-semibold text-text-primary">{featuredRaffle.title}</strong>{" "}
              (worth {formatNaira(featuredRaffle.retail_value_ngn)}). Want
              better odds on a prize you love? Buy extra tickets from just{" "}
              <span className="font-mono font-semibold text-text-primary">
                {formatNaira(featuredRaffle.entry_fee_ngn)}
              </span>{" "}
              each.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={`/raffles/${featuredRaffle.slug}`}
                className="inline-flex items-center gap-2 rounded-[10px] bg-accent-primary px-5 py-3 text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover"
              >
                <span>
                  Enter draw · {formatNaira(featuredRaffle.entry_fee_ngn)}/extra ticket
                </span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link
                href="/host"
                className="inline-flex items-center gap-2 rounded-[10px] border border-border-strong bg-surface px-5 py-3 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-subtle"
              >
                <span>Raffle off your item</span>
              </Link>
            </div>

            <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-border-subtle pt-5">
              <div>
                <dt className="text-xs text-text-muted">Live draws now</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold tabular-nums text-text-primary">
                  {liveCount}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">KoloPass membership</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold tabular-nums text-text-primary">
                  {formatNaira(KOLOPASS_FEE_NGN)}
                  <span className="font-sans text-xs font-normal text-text-muted">
                    /mo
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Auto-entries</dt>
                <dd className="mt-0.5 font-display text-lg font-bold text-accent-primary">
                  Every draw
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[14px] border border-border-subtle bg-surface">
              <Link
                href={`/raffles/${featuredRaffle.slug}`}
                className="relative block aspect-[4/3] w-full overflow-hidden bg-surface-subtle"
              >
                <img
                  src={assetUrl(featuredRaffle.image_url)}
                  alt={featuredRaffle.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-accent-primary px-3 py-1 text-xs font-semibold text-accent-primary-fg">
                    Spotlight draw
                  </span>
                  <span className="rounded-full bg-surface/95 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-text-primary">
                    Worth {formatCompactNaira(featuredRaffle.retail_value_ngn)}
                  </span>
                </div>
              </Link>

              <div className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                        {featuredRaffle.city}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {featuredRaffle.host_name}
                        {featuredRaffle.host_verified && (
                          <BadgeCheck
                            className="h-3.5 w-3.5 text-accent-primary"
                            strokeWidth={2}
                            aria-label="Verified host"
                          />
                        )}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-text-primary">
                      <Link
                        href={`/raffles/${featuredRaffle.slug}`}
                        className="hover:text-accent-primary"
                      >
                        {featuredRaffle.title}
                      </Link>
                    </h2>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-xl font-bold tabular-nums text-accent-primary">
                      {formatNaira(featuredRaffle.entry_fee_ngn)}
                    </p>
                    <p className="text-xs text-text-muted">per entry</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                  <CountdownTimer endsAt={featuredRaffle.ends_at} />
                  <p className="font-mono text-xs font-medium tabular-nums text-text-secondary">
                    {featuredRaffle.tickets_sold.toLocaleString("en-NG")}
                    {featuredRaffle.max_tickets
                      ? ` / ${featuredRaffle.max_tickets.toLocaleString("en-NG")} tickets`
                      : " entries sold"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <section
        aria-labelledby="how-it-works-heading"
        className="border-b border-border-subtle py-10"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="how-it-works-heading"
              className="font-display text-xl font-bold tracking-tight text-text-primary"
            >
              How KoloDraw works
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Three quick steps from picking a prize to taking it home.
            </p>
          </div>
          <Link
            href="/winners"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-primary hover:underline"
          >
            <span>See recent winners</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          <li className="border-t-2 border-accent-primary/30 pt-4">
            <span className="font-mono text-xs font-semibold text-accent-primary">
              01
            </span>
            <h3 className="mt-1.5 font-display text-base font-bold text-text-primary">
              Join KoloPass ({formatNaira(KOLOPASS_FEE_NGN)}/month)
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              Your ₦500 membership automatically enters you with 1 free ticket
              into every live raffle on KoloDraw — and lets you host your own
              draws too.
            </p>
          </li>
          <li className="border-t-2 border-accent-primary/30 pt-4">
            <span className="font-mono text-xs font-semibold text-accent-primary">
              02
            </span>
            <h3 className="mt-1.5 font-display text-base font-bold text-text-primary">
              Buy extra tickets to boost your odds
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              Really want a specific item? Grab extra tickets from ₦50 each via
              Wallet, Card, Bank transfer, or USSD to multiply your chances of
              winning.
            </p>
          </li>
          <li className="border-t-2 border-accent-primary/30 pt-4">
            <span className="font-mono text-xs font-semibold text-accent-primary">
              03
            </span>
            <h3 className="mt-1.5 font-display text-base font-bold text-text-primary">
              Timer ends, one winner takes it
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              When the countdown hits zero, entries close and one winning ticket
              is picked at random. The winner is announced right away on our
              winners wall.
            </p>
          </li>
        </ol>
      </section>

      <section aria-labelledby="marketplace-heading" className="py-12">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2
              id="marketplace-heading"
              className="font-display text-2xl font-bold tracking-tight text-text-primary"
            >
              Browse draws
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {filteredRaffles.length} draw
              {filteredRaffles.length === 1 ? "" : "s"} matching your filters.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item, city, or host..."
                aria-label="Search raffle draws"
                className="w-full rounded-[10px] border border-border-strong bg-surface py-2 pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted"
              />
            </div>

            <div className="flex items-center gap-2">
              <div
                className="inline-flex rounded-[10px] border border-border-subtle bg-surface-subtle p-1"
                role="group"
                aria-label="Filter by draw status"
              >
                {(
                  [
                    { id: "active", label: "Live draws" },
                    { id: "drawn", label: "Completed" },
                    { id: "all", label: "All" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-[7px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                      statusFilter === tab.id
                        ? "bg-surface text-text-primary shadow-xs"
                        : "text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <label className="relative inline-flex items-center">
                <SlidersHorizontal
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-text-muted"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="sr-only">Sort draws</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as RaffleSort)}
                  className="rounded-[10px] border border-border-strong bg-surface py-2 pl-8 pr-3 text-xs font-semibold text-text-primary"
                >
                  <option value="ending_soon">Ending soon</option>
                  <option value="lowest_fee">Lowest entry fee</option>
                  <option value="most_entries">Most popular</option>
                  <option value="newest">Newest</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        <div
          className="mt-5 flex gap-2 overflow-x-auto pb-2"
          role="group"
          aria-label="Filter by category"
        >
          {["All", ...RAFFLE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                category === cat
                  ? "border-accent-primary bg-accent-subtle text-accent-primary"
                  : "border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {filteredRaffles.length === 0 ? (
          <div className="mt-8 rounded-[14px] border border-border-subtle bg-surface p-10 text-center">
            <Ticket
              className="mx-auto h-8 w-8 text-text-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <h3 className="mt-3 font-display text-lg font-bold text-text-primary">
              No draws match your current filters
            </h3>
            <p className="mt-1 text-sm text-text-secondary">
              Clear your search term or switch to &ldquo;All&rdquo; categories
              to see every live and completed draw.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("All");
                setStatusFilter("all");
              }}
              className="mt-4 rounded-[10px] border border-border-strong bg-surface-subtle px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:border-accent-primary hover:text-accent-primary"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRaffles.map((raffle) => (
              <RaffleCard key={raffle.id} raffle={raffle} />
            ))}
          </div>
        )}
      </section>

      {recentWinners.length > 0 && (
        <section
          aria-labelledby="recent-winners-heading"
          className="border-t border-border-subtle pt-12"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-primary">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Public verification ledger</span>
              </p>
              <h2
                id="recent-winners-heading"
                className="mt-1 font-display text-2xl font-bold tracking-tight text-text-primary"
              >
                Recent verified winners
              </h2>
            </div>

            <Link
              href="/winners"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-primary hover:underline"
            >
              <span>View full winners ledger</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {recentWinners.map((item) => (
              <article
                key={item.draw.id}
                className="flex flex-col justify-between rounded-[14px] border border-border-subtle bg-surface p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-subtle px-2.5 py-0.5 text-xs font-semibold text-accent-primary">
                      <Trophy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Winner verified</span>
                    </span>
                    <span className="font-mono text-xs font-semibold text-text-primary">
                      {item.draw.winning_ticket_code}
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-base font-bold text-text-primary">
                    <Link
                      href={`/raffles/${item.raffle.slug}`}
                      className="hover:text-accent-primary"
                    >
                      {item.raffle.title}
                    </Link>
                  </h3>

                  <p className="mt-1 text-sm text-text-secondary">
                    Won by{" "}
                    <span className="font-semibold text-text-primary">
                      {item.draw.winner_name}
                    </span>{" "}
                    ({item.draw.winner_city})
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-text-muted">
                  <span className="font-mono tabular-nums">
                    1 of {item.draw.total_tickets.toLocaleString("en-NG")} tickets
                  </span>
                  <Link
                    href={`/raffles/${item.raffle.slug}`}
                    className="font-semibold text-accent-primary hover:underline"
                  >
                    View winning draw
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
