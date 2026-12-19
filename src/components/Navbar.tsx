"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Ticket,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { formatNaira } from "./Formatters";

type RenderedTheme = "light" | "dark";

function readRenderedTheme(): RenderedTheme {
  if (typeof window === "undefined") return "light";
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  const content = meta?.content?.trim();
  if (content === "dark" || content === "light") return content;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setMobileOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };
  const [theme, setTheme] = useState<RenderedTheme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setTheme(readRenderedTheme());

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      setTheme(readRenderedTheme());
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  const toggleTheme = () => {
    const current = readRenderedTheme();
    const target: RenderedTheme = current === "dark" ? "light" : "dark";
    const systemPrefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    const systemTheme: RenderedTheme = systemPrefersDark ? "dark" : "light";
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="color-scheme"]'
    );

    try {
      if (target === systemTheme) {
        localStorage.removeItem("color-scheme");
        if (meta) meta.content = "light dark";
      } else {
        localStorage.setItem("color-scheme", target);
        if (meta) meta.content = target;
      }
    } catch {
      if (meta) meta.content = target;
    }

    setTheme(target);
  };

  const navLinks = [
    { href: "/", label: "Explore" },
    { href: "/winners", label: "Winners" },
    { href: "/host", label: "Host a draw" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-text-primary transition-colors hover:text-accent-primary"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-accent-primary text-accent-primary-fg">
              <Ticket className="h-4.5 w-4.5" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              KoloDraw
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive(item.href)
                    ? "bg-surface-subtle text-text-primary"
                    : "text-text-secondary hover:bg-surface-subtle/70 hover:text-text-primary"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {!loading && user && (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  user.has_active_pass
                    ? "border-accent-primary/25 bg-accent-subtle text-accent-primary"
                    : "border-accent-warm/30 bg-accent-warm-soft text-accent-warm"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{user.has_active_pass ? "KoloPass active" : "Pass needed"}</span>
              </Link>

              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-border-subtle bg-surface px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums text-text-primary transition-colors hover:border-border-strong"
                title="Wallet balance"
              >
                <Wallet className="h-3.5 w-3.5 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                <span>{formatNaira(user.wallet_balance_ngn)}</span>
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border-subtle bg-surface text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary"
            aria-label={
              mounted && theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            title={
              mounted && theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
          >
            {mounted && theme === "dark" ? (
              <Sun className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {!loading && user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-[10px] bg-accent-primary px-3.5 py-2 text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover"
              >
                <User className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary disabled:opacity-50"
                title="Log out"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden lg:inline">
                  {loggingOut ? "Logging out..." : "Log out"}
                </span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-[10px] bg-accent-primary px-4 py-2 text-sm font-semibold text-accent-primary-fg transition-colors hover:bg-accent-primary-hover sm:inline-flex"
            >
              Sign in
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border-subtle bg-surface text-text-primary md:hidden"
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? (
              <X className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border-subtle bg-surface px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-[8px] px-3 py-2.5 text-sm font-medium ${
                  isActive(item.href)
                    ? "bg-surface-subtle text-text-primary"
                    : "text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 border-t border-border-subtle pt-4">
            {user ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-text-primary">{user.name}</p>
                    <p className="text-xs text-text-muted">{user.city}</p>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-text-primary">
                    {formatNaira(user.wallet_balance_ngn)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-[10px] bg-accent-primary px-3.5 py-2 text-center text-sm font-semibold text-accent-primary-fg"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    disabled={loggingOut}
                    onClick={() => void handleLogout()}
                    className="rounded-[10px] border border-border-strong px-3.5 py-2 text-sm font-medium text-text-secondary disabled:opacity-50"
                  >
                    {loggingOut ? "Logging out..." : "Log out"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-[10px] bg-accent-primary px-4 py-2.5 text-center text-sm font-semibold text-accent-primary-fg"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-[10px] border border-border-strong bg-surface px-4 py-2.5 text-center text-sm font-semibold text-text-primary"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
