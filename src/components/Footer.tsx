import Link from "next/link";
import { ShieldCheck, Ticket } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border-subtle bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-text-primary"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-accent-primary text-accent-primary-fg">
                <Ticket className="h-4.5 w-4.5" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight">
                KoloDraw
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-text-secondary">
              Win phones, consoles, laptops, and everyday favourites from just
              ₦50 a ticket — or list your own item and let buyers enter to win.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface-subtle px-3 py-1 text-xs font-medium text-text-secondary">
              <ShieldCheck className="h-3.5 w-3.5 text-accent-primary" strokeWidth={1.75} aria-hidden="true" />
              <span>KoloPass ₦500/mo · Auto-entered into every live draw</span>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-text-primary">
              Marketplace
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-text-secondary">
              <li>
                <Link href="/" className="transition-colors hover:text-text-primary">
                  Explore live draws
                </Link>
              </li>
              <li>
                <Link href="/winners" className="transition-colors hover:text-text-primary">
                  Recent winners
                </Link>
              </li>
              <li>
                <Link href="/host" className="transition-colors hover:text-text-primary">
                  Host a draw
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition-colors hover:text-text-primary">
                  My tickets &amp; wallet
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-text-primary">
              Active hubs
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-text-secondary">
              <li>Ikeja &amp; Lekki, Lagos</li>
              <li>Wuse II, Abuja</li>
              <li>GRA, Port Harcourt</li>
              <li>Bodija, Ibadan</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border-subtle pt-6 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {new Date().getFullYear()} KoloDraw Nigeria. All prices in
            Nigerian Naira (₦). All times shown in WAT (UTC+1).
          </p>
          <p>Demo marketplace with instant simulated Paystack-style checkout.</p>
        </div>
      </div>
    </footer>
  );
}
