"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Images, MapPin } from "lucide-react";
import { assetUrl } from "@/lib/asset-url";
import type { RaffleSummary } from "@/lib/types";
import { CountdownTimer } from "./CountdownTimer";
import { formatCompactNaira, formatNaira } from "./Formatters";

interface RaffleCardProps {
  raffle: RaffleSummary;
}

export function RaffleCard({ raffle }: RaffleCardProps) {
  const isDrawn = raffle.status === "drawn";
  const isActive = raffle.status === "active";
  const msLeft = new Date(raffle.ends_at).getTime() - Date.now();
  const isClosingSoon = isActive && msLeft > 0 && msLeft < 24 * 60 * 60 * 1000;

  const progressPct =
    raffle.max_tickets && raffle.max_tickets > 0
      ? Math.min(100, Math.round((raffle.tickets_sold / raffle.max_tickets) * 100))
      : Math.min(100, Math.max(8, Math.round((raffle.tickets_sold / 250) * 100)));

  return (
    <article className="group flex flex-col overflow-hidden rounded-[14px] border border-border-subtle bg-surface transition-colors duration-150 hover:border-border-strong">
      <Link
        href={`/raffles/${raffle.slug}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-surface-subtle"
      >
        <img
          src={assetUrl(raffle.image_url)}
          alt={raffle.title}
          loading="lazy"
          className="h-full w-full object-cover"
        />

        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
              isDrawn
                ? "bg-surface/95 text-text-primary"
                : isClosingSoon
                  ? "bg-accent-warm-soft text-accent-warm"
                  : "bg-accent-primary text-accent-primary-fg"
            }`}
          >
            {isDrawn
              ? "Winner drawn"
              : isClosingSoon
                ? "Closing soon"
                : "Live"}
          </span>

          <span className="rounded-full bg-surface/95 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-text-primary">
            Worth {formatCompactNaira(raffle.retail_value_ngn)}
          </span>
        </div>

        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-[6px] bg-surface/95 px-2 py-0.5 text-[11px] font-medium text-text-primary">
            <span>{raffle.condition}</span>
            <span className="text-text-muted" aria-hidden="true">·</span>
            <MapPin className="h-3 w-3 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate max-w-[130px]">{raffle.city}</span>
          </span>

          {raffle.images && raffle.images.length > 1 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-surface/95 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-text-primary">
              <Images className="h-3 w-3 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
              <span>{raffle.images.length} photos</span>
            </span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
          <span className="truncate font-medium">{raffle.category}</span>
          <span className="inline-flex shrink-0 items-center gap-1 text-text-secondary">
            <span className="truncate max-w-[120px]">{raffle.host_name}</span>
            {raffle.host_verified && (
              <BadgeCheck
                className="h-3.5 w-3.5 shrink-0 text-accent-primary"
                strokeWidth={2}
                aria-label="Verified host"
              />
            )}
          </span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 font-display text-lg font-semibold leading-snug tracking-tight text-text-primary">
          <Link
            href={`/raffles/${raffle.slug}`}
            className="transition-colors hover:text-accent-primary"
          >
            {raffle.title}
          </Link>
        </h3>

        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="font-mono text-base font-bold tabular-nums text-text-primary">
            {formatNaira(raffle.entry_fee_ngn)}
            <span className="ml-1 font-sans text-xs font-normal text-text-muted">
              / entry
            </span>
          </p>

          {isDrawn ? (
            <span className="font-mono text-xs font-medium text-accent-primary">
              {raffle.draw_result?.winning_ticket_code ?? "Verified"}
            </span>
          ) : (
            <CountdownTimer endsAt={raffle.ends_at} compact />
          )}
        </div>

        <div className="mt-3">
          <div className="flex items-center justify-between text-xs text-text-secondary">
            <span className="font-mono tabular-nums">
              {raffle.max_tickets
                ? `${raffle.tickets_sold.toLocaleString("en-NG")} / ${raffle.max_tickets.toLocaleString("en-NG")} tickets`
                : `${raffle.tickets_sold.toLocaleString("en-NG")} entries`}
            </span>
            {raffle.max_tickets && (
              <span className="font-mono tabular-nums text-text-muted">
                {progressPct}%
              </span>
            )}
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                isDrawn ? "bg-text-muted" : "bg-accent-primary"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="mt-4 pt-1">
          <Link
            href={`/raffles/${raffle.slug}`}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] px-3.5 py-2.5 text-sm font-semibold transition-colors ${
              isDrawn
                ? "border border-border-strong bg-surface text-text-primary hover:bg-surface-subtle"
                : "bg-accent-primary text-accent-primary-fg hover:bg-accent-primary-hover"
            }`}
          >
            <span>
              {isDrawn
                ? "View result"
                : `Enter draw · ${formatNaira(raffle.entry_fee_ngn)}`}
            </span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
