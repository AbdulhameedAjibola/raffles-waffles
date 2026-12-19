"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const DEMO_ACCOUNTS = [
  {
    id: "chinedu" as const,
    name: "Chinedu Okafor",
    subtitle: "Verified Host · Active KoloPass · ₦45,000 wallet",
    verified: true,
  },
  {
    id: "amina" as const,
    name: "Amina Bello",
    subtitle: "Active Entrant · Active KoloPass · ₦12,500 wallet",
    verified: false,
  },
  {
    id: "tunde" as const,
    name: "Tunde Adeyemi",
    subtitle: "New Member · No KoloPass yet · ₦2,000 wallet",
    verified: false,
  },
];

function getSafeNextPath(nextParam: string | null): string {
  if (!nextParam) return "/dashboard";
  if (nextParam.startsWith("/") && !nextParam.startsWith("//")) {
    return nextParam;
  }
  return "/dashboard";
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const { refreshUser, switchDemo } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Incorrect email or password. Check your details and try again.");
        return;
      }

      await refreshUser();
      router.push(nextPath);
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(persona: "chinedu" | "amina" | "tunde") {
    setError(null);
    setDemoLoading(persona);
    try {
      await switchDemo(persona);
      router.push(nextPath);
    } catch {
      setError("Could not switch to the demo account. Please try again.");
    } finally {
      setDemoLoading(null);
    }
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-10 sm:px-6 sm:py-14">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Main Sign In Card */}
        <section
          className="rounded-[14px] border p-6 sm:p-8 lg:col-span-7"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="mb-6">
            <h1
              className="text-2xl font-bold tracking-tight sm:text-3xl"
              style={{
                fontFamily: "var(--font-display)",
                color: "var(--text-primary)",
              }}
            >
              Sign in to KoloDraw
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: "var(--text-secondary)" }}>
              Access your ticket codes, Naira wallet, KoloPass, and hosted draws.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  strokeWidth={1.75}
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="amina@kolodraw.ng"
                  className="w-full rounded-[10px] border py-2.5 pr-3.5 pl-10 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                  style={{
                    backgroundColor: "var(--bg-surface-subtle)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  strokeWidth={1.75}
                />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-[10px] border py-2.5 pr-3.5 pl-10 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                  style={{
                    backgroundColor: "var(--bg-surface-subtle)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>

            {error && (
              <div
                className="flex items-start gap-2 rounded-[10px] border px-3.5 py-2.5 text-xs font-medium"
                style={{
                  borderColor: "var(--status-danger)",
                  color: "var(--status-danger)",
                  backgroundColor: "var(--bg-surface-subtle)",
                }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || demoLoading !== null}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-50"
              style={{
                backgroundColor: "var(--accent-primary)",
                color: "var(--accent-primary-fg)",
              }}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
            New to KoloDraw?{" "}
            <Link
              href={nextPath !== "/dashboard" ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
              className="font-semibold hover:underline"
              style={{ color: "var(--accent-primary)" }}
            >
              Create an account
            </Link>
          </p>
        </section>

        {/* Instant Demo Accounts Card */}
        <aside
          className="rounded-[14px] border p-6 lg:col-span-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--accent-primary)" }}>
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
            <span>Demo sandbox</span>
          </div>
          <h2
            className="mt-2 text-lg font-bold tracking-tight"
            style={{
              fontFamily: "var(--font-display)",
              color: "var(--text-primary)",
            }}
          >
            Try KoloDraw instantly (demo accounts)
          </h2>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Sign in with one click to test entering draws, activating KoloPass, or hosting and
            closing a raffle.
          </p>

          <div className="mt-4 space-y-2.5">
            {DEMO_ACCOUNTS.map((demo) => (
              <button
                key={demo.id}
                type="button"
                disabled={submitting || demoLoading !== null}
                onClick={() => handleDemoLogin(demo.id)}
                className="flex w-full items-center justify-between gap-3 rounded-[10px] border p-3.5 text-left transition-colors hover:border-[var(--accent-primary)] disabled:opacity-60"
                style={{
                  backgroundColor: "var(--bg-surface-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                    <span>{demo.name}</span>
                    {demo.verified && (
                      <BadgeCheck
                        className="h-4 w-4 shrink-0"
                        style={{ color: "var(--accent-primary)" }}
                        strokeWidth={1.75}
                      />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                    {demo.subtitle}
                  </p>
                </div>
                {demoLoading === demo.id ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" style={{ color: "var(--accent-primary)" }} />
                ) : (
                  <ArrowRight className="h-4 w-4 shrink-0" style={{ color: "var(--text-muted)" }} strokeWidth={1.75} />
                )}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[980px] px-4 py-12 sm:px-6">
          <div
            className="flex items-center gap-3 rounded-[14px] border p-8"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.75} />
            <span className="text-sm">Loading sign in...</span>
          </div>
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
