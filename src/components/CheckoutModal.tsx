"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Hash,
  Loader2,
  ShieldCheck,
  Ticket as TicketIcon,
  Wallet,
  X,
} from "lucide-react";
import {
  KOLOPASS_DURATION_DAYS,
  KOLOPASS_FEE_NGN,
  type PaymentMethod,
  type RaffleSummary,
  type Ticket,
} from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { formatNaira } from "./Formatters";

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  raffle: Pick<RaffleSummary, "id" | "slug" | "title" | "entry_fee_ngn" | "image_url">;
  quantity: number;
  onSuccess: () => void;
}

interface PurchaseResponse {
  tickets: Ticket[];
  autoEnteredRafflesCount?: number;
  totalChargedNgn: number;
  passActivated: boolean;
  receiptReference: string;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  sublabel: string;
  icon: typeof Wallet;
}> = [
  {
    id: "wallet",
    label: "Wallet balance",
    sublabel: "Instant debit from KoloDraw wallet",
    icon: Wallet,
  },
  {
    id: "card",
    label: "Debit card",
    sublabel: "Visa, Mastercard, Verve (test card)",
    icon: CreditCard,
  },
  {
    id: "bank_transfer",
    label: "Bank transfer",
    sublabel: "Instant Wema / GTBank transfer",
    icon: Building2,
  },
  {
    id: "ussd",
    label: "USSD (*737#)",
    sublabel: "GTBank, Zenith, Access, UBA",
    icon: Hash,
  },
];

export function CheckoutModal({
  open,
  onClose,
  raffle,
  quantity,
  onSuccess,
}: CheckoutModalProps) {
  const { user, refreshUser } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const needsPass = Boolean(user && !user.has_active_pass);
  const passCost = needsPass ? KOLOPASS_FEE_NGN : 0;
  const ticketsCost = quantity * raffle.entry_fee_ngn;
  const totalCost = passCost + ticketsCost;
  const walletSufficient = (user?.wallet_balance_ngn ?? 0) >= totalCost;

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("wallet");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PurchaseResponse | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setError(null);
      setReceipt(null);
      setPaymentMethod(walletSufficient ? "wallet" : "bank_transfer");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, walletSufficient]);

  const handleDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickedOutside =
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom;
    if (clickedOutside) {
      e.currentTarget.close();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submitting) return;
    if (paymentMethod === "wallet" && !walletSufficient) {
      setError(
        `Your wallet balance is ${formatNaira(user.wallet_balance_ngn)}. Switch to Debit card, Bank transfer, or USSD to complete this ${formatNaira(totalCost)} checkout.`
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/raffles/${raffle.slug}/enter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity,
          includePass: needsPass,
          paymentMethod,
        }),
      });

      const data = (await res.json()) as PurchaseResponse & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Payment could not be completed. Please try again.");
        return;
      }

      setReceipt(data);
      await refreshUser();
      onSuccess();
    } catch {
      setError("Network error while confirming payment. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const dialogClosedByAttr = {
    closedby: "any",
  } as React.DialogHTMLAttributes<HTMLDialogElement>;

  return (
    <dialog
      ref={dialogRef}
      {...dialogClosedByAttr}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={handleDialogClick}
      className="w-full max-w-lg overflow-visible p-4"
    >
      <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[14px] border border-border-subtle bg-surface shadow-[0_12px_32px_-8px_rgba(24,22,19,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4">
          <div>
            <p className="text-xs font-medium text-text-muted">
              KoloDraw inline checkout
            </p>
            <h2
              id={titleId}
              className="mt-0.5 font-display text-lg font-bold tracking-tight text-text-primary"
            >
              {receipt ? "Tickets confirmed" : "Confirm your draw entry"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border-subtle text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary"
            aria-label="Close checkout"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {receipt ? (
          <div className="space-y-5 p-5">
            <div className="flex items-start gap-3 rounded-[10px] border border-accent-primary/25 bg-accent-subtle p-4">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-accent-primary"
                strokeWidth={2}
                aria-hidden="true"
              />
              <div className="min-w-0 text-sm">
                <p className="font-semibold text-text-primary">
                  Payment received · {formatNaira(receipt.totalChargedNgn)}
                </p>
                <p className="mt-0.5 text-text-secondary">
                  {receipt.tickets.length} extra ticket
                  {receipt.tickets.length === 1 ? "" : "s"} issued for{" "}
                  <span className="font-medium text-text-primary">
                    {raffle.title}
                  </span>
                  {receipt.passActivated
                    ? ` — plus your ${KOLOPASS_DURATION_DAYS}-day KoloPass is now active and automatically entered you into ${receipt.autoEnteredRafflesCount ?? "all"} live draws!`
                    : "."}
                </p>
                <p className="mt-2 font-mono text-xs text-text-muted">
                  Receipt ref: {receipt.receiptReference}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-text-secondary">
                Your issued ticket codes
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {receipt.tickets.map((ticket) => (
                  <li
                    key={ticket.id}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-border-subtle bg-surface-subtle px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums text-text-primary"
                  >
                    <TicketIcon
                      className="h-3.5 w-3.5 text-accent-primary"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{ticket.ticket_code}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end border-t border-border-subtle pt-4">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="rounded-[10px] bg-accent-primary px-5 py-2.5 text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 p-5">
            <div className="rounded-[10px] border border-border-subtle bg-surface-subtle p-4">
              <p className="line-clamp-1 text-sm font-semibold text-text-primary">
                {raffle.title}
              </p>

              <dl className="mt-3 space-y-2 text-sm">
                {needsPass && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="inline-flex items-center gap-1.5 text-text-secondary">
                      <ShieldCheck
                        className="h-4 w-4 text-accent-primary"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        KoloPass ({KOLOPASS_DURATION_DAYS} days — 1 free entry in every live draw)
                      </span>
                    </dt>
                    <dd className="font-mono font-medium tabular-nums text-text-primary">
                      {formatNaira(passCost)}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-text-secondary">
                    {quantity} ticket{quantity === 1 ? "" : "s"} &times;{" "}
                    {formatNaira(raffle.entry_fee_ngn)}
                  </dt>
                  <dd className="font-mono font-medium tabular-nums text-text-primary">
                    {formatNaira(ticketsCost)}
                  </dd>
                </div>

                <div className="flex items-center justify-between border-t border-border-subtle pt-2.5 text-base font-bold text-text-primary">
                  <dt>Total due</dt>
                  <dd className="font-mono tabular-nums text-accent-primary">
                    {formatNaira(totalCost)}
                  </dd>
                </div>
              </dl>
            </div>

            <fieldset>
              <legend className="text-xs font-semibold text-text-secondary">
                Choose payment channel
              </legend>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {PAYMENT_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const disabled = option.id === "wallet" && !walletSufficient;
                  const selected = paymentMethod === option.id;

                  return (
                    <label
                      key={option.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3 transition-colors ${
                        disabled
                          ? "cursor-not-allowed border-border-subtle bg-surface-subtle/50 opacity-60"
                          : selected
                            ? "border-accent-primary bg-accent-subtle/50"
                            : "border-border-subtle bg-surface hover:border-border-strong"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={option.id}
                        checked={selected}
                        disabled={disabled}
                        onChange={() => setPaymentMethod(option.id)}
                        className="mt-1 accent-accent-primary"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
                          <Icon
                            className="h-4 w-4 shrink-0 text-text-secondary"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>{option.label}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {option.id === "wallet" && user
                            ? `Available: ${formatNaira(user.wallet_balance_ngn)}`
                            : option.sublabel}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {!walletSufficient && user && (
                <p className="mt-2 text-xs text-accent-warm">
                  Wallet balance ({formatNaira(user.wallet_balance_ngn)}) is below{" "}
                  {formatNaira(totalCost)}. Pay directly via Debit card, Bank
                  transfer, or USSD instead.
                </p>
              )}
            </fieldset>

            {paymentMethod === "bank_transfer" && (
              <div className="rounded-[10px] border border-border-subtle bg-surface-subtle p-3.5 text-xs text-text-secondary">
                <p className="font-semibold text-text-primary">
                  Simulated Paystack transfer details
                </p>
                <p className="mt-1 font-mono tabular-nums text-text-primary">
                  Wema Bank · 0248 193 410 · KoloDraw Escrow
                </p>
                <p className="mt-1 text-text-muted">
                  Click the button below to confirm instant transfer settlement
                  for this demo.
                </p>
              </div>
            )}

            {paymentMethod === "card" && (
              <div className="rounded-[10px] border border-border-subtle bg-surface-subtle p-3.5 text-xs text-text-secondary">
                <p className="font-semibold text-text-primary">
                  Saved test card
                </p>
                <p className="mt-1 font-mono tabular-nums text-text-primary">
                  Visa &bull;&bull;&bull;&bull; 4081 · Exp 09/28
                </p>
              </div>
            )}

            {paymentMethod === "ussd" && (
              <div className="rounded-[10px] border border-border-subtle bg-surface-subtle p-3.5 text-xs text-text-secondary">
                <p className="font-semibold text-text-primary">
                  Dial USSD code on your phone
                </p>
                <p className="mt-1 font-mono tabular-nums text-text-primary">
                  *737*000*{totalCost}#
                </p>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-[10px] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger"
              >
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="rounded-[10px] border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-accent-primary px-5 py-2.5 text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover disabled:opacity-60"
              >
                {submitting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {submitting
                    ? "Confirming payment..."
                    : `Pay ${formatNaira(totalCost)} for ${quantity} ticket${quantity === 1 ? "" : "s"}`}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
