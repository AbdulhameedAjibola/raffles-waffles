"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Gavel,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Tag,
  Ticket as TicketIcon,
  Users,
  X,
} from "lucide-react";
import { assetUrl } from "@/lib/asset-url";
import {
  KOLOPASS_DURATION_DAYS,
  KOLOPASS_FEE_NGN,
  type DrawResult,
  type RaffleDetail,
} from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { CheckoutModal } from "./CheckoutModal";
import { CountdownTimer } from "./CountdownTimer";
import { formatNaira, formatOdds, formatShortDate } from "./Formatters";
import { WinnerVerificationBadge } from "./WinnerVerificationBadge";

interface RaffleDetailClientProps {
  initialRaffle: RaffleDetail;
}

const QUICK_QUANTITIES = [1, 5, 10, 25] as const;

export function RaffleDetailClient({ initialRaffle }: RaffleDetailClientProps) {
  const { user, loading: authLoading, switchDemo } = useAuth();
  const [raffle, setRaffle] = useState<RaffleDetail>(initialRaffle);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [quantity, setQuantity] = useState(5);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const [drawDialogOpen, setDrawDialogOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const drawDialogRef = useRef<HTMLDialogElement>(null);
  const drawDialogTitleId = useId();

  const refreshRaffle = useCallback(async () => {
    try {
      const res = await fetch(`/api/raffles/${raffle.slug}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { raffle?: RaffleDetail };
      if (data.raffle) {
        setRaffle(data.raffle);
      }
    } catch {
      // Keep current snapshot on transient network hiccup
    }
  }, [raffle.slug]);

  useEffect(() => {
    if (!authLoading) {
      void refreshRaffle();
    }
  }, [user?.id, authLoading, refreshRaffle]);

  useEffect(() => {
    const dialog = drawDialogRef.current;
    if (!dialog) return;
    if (drawDialogOpen) {
      setDrawError(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [drawDialogOpen]);

  const handleDrawDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const outside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
    if (outside) e.currentTarget.close();
  };

  const remainingTickets =
    raffle.max_tickets !== null
      ? Math.max(0, raffle.max_tickets - raffle.tickets_sold)
      : 50;
  const maxSelectable = Math.max(1, Math.min(50, remainingTickets));
  const clampedQuantity = Math.min(quantity, maxSelectable);

  const galleryImages =
    raffle.images && raffle.images.length > 0
      ? raffle.images
      : [raffle.image_url];
  const safePhotoIndex =
    activePhotoIndex < galleryImages.length ? activePhotoIndex : 0;
  const activePhotoUrl = galleryImages[safePhotoIndex] ?? raffle.image_url;
  const hasMultiplePhotos = galleryImages.length > 1;

  const handlePrevPhoto = () => {
    setActivePhotoIndex((prev) =>
      prev <= 0 ? galleryImages.length - 1 : prev - 1
    );
  };

  const handleNextPhoto = () => {
    setActivePhotoIndex((prev) =>
      prev >= galleryImages.length - 1 ? 0 : prev + 1
    );
  };

  const isActive = raffle.status === "active";
  const isDrawn = raffle.status === "drawn";
  const isHost = Boolean(user && user.id === raffle.host_id);
  const needsPass = Boolean(user && !user.has_active_pass);

  const ticketsSubtotal = clampedQuantity * raffle.entry_fee_ngn;
  const totalWithPass = ticketsSubtotal + (needsPass ? KOLOPASS_FEE_NGN : 0);

  const ownedCount = raffle.user_tickets.length;
  const projectedUserTickets = ownedCount + clampedQuantity;
  const projectedTotalTickets = raffle.tickets_sold + clampedQuantity;

  const progressPct =
    raffle.max_tickets && raffle.max_tickets > 0
      ? Math.min(100, Math.round((raffle.tickets_sold / raffle.max_tickets) * 100))
      : Math.min(100, Math.max(8, Math.round((raffle.tickets_sold / 250) * 100)));

  const handleDemoSignIn = async (persona: "amina" | "chinedu" | "tunde") => {
    setDemoLoading(persona);
    setDemoError(null);
    try {
      await switchDemo(persona);
      await refreshRaffle();
    } catch (err) {
      setDemoError(
        err instanceof Error ? err.message : "Could not sign in with demo account."
      );
    } finally {
      setDemoLoading(null);
    }
  };

  const handleConfirmDraw = async () => {
    if (drawing) return;
    setDrawing(true);
    setDrawError(null);
    try {
      const res = await fetch(`/api/raffles/${raffle.slug}/draw`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        draw_result?: DrawResult;
        error?: string;
      };
      if (!res.ok || !data.draw_result) {
        setDrawError(data.error ?? "Could not complete draw right now.");
        return;
      }

      setRaffle((prev) => ({
        ...prev,
        status: "drawn",
        draw_result: data.draw_result ?? null,
      }));
      setDrawDialogOpen(false);
      await refreshRaffle();
    } catch {
      setDrawError("Network error while drawing winner. Please try again.");
    } finally {
      setDrawing(false);
    }
  };

  const dialogClosedByAttr = {
    closedby: "any",
  } as React.DialogHTMLAttributes<HTMLDialogElement>;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to all draws</span>
        </Link>
      </nav>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <div className="overflow-hidden rounded-[14px] border border-border-subtle bg-surface">
            <div className="relative aspect-[4/3] w-full bg-surface-subtle">
              <img
                src={assetUrl(activePhotoUrl)}
                alt={`${raffle.title} — photo ${safePhotoIndex + 1} of ${galleryImages.length}`}
                className="h-full w-full object-cover transition-opacity duration-200"
              />
              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    isDrawn
                      ? "bg-surface/95 text-text-primary"
                      : "bg-accent-primary text-accent-primary-fg"
                  }`}
                >
                  {isDrawn ? "Winner drawn" : "Live draw"}
                </span>
                <span className="rounded-full bg-surface/95 px-3 py-1 text-xs font-medium text-text-primary">
                  {raffle.condition}
                </span>
              </div>

              {hasMultiplePhotos && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevPhoto}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border-subtle bg-surface/90 text-text-primary shadow-sm backdrop-blur-xs transition-colors hover:bg-surface"
                  >
                    <ChevronLeft className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextPhoto}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border-subtle bg-surface/90 text-text-primary shadow-sm backdrop-blur-xs transition-colors hover:bg-surface"
                  >
                    <ChevronRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full bg-text-primary/80 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-canvas backdrop-blur-xs">
                    {safePhotoIndex + 1} / {galleryImages.length}
                  </span>
                </>
              )}
            </div>

            {hasMultiplePhotos && (
              <div
                className="grid grid-cols-3 gap-2.5 border-t border-border-subtle bg-surface p-3 sm:grid-cols-4"
                role="group"
                aria-label="Item photos"
              >
                {galleryImages.map((imgUrl, idx) => {
                  const isSelected = idx === safePhotoIndex;
                  return (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      aria-label={`View photo ${idx + 1} of ${galleryImages.length}`}
                      aria-current={isSelected ? "true" : undefined}
                      className={`relative aspect-[4/3] overflow-hidden rounded-[9px] border bg-surface-subtle transition-all ${
                        isSelected
                          ? "border-accent-primary ring-2 ring-accent-primary/25"
                          : "border-border-subtle opacity-80 hover:border-border-strong hover:opacity-100"
                      }`}
                    >
                      <img
                        src={assetUrl(imgUrl)}
                        alt={`${raffle.title} thumbnail ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <section aria-labelledby="item-details-heading" className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-accent-primary">
                {raffle.category}
              </p>
              <h1
                id="item-details-heading"
                className="mt-1 font-display text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-tight tracking-[-0.02em] text-text-primary"
              >
                {raffle.title}
              </h1>
            </div>

            <p className="whitespace-pre-line text-base leading-relaxed text-text-secondary">
              {raffle.description}
            </p>

            <dl className="grid grid-cols-2 gap-4 rounded-[14px] border border-border-subtle bg-surface p-5 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-text-muted">Retail value</dt>
                <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-text-primary">
                  {formatNaira(raffle.retail_value_ngn)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Condition</dt>
                <dd className="mt-1 text-sm font-semibold text-text-primary">
                  {raffle.condition}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Pickup / dispatch</dt>
                <dd className="mt-1 text-sm font-semibold text-text-primary">
                  {raffle.city}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Draw closes</dt>
                <dd className="mt-1 text-xs font-medium text-text-primary">
                  {formatShortDate(raffle.ends_at)}
                </dd>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="host-card-heading"
            className="rounded-[14px] border border-border-subtle bg-surface p-5"
          >
            <h2
              id="host-card-heading"
              className="text-xs font-semibold uppercase tracking-wider text-text-muted"
            >
              Verified host
            </h2>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-subtle font-display text-base font-bold text-text-primary">
                  {raffle.host_name
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-text-primary">
                      {raffle.host_name}
                    </p>
                    {raffle.host_verified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-subtle px-2 py-0.5 text-[11px] font-semibold text-accent-primary">
                        <BadgeCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                        Verified ID
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-text-secondary">
                    <MapPin className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                    <span>{raffle.host_city}</span>
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                <ShieldCheck className="h-4 w-4 text-accent-primary" strokeWidth={1.75} aria-hidden="true" />
                <span>Escrow-backed item dispatch</span>
              </div>
            </div>
          </section>

          <section aria-labelledby="entrants-heading">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="entrants-heading"
                className="font-display text-lg font-bold text-text-primary"
              >
                Recent entrants
              </h2>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-text-secondary tabular-nums">
                <Users className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                {raffle.unique_entrants.toLocaleString("en-NG")} participant
                {raffle.unique_entrants === 1 ? "" : "s"}
              </span>
            </div>

            {raffle.recent_entrants.length === 0 ? (
              <p className="mt-3 rounded-[12px] border border-border-subtle bg-surface p-4 text-sm text-text-secondary">
                No tickets purchased yet. Be the first to enter this draw.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border-subtle rounded-[14px] border border-border-subtle bg-surface">
                {raffle.recent_entrants.map((entrant) => (
                  <li
                    key={`${entrant.user_id}-${entrant.latest_ticket_code}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-text-primary">
                        {entrant.name}
                      </p>
                      <p className="text-xs text-text-muted">{entrant.city}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-xs font-semibold tabular-nums text-text-primary">
                        {entrant.ticket_count} ticket
                        {entrant.ticket_count === 1 ? "" : "s"}
                      </p>
                      <p className="font-mono text-[11px] text-text-muted">
                        {entrant.latest_ticket_code}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          {isDrawn && raffle.draw_result && (
            <WinnerVerificationBadge drawResult={raffle.draw_result} />
          )}

          <div className="rounded-[14px] border border-border-subtle bg-surface p-5 shadow-[0_8px_24px_-8px_rgba(24,22,19,0.08)]">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle pb-4">
              <div>
                <p className="text-xs font-medium text-text-muted">Entry fee</p>
                <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-text-primary">
                  {formatNaira(raffle.entry_fee_ngn)}
                  <span className="ml-1 font-sans text-sm font-normal text-text-muted">
                    / ticket
                  </span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-medium text-text-muted">
                  Retail value
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-text-secondary">
                  {formatNaira(raffle.retail_value_ngn)}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {isActive ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-text-secondary">
                    Time remaining
                  </span>
                  <CountdownTimer
                    endsAt={raffle.ends_at}
                    onExpire={() => void refreshRaffle()}
                  />
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-[8px] bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-text-secondary">
                  <Tag className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Draw status: {raffle.status}</span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs text-text-secondary">
                  <span className="font-mono font-medium tabular-nums">
                    {raffle.max_tickets
                      ? `${raffle.tickets_sold.toLocaleString("en-NG")} / ${raffle.max_tickets.toLocaleString("en-NG")} tickets sold`
                      : `${raffle.tickets_sold.toLocaleString("en-NG")} entries sold`}
                  </span>
                  {raffle.max_tickets && (
                    <span className="font-mono tabular-nums text-text-muted">
                      {progressPct}%
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      isDrawn ? "bg-text-muted" : "bg-accent-primary"
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            {isActive && (
              <div className="mt-5 space-y-4 border-t border-border-subtle pt-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text-secondary">
                      Select number of tickets
                    </span>
                    <span className="font-mono text-xs text-text-muted tabular-nums">
                      Max {maxSelectable} per checkout
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-4 gap-2">
                    {QUICK_QUANTITIES.map((qty) => {
                      const disabled = qty > maxSelectable;
                      const selected = clampedQuantity === qty;
                      return (
                        <button
                          key={qty}
                          type="button"
                          disabled={disabled}
                          onClick={() => setQuantity(qty)}
                          className={`rounded-[10px] border py-2 font-mono text-sm font-semibold tabular-nums transition-colors ${
                            disabled
                              ? "cursor-not-allowed border-border-subtle bg-surface-subtle text-text-muted opacity-50"
                              : selected
                                ? "border-accent-primary bg-accent-subtle text-accent-primary"
                                : "border-border-subtle bg-surface text-text-primary hover:border-border-strong"
                          }`}
                        >
                          {qty}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between rounded-[10px] border border-border-subtle bg-surface-subtle px-3 py-2">
                    <span className="text-xs font-medium text-text-secondary">
                      Custom quantity
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((prev) => Math.max(1, prev - 1))
                        }
                        disabled={clampedQuantity <= 1}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-border-strong bg-surface text-text-primary disabled:opacity-40"
                        aria-label="Decrease ticket quantity"
                      >
                        <Minus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </button>
                      <span className="w-8 text-center font-mono text-sm font-bold tabular-nums text-text-primary">
                        {clampedQuantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((prev) =>
                            Math.min(maxSelectable, prev + 1)
                          )
                        }
                        disabled={clampedQuantity >= maxSelectable}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-border-strong bg-surface text-text-primary disabled:opacity-40"
                        aria-label="Increase ticket quantity"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-[10px] border border-border-subtle bg-surface-subtle/70 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-text-secondary">
                      {clampedQuantity} ticket{clampedQuantity === 1 ? "" : "s"}{" "}
                      &times; {formatNaira(raffle.entry_fee_ngn)}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-text-primary">
                      {formatNaira(ticketsSubtotal)}
                    </span>
                  </div>
                  {needsPass && (
                    <div className="flex items-center justify-between text-accent-warm">
                      <span>
                        + KoloPass ({KOLOPASS_DURATION_DAYS}d — auto-enters every live draw)
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatNaira(KOLOPASS_FEE_NGN)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-border-subtle pt-1.5">
                    <span className="text-text-secondary">
                      Your estimated odds
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-accent-primary">
                      {projectedUserTickets} in{" "}
                      {projectedTotalTickets.toLocaleString("en-NG")} (
                      {formatOdds(projectedUserTickets, projectedTotalTickets)})
                    </span>
                  </div>
                </div>

                {authLoading ? (
                  <div className="h-11 w-full animate-pulse rounded-[10px] bg-surface-subtle" />
                ) : user ? (
                  <button
                    type="button"
                    onClick={() => setCheckoutOpen(true)}
                    disabled={remainingTickets === 0}
                    className="w-full rounded-[10px] bg-accent-primary px-4 py-3 text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover disabled:opacity-50"
                  >
                    {remainingTickets === 0
                      ? "All tickets sold out"
                      : needsPass
                        ? `Join KoloPass + buy ${clampedQuantity} extra ticket${clampedQuantity === 1 ? "" : "s"} · ${formatNaira(totalWithPass)}`
                        : `Buy ${clampedQuantity} extra ticket${clampedQuantity === 1 ? "" : "s"} · ${formatNaira(totalWithPass)}`}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <Link
                      href={`/login?next=/raffles/${raffle.slug}`}
                      className="block w-full rounded-[10px] bg-accent-primary px-4 py-3 text-center text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover"
                    >
                      Sign in to buy {clampedQuantity} ticket
                      {clampedQuantity === 1 ? "" : "s"} (
                      {formatNaira(ticketsSubtotal)})
                    </Link>

                    <div className="rounded-[10px] border border-border-subtle bg-surface-subtle p-3">
                      <p className="text-xs font-semibold text-text-secondary">
                        Or try 1-click demo sign in
                      </p>
                      <div className="mt-2 grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: "amina", label: "Amina", note: "Active pass" },
                            { id: "chinedu", label: "Chinedu", note: "Host" },
                            { id: "tunde", label: "Tunde", note: "New user" },
                          ] as const
                        ).map((demo) => (
                          <button
                            key={demo.id}
                            type="button"
                            disabled={demoLoading !== null}
                            onClick={() => void handleDemoSignIn(demo.id)}
                            className="rounded-[8px] border border-border-strong bg-surface px-2 py-1.5 text-left transition-colors hover:border-accent-primary disabled:opacity-50"
                          >
                            <span className="block text-xs font-semibold text-text-primary">
                              {demoLoading === demo.id ? "..." : demo.label}
                            </span>
                            <span className="block text-[10px] text-text-muted">
                              {demo.note}
                            </span>
                          </button>
                        ))}
                      </div>
                      {demoError && (
                        <p className="mt-2 text-xs text-danger">{demoError}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {raffle.user_tickets.length > 0 && (
            <div className="rounded-[14px] border border-accent-primary/25 bg-accent-subtle/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-text-primary">
                  Your tickets ({raffle.user_tickets.length})
                </h2>
                <span className="font-mono text-xs text-accent-primary tabular-nums">
                  {formatOdds(raffle.user_tickets.length, raffle.tickets_sold)}{" "}
                  current odds
                </span>
              </div>
              <ul className="mt-2.5 flex flex-wrap gap-1.5">
                {raffle.user_tickets.map((ticket) => {
                  const isWinningTicket =
                    raffle.draw_result?.winning_ticket_id === ticket.id;
                  return (
                    <li
                      key={ticket.id}
                      className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 font-mono text-xs font-semibold tabular-nums ${
                        isWinningTicket
                          ? "border-accent-primary bg-accent-primary text-accent-primary-fg"
                          : "border-border-subtle bg-surface text-text-primary"
                      }`}
                    >
                      <TicketIcon
                        className="h-3 w-3"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{ticket.ticket_code}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {isHost && isActive && raffle.tickets_sold > 0 && (
            <div className="rounded-[14px] border border-accent-warm/35 bg-accent-warm-soft/70 p-4">
              <div className="flex items-start gap-3">
                <Gavel
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent-warm"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold text-text-primary">
                    Host draw controls
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    You are the host of this draw ({raffle.tickets_sold} tickets
                    sold). You can close entries early and pick a random winner
                    now.
                  </p>
                  <button
                    type="button"
                    onClick={() => setDrawDialogOpen(true)}
                    className="mt-3 rounded-[10px] bg-text-primary px-4 py-2 text-xs font-semibold text-canvas transition-opacity hover:opacity-90"
                  >
                    Close &amp; draw winner now
                  </button>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        raffle={raffle}
        quantity={clampedQuantity}
        onSuccess={() => void refreshRaffle()}
      />

      <dialog
        ref={drawDialogRef}
        {...dialogClosedByAttr}
        aria-labelledby={drawDialogTitleId}
        onClose={() => setDrawDialogOpen(false)}
        onClick={handleDrawDialogClick}
        className="w-full max-w-md overflow-visible p-4"
      >
        <div className="rounded-[14px] border border-border-subtle bg-surface p-5 shadow-[0_12px_32px_-8px_rgba(24,22,19,0.22)]">
          <div className="flex items-start justify-between gap-3">
            <h2
              id={drawDialogTitleId}
              className="font-display text-lg font-bold text-text-primary"
            >
              Close draw &amp; pick winner?
            </h2>
            <button
              type="button"
              onClick={() => drawDialogRef.current?.close()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border-subtle text-text-secondary hover:text-text-primary"
              aria-label="Close confirmation dialog"
            >
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-text-secondary">
            This will immediately close ticket sales for{" "}
            <span className="font-semibold text-text-primary">
              {raffle.title}
            </span>{" "}
            and pick one winning ticket at random out of{" "}
            <span className="font-mono font-semibold tabular-nums text-text-primary">
              {raffle.tickets_sold.toLocaleString("en-NG")}
            </span>{" "}
            entries. This action cannot be undone.
          </p>

          {drawError && (
            <div
              role="alert"
              className="mt-3 rounded-[8px] border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
            >
              {drawError}
            </div>
          )}

          <div className="mt-5 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => drawDialogRef.current?.close()}
              disabled={drawing}
              className="rounded-[10px] border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-text-secondary hover:text-text-primary"
            >
              Keep open
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmDraw()}
              disabled={drawing}
              className="inline-flex items-center gap-2 rounded-[10px] bg-accent-primary px-4 py-2 text-sm font-semibold text-accent-primary-fg hover:bg-accent-primary-hover disabled:opacity-60"
            >
              {drawing && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{drawing ? "Drawing winner..." : "Run draw now"}</span>
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
