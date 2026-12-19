"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Gavel,
  Loader2,
  PackageCheck,
  Plus,
  Receipt,
  ShieldCheck,
  Smartphone,
  Ticket,
  Trophy,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CountdownTimer } from "@/components/CountdownTimer";
import { formatNaira, formatShortDate } from "@/components/Formatters";
import { WinnerVerificationBadge } from "@/components/WinnerVerificationBadge";
import {
  KOLOPASS_DURATION_DAYS,
  KOLOPASS_FEE_NGN,
  type PaymentMethod,
  type RaffleSummary,
  type TransactionType,
  type UserDashboardData,
  type UserTicketWithRaffle,
} from "@/lib/types";

type DashboardTab = "tickets" | "hosted" | "wins" | "transactions";

const TOPUP_PRESETS = [1000, 5000, 10000, 25000] as const;

const PASS_METHODS: {
  id: PaymentMethod;
  label: string;
  hint: string;
  icon: typeof Wallet;
}[] = [
  { id: "wallet", label: "KoloDraw wallet", hint: "Instant", icon: Wallet },
  { id: "bank_transfer", label: "Bank transfer", hint: "GTBank / Wema", icon: Building2 },
  { id: "card", label: "Debit card", hint: "Verve / Visa / MC", icon: CreditCard },
  { id: "ussd", label: "USSD", hint: "*737# / *901#", icon: Smartphone },
];

const TOPUP_METHODS: {
  id: Exclude<PaymentMethod, "wallet">;
  label: string;
  hint: string;
  icon: typeof Building2;
}[] = [
  { id: "bank_transfer", label: "Bank transfer", hint: "GTBank / Wema", icon: Building2 },
  { id: "card", label: "Debit card", hint: "Verve / Visa / MC", icon: CreditCard },
  { id: "ussd", label: "USSD", hint: "*737# / *901#", icon: Smartphone },
];

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  wallet: "KoloDraw wallet",
  bank_transfer: "Bank transfer",
  card: "Debit card",
  ussd: "USSD",
};

const TX_TYPE_LABELS: Record<TransactionType, { label: string; isCredit: boolean }> = {
  wallet_topup: { label: "Wallet top-up", isCredit: true },
  pass_purchase: { label: "KoloPass", isCredit: false },
  ticket_purchase: { label: "Raffle tickets", isCredit: false },
  host_payout: { label: "Host payout", isCredit: true },
};

interface GroupedTicketRaffle {
  raffle_id: string;
  raffle_slug: string;
  raffle_title: string;
  raffle_image_url: string;
  raffle_status: UserTicketWithRaffle["raffle_status"];
  raffle_ends_at: string;
  raffle_entry_fee_ngn: number;
  has_winner: boolean;
  total_paid_ngn: number;
  tickets: UserTicketWithRaffle[];
}

export function DashboardClient() {
  const { user, loading: authLoading, refreshUser, switchDemo } = useAuth();

  const [dashboard, setDashboard] = useState<UserDashboardData | null>(null);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>("tickets");
  const [demoSwitching, setDemoSwitching] = useState<string | null>(null);

  // KoloPass dialog state
  const passDialogRef = useRef<HTMLDialogElement>(null);
  const [passMethod, setPassMethod] = useState<PaymentMethod>("wallet");
  const [passSubmitting, setPassSubmitting] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

  // Wallet top-up dialog state
  const walletDialogRef = useRef<HTMLDialogElement>(null);
  const [topupAmount, setTopupAmount] = useState<number>(5000);
  const [topupMethod, setTopupMethod] = useState<Exclude<PaymentMethod, "wallet">>("bank_transfer");
  const [topupSubmitting, setTopupSubmitting] = useState(false);
  const [topupError, setTopupError] = useState<string | null>(null);

  // Close & Draw Winner dialog state
  const drawDialogRef = useRef<HTMLDialogElement>(null);
  const [drawTarget, setDrawTarget] = useState<RaffleSummary | null>(null);
  const [drawSubmitting, setDrawSubmitting] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);

  // Global toast banner
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setFetching(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/account/dashboard", { cache: "no-store" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFetchError(data.error || "Could not load your dashboard. Please refresh.");
        return;
      }
      const data: UserDashboardData = await res.json();
      setDashboard(data);
    } catch {
      setFetchError("Network error while loading your dashboard. Check your connection.");
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      loadDashboard();
    } else if (!authLoading && !user) {
      setDashboard(null);
    }
  }, [authLoading, user, loadDashboard]);

  const groupedTickets = useMemo<GroupedTicketRaffle[]>(() => {
    if (!dashboard) return [];
    const map = new Map<string, GroupedTicketRaffle>();
    for (const ticket of dashboard.tickets) {
      const existing = map.get(ticket.raffle_id);
      if (existing) {
        existing.tickets.push(ticket);
        existing.total_paid_ngn += ticket.amount_paid_ngn;
        if (ticket.is_winner) existing.has_winner = true;
      } else {
        map.set(ticket.raffle_id, {
          raffle_id: ticket.raffle_id,
          raffle_slug: ticket.raffle_slug,
          raffle_title: ticket.raffle_title,
          raffle_image_url: ticket.raffle_image_url,
          raffle_status: ticket.raffle_status,
          raffle_ends_at: ticket.raffle_ends_at,
          raffle_entry_fee_ngn: ticket.raffle_entry_fee_ngn,
          has_winner: ticket.is_winner,
          total_paid_ngn: ticket.amount_paid_ngn,
          tickets: [ticket],
        });
      }
    }
    return Array.from(map.values());
  }, [dashboard]);

  const activeTicketCount = useMemo(() => {
    if (!dashboard) return 0;
    return dashboard.tickets.filter((t) => t.raffle_status === "active").length;
  }, [dashboard]);

  function openPassDialog() {
    setPassError(null);
    if (dashboard && dashboard.user.wallet_balance_ngn < KOLOPASS_FEE_NGN) {
      setPassMethod("bank_transfer");
    } else {
      setPassMethod("wallet");
    }
    passDialogRef.current?.showModal();
  }

  function openWalletDialog() {
    setTopupError(null);
    setTopupAmount(5000);
    walletDialogRef.current?.showModal();
  }

  function openDrawDialog(raffle: RaffleSummary) {
    setDrawError(null);
    setDrawTarget(raffle);
    drawDialogRef.current?.showModal();
  }

  async function handlePassSubmit(e: FormEvent) {
    e.preventDefault();
    setPassError(null);
    setPassSubmitting(true);
    try {
      const res = await fetch("/api/account/pass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: passMethod }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPassError(data.error || "Could not activate KoloPass. Please try again.");
        return;
      }
      passDialogRef.current?.close();
      await Promise.all([refreshUser(), loadDashboard()]);
      setBannerMessage("KoloPass updated for 30 days.");
    } catch {
      setPassError("Network error while activating KoloPass.");
    } finally {
      setPassSubmitting(false);
    }
  }

  async function handleWalletSubmit(e: FormEvent) {
    e.preventDefault();
    setTopupError(null);
    if (!Number.isInteger(topupAmount) || topupAmount < 100) {
      setTopupError("Enter a whole Naira amount of at least ₦100.");
      return;
    }
    setTopupSubmitting(true);
    try {
      const res = await fetch("/api/account/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountNgn: topupAmount,
          paymentMethod: topupMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTopupError(data.error || "Wallet top-up failed. Try another payment method.");
        return;
      }
      walletDialogRef.current?.close();
      await Promise.all([refreshUser(), loadDashboard()]);
      setBannerMessage(`Wallet credited with ${formatNaira(topupAmount)}.`);
    } catch {
      setTopupError("Network error while funding your wallet.");
    } finally {
      setTopupSubmitting(false);
    }
  }

  async function handleConfirmDraw() {
    if (!drawTarget) return;
    setDrawError(null);
    setDrawSubmitting(true);
    try {
      const res = await fetch(`/api/raffles/${drawTarget.slug}/draw`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setDrawError(data.error || "Could not run draw. Ensure at least 1 ticket has been sold.");
        return;
      }
      const drawResult = data.draw_result;
      setDashboard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          hosted_raffles: prev.hosted_raffles.map((r) =>
            r.id === drawTarget.id
              ? { ...r, status: "drawn", draw_result: drawResult }
              : r
          ),
        };
      });
      drawDialogRef.current?.close();
      setDrawTarget(null);
      setBannerMessage(
        `Draw completed for "${drawTarget.title}". Winning ticket: ${drawResult.winning_ticket_code}.`
      );
    } catch {
      setDrawError("Network error while running the draw. Please try again.");
    } finally {
      setDrawSubmitting(false);
    }
  }

  async function handleDemoSwitch(persona: "chinedu" | "amina" | "tunde") {
    setDemoSwitching(persona);
    try {
      await switchDemo(persona);
    } finally {
      setDemoSwitching(null);
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
        <div
          className="flex items-center gap-3 rounded-[14px] border p-8"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.75} />
          <span className="text-sm font-medium">Loading your KoloDraw account...</span>
        </div>
      </div>
    );
  }

  // Signed-out state
  if (!user) {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-12 sm:px-6 sm:py-16">
        <div
          className="rounded-[14px] border p-6 sm:p-10"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <h1
            className="text-2xl font-bold tracking-tight sm:text-3xl"
            style={{
              fontFamily: "var(--font-display)",
              color: "var(--text-primary)",
            }}
          >
            Sign in to view your tickets and wallet
          </h1>
          <p className="mt-2.5 text-base leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Track every ticket code, manage your KoloPass and Naira wallet balance, or close and draw
            winners for raffles you host.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/login?next=/dashboard"
              className="inline-flex items-center justify-center rounded-[10px] px-5 py-3 text-sm font-semibold"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-fg)",
              }}
            >
              Sign in
            </Link>
            <Link
              href="/register?next=/dashboard"
              className="inline-flex items-center justify-center rounded-[10px] border px-5 py-3 text-sm font-semibold"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              Create an account
            </Link>
          </div>

          <div className="mt-8 border-t pt-6" style={{ borderColor: "var(--border-subtle)" }}>
            <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Try KoloDraw instantly with a demo account
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                {
                  id: "chinedu" as const,
                  name: "Chinedu Okafor",
                  meta: "Verified Host · Active KoloPass · ₦45,000",
                  verified: true,
                },
                {
                  id: "amina" as const,
                  name: "Amina Bello",
                  meta: "Active Entrant · Active KoloPass · ₦12,500",
                  verified: false,
                },
                {
                  id: "tunde" as const,
                  name: "Tunde Adeyemi",
                  meta: "New Member · No KoloPass · ₦2,000",
                  verified: false,
                },
              ].map((demo) => (
                <button
                  key={demo.id}
                  type="button"
                  disabled={demoSwitching !== null}
                  onClick={() => handleDemoSwitch(demo.id)}
                  className="flex flex-col justify-between rounded-[10px] border p-3.5 text-left transition-colors hover:border-[var(--border-strong)] disabled:opacity-60"
                  style={{
                    backgroundColor: "var(--bg-surface-subtle)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      {demo.name}
                      {demo.verified && (
                        <BadgeCheck className="h-3.5 w-3.5" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
                      )}
                    </span>
                    {demoSwitching === demo.id && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: "var(--accent-primary)" }} />
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-snug" style={{ color: "var(--text-secondary)" }}>
                    {demo.meta}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const accountUser = dashboard?.user ?? user;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
            Account dashboard
          </p>
          <h1
            className="mt-1 flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl"
            style={{
              fontFamily: "var(--font-display)",
              color: "var(--text-primary)",
            }}
          >
            <span>Welcome back, {accountUser.name.split(" ")[0]}</span>
            {accountUser.is_verified_host && (
              <BadgeCheck
                className="h-6 w-6 shrink-0"
                style={{ color: "var(--accent-primary)" }}
                strokeWidth={1.75}
                aria-label="Verified host"
              />
            )}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
            {accountUser.email} · {accountUser.city}
          </p>
        </div>

        <Link
          href="/host"
          className="inline-flex items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold transition-colors"
          style={{
            backgroundColor: "var(--accent-primary)",
            color: "var(--accent-primary-fg)",
          }}
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>Host a raffle</span>
        </Link>
      </div>

      {bannerMessage && (
        <div
          className="mb-6 flex items-center justify-between gap-3 rounded-[10px] border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--accent-subtle)",
            borderColor: "var(--accent-primary)",
            color: "var(--accent-primary)",
          }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{bannerMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            aria-label="Dismiss notification"
            className="rounded p-1 hover:opacity-80"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {fetchError && (
        <div
          className="mb-6 flex items-center justify-between gap-3 rounded-[10px] border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--status-danger)",
            color: "var(--status-danger)",
          }}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{fetchError}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="rounded-[6px] border px-3 py-1 text-xs font-semibold"
            style={{ borderColor: "var(--status-danger)" }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Top Account & Wallet Summary Strip */}
      <section aria-label="Account and wallet summary" className="grid gap-4 lg:grid-cols-12">
        {/* KoloPass Status Card */}
        <div
          className="flex flex-col justify-between rounded-[14px] border p-5 lg:col-span-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                KoloPass status
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: accountUser.has_active_pass
                    ? "var(--accent-subtle)"
                    : "var(--accent-warm-subtle)",
                  color: accountUser.has_active_pass
                    ? "var(--accent-primary)"
                    : "var(--accent-warm)",
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{accountUser.has_active_pass ? "Active" : "Inactive"}</span>
              </span>
            </div>

            <p
              className="mt-3 text-lg font-bold tracking-tight"
              style={{
                fontFamily: "var(--font-display)",
                color: "var(--text-primary)",
              }}
            >
              {accountUser.has_active_pass && accountUser.pass_expires_at
                ? `Valid until ${formatShortDate(accountUser.pass_expires_at)}`
                : "No active KoloPass"}
            </p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {accountUser.has_active_pass
                ? "Enter any live draw and host unlimited raffles for 30 days."
                : "Activate for ₦500 / 30 days to enter draws and host raffles."}
            </p>
          </div>

          <button
            type="button"
            onClick={openPassDialog}
            className="mt-4 inline-flex w-full items-center justify-center rounded-[10px] border px-4 py-2.5 text-sm font-semibold transition-colors hover:border-[var(--accent-primary)]"
            style={{
              backgroundColor: accountUser.has_active_pass
                ? "var(--bg-surface-subtle)"
                : "var(--accent-primary)",
              borderColor: accountUser.has_active_pass
                ? "var(--border-strong)"
                : "var(--accent-primary)",
              color: accountUser.has_active_pass
                ? "var(--text-primary)"
                : "var(--accent-primary-fg)",
            }}
          >
            {accountUser.has_active_pass
              ? `Extend KoloPass (${formatNaira(KOLOPASS_FEE_NGN)})`
              : `Activate KoloPass (${formatNaira(KOLOPASS_FEE_NGN)})`}
          </button>
        </div>

        {/* Wallet Balance Card */}
        <div
          className="flex flex-col justify-between rounded-[14px] border p-5 lg:col-span-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
                Wallet balance
              </span>
              <Wallet className="h-4 w-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
            </div>

            <p
              className="mt-3 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
              style={{
                fontFamily: "var(--font-display)",
                color: "var(--text-primary)",
              }}
            >
              {formatNaira(accountUser.wallet_balance_ngn)}
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              Available for instant ticket entries and KoloPass renewals.
            </p>
          </div>

          <button
            type="button"
            onClick={openWalletDialog}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] px-4 py-2.5 text-sm font-semibold transition-colors"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-primary-fg)",
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Fund wallet</span>
          </button>
        </div>

        {/* Quick Stats */}
        <div
          className="grid grid-cols-3 divide-x rounded-[14px] border lg:col-span-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex flex-col justify-between p-4 sm:p-5" style={{ borderColor: "var(--border-subtle)" }}>
            <Ticket className="h-4 w-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
            <div className="mt-4">
              <p
                className="text-2xl font-bold tabular-nums"
                style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)" }}
              >
                {fetching && !dashboard ? "—" : activeTicketCount}
              </p>
              <p className="mt-0.5 text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                Active tickets
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between p-4 sm:p-5" style={{ borderColor: "var(--border-subtle)" }}>
            <Gavel className="h-4 w-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
            <div className="mt-4">
              <p
                className="text-2xl font-bold tabular-nums"
                style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)" }}
              >
                {fetching && !dashboard ? "—" : dashboard?.hosted_raffles.length ?? 0}
              </p>
              <p className="mt-0.5 text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                Hosted raffles
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between p-4 sm:p-5" style={{ borderColor: "var(--border-subtle)" }}>
            <Trophy className="h-4 w-4" style={{ color: "var(--accent-warm)" }} strokeWidth={1.75} />
            <div className="mt-4">
              <p
                className="text-2xl font-bold tabular-nums"
                style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)" }}
              >
                {fetching && !dashboard ? "—" : dashboard?.wins.length ?? 0}
              </p>
              <p className="mt-0.5 text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                Draws won
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Tab Navigation */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="mt-8 flex gap-1 overflow-x-auto border-b"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        {(
          [
            {
              id: "tickets" as const,
              label: "My tickets",
              count: dashboard?.tickets.length ?? 0,
              icon: Ticket,
            },
            {
              id: "hosted" as const,
              label: "Hosted raffles",
              count: dashboard?.hosted_raffles.length ?? 0,
              icon: Gavel,
            },
            {
              id: "wins" as const,
              label: "Wins",
              count: dashboard?.wins.length ?? 0,
              icon: Trophy,
            },
            {
              id: "transactions" as const,
              label: "Transactions",
              count: dashboard?.transactions.length ?? 0,
              icon: Receipt,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors"
              style={{
                borderColor: isActive ? "var(--accent-primary)" : "transparent",
                color: isActive ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              <span>{tab.label}</span>
              <span
                className="rounded-full px-2 py-0.5 text-xs tabular-nums"
                style={{
                  backgroundColor: isActive ? "var(--accent-subtle)" : "var(--bg-surface-subtle)",
                  color: isActive ? "var(--accent-primary)" : "var(--text-muted)",
                }}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {fetching && !dashboard ? (
          <div
            className="flex items-center gap-3 rounded-[14px] border p-8"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.75} />
            <span className="text-sm">Loading records...</span>
          </div>
        ) : (
          <>
            {/* TAB 1: MY TICKETS */}
            {activeTab === "tickets" && (
              <div className="space-y-4">
                {groupedTickets.length === 0 ? (
                  <div
                    className="rounded-[14px] border p-8 text-center"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <Ticket className="mx-auto h-8 w-8" style={{ color: "var(--text-muted)" }} strokeWidth={1.5} />
                    <h2 className="mt-3 text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                      No raffle tickets yet
                    </h2>
                    <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
                      Browse live draws from ₦100 and every ticket code you buy will appear here.
                    </p>
                    <Link
                      href="/"
                      className="mt-4 inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2.5 text-sm font-semibold"
                      style={{
                        backgroundColor: "var(--accent-primary)",
                        color: "var(--accent-primary-fg)",
                      }}
                    >
                      <span>Browse live draws</span>
                      <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                    </Link>
                  </div>
                ) : (
                  groupedTickets.map((group) => (
                    <article
                      key={group.raffle_id}
                      className="rounded-[14px] border p-4 sm:p-5"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: group.has_winner
                          ? "var(--accent-primary)"
                          : "var(--border-subtle)",
                      }}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-3.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={group.raffle_image_url}
                            alt={group.raffle_title}
                            className="h-16 w-20 shrink-0 rounded-[10px] object-cover"
                            style={{ backgroundColor: "var(--bg-surface-subtle)" }}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
                                style={{
                                  backgroundColor:
                                    group.raffle_status === "active"
                                      ? "var(--accent-subtle)"
                                      : "var(--bg-surface-subtle)",
                                  color:
                                    group.raffle_status === "active"
                                      ? "var(--accent-primary)"
                                      : "var(--text-secondary)",
                                }}
                              >
                                {group.raffle_status === "active" ? "Live" : group.raffle_status}
                              </span>
                              {group.has_winner && (
                                <span
                                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                                  style={{
                                    backgroundColor: "var(--accent-primary)",
                                    color: "var(--accent-primary-fg)",
                                  }}
                                >
                                  <Trophy className="h-3 w-3" strokeWidth={1.75} />
                                  <span>Winner</span>
                                </span>
                              )}
                              {group.raffle_status === "active" && (
                                <CountdownTimer endsAt={group.raffle_ends_at} compact />
                              )}
                            </div>

                            <Link
                              href={`/raffles/${group.raffle_slug}`}
                              className="mt-1.5 block text-base font-semibold hover:underline"
                              style={{
                                fontFamily: "var(--font-display)",
                                color: "var(--text-primary)",
                              }}
                            >
                              {group.raffle_title}
                            </Link>
                            <p className="mt-0.5 text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
                              {group.tickets.length}{" "}
                              {group.tickets.length === 1 ? "ticket" : "tickets"} · Total paid{" "}
                              {formatNaira(group.total_paid_ngn)}
                            </p>
                          </div>
                        </div>

                        <Link
                          href={`/raffles/${group.raffle_slug}`}
                          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--accent-primary)]"
                          style={{
                            borderColor: "var(--border-strong)",
                            color: "var(--text-primary)",
                          }}
                        >
                          <span>View draw</span>
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Link>
                      </div>

                      <div className="mt-4 border-t pt-3.5" style={{ borderColor: "var(--border-subtle)" }}>
                        <p className="mb-2 text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                          Your ticket codes
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {group.tickets.map((t) => (
                            <span
                              key={t.id}
                              className="inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-semibold tabular-nums [font-family:var(--font-mono)]"
                              style={{
                                backgroundColor: t.is_winner
                                  ? "var(--accent-subtle)"
                                  : "var(--bg-surface-subtle)",
                                borderColor: t.is_winner
                                  ? "var(--accent-primary)"
                                  : "var(--border-subtle)",
                                color: t.is_winner
                                  ? "var(--accent-primary)"
                                  : "var(--text-primary)",
                              }}
                            >
                              {t.is_winner && <Trophy className="h-3 w-3" strokeWidth={1.75} />}
                              {t.ticket_code}
                            </span>
                          ))}
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            )}

            {/* TAB 2: HOSTED RAFFLES */}
            {activeTab === "hosted" && (
              <div className="space-y-4">
                {!dashboard || dashboard.hosted_raffles.length === 0 ? (
                  <div
                    className="rounded-[14px] border p-8 text-center"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <Gavel className="mx-auto h-8 w-8" style={{ color: "var(--text-muted)" }} strokeWidth={1.5} />
                    <h2 className="mt-3 text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                      You have not hosted a raffle yet
                    </h2>
                    <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
                      List an item with a fixed ticket price and draw duration—KoloDraw handles
                      tickets and fair winner verification.
                    </p>
                    <Link
                      href="/host"
                      className="mt-4 inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2.5 text-sm font-semibold"
                      style={{
                        backgroundColor: "var(--accent-primary)",
                        color: "var(--accent-primary-fg)",
                      }}
                    >
                      <Plus className="h-4 w-4" strokeWidth={2} />
                      <span>Host a raffle draw</span>
                    </Link>
                  </div>
                ) : (
                  dashboard.hosted_raffles.map((raffle) => {
                    const grossPool = raffle.tickets_sold * raffle.entry_fee_ngn;
                    const canDraw = raffle.status === "active" && raffle.tickets_sold > 0;
                    return (
                      <article
                        key={raffle.id}
                        className="rounded-[14px] border p-4 sm:p-5"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                          <div className="flex items-start gap-3.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={raffle.image_url}
                              alt={raffle.title}
                              className="h-18 w-24 shrink-0 rounded-[10px] object-cover"
                              style={{ backgroundColor: "var(--bg-surface-subtle)" }}
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className="rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
                                  style={{
                                    backgroundColor:
                                      raffle.status === "active"
                                        ? "var(--accent-subtle)"
                                        : "var(--bg-surface-subtle)",
                                    color:
                                      raffle.status === "active"
                                        ? "var(--accent-primary)"
                                        : "var(--text-secondary)",
                                  }}
                                >
                                  {raffle.status === "active"
                                    ? "Live"
                                    : raffle.status === "drawn"
                                      ? "Winner drawn"
                                      : raffle.status}
                                </span>
                                {raffle.status === "active" && (
                                  <CountdownTimer endsAt={raffle.ends_at} compact />
                                )}
                              </div>

                              <Link
                                href={`/raffles/${raffle.slug}`}
                                className="mt-1.5 block text-base font-semibold hover:underline"
                                style={{
                                  fontFamily: "var(--font-display)",
                                  color: "var(--text-primary)",
                                }}
                              >
                                {raffle.title}
                              </Link>

                              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
                                <span>
                                  Tickets sold:{" "}
                                  <strong style={{ color: "var(--text-primary)" }}>
                                    {raffle.tickets_sold.toLocaleString("en-NG")}
                                    {raffle.max_tickets
                                      ? ` / ${raffle.max_tickets.toLocaleString("en-NG")}`
                                      : ""}
                                  </strong>
                                </span>
                                <span>
                                  Gross pool:{" "}
                                  <strong style={{ color: "var(--text-primary)" }}>
                                    {formatNaira(grossPool)}
                                  </strong>
                                </span>
                                <span>Entry: {formatNaira(raffle.entry_fee_ngn)}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <Link
                              href={`/raffles/${raffle.slug}`}
                              className="inline-flex items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors hover:border-[var(--border-strong)]"
                              style={{
                                borderColor: "var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                            >
                              <span>View listing</span>
                              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </Link>

                            {canDraw && (
                              <button
                                type="button"
                                onClick={() => openDrawDialog(raffle)}
                                className="inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-semibold transition-colors"
                                style={{
                                  backgroundColor: "var(--accent-primary)",
                                  color: "var(--accent-primary-fg)",
                                }}
                              >
                                <Gavel className="h-3.5 w-3.5" strokeWidth={1.75} />
                                <span>Close &amp; draw winner</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {raffle.draw_result && (
                          <div className="mt-4">
                            <WinnerVerificationBadge drawResult={raffle.draw_result} compact />
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 3: WINS */}
            {activeTab === "wins" && (
              <div className="space-y-4">
                {!dashboard || dashboard.wins.length === 0 ? (
                  <div
                    className="rounded-[14px] border p-8 text-center"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <Trophy className="mx-auto h-8 w-8" style={{ color: "var(--text-muted)" }} strokeWidth={1.5} />
                    <h2 className="mt-3 text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                      No wins recorded yet
                    </h2>
                    <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
                      When one of your ticket codes is drawn, your verified proof and claim
                      instructions will appear here.
                    </p>
                  </div>
                ) : (
                  dashboard.wins.map((win) => (
                    <article
                      key={win.draw.id}
                      className="rounded-[14px] border p-5"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-3.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={win.raffle.image_url}
                            alt={win.raffle.title}
                            className="h-18 w-24 shrink-0 rounded-[10px] object-cover"
                            style={{ backgroundColor: "var(--bg-surface-subtle)" }}
                          />
                          <div>
                            <Link
                              href={`/raffles/${win.raffle.slug}`}
                              className="text-lg font-semibold hover:underline"
                              style={{
                                fontFamily: "var(--font-display)",
                                color: "var(--text-primary)",
                              }}
                            >
                              {win.raffle.title}
                            </Link>
                            <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                              Est. {formatNaira(win.raffle.retail_value_ngn)} · Hosted by{" "}
                              {win.raffle.host_name} ({win.raffle.city})
                            </p>
                          </div>
                        </div>

                        <div
                          className="rounded-[10px] border px-3.5 py-2 text-right"
                          style={{
                            backgroundColor: "var(--accent-subtle)",
                            borderColor: "var(--accent-primary)",
                          }}
                        >
                          <p className="text-[11px] font-medium" style={{ color: "var(--text-secondary)" }}>
                            Your winning ticket
                          </p>
                          <p
                            className="text-sm font-bold tabular-nums [font-family:var(--font-mono)]"
                            style={{ color: "var(--accent-primary)" }}
                          >
                            {win.draw.winning_ticket_code}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4">
                        <WinnerVerificationBadge drawResult={win.draw} />
                      </div>

                      <div
                        className="mt-4 flex items-start gap-3 rounded-[10px] border p-3.5 text-xs leading-relaxed"
                        style={{
                          backgroundColor: "var(--bg-surface-subtle)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        <PackageCheck
                          className="mt-0.5 h-4 w-4 shrink-0"
                          style={{ color: "var(--accent-primary)" }}
                          strokeWidth={1.75}
                        />
                        <div>
                          <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                            Delivery &amp; claim instructions
                          </p>
                          <p className="mt-0.5">
                            Present your winning ticket code (
                            <span className="font-semibold [font-family:var(--font-mono)]">
                              {win.draw.winning_ticket_code}
                            </span>
                            ) and a valid Nigerian ID (NIN, driver&apos;s licence, or passport) to
                            coordinate in-person pickup in {win.raffle.city} or insured nationwide
                            delivery via GIG Logistics / DHL Nigeria.
                          </p>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            )}

            {/* TAB 4: TRANSACTIONS */}
            {activeTab === "transactions" && (
              <div
                className="overflow-hidden rounded-[14px] border"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {!dashboard || dashboard.transactions.length === 0 ? (
                  <div className="p-8 text-center">
                    <Receipt className="mx-auto h-8 w-8" style={{ color: "var(--text-muted)" }} strokeWidth={1.5} />
                    <p className="mt-3 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      No transactions yet
                    </p>
                    <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                      Wallet top-ups, KoloPass activations, and ticket purchases are logged here.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                      <thead>
                        <tr
                          className="border-b text-xs font-semibold uppercase tracking-wide"
                          style={{
                            backgroundColor: "var(--bg-surface-subtle)",
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-muted)",
                          }}
                        >
                          <th className="px-4 py-3">Activity</th>
                          <th className="px-4 py-3">Channel</th>
                          <th className="px-4 py-3">Reference</th>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                        {dashboard.transactions.map((tx) => {
                          const meta = TX_TYPE_LABELS[tx.type];
                          return (
                            <tr
                              key={tx.id}
                              style={{ borderColor: "var(--border-subtle)" }}
                            >
                              <td className="px-4 py-3.5">
                                <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                                  {meta.label}
                                </p>
                                <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                                  {tx.description}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                                {PAYMENT_METHOD_LABELS[tx.payment_method] ?? tx.payment_method}
                              </td>
                              <td
                                className="px-4 py-3.5 text-xs [font-family:var(--font-mono)]"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {tx.reference}
                              </td>
                              <td className="px-4 py-3.5 text-xs whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>
                                {formatShortDate(tx.created_at)}
                              </td>
                              <td
                                className="px-4 py-3.5 text-right font-semibold whitespace-nowrap tabular-nums"
                                style={{
                                  color: meta.isCredit
                                    ? "var(--accent-primary)"
                                    : "var(--text-primary)",
                                }}
                              >
                                {meta.isCredit ? "+" : "-"}
                                {formatNaira(tx.amount_ngn)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* NATIVE DIALOG 1: Activate / Extend KoloPass */}
      <dialog
        ref={passDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-[min(92vw,480px)] rounded-[14px] border p-0 backdrop:bg-black/50"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-primary)",
        }}
      >
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--border-subtle)" }}>
          <div>
            <h2
              className="text-lg font-bold"
              style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)" }}
            >
              {accountUser.has_active_pass ? "Extend KoloPass" : "Activate KoloPass"}
            </h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              {formatNaira(KOLOPASS_FEE_NGN)} for {KOLOPASS_DURATION_DAYS} days of platform access
            </p>
          </div>
          <button
            type="button"
            onClick={() => passDialogRef.current?.close()}
            aria-label="Close modal"
            className="rounded-[8px] p-1.5 transition-colors hover:bg-[var(--bg-surface-subtle)]"
            style={{ color: "var(--text-secondary)" }}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handlePassSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-2.5">
            {PASS_METHODS.map((m) => {
              const Icon = m.icon;
              const selected = passMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPassMethod(m.id);
                    setPassError(null);
                  }}
                  className="flex flex-col items-start rounded-[10px] border p-3 text-left transition-colors"
                  style={{
                    backgroundColor: selected ? "var(--accent-subtle)" : "var(--bg-surface-subtle)",
                    borderColor: selected ? "var(--accent-primary)" : "var(--border-subtle)",
                  }}
                >
                  <Icon
                    className="h-4 w-4"
                    style={{ color: selected ? "var(--accent-primary)" : "var(--text-secondary)" }}
                    strokeWidth={1.75}
                  />
                  <span className="mt-1.5 text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                    {m.label}
                  </span>
                  <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {m.id === "wallet" ? formatNaira(accountUser.wallet_balance_ngn) : m.hint}
                  </span>
                </button>
              );
            })}
          </div>

          {passMethod === "wallet" && accountUser.wallet_balance_ngn < KOLOPASS_FEE_NGN && (
            <p className="text-xs font-medium" style={{ color: "var(--accent-warm)" }}>
              Your wallet balance is {formatNaira(accountUser.wallet_balance_ngn)}. Fund your wallet
              or choose Bank transfer, Debit card, or USSD.
            </p>
          )}

          {passError && (
            <div
              className="flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-medium"
              style={{
                borderColor: "var(--status-danger)",
                color: "var(--status-danger)",
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{passError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
            <button
              type="button"
              onClick={() => passDialogRef.current?.close()}
              className="rounded-[10px] border px-4 py-2 text-sm font-semibold"
              style={{
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                passSubmitting ||
                (passMethod === "wallet" && accountUser.wallet_balance_ngn < KOLOPASS_FEE_NGN)
              }
              className="inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold disabled:opacity-50"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-fg)",
              }}
            >
              {passSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Pay {formatNaira(KOLOPASS_FEE_NGN)}</span>
            </button>
          </div>
        </form>
      </dialog>

      {/* NATIVE DIALOG 2: Fund Wallet */}
      <dialog
        ref={walletDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-[min(92vw,480px)] rounded-[14px] border p-0 backdrop:bg-black/50"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-primary)",
        }}
      >
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--border-subtle)" }}>
          <div>
            <h2
              className="text-lg font-bold"
              style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)" }}
            >
              Fund KoloDraw wallet
            </h2>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Current balance: {formatNaira(accountUser.wallet_balance_ngn)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => walletDialogRef.current?.close()}
            aria-label="Close modal"
            className="rounded-[8px] p-1.5 transition-colors hover:bg-[var(--bg-surface-subtle)]"
            style={{ color: "var(--text-secondary)" }}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleWalletSubmit} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="wallet-topup-amount"
              className="block text-xs font-semibold uppercase tracking-wide"
              style={{ color: "var(--text-muted)" }}
            >
              Select amount (₦)
            </label>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {TOPUP_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTopupAmount(amt)}
                  className="rounded-[8px] border py-2 text-xs font-semibold tabular-nums transition-colors"
                  style={{
                    backgroundColor:
                      topupAmount === amt ? "var(--accent-subtle)" : "var(--bg-surface-subtle)",
                    borderColor:
                      topupAmount === amt ? "var(--accent-primary)" : "var(--border-subtle)",
                    color:
                      topupAmount === amt ? "var(--accent-primary)" : "var(--text-primary)",
                  }}
                >
                  {formatNaira(amt)}
                </button>
              ))}
            </div>
            <input
              id="wallet-topup-amount"
              type="number"
              min={100}
              max={5000000}
              step={100}
              required
              value={topupAmount}
              onChange={(e) => setTopupAmount(parseInt(e.target.value, 10) || 0)}
              className="mt-2.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm font-semibold tabular-nums outline-none focus:border-[var(--accent-primary)]"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div>
            <span
              className="block text-xs font-semibold uppercase tracking-wide"
              style={{ color: "var(--text-muted)" }}
            >
              Payment channel
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {TOPUP_METHODS.map((m) => {
                const Icon = m.icon;
                const selected = topupMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTopupMethod(m.id)}
                    className="flex flex-col items-start rounded-[10px] border p-2.5 text-left transition-colors"
                    style={{
                      backgroundColor: selected
                        ? "var(--accent-subtle)"
                        : "var(--bg-surface-subtle)",
                      borderColor: selected ? "var(--accent-primary)" : "var(--border-subtle)",
                    }}
                  >
                    <Icon
                      className="h-4 w-4"
                      style={{ color: selected ? "var(--accent-primary)" : "var(--text-secondary)" }}
                      strokeWidth={1.75}
                    />
                    <span className="mt-1.5 text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                      {m.label}
                    </span>
                    <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {m.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {topupError && (
            <div
              className="flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-medium"
              style={{
                borderColor: "var(--status-danger)",
                color: "var(--status-danger)",
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{topupError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
            <button
              type="button"
              onClick={() => walletDialogRef.current?.close()}
              className="rounded-[10px] border px-4 py-2 text-sm font-semibold"
              style={{
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={topupSubmitting || topupAmount < 100}
              className="inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold disabled:opacity-50"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-fg)",
              }}
            >
              {topupSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Add {formatNaira(Math.max(0, topupAmount))}</span>
            </button>
          </div>
        </form>
      </dialog>

      {/* NATIVE DIALOG 3: Confirm Close & Draw Winner */}
      <dialog
        ref={drawDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-[min(92vw,480px)] rounded-[14px] border p-0 backdrop:bg-black/50"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-primary)",
        }}
      >
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: "var(--border-subtle)" }}>
          <h2
            className="text-lg font-bold"
            style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)" }}
          >
            Close raffle &amp; draw winner
          </h2>
          <button
            type="button"
            onClick={() => drawDialogRef.current?.close()}
            aria-label="Close modal"
            className="rounded-[8px] p-1.5 transition-colors hover:bg-[var(--bg-surface-subtle)]"
            style={{ color: "var(--text-secondary)" }}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {drawTarget && (
            <>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                You are about to close{" "}
                <strong style={{ color: "var(--text-primary)" }}>{drawTarget.title}</strong> and
                randomly select one winning ticket from{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  {drawTarget.tickets_sold.toLocaleString("en-NG")} eligible tickets
                </strong>
                .
              </p>

              <div
                className="rounded-[10px] border p-3.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                  Fair random draw
                </p>
                <p className="mt-1">
                  Closing this draw picks one winning ticket at random from all paid entries and
                  announces the winner immediately on the winners wall. This action cannot be undone.
                </p>
              </div>
            </>
          )}

          {drawError && (
            <div
              className="flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-medium"
              style={{
                borderColor: "var(--status-danger)",
                color: "var(--status-danger)",
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{drawError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
            <button
              type="button"
              onClick={() => drawDialogRef.current?.close()}
              disabled={drawSubmitting}
              className="rounded-[10px] border px-4 py-2 text-sm font-semibold"
              style={{
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              Keep raffle open
            </button>
            <button
              type="button"
              onClick={handleConfirmDraw}
              disabled={drawSubmitting}
              className="inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-semibold disabled:opacity-50"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-fg)",
              }}
            >
              {drawSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Drawing winner...</span>
                </>
              ) : (
                <>
                  <Gavel className="h-4 w-4" strokeWidth={1.75} />
                  <span>Confirm &amp; draw winner</span>
                </>
              )}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
