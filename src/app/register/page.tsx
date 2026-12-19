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
  MapPin,
  ShieldCheck,
  User,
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

const NIGERIAN_CITIES = [
  "Ikeja, Lagos",
  "Lekki Phase 1, Lagos",
  "Wuse II, Abuja",
  "GRA, Port Harcourt",
  "Bodija, Ibadan",
  "Victoria Island, Lagos",
] as const;

function getSafeNextPath(nextParam: string | null): string {
  if (!nextParam) return "/dashboard";
  if (nextParam.startsWith("/") && !nextParam.startsWith("//")) {
    return nextParam;
  }
  return "/dashboard";
}

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const { refreshUser, switchDemo } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("Ikeja, Lagos");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (password.length < 6) {
      setError("Use a password with at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          city: city.trim() || "Lagos",
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create your account. Check your details and try again.");
        return;
      }

      await refreshUser();
      router.push(nextPath);
    } catch {
      setError("Network error while creating your account. Please try again.");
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
        {/* Registration Form */}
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
              Create your KoloDraw account
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: "var(--text-secondary)" }}>
              Join transparent peer-to-peer draws across Nigeria with verified ticket codes.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reg-name"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Full name
              </label>
              <div className="relative mt-1.5">
                <User
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  strokeWidth={1.75}
                />
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Funke Olawale"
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
                htmlFor="reg-email"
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
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="funke@example.com"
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
                htmlFor="reg-city"
                className="block text-sm font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                City
              </label>
              <div className="relative mt-1.5">
                <MapPin
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  strokeWidth={1.75}
                />
                <input
                  id="reg-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ikeja, Lagos"
                  className="w-full rounded-[10px] border py-2.5 pr-3.5 pl-10 text-sm outline-none transition-colors focus:border-[var(--accent-primary)]"
                  style={{
                    backgroundColor: "var(--bg-surface-subtle)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {NIGERIAN_CITIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCity(c)}
                    className="rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor:
                        city === c ? "var(--accent-subtle)" : "var(--bg-surface)",
                      borderColor:
                        city === c ? "var(--accent-primary)" : "var(--border-subtle)",
                      color: city === c ? "var(--accent-primary)" : "var(--text-secondary)",
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-password"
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
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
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
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Create account</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
            Already have an account?{" "}
            <Link
              href={nextPath !== "/dashboard" ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
              className="font-semibold hover:underline"
              style={{ color: "var(--accent-primary)" }}
            >
              Sign in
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
            Skip registration and explore KoloDraw with a pre-seeded Nigerian account.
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

export default function RegisterPage() {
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
            <span className="text-sm">Loading registration...</span>
          </div>
        </div>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}
