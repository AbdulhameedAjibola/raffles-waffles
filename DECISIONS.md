# Architecture & UX Decisions — KoloDraw

This document records the core technical, product, and UX decisions for **KoloDraw** so Backend and Frontend engineers build against one coherent contract.

---

## 1. Tech Stack & Runtime
- **Framework**: **Next.js (App Router)** with TypeScript (`strict: true`) and React Server Components for fast first-paint marketplace browsing and API Route Handlers (`app/api/**`) for transactional mutations.
- **Styling**: **Tailwind CSS v4** configured with CSS-first `@theme inline` tokens in `globals.css`, mapping directly to the Light & Dark semantic variables defined in `design-brief.md`. Theme toggle supports `system`, `light`, and `dark` without flash-of-incorrect-theme.
- **Database**: **Node.js 24 built-in `node:sqlite` (`DatabaseSync`)** stored at `./data/kolodraw.db` (gitignored).
  - **Why**: Zero native compilation issues on Windows (`better-sqlite3` / `node-gyp` avoided), zero external DB server setup, synchronous ACID transactions (`BEGIN IMMEDIATE ... COMMIT`) ideal for preventing ticket overselling and double-draw race conditions.
  - **Pragmas on init**: `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;`.
- **Icons & Fonts**: `lucide-react` (1.75px stroke, zero emoji icons) + `next/font/google` (`Bricolage Grotesque`, `Plus Jakarta Sans`, `JetBrains Mono`).

---

## 2. Platform Access Fee (`KoloPass`) & Payment Model
To match the product requirement ("users pay a platform access fee and buy raffle entries") while keeping friction low for Nigerian consumers:

- **KoloPass (Platform Access Fee)**:
  - Fixed **`₦500` for 30 days** of platform access (`pass_expires_at` stored on `users`).
  - **What it unlocks**: Buying tickets in any live raffle draw AND hosting new raffle draws.
  - **UX rule**: Browsing live draws, inspecting odds, and viewing verified winner proofs are **100% public and free**. The KoloPass gate only appears cleanly when a user attempts to buy their first ticket or publish a raffle, and can be activated inside the same inline checkout modal (one-step bundle: `KoloPass ₦500 + Tickets`).
- **Dual Payment Support (Wallet + Direct Simulated Checkout)**:
  - Every user has a **KoloDraw Wallet** (balance in integer Naira, e.g., `₦5,000` — stored as integer Naira or kobo; **decision: store all amounts in integer Naira (`INTEGER`)** since KoloDraw prices are whole Naira like `₦100`, `₦500`, eliminating floating-point rounding bugs).
  - Users can **pay from Wallet** (instant debit) OR **pay directly via simulated Paystack-style inline checkout** (Bank Transfer, Card, or USSD). Direct checkout creates a verified `transactions` record and immediately fulfills the KoloPass / ticket purchase inside a single SQLite transaction.
  - Users can also **Top up wallet** from `/wallet` using the same inline modal.
- **Ledger Integrity**: Every Naira movement (`wallet_topup`, `kolopass_purchase`, `ticket_purchase`, `host_payout`) is recorded in an immutable `transactions` table with a unique reference (`KD-TX-...`).

---

## 3. Provably Fair Cryptographic Draw (`crypto.randomInt`)
Trust is the #1 barrier in Nigerian peer-to-peer raffles. Winner selection must be cryptographically unbiased, atomic, and publicly verifiable:

- **RNG Mechanism**: Use Node.js built-in `node:crypto`:
  - `const winningIndex = crypto.randomInt(0, totalTickets);` (uniform CSPRNG over `[0, totalTickets - 1]`).
  - `const serverSeed = crypto.randomBytes(16).toString('hex');`
- **Deterministic Ticket Mapping**:
  - Each purchased ticket gets a sequential `ticket_number` (`1..N`) per raffle and a human-readable code `KD-{raffleId padded 3}-{ticketNumber padded 4}` (e.g., `KD-001-0184`).
  - `winningTicket = tickets[winningIndex]` (ordered by `ticket_number ASC`).
- **Verification Hash**:
  - Compute `proofHash = crypto.createHash('sha256').update(`${drawId}:${raffleId}:${totalTickets}:${winningIndex}:${winningTicket.code}:${drawnAt}:${serverSeed}`).digest('hex')`.
  - Store the complete proof record in `draw_results` (`draw_id`, `raffle_id`, `winner_user_id`, `winning_ticket_id`, `winning_ticket_code`, `winning_index`, `total_tickets`, `server_seed`, `proof_hash`, `drawn_at`).
- **Idempotency & Triggering**:
  - Wrapped in `BEGIN IMMEDIATE` transaction: verifies `raffle.status === 'active'`, checks `totalTickets > 0`, inserts into `draw_results`, updates `raffles.status = 'completed'`.
  - **Auto-draw on expiry + Host/Demo trigger**: Any read of an expired active raffle (`ends_at <= now`) automatically settles the draw server-side if tickets > 0 (or marks `expired_no_entries` if 0 tickets). Additionally, hosts (or demo evaluators on their own hosted raffles) can click **"Run draw now"** on a raffle with `>= 1` ticket to demonstrate the live cryptographic draw and proof generation without waiting 10 days.

---

## 4. Authentication & Demo Accounts
- **Real Authentication**:
  - Email + password signup/login using `crypto.scryptSync` with per-user 16-byte random salt (`salt:hash`) and `crypto.timingSafeEqual`.
  - Signed HTTP-only, `SameSite=Lax` session cookie (`kd_session`) backed by a `sessions` table in SQLite.
- **One-Click Demo Account Switcher**:
  - Alongside real signup/login, provide a clearly labeled **"Try a demo account"** bar on `/auth` (and quick-switch menu in the header) with 3 realistic Nigerian personas seeded in SQLite:
    1. **Amina Bello** (`amina@kolodraw.ng`) — Active player with **active KoloPass** + `₦12,500` wallet balance + existing tickets.
    2. **Chinedu Okafor** (`chinedu@kolodraw.ng`) — Verified Host (`Ikeja, Lagos`) with **active KoloPass**, `₦45,000` wallet balance, and live hosted draws (including the iPhone 17 Pro Max).
    3. **Tunde Adeyemi** (`tunde@kolodraw.ng`) — New player **without KoloPass** + `₦2,000` wallet balance (ideal for testing the KoloPass activation flow).
  - Real registration creates genuine users in the exact same `users` table with zero special-casing.

---

## 5. Media, Data & UX Guardrails
- **Reliable Local/Generated Visuals**: Never depend on brittle third-party Unsplash URLs that can 404 or rate-limit. Seeded raffles use crisp, self-hosted local SVG/PNG product artwork stored in `public/images/raffles/` (and hosts creating new raffles can choose from curated presets or paste/upload a valid image URL with graceful fallback).
- **Server-Authoritative Time**: Countdowns read ISO-8601 `ends_at` timestamps from SQLite; client timers tick every second using `tabular-nums` and trigger a refresh upon hitting zero.
- **Ticket Cap & Concurrency**: Optional `max_tickets` per raffle is enforced inside a SQLite `BEGIN IMMEDIATE` transaction so concurrent buyers can never exceed the cap.
- **Mobile-FirstErgonomics**:
  - `360px` minimum viewport with zero horizontal overflow.
  - Sticky bottom purchase bar on `/raffles/[id]` on mobile screens (`< 1024px`).
  - All interactive elements meet `>= 44x44px` touch target guidelines and preserve high-contrast `:focus-visible` outlines.
