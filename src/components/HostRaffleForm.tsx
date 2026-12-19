"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Hash,
  Image as ImageIcon,
  Images,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Ticket,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { formatNaira, formatShortDate } from "@/components/Formatters";
import { assetUrl } from "@/lib/asset-url";
import {
  HOST_ID_TYPES,
  KOLOPASS_DURATION_DAYS,
  KOLOPASS_FEE_NGN,
  RAFFLE_CATEGORIES,
  type HostIdType,
  type PaymentMethod,
} from "@/lib/types";

const CONDITIONS = [
  "Brand New (Sealed)",
  "Open Box",
  "Mint — Like New",
  "Pre-Owned (Good)",
] as const;

const MAX_PHOTOS = 4;

const CURATED_PHOTOS = [
  { url: "/images/raffle-iphone.jpg", label: "iPhone Pro" },
  { url: "/images/raffle-iphone-2.jpg", label: "iPhone Box" },
  { url: "/images/raffle-ps5.jpg", label: "PlayStation 5" },
  { url: "/images/raffle-ps5-2.jpg", label: "PS5 Controller" },
  { url: "/images/raffle-airpods.jpg", label: "AirPods Max" },
  { url: "/images/raffle-airpods-2.jpg", label: "AirPods Side" },
  { url: "/images/raffle-airpods-3.jpg", label: "AirPods Case" },
  { url: "/images/raffle-s25.jpg", label: "Galaxy S25" },
  { url: "/images/raffle-s25-2.jpg", label: "S25 Camera" },
  { url: "/images/raffle-s25-3.jpg", label: "S25 Box" },
  { url: "/images/raffle-macbook.jpg", label: "MacBook Air" },
  { url: "/images/raffle-macbook-2.jpg", label: "MacBook Desk" },
  { url: "/images/raffle-macbook-3.jpg", label: "MacBook Ports" },
  { url: "/images/raffle-teddy.jpg", label: "Plush Bear" },
  { url: "/images/raffle-teddy-2.jpg", label: "Plush Detail" },
] as const;

const ENTRY_FEE_PRESETS = [50, 100, 200, 500, 1000] as const;
const DURATION_PRESETS = [1, 3, 7, 10, 14] as const;
const CITY_SUGGESTIONS = [
  "Ikeja, Lagos",
  "Lekki Phase 1, Lagos",
  "Wuse II, Abuja",
  "GRA, Port Harcourt",
  "Bodija, Ibadan",
] as const;

const PAYMENT_CHANNELS: {
  id: PaymentMethod;
  label: string;
  hint: string;
  icon: typeof Wallet;
}[] = [
  { id: "wallet", label: "KoloDraw wallet", hint: "Instant deduction", icon: Wallet },
  { id: "bank_transfer", label: "Bank transfer", hint: "GTBank / Wema", icon: Building2 },
  { id: "card", label: "Debit card", hint: "Verve / Visa / MC", icon: CreditCard },
  { id: "ussd", label: "USSD", hint: "*737# / *901#", icon: Smartphone },
];

export function HostRaffleForm() {
  const router = useRouter();
  const { user, loading, refreshUser, switchDemo } = useAuth();

  // Form fields (preserved even while activating KoloPass or verifying identity inline)
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(RAFFLE_CATEGORIES[0]);
  const [condition, setCondition] = useState<string>(CONDITIONS[0]);
  const [city, setCity] = useState("Ikeja, Lagos");
  const [selectedImages, setSelectedImages] = useState<string[]>([
    CURATED_PHOTOS[0].url,
  ]);
  const [customImageUrl, setCustomImageUrl] = useState("");
  const [customImageError, setCustomImageError] = useState<string | null>(null);
  const [retailValue, setRetailValue] = useState<string>("2450000");
  const [entryFee, setEntryFee] = useState<string>("100");
  const [durationDays, setDurationDays] = useState<number>(10);
  const [maxTickets, setMaxTickets] = useState<string>("");
  const [description, setDescription] = useState("");

  // Submission & pass activation state
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [demoSwitching, setDemoSwitching] = useState<string | null>(null);

  const [passPaymentMethod, setPassPaymentMethod] = useState<PaymentMethod>("wallet");
  const [activatingPass, setActivatingPass] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);

  // Host Identity Verification (KYC) state
  const [kycFullName, setKycFullName] = useState("");
  const [kycPhone, setKycPhone] = useState("");
  const [kycIdType, setKycIdType] = useState<HostIdType>(HOST_ID_TYPES[0]);
  const [kycIdNumber, setKycIdNumber] = useState("");
  const [kycPickupAddress, setKycPickupAddress] = useState("");
  const [kycCity, setKycCity] = useState("");
  const [verifyingHost, setVerifyingHost] = useState(false);
  const [kycError, setKycError] = useState<string | null>(null);
  const [kycSuccess, setKycSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setKycFullName(user.name);
    setKycCity(user.city || "Ikeja, Lagos");
  }, [user?.id, user?.name, user?.city]);

  const activeImageUrl = selectedImages[0] ?? CURATED_PHOTOS[0].url;

  function togglePresetPhoto(url: string) {
    setCustomImageError(null);
    setSelectedImages((prev) => {
      if (prev.includes(url)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== url);
      }
      if (prev.length >= MAX_PHOTOS) return prev;
      return [...prev, url];
    });
  }

  function handleAddCustomImage() {
    setCustomImageError(null);
    const trimmed = customImageUrl.trim();
    if (!trimmed) {
      setCustomImageError("Paste a direct image link first.");
      return;
    }
    if (
      !trimmed.startsWith("https://") &&
      !trimmed.startsWith("http://") &&
      !trimmed.startsWith("/")
    ) {
      setCustomImageError("Image link must start with https://");
      return;
    }
    if (selectedImages.includes(trimmed)) {
      setCustomImageError("That photo is already added.");
      return;
    }
    if (selectedImages.length >= MAX_PHOTOS) {
      setCustomImageError(`You can attach up to ${MAX_PHOTOS} photos. Remove one first.`);
      return;
    }
    setSelectedImages((prev) => [...prev, trimmed]);
    setCustomImageUrl("");
  }

  function handleRemoveImage(url: string) {
    setCustomImageError(null);
    setSelectedImages((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((item) => item !== url);
    });
  }

  const parsedRetail = Math.max(0, parseInt(retailValue.replace(/[^0-9]/g, ""), 10) || 0);
  const parsedEntryFee = Math.max(0, parseInt(entryFee.replace(/[^0-9]/g, ""), 10) || 0);
  const parsedMaxTickets = maxTickets.trim()
    ? parseInt(maxTickets.replace(/[^0-9]/g, ""), 10) || null
    : null;

  const breakEvenTickets =
    parsedRetail > 0 && parsedEntryFee > 0
      ? Math.ceil(parsedRetail / parsedEntryFee)
      : null;
  const maxGrossPool =
    parsedMaxTickets && parsedEntryFee > 0
      ? parsedMaxTickets * parsedEntryFee
      : null;

  const previewEndDate = new Date(
    Date.now() + durationDays * 24 * 60 * 60 * 1000
  ).toISOString();

  async function handleDemoSwitch(persona: "chinedu" | "tunde") {
    setDemoSwitching(persona);
    try {
      await switchDemo(persona);
    } finally {
      setDemoSwitching(null);
    }
  }

  async function handleActivatePass(e: FormEvent) {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);
    setActivatingPass(true);

    try {
      const res = await fetch("/api/account/pass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: passPaymentMethod }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPassError(
          data.error || "Could not activate KoloPass. Check your payment method and try again."
        );
        return;
      }
      await refreshUser();
      setPassSuccess(
        user?.is_verified_host
          ? "KoloPass is active for 30 days. You can now publish your draw."
          : "KoloPass is active for 30 days! Complete your quick identity check below to publish."
      );
    } catch {
      setPassError("Network error while activating KoloPass. Please try again.");
    } finally {
      setActivatingPass(false);
    }
  }

  async function handleVerifyHost(e: FormEvent) {
    e.preventDefault();
    setKycError(null);
    setKycSuccess(null);

    if (kycFullName.trim().length < 3) {
      setKycError("Enter your full legal name (at least 3 characters).");
      return;
    }
    if (!kycPhone.trim()) {
      setKycError("Enter your Nigerian phone number (for example, 0803 123 4567).");
      return;
    }
    const cleanId = kycIdNumber.trim().replace(/[\s-]+/g, "");
    if (cleanId.length < 6 || cleanId.length > 16) {
      setKycError("ID number should be between 6 and 16 letters or digits.");
      return;
    }
    if (kycPickupAddress.trim().length < 6) {
      setKycError("Enter your full pickup or dispatch street address.");
      return;
    }
    if (kycCity.trim().length < 2) {
      setKycError("Enter your city.");
      return;
    }

    setVerifyingHost(true);
    try {
      const res = await fetch("/api/account/verify-host", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: kycFullName.trim(),
          phone: kycPhone.trim(),
          id_type: kycIdType,
          id_number: cleanId,
          pickup_address: kycPickupAddress.trim(),
          city: kycCity.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setKycError(
          data.error || "Could not verify your details right now. Please check each field and try again."
        );
        return;
      }
      await refreshUser();
      setKycSuccess(
        "You're verified! Your green Verified Host badge is now active and you can publish draws."
      );
    } catch {
      setKycError("Network error while verifying your identity. Please try again.");
    } finally {
      setVerifyingHost(false);
    }
  }

  async function handleCreateRaffle(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 4) {
      setFormError("Enter a clear item title (at least 4 characters).");
      return;
    }
    if (description.trim().length < 15) {
      setFormError(
        "Add a fuller item description (at least 15 characters) covering specs and delivery or pickup terms."
      );
      return;
    }
    if (parsedRetail < 1000) {
      setFormError("Estimated retail value must be at least ₦1,000.");
      return;
    }
    if (parsedEntryFee < 50) {
      setFormError("Entry fee per ticket must be at least ₦50.");
      return;
    }

    if (selectedImages.length === 0) {
      setFormError("Pick at least 1 photo for your item.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/raffles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          condition,
          city: city.trim(),
          image_url: selectedImages[0],
          images: selectedImages,
          retail_value_ngn: parsedRetail,
          entry_fee_ngn: parsedEntryFee,
          max_tickets: parsedMaxTickets,
          duration_days: durationDays,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Could not publish raffle. Review your fields and try again.");
        return;
      }

      router.push(`/raffles/${data.raffle.slug}`);
    } catch {
      setFormError("Network error while publishing your raffle. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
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
          <span className="text-sm font-medium">Checking your KoloDraw account...</span>
        </div>
      </div>
    );
  }

  // Signed-out gate
  if (!user) {
    return (
      <div className="mx-auto max-w-[780px] px-4 py-12 sm:px-6 sm:py-16">
        <div
          className="rounded-[14px] border p-6 sm:p-10"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="mb-6 flex items-center gap-2 text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--accent-primary)" }}>
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>Host a verified draw</span>
          </div>

          <h1
            className="text-2xl font-bold tracking-tight sm:text-3xl"
            style={{
              fontFamily: "var(--font-display)",
              color: "var(--text-primary)",
            }}
          >
            Sign in to list an item on KoloDraw
          </h1>
          <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Have a phone, gadget, or item you want to raffle off? Set your ticket price from ₦50,
            pick how many days entries stay open, and KoloDraw handles ticket sales and picks a
            random winner when time runs out.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/login?next=/host"
              className="inline-flex items-center justify-center rounded-[10px] px-5 py-3 text-sm font-semibold transition-colors"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-fg)",
              }}
            >
              Sign in to host
            </Link>
            <Link
              href="/register?next=/host"
              className="inline-flex items-center justify-center rounded-[10px] border px-5 py-3 text-sm font-semibold transition-colors"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              Create an account
            </Link>
          </div>

          <div
            className="mt-8 border-t pt-6"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              Try hosting immediately with a demo account
            </p>
            <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
              Switch to a verified host with an active KoloPass, or test the KoloPass activation flow
              as a new member.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={demoSwitching !== null}
                onClick={() => handleDemoSwitch("chinedu")}
                className="flex items-start justify-between gap-3 rounded-[10px] border p-4 text-left transition-colors hover:border-[var(--border-strong)] disabled:opacity-60"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                    <span>Chinedu Okafor</span>
                    <BadgeCheck className="h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                    Verified host · Active KoloPass · ₦45,000 wallet
                  </p>
                </div>
                {demoSwitching === "chinedu" && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" style={{ color: "var(--accent-primary)" }} />
                )}
              </button>

              <button
                type="button"
                disabled={demoSwitching !== null}
                onClick={() => handleDemoSwitch("tunde")}
                className="flex items-start justify-between gap-3 rounded-[10px] border p-4 text-left transition-colors hover:border-[var(--border-strong)] disabled:opacity-60"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div>
                  <div className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                    Tunde Adeyemi
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                    New user · No KoloPass yet · ₦2,000 wallet
                  </p>
                </div>
                {demoSwitching === "tunde" && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" style={{ color: "var(--accent-primary)" }} />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const walletInsufficientForPass =
    passPaymentMethod === "wallet" && user.wallet_balance_ngn < KOLOPASS_FEE_NGN;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10">
      {/* Page header */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end" style={{ borderColor: "var(--border-subtle)" }}>
        <div>
          <h1
            className="text-2xl font-bold tracking-tight sm:text-3xl"
            style={{
              fontFamily: "var(--font-display)",
              color: "var(--text-primary)",
            }}
          >
            Host a raffle draw
          </h1>
          <p className="mt-1.5 text-sm sm:text-base" style={{ color: "var(--text-secondary)" }}>
            Turn any item into a live raffle draw — set your ticket price, choose your countdown, and let people enter to win.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
          <div
            className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-medium"
            style={{
              backgroundColor: user.has_active_pass ? "var(--accent-subtle)" : "var(--accent-warm-subtle)",
              borderColor: "var(--border-subtle)",
              color: user.has_active_pass ? "var(--accent-primary)" : "var(--accent-warm)",
            }}
          >
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>
              {user.has_active_pass
                ? `KoloPass active until ${user.pass_expires_at ? formatShortDate(user.pass_expires_at) : "active"}`
                : "Step 1: Activate KoloPass"}
            </span>
          </div>

          {user.is_verified_host ? (
            <div
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold"
              style={{
                backgroundColor: "var(--accent-subtle)",
                borderColor: "var(--accent-primary)",
                color: "var(--accent-primary)",
              }}
            >
              <BadgeCheck className="h-4 w-4" strokeWidth={2} />
              <span>Verified Host</span>
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-medium"
              style={{
                backgroundColor: "var(--accent-warm-subtle)",
                borderColor: "var(--border-subtle)",
                color: "var(--accent-warm)",
              }}
            >
              <UserCheck className="h-4 w-4" strokeWidth={1.75} />
              <span>Step 2: Verify ID</span>
            </div>
          )}
        </div>
      </div>

      {/* Step 1: Inline KoloPass Activation Gate */}
      {!user.has_active_pass && (
        <section
          aria-label="Activate KoloPass"
          className="mb-8 rounded-[14px] border p-5 sm:p-6"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--accent-warm)",
          }}
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ backgroundColor: "var(--accent-warm-subtle)", color: "var(--accent-warm)" }}>
                <Ticket className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Step 1 of 2 · KoloPass membership</span>
              </div>
              <h2
                className="mt-3 text-xl font-bold tracking-tight"
                style={{
                  fontFamily: "var(--font-display)",
                  color: "var(--text-primary)",
                }}
              >
                Activate KoloPass ({formatNaira(KOLOPASS_FEE_NGN)} / {KOLOPASS_DURATION_DAYS} days)
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                ₦500/month — unlocks hosting and auto-enters you into every live draw.
                Activate it right here and anything you type in the form below stays saved.
              </p>
            </div>

            <form onSubmit={handleActivatePass} className="w-full max-w-lg space-y-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PAYMENT_CHANNELS.map((channel) => {
                  const Icon = channel.icon;
                  const selected = passPaymentMethod === channel.id;
                  return (
                    <button
                      key={channel.id}
                      type="button"
                      onClick={() => {
                        setPassPaymentMethod(channel.id);
                        setPassError(null);
                      }}
                      className="flex flex-col items-start rounded-[10px] border p-2.5 text-left transition-colors"
                      style={{
                        backgroundColor: selected ? "var(--accent-subtle)" : "var(--bg-surface-subtle)",
                        borderColor: selected ? "var(--accent-primary)" : "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    >
                      <Icon
                        className="h-4 w-4"
                        style={{ color: selected ? "var(--accent-primary)" : "var(--text-secondary)" }}
                        strokeWidth={1.75}
                      />
                      <span className="mt-1.5 text-xs font-semibold">{channel.label}</span>
                      <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {channel.id === "wallet"
                          ? formatNaira(user.wallet_balance_ngn)
                          : channel.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              {walletInsufficientForPass && (
                <p className="text-xs font-medium" style={{ color: "var(--accent-warm)" }}>
                  Your wallet balance is {formatNaira(user.wallet_balance_ngn)}. Choose Bank transfer,
                  Debit card, or USSD to pay {formatNaira(KOLOPASS_FEE_NGN)} directly.
                </p>
              )}

              {passError && (
                <div
                  className="flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-medium"
                  style={{
                    borderColor: "var(--status-danger)",
                    color: "var(--status-danger)",
                    backgroundColor: "var(--bg-surface-subtle)",
                  }}
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{passError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={activatingPass || walletInsufficientForPass}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-primary-fg)",
                }}
              >
                {activatingPass ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                    <span>Activating KoloPass...</span>
                  </>
                ) : (
                  <span>Activate KoloPass ({formatNaira(KOLOPASS_FEE_NGN)})</span>
                )}
              </button>
            </form>
          </div>
        </section>
      )}

      {passSuccess && (
        <div
          className="mb-6 flex items-center gap-2.5 rounded-[10px] border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--accent-subtle)",
            borderColor: "var(--accent-primary)",
            color: "var(--accent-primary)",
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>{passSuccess}</span>
        </div>
      )}

      {/* Step 2: Host Identity Verification (KYC) Gate */}
      {user.has_active_pass && !user.is_verified_host && (
        <section
          aria-label="Verify your identity to host draws"
          className="mb-8 rounded-[14px] border p-5 sm:p-6"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--accent-primary)",
          }}
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-md">
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--accent-subtle)",
                  color: "var(--accent-primary)",
                }}
              >
                <UserCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Step 2 of 2 · One-time host check</span>
              </div>
              <h2
                className="mt-3 text-xl font-bold tracking-tight"
                style={{
                  fontFamily: "var(--font-display)",
                  color: "var(--text-primary)",
                }}
              >
                Verify your identity to host draws
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Buyers trust draws from real people. Confirm your name, Nigerian phone number,
                and a government ID once to earn your green Verified Host badge and start
                publishing right away.
              </p>
              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
                <span>
                  Your privacy comes first — only the last 4 digits of your ID number are stored
                  for your host record.
                </span>
              </p>
            </div>

            <form onSubmit={handleVerifyHost} className="w-full max-w-xl space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="kyc-full-name"
                    className="block text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Full legal name
                  </label>
                  <input
                    id="kyc-full-name"
                    type="text"
                    required
                    maxLength={100}
                    value={kycFullName}
                    onChange={(e) => setKycFullName(e.target.value)}
                    placeholder="Tunde Adeyemi"
                    className="mt-1 w-full rounded-[10px] border px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                    style={{
                      backgroundColor: "var(--bg-surface-subtle)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyc-phone"
                    className="block text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Nigerian phone number
                  </label>
                  <input
                    id="kyc-phone"
                    type="tel"
                    required
                    value={kycPhone}
                    onChange={(e) => setKycPhone(e.target.value)}
                    placeholder="0803 123 4567"
                    className="mt-1 w-full rounded-[10px] border px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                    style={{
                      backgroundColor: "var(--bg-surface-subtle)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="kyc-id-type"
                    className="block text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Government ID type
                  </label>
                  <select
                    id="kyc-id-type"
                    value={kycIdType}
                    onChange={(e) => setKycIdType(e.target.value as HostIdType)}
                    className="mt-1 w-full rounded-[10px] border px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                    style={{
                      backgroundColor: "var(--bg-surface-subtle)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {HOST_ID_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="kyc-id-number"
                    className="block text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    ID number (6–16 characters)
                  </label>
                  <input
                    id="kyc-id-number"
                    type="text"
                    required
                    minLength={6}
                    maxLength={20}
                    value={kycIdNumber}
                    onChange={(e) => setKycIdNumber(e.target.value)}
                    placeholder="e.g. 12345678901"
                    className="mt-1 w-full rounded-[10px] border px-3 py-2 font-mono text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                    style={{
                      backgroundColor: "var(--bg-surface-subtle)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  />
                  <p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Only the last 4 digits are saved.
                  </p>
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="kyc-address"
                    className="block text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Pickup / dispatch address
                  </label>
                  <input
                    id="kyc-address"
                    type="text"
                    required
                    maxLength={240}
                    value={kycPickupAddress}
                    onChange={(e) => setKycPickupAddress(e.target.value)}
                    placeholder="14 Allen Avenue, Ikeja"
                    className="mt-1 w-full rounded-[10px] border px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                    style={{
                      backgroundColor: "var(--bg-surface-subtle)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyc-city"
                    className="block text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    City
                  </label>
                  <input
                    id="kyc-city"
                    type="text"
                    required
                    maxLength={80}
                    value={kycCity}
                    onChange={(e) => setKycCity(e.target.value)}
                    placeholder="Ikeja, Lagos"
                    className="mt-1 w-full rounded-[10px] border px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                    style={{
                      backgroundColor: "var(--bg-surface-subtle)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
              </div>

              {kycError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-medium"
                  style={{
                    borderColor: "var(--status-danger)",
                    color: "var(--status-danger)",
                    backgroundColor: "var(--bg-surface-subtle)",
                  }}
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{kycError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifyingHost}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-primary-fg)",
                }}
              >
                {verifyingHost ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                    <span>Verifying your identity...</span>
                  </>
                ) : (
                  <>
                    <BadgeCheck className="h-4 w-4" strokeWidth={1.75} />
                    <span>Verify identity &amp; unlock hosting</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </section>
      )}

      {kycSuccess && (
        <div
          className="mb-6 flex items-center gap-2.5 rounded-[10px] border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--accent-subtle)",
            borderColor: "var(--accent-primary)",
            color: "var(--accent-primary)",
          }}
        >
          <BadgeCheck className="h-4 w-4 shrink-0" strokeWidth={2} />
          <span>{kycSuccess}</span>
        </div>
      )}

      {/* Two-column Create Raffle Form + Live Editorial Preview */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <form
          onSubmit={handleCreateRaffle}
          className="space-y-6 rounded-[14px] border p-5 sm:p-7 lg:col-span-7"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {/* Item Title */}
          <div>
            <label
              htmlFor="raffle-title"
              className="block text-sm font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Item title
            </label>
            <input
              id="raffle-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="iPhone 17 Pro Max 256GB — Desert Titanium"
              className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          {/* Category + Condition */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="raffle-category"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Category
              </label>
              <select
                id="raffle-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                {RAFFLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="raffle-condition"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Item condition
              </label>
              <select
                id="raffle-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* City / Location */}
          <div>
            <label
              htmlFor="raffle-city"
              className="block text-sm font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Pickup or dispatch city
            </label>
            <input
              id="raffle-city"
              type="text"
              required
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ikeja, Lagos"
              className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CITY_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setCity(suggestion)}
                  className="rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor:
                      city === suggestion ? "var(--accent-subtle)" : "var(--bg-surface)",
                    borderColor:
                      city === suggestion ? "var(--accent-primary)" : "var(--border-subtle)",
                    color:
                      city === suggestion ? "var(--accent-primary)" : "var(--text-secondary)",
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          {/* Item Photos Picker (up to 4 photos) */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                Item photos
              </label>
              <span
                className="font-mono text-xs font-medium tabular-nums"
                style={{ color: "var(--text-secondary)" }}
              >
                {selectedImages.length} / {MAX_PHOTOS} selected
              </span>
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              Pick up to {MAX_PHOTOS} studio photos below or add your own photo links. The first photo is your cover image.
            </p>

            {/* Selected photos strip */}
            {selectedImages.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {selectedImages.map((url, idx) => (
                  <div
                    key={url}
                    className="relative h-16 w-20 overflow-hidden rounded-[9px] border"
                    style={{
                      borderColor: idx === 0 ? "var(--accent-primary)" : "var(--border-strong)",
                      backgroundColor: "var(--bg-surface-subtle)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={assetUrl(url)}
                      alt={`Selected photo ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    {idx === 0 && (
                      <span
                        className="absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: "var(--accent-primary)",
                          color: "var(--accent-primary-fg)",
                        }}
                      >
                        Cover
                      </span>
                    )}
                    {selectedImages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(url)}
                        aria-label={`Remove photo ${idx + 1}`}
                        className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white transition-opacity hover:bg-black"
                      >
                        <X className="h-3 w-3" strokeWidth={2.25} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Studio presets grid (all 15 curated photos) */}
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {CURATED_PHOTOS.map((photo) => {
                const selectedIndex = selectedImages.indexOf(photo.url);
                const selected = selectedIndex !== -1;
                const atLimit = !selected && selectedImages.length >= MAX_PHOTOS;
                return (
                  <button
                    key={photo.url}
                    type="button"
                    disabled={atLimit}
                    onClick={() => togglePresetPhoto(photo.url)}
                    className="group relative overflow-hidden rounded-[10px] border text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45"
                    style={{
                      borderColor: selected ? "var(--accent-primary)" : "var(--border-subtle)",
                      backgroundColor: "var(--bg-surface-subtle)",
                      boxShadow: selected ? "0 0 0 1px var(--accent-primary)" : undefined,
                    }}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={assetUrl(photo.url)}
                        alt={photo.label}
                        className="h-full w-full object-cover"
                      />
                      {selected && (
                        <span
                          className="absolute right-1.5 top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold"
                          style={{
                            backgroundColor: "var(--accent-primary)",
                            color: "var(--accent-primary-fg)",
                          }}
                        >
                          {selectedIndex + 1}
                        </span>
                      )}
                    </div>
                    <div
                      className="truncate px-1.5 py-1 text-[11px] font-medium"
                      style={{
                        color: selected ? "var(--accent-primary)" : "var(--text-secondary)",
                      }}
                    >
                      {photo.label}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom photo URL input */}
            <div className="mt-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <ImageIcon
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                    strokeWidth={1.75}
                  />
                  <input
                    type="url"
                    value={customImageUrl}
                    onChange={(e) => {
                      setCustomImageUrl(e.target.value);
                      setCustomImageError(null);
                    }}
                    placeholder="Or paste a custom photo URL (https://...)"
                    className="w-full rounded-[10px] border py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                    style={{
                      backgroundColor: "var(--bg-surface-subtle)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomImage}
                  disabled={selectedImages.length >= MAX_PHOTOS}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>Add photo</span>
                </button>
              </div>
              {customImageError && (
                <p className="mt-1 text-xs font-medium" style={{ color: "var(--status-danger)" }}>
                  {customImageError}
                </p>
              )}
            </div>
          </div>

          {/* Retail Value + Entry Fee */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="raffle-retail"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Estimated retail value (₦)
              </label>
              <input
                id="raffle-retail"
                type="number"
                min={1000}
                step={1000}
                required
                value={retailValue}
                onChange={(e) => setRetailValue(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm tabular-nums outline-none transition-colors focus:border-[var(--accent-primary)]"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div>
              <label
                htmlFor="raffle-entry-fee"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Entry fee per ticket (₦)
              </label>
              <input
                id="raffle-entry-fee"
                type="number"
                min={50}
                max={100000}
                step={50}
                required
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm tabular-nums outline-none transition-colors focus:border-[var(--accent-primary)]"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ENTRY_FEE_PRESETS.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setEntryFee(String(amount))}
                    className="rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors"
                    style={{
                      backgroundColor:
                        parsedEntryFee === amount ? "var(--accent-subtle)" : "var(--bg-surface)",
                      borderColor:
                        parsedEntryFee === amount ? "var(--accent-primary)" : "var(--border-subtle)",
                      color:
                        parsedEntryFee === amount ? "var(--accent-primary)" : "var(--text-secondary)",
                    }}
                  >
                    {formatNaira(amount)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Duration + Max Tickets */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="raffle-duration"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Raffle duration (days)
              </label>
              <input
                id="raffle-duration"
                type="number"
                min={1}
                max={60}
                required
                value={durationDays}
                onChange={(e) =>
                  setDurationDays(Math.min(60, Math.max(1, parseInt(e.target.value, 10) || 1)))
                }
                className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm tabular-nums outline-none transition-colors focus:border-[var(--accent-primary)]"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DURATION_PRESETS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDurationDays(days)}
                    className="rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors"
                    style={{
                      backgroundColor:
                        durationDays === days ? "var(--accent-subtle)" : "var(--bg-surface)",
                      borderColor:
                        durationDays === days ? "var(--accent-primary)" : "var(--border-subtle)",
                      color:
                        durationDays === days ? "var(--accent-primary)" : "var(--text-secondary)",
                    }}
                  >
                    {days} {days === 1 ? "day" : "days"}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="raffle-max-tickets"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Max tickets cap <span className="font-normal" style={{ color: "var(--text-muted)" }}>(optional)</span>
              </label>
              <input
                id="raffle-max-tickets"
                type="number"
                min={2}
                max={1000000}
                value={maxTickets}
                onChange={(e) => setMaxTickets(e.target.value)}
                placeholder="e.g. 25000 (leave blank for open)"
                className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm tabular-nums outline-none transition-colors focus:border-[var(--accent-primary)]"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              />
              <p className="mt-1.5 text-xs" style={{ color: "var(--text-muted)" }}>
                Leave blank to accept unlimited entries until the countdown ends.
              </p>
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="raffle-description"
              className="block text-sm font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              Item details &amp; delivery terms
            </label>
            <textarea
              id="raffle-description"
              rows={4}
              required
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include exact specs, factory seal or receipt proof, what is in the box, and whether winner can pick up in person or receive insured nationwide delivery via GIG Logistics."
              className="mt-1.5 w-full rounded-[10px] border px-3.5 py-2.5 text-sm leading-relaxed outline-none transition-colors focus:border-[var(--accent-primary)]"
              style={{
                backgroundColor: "var(--bg-surface-subtle)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          {formError && (
            <div
              className="flex items-start gap-2.5 rounded-[10px] border px-3.5 py-3 text-sm font-medium"
              style={{
                borderColor: "var(--status-danger)",
                color: "var(--status-danger)",
                backgroundColor: "var(--bg-surface-subtle)",
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--border-subtle)" }}>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Every entry gets a unique ticket code, and one winner is picked at random when your countdown ends.
            </p>
            <button
              type="submit"
              disabled={submitting || !user.has_active_pass || !user.is_verified_host}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] px-6 py-3 text-sm font-semibold transition-colors disabled:opacity-50"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-fg)",
              }}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                  <span>Publishing raffle...</span>
                </>
              ) : !user.has_active_pass ? (
                <span>Activate KoloPass above to publish</span>
              ) : !user.is_verified_host ? (
                <span>Verify your identity above to publish</span>
              ) : (
                <span>Publish raffle draw</span>
              )}
            </button>
          </div>
        </form>

        {/* Live Editorial Card & Pool Preview */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide uppercase" style={{ color: "var(--text-muted)" }}>
                Live marketplace card preview
              </span>
              <span className="text-xs font-medium" style={{ color: "var(--accent-primary)" }}>
                Updates as you type
              </span>
            </div>

            <article
              className="overflow-hidden rounded-[14px] border"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden" style={{ backgroundColor: "var(--bg-surface-subtle)" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetUrl(activeImageUrl)}
                  alt={title || "Raffle item preview"}
                  className="h-full w-full object-cover"
                />
                <div
                  className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--accent-primary)",
                    color: "var(--accent-primary-fg)",
                  }}
                >
                  <span>Live</span>
                </div>
                <div
                  className="absolute top-3 right-3 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums"
                  style={{
                    backgroundColor: "rgba(24, 22, 19, 0.82)",
                    color: "#FAF8F5",
                  }}
                >
                  Est. {formatNaira(parsedRetail)}
                </div>
                {selectedImages.length > 1 && (
                  <div
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums"
                    style={{
                      backgroundColor: "rgba(255, 255, 255, 0.94)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <Images className="h-3 w-3" style={{ color: "var(--text-muted)" }} strokeWidth={1.75} />
                    <span>{selectedImages.length} photos</span>
                  </div>
                )}
              </div>

              <div className="p-4">
                <div className="flex items-center gap-1.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                  <span>{category}</span>
                  <span>·</span>
                  <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{city || "Lagos"}</span>
                  {user.is_verified_host && (
                    <BadgeCheck
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: "var(--accent-primary)" }}
                      strokeWidth={1.75}
                    />
                  )}
                </div>

                <h3
                  className="mt-1.5 line-clamp-2 text-lg font-semibold leading-snug"
                  style={{
                    fontFamily: "var(--font-display)",
                    color: "var(--text-primary)",
                  }}
                >
                  {title.trim() || "iPhone 17 Pro Max 256GB — Desert Titanium"}
                </h3>

                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <div>
                    <span
                      className="text-lg font-bold tabular-nums"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {formatNaira(parsedEntryFee)}
                    </span>
                    <span className="ml-1 text-xs" style={{ color: "var(--text-muted)" }}>
                      / entry
                    </span>
                  </div>
                  <div
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums [font-family:var(--font-mono)]"
                    style={{
                      backgroundColor:
                        durationDays <= 1 ? "var(--accent-warm-subtle)" : "var(--bg-surface-subtle)",
                      color:
                        durationDays <= 1 ? "var(--accent-warm)" : "var(--text-secondary)",
                    }}
                  >
                    <Clock className="h-3 w-3" strokeWidth={1.75} />
                    <span>{durationDays}d 00h</span>
                  </div>
                </div>

                <div className="mt-3">
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--bg-surface-subtle)" }}
                  >
                    <div
                      className="h-full w-2 rounded-full"
                      style={{ backgroundColor: "var(--accent-primary)" }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                    <span>
                      {parsedMaxTickets
                        ? `0 / ${parsedMaxTickets.toLocaleString("en-NG")} tickets sold`
                        : "0 entries · Open pool"}
                    </span>
                    <span>{condition}</span>
                  </div>
                </div>
              </div>
            </article>
          </div>

          {/* Pool & Economics Summary */}
          <div
            className="rounded-[14px] border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              <Sparkles className="h-4 w-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
              <span>Pool &amp; schedule summary</span>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt style={{ color: "var(--text-secondary)" }}>Host</dt>
                <dd className="flex items-center gap-1 font-medium" style={{ color: "var(--text-primary)" }}>
                  <span>{user.name}</span>
                  {user.is_verified_host && (
                    <BadgeCheck className="h-4 w-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt style={{ color: "var(--text-secondary)" }}>Break-even tickets</dt>
                <dd className="font-semibold tabular-nums [font-family:var(--font-mono)]" style={{ color: "var(--text-primary)" }}>
                  {breakEvenTickets ? `${breakEvenTickets.toLocaleString("en-NG")} tickets` : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt style={{ color: "var(--text-secondary)" }}>Max gross pool</dt>
                <dd className="font-semibold tabular-nums" style={{ color: "var(--text-primary)" }}>
                  {maxGrossPool ? formatNaira(maxGrossPool) : "Uncapped"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
                <dt className="flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Scheduled close</span>
                </dt>
                <dd className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>
                  {formatShortDate(previewEndDate)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
                  <Hash className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Winner selection</span>
                </dt>
                <dd className="text-xs font-medium" style={{ color: "var(--accent-primary)" }}>
                  Automatic random draw
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
