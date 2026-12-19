"use client";

import { MapPin, ShieldCheck, Ticket, Trophy } from "lucide-react";
import type { DrawResult } from "@/lib/types";
import { formatShortDate } from "./Formatters";

interface WinnerVerificationBadgeProps {
  drawResult: DrawResult;
  compact?: boolean;
}

export function WinnerVerificationBadge({
  drawResult,
  compact = false,
}: WinnerVerificationBadgeProps) {
  return (
    <div
      className={`rounded-[14px] border border-accent-primary/25 bg-accent-subtle/60 ${
        compact ? "p-3.5" : "p-5"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-accent-primary text-accent-primary-fg">
            <Trophy className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-primary">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Official winner</span>
            </div>
            <p className="mt-0.5 text-base font-bold text-text-primary">
              {drawResult.winner_name} won this prize!
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                {drawResult.winner_city}
              </span>
              <span>Drawn {formatShortDate(drawResult.drawn_at)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-[10px] border border-accent-primary/25 bg-surface px-3.5 py-2 text-right">
          <p className="text-[11px] font-medium text-text-muted">
            Winning ticket
          </p>
          <p className="font-mono text-sm font-bold tabular-nums text-accent-primary">
            {drawResult.winning_ticket_code}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-accent-primary/15 pt-3 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <Ticket className="h-3.5 w-3.5 text-accent-primary" strokeWidth={1.75} aria-hidden="true" />
          Picked at random from{" "}
          <strong className="font-semibold text-text-primary">
            {drawResult.total_tickets.toLocaleString("en-NG")} entries
          </strong>
        </span>
        <span className="font-medium text-accent-primary">
          Fair random draw
        </span>
      </div>
    </div>
  );
}
