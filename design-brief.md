# Design Brief — KoloDraw

## 1. Product & Audience Context
- **Brand**: **KoloDraw** — inspired by the *Kolo* (traditional Nigerian community savings box), pairing small everyday contributions (e.g., ₦100) with transparent, provably fair peer-to-peer prize draws.
- **Category**: Peer-to-peer raffle draw marketplace (Nigeria-first).
- **Primary users**:
  - **Participants (Players)**: Everyday Nigerian consumers (18–40, mobile-first on mid-range Android devices over 3G/4G) buying low-cost entries (₦100–₦2,000) for curated items ranging from an iPhone 17 Pro Max to a PlayStation 5, sneakers, or a plush teddy bear. High sensitivity to scam cues and payment reliability.
  - **Hosts (Sellers / Creators)**: Verified individuals and merchants in Lagos, Abuja, Port Harcourt, and Ibadan listing physical goods with a fixed ticket price, ticket cap (optional or open), and strict duration (e.g., 3–14 days).
- **Top user tasks**:
  1. Browse live draws, scan entry fee (`₦100 / entry`), time left, ticket fill progress, and host verification status.
  2. Activate a **KoloPass** (platform access fee) and fund wallet or pay directly via an inline checkout modal to buy 1–25 raffle tickets.
  3. Host a new raffle draw with item photos, retail value, entry fee, duration, and pickup/delivery city.
  4. Track active tickets, watch a draw close, and verify the cryptographically drawn winning ticket code and audit hash.
- **Regional & cultural context**:
  - **Market**: Nigeria (WAT / UTC+1). Currency formatted strictly in Nigerian Naira (`₦100`, `₦1,500`, `₦2,450,000` — no `.00` kobo clutter on whole-Naira prices).
  - **Trust cues**: Nigerian users scrutinize financial apps closely due to historical transfer delays and marketplace scams. Trust is built through Paystack-style inline payment clarity (Bank Transfer, Card, USSD, Wallet), Jiji-style city/neighborhood + verified host badges (`Verified ID`, `Lagos · Ikeja`), PiggyVest-style calm wallet ledgers, and Omaze-style transparent ticket codes + provably fair draw proofs.
  - **Network & hardware**: Mobile-first (`360px` baseline), fast-loading assets, zero heavy WebGL/blur shaders, legible high-contrast typography under outdoor sunlight.
- **Viewport priority**: Mobile-first consumer marketplace with a crisp, spacious desktop editorial grid (`max-w-[1280px]`).

---

## 2. Reference Audit (7 Live Products)

| Product & URL | Bucket | Layout & Nav | Density & Hierarchy | Typography & Color | Notable Components, States & Copy Tone | What Makes It Credible |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [Paystack](https://paystack.com) | Regional (NG Fintech) | Clean top nav; inline modal checkout that keeps users on the merchant domain (zero jarring redirects). | Balanced, spacious checkout; exact Naira total anchors the top-right. | Crisp sans-serif, tabular figures, calm deep navy + clean green confirmation cues on pure white. | Channel switcher (Transfer, Card, USSD) with smart fallback copy when a bank network dips. | Localized Nigerian banking language, instant receipt numbers, and zero clutter. |
| [Jiji.ng](https://jiji.ng) | Regional (NG Commerce) | Top search + category bar; dense 2-col mobile / 4-col desktop listing grid. | High scan density: photo, bold title, prominent `₦` price, micro-location (`Lekki`, `Ikeja`). | Functional sans-serif; green brand accent for verified trust badges on neutral light cards. | `Verified ID` and `CAC Verified` badges, seller tenure (`3+ yrs`), image count pill, direct contact cues. | Micro-location specificity and visible seller verification directly on the listing card. |
| [PiggyVest](https://piggyvest.com) | Regional (NG Fintech) | Bottom tab bar on mobile; modular dashboard cards separating wallet vs. locked savings. | Calm, airy cards with clear primary balance + muted metadata labels. | Warm geometric sans, strong weight contrast, light surfaces with restrained product-coded accents. | Personalized plain greeting (`Good afternoon, Amina`), clear transaction history rows, SSL/audit cues. | Approachable tone without slanginess; financial numbers are unmistakable and unintimidating. |
| [Omaze UK](https://omaze.co.uk) | Category Leader (Raffles) | Hero prize showcase + sticky entry bar; dedicated "Draw Results" and "Our Winners" hub. | Editorial hero + structured entry tiers; clear post-close suspense state. | Bold editorial display paired with clean sans; high-contrast countdown numerals. | 13-digit unique entry codes, self-service winning-code lookup, explicit anti-scam verification guidance. | Publicly verifiable winning codes and clear draw schedules eliminate "rigged" skepticism. |
| [Raffle House](https://rafflehouse.com) | Category Leader (Raffles) | Prize gallery paired with right-hand sticky ticket selector on desktop; bottom sheet on mobile. | Medium density; urgency anchored right above the ticket selector. | High-contrast numerals, crisp white surfaces, dark ink primary CTAs. | Tiered ticket selector (`1`, `5`, `10`, `25` tickets) with live total calculation and countdown clock. | Immediate price-to-odds math and frictionless inline account/ticket tracking. |
| [StockX](https://stockx.com) | Niche / Adjacent (Marketplace) | Filter rail + uniform 4-col product grid; studio-framed item thumbnails. | Data-dense ticker-style product cards (price, activity volume, authenticity tag). | Tight grotesk sans, `tabular-nums`, neutral gray photo backdrops, restrained forest green accent. | `Verified Authentic` badge adjacent to price; explicit multi-step inspection/fulfillment timeline. | Treats high-value secondary items like auditable assets rather than casual classifieds. |
| [Whatnot](https://whatnot.com) | Niche / Adjacent (Live Draws) | High-focus live item card pinned with countdown clock and instant action bar. | Focused single-task action panel; live activity feed alongside item status. | High-contrast dark/light legibility, bold countdown typography. | Real-time countdown urgency, explicit confirmation step to prevent accidental taps, live winner reveal. | Immediate live feedback loops and unmistakable visual state changes when a timer hits zero. |

---

## 3. Synthesis

### Domain Conventions to Respect
- **Price-first, location-aware cards** (from Jiji & StockX): Users scan photo -> item name -> `₦100 / entry` -> retail value -> time remaining -> verified host location (`Ikeja, Lagos`).
- **Inline payment modal** (from Paystack): Never bounce users to a fake external page. KoloPass activation and ticket purchases happen in a crisp inline modal supporting Wallet, Bank Transfer, Card, and USSD simulation.
- **Unique ticket codes & public audit trail** (from Omaze): Every ticket gets a deterministic code (e.g., `KD-4821-0042`) visible in "My Tickets" and verifiable against the published winning code and SHA-256 draw hash.
- **Quick-select ticket bundles** (from Raffle House): Offer `1`, `5`, `10`, and `25` ticket chips with live Naira total and win-odds preview (`5 / 420 tickets · 1.19%`)—without deceptive "countdown resets" or fake scarcity.

### Patterns Worth Adopting
- **Warm editorial marketplace layout**: Asymmetric hero featuring one live high-value draw (with live countdown, real ticket progress, and instant "Enter for ₦100" action) alongside clean marketplace filters—replacing generic SaaS landing pages.
- **Two-part fee clarity**: Make the **KoloPass (₦500 / 30 days platform access)** transparent and frictionless: clearly show pass status in the top bar and inside the checkout modal so users never feel ambushed by hidden fees.
- **Provably Fair Draw Proof drawer**: On closed draws, display a structured verification badge (`Verified Draw · SHA-256`) that expands to show total tickets, winning index, server seed hash, and exact UTC/WAT timestamp.

### Clichés & Anti-Patterns to Avoid (per `slop-catalog.md`)
- **NO purple/indigo/violet gradients**, neon dark-mode glows, or floating mesh blobs.
- **NO "pill badge above centered hero"** opener (`[✨ Welcome to KoloDraw]`).
- **NO gradient-filled headline text** or decorative glassmorphism over solid backgrounds.
- **NO emoji used as UI icons** (use `lucide-react` exclusively with `1.75px` stroke).
- **NO uniform pastel icon circles** or generic 3-card fluff grids.
- **NO Title Case Everywhere** (use **sentence case** across nav, headings, buttons, and labels).
- **NO banned AI marketing buzzwords** (*seamless, elevate, unlock, unleash, empower, revolutionize, game-changer, cutting-edge, robust*).
- **NO hover scaling (`hover:scale-105`)** on cards—use crisp border/background transitions (`150ms`).

### Our Point of View (Differentiation)
1. **Warm sandstone & heritage emerald palette**: Replaces cold blue/purple tech templates with warm parchment (`#FAF8F5`), crisp white surfaces, deep espresso ink (`#181613`), heritage Lagos emerald (`#0F6B4B`), and warm ochre (`#B45309`) for live countdown urgency.
2. **Fintech-grade receipt & draw transparency**: Every ticket purchase and draw result looks like a verifiable bank receipt—monospace ticket IDs, exact `₦` ledger entries, and cryptographic `crypto.randomInt` draw verification.
3. **Editorial restraint meets neighborhood commerce**: High-value tech (`iPhone 17 Pro Max`) sits naturally alongside everyday joy (`Giant Plush Teddy Bear`, `Sony WH-1000XM6`) with authentic Nigerian cities, host profiles, and real odds math.

---

## 4. Derived Design Tokens

### Typography (Google Fonts via `next/font/google`)
- **Display / Headings**: `Bricolage Grotesque` (`--font-display`), fallback: `system-ui, sans-serif` — expressive, warm neo-grotesk that gives KoloDraw unmistakable editorial character without sacrificing mobile legibility. Weights: `600`, `700`. Tracking: `-0.025em` on headings `>= 24px`.
- **Body / UI**: `Plus Jakarta Sans` (`--font-sans`), fallback: `"Noto Sans", system-ui, sans-serif` — clean humanist geometry with crisp Naira (`₦`) glyph support (paired with `Noto Sans` fallback to prevent missing currency glyphs). Weights: `400`, `500`, `600`, `700`.
- **Mono / Numeric**: `JetBrains Mono` (`--font-mono`), fallback: `ui-monospace, monospace` — used strictly for ticket codes (`KD-104-0019`), countdown timers, SHA-256 draw hashes, and ledger references. Always apply `font-variant-numeric: tabular-nums` on prices, counts, and timers.

#### Type Scale
| Token | Size | Line Height | Weight | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `text-xs` | `0.75rem` (12px) | `1rem` (16px) | 500 | Badges, timestamps, micro-location, ticket codes |
| `text-sm` | `0.875rem` (14px) | `1.25rem` (20px) | 400 / 500 | Secondary labels, form helpers, metadata |
| `text-base` | `1rem` (16px) | `1.5rem` (24px) | 400 / 500 | Body copy, inputs, primary buttons |
| `text-lg` | `1.125rem` (18px) | `1.5rem` (24px) | 600 | Raffle card titles, modal headers |
| `text-xl` | `1.25rem` (20px) | `1.75rem` (28px) | 600 | Section headers, wallet balance |
| `text-2xl` | `clamp(1.5rem, 2.2vw, 1.875rem)` | `1.2` | 700 | Page titles, detail item title |
| `text-3xl` | `clamp(2rem, 4vw, 3rem)` | `1.08` | 700 | Hero featured draw headline |

### Color Roles (Light & Dark — WCAG 2.2 AA Verified)

| Token | Light | Dark | Intended Use & Contrast Check |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#FAF8F5` | `#12110F` | Warm parchment / warm obsidian page backdrop |
| `--bg-surface` | `#FFFFFF` | `#1B1916` | Raffle cards, modals, primary panels |
| `--bg-surface-subtle` | `#F2EFE9` | `#24211D` | Filter bars, stat strips, table headers, input fills |
| `--bg-surface-elevated` | `#FFFFFF` | `#2B2823` | Dropdowns, popovers, active drawers |
| `--border-subtle` | `#E5E0D8` | `#2F2B25` | Card hairlines, section dividers |
| `--border-strong` | `#C7BFAF` | `#474139` | Form inputs, focused/hovered card borders |
| `--text-primary` | `#181613` | `#F5F2EC` | Primary ink (Light: `16.8:1`, Dark: `16.8:1`) |
| `--text-secondary` | `#524D46` | `#BDB5A9` | Supporting copy & labels (Light: `7.9:1`, Dark: `9.2:1`) |
| `--text-muted` | `#736C62` | `#8F877B` | Captions, placeholders (Light: `4.8:1`, Dark: `5.2:1`) |
| `--accent-primary` | `#0F6B4B` | `#22A878` | Primary CTA, active nav, verified emerald (Light on white: `6.5:1`; Dark on `#12110F`: `6.2:1`) |
| `--accent-primary-hover` | `#0B553B` | `#2BC08B` | Primary CTA hover state |
| `--accent-primary-fg` | `#FFFFFF` | `#091913` | Text/icon on `accent-primary` (Light: `6.5:1`, Dark: `6.0:1`) |
| `--accent-subtle` | `#E7F5EF` | `#102B20` | Soft emerald tint for pass badges & selected chips |
| `--accent-warm` | `#B45309` | `#F59E0B` | Countdown urgency (`<24h`), featured draw tag (Light: `5.4:1`, Dark: `8.5:1`) |
| `--accent-warm-subtle` | `#FEF3E2` | `#2E200B` | Urgent timer pill background |
| `--status-success` | `#0F6B4B` | `#22A878` | Settled payment, verified winner, active KoloPass |
| `--status-warning` | `#B45309` | `#F59E0B` | Closing soon, KoloPass required |
| `--status-danger` | `#B91C1C` | `#F87171` | Failed action, closed/cancelled, destructive button |
| `--status-info` | `#1D4ED8` | `#60A5FA` | Neutral draw info, pending settlement |
| `--focus-ring` | `#0F6B4B` | `#34D399` | `:focus-visible` 2px solid outline + 2px offset (`>= 4.5:1`) |

### Spacing, Radius, Elevation & Motion
- **Spacing**: `4px` base (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96px`). Tight gaps (`8–12px`) inside cards/controls, medium (`16–24px`) between peer cards, generous (`48–72px`) between page sections.
- **Radius**: `sm: 6px` (badges, inputs), `md: 10px` (buttons, inner boxes), `lg: 14px` (raffle cards, modals), `full: 9999px` (pills, avatars).
- **Elevation**: Border-first (`1px solid var(--border-subtle)`) in both light and dark modes. Subtle shadow (`0 8px 24px -8px rgba(24, 22, 19, 0.08)`) reserved strictly for modals, sticky checkout bar, and popovers. Dark mode uses stepped surface lightness (`#12110F` -> `#1B1916` -> `#2B2823`), zero colored glows.
- **Motion**: `fast: 120ms`, `base: 180ms`, `slow: 240ms`, easing `cubic-bezier(0.2, 0, 0, 1)`. Animate only functional state shifts (modal open, progress fill, tab underline). Disable transforms under `@media (prefers-reduced-motion: reduce)`.
- **Breakpoints & containers**: Mobile-first `360px` -> `640px` (sm) -> `768px` (md) -> `1024px` (lg) -> `1280px` (xl max container). Sticky bottom action bar on mobile raffle detail pages so "Enter draw · ₦100" stays thumb-reachable.

---

## 5. Core Component Patterns

1. **Raffle Card (`RaffleCard`)**:
   - Aspect `4:3` clean product image on `--bg-surface-subtle` with top-left status pill (`Live`, `Closing soon`, or `Winner drawn`) and top-right retail value tag (`Est. ₦2,450,000`).
   - Category & city micro-row: `Phones & Tech · Ikeja, Lagos` + subtle emerald check icon for verified host.
   - Item title (`text-lg`, 2-line clamp max).
   - **Metric split row**: Left = `₦100` `/ entry` (`tabular-nums`, bold); Right = live countdown (`6d 14h 22m`, mono `tabular-nums`, turns `--accent-warm` under 24h).
   - **Ticket progress bar**: 6px slim track (`--bg-surface-subtle` + `--accent-primary` fill) with `312 / 500 tickets sold` (or `312 entries` for uncapped draws).
   - Crisp border transition on hover (`border-strong`), no scale bounce.

2. **Live Countdown (`CountdownTimer`)**:
   - Always rendered in `JetBrains Mono` + `tabular-nums` (`09d : 14h : 32m : 08s` on detail page; compact `9d 14h` on cards).
   - Switches to `--accent-warm` + `--accent-warm-subtle` pill when `< 24 hours` remain, and switches cleanly to `Draw closed` at `00:00:00` (server-authoritative `endsAt`).

3. **Ticket Selector & Odds Preview (`TicketPurchasePanel`)**:
   - Quick-pick chips: `1`, `5`, `10`, `25` entries + custom stepper (`-` / `+`).
   - Live transparent calculation:
     - `5 tickets × ₦100 = ₦500`
     - `Your estimated odds: 5 in 317 (1.58%)`
   - Clear KoloPass check: if user lacks an active KoloPass, shows an inline banner explaining the `₦500` 30-day KoloPass and lets them bundle it in one checkout step.

4. **Inline Payment & KoloPass Modal (`CheckoutModal`)**:
   - Paystack-inspired inline dialog (`<dialog>` / accessible modal) with KoloDraw header, itemized Naira breakdown (e.g., `KoloPass (30 days): ₦500` + `5 Raffle Tickets: ₦500` = `Total: ₦1,000`).
   - Payment channel tabs: **KoloDraw Wallet** (shows live balance + instant top-up), **Bank Transfer** (shows simulated GTBank/Wema dynamic account + "I have sent the transfer"), **Card** (last-4 test card), **USSD** (`*737*...#`).
   - Instant receipt state showing assigned ticket codes (`KD-001-0313` to `KD-001-0317`) and reference ID.

5. **Winner Verification Badge & Proof Drawer (`WinnerVerificationBadge`)**:
   - Shown on completed draws and on the `/winners` ledger.
   - Displays winner's name (e.g., `Chiamaka N.`), winning ticket code (`KD-001-0184`), draw date/time (WAT), and an expandable **Provably Fair Proof** panel containing:
     - Draw ID & RNG method (`Node.js crypto.randomInt`)
     - Total eligible tickets & winning zero-based index
     - SHA-256 verification hash (`sha256(drawId:raffleId:totalTickets:winningIndex:winningCode:serverSeed)`) with a one-click "Copy proof" button.

---

## 6. Voice, Terminology, Sample Data & SEO Plan

### Voice & Copywriting Guidelines
- **Tone**: Direct, warm, transparent, grounded in everyday Nigerian commerce. Zero hype, zero gambling-casino slang ("JACKPOT!", "SPIN TO WIN!"), zero AI filler (*seamless, elevate, unlock*).
- **Casing**: **Sentence case** everywhere (`Enter draw for ₦100`, `Host a raffle`, `My tickets`, `Verify draw result`).
- **Action-specific CTAs**: Name the exact action and Naira amount (`Pay ₦500 for 5 tickets`, `Activate KoloPass (₦500)`, `Publish raffle`).
- **Errors & empty states**: Always state (1) what happened and (2) what to do next (e.g., *"Your wallet balance is ₦200. Top up ₦300 or pay directly via Bank Transfer to buy 5 tickets."*).

### Canonical Domain Terminology
Use these exact terms consistently across UI, API, and database:
- **Raffle** / **Draw** (not "campaign", "contest", or "lotto")
- **Entry** / **Ticket** (e.g., `₦100 / entry`, `5 tickets`)
- **Host** (the person listing the item; not "merchant" or "creator")
- **KoloPass** (the `₦500 / 30 days` platform access fee that unlocks entering draws and hosting)
- **Provably fair proof** (the cryptographic `crypto.randomInt` + SHA-256 verification record)

### Regional Realism (Sample Data)
- **Names**: Chinedu Okafor, Amina Bello, Tunde Adeyemi, Ngozi Eze, Ibrahim Musa, Funke Olawale, Emeka Nwosu, Zainab Danjuma.
- **Locations**: Ikeja, Lagos; Lekki Phase 1, Lagos; Wuse II, Abuja; GRA, Port Harcourt; Bodija, Ibadan; Victoria Island, Lagos.
- **Items & realistic Naira pricing**:
  - *iPhone 17 Pro Max (256GB, Titanium)* — Est. ₦2,450,000 · `₦100 / entry` · 10 days
  - *Giant 120cm Cream Plush Teddy Bear* — Est. ₦45,000 · `₦100 / entry` · 5 days
  - *PlayStation 5 Slim + Extra DualSense* — Est. ₦980,000 · `₦200 / entry` · 7 days
  - *Oraimo SpacePods + PowerBox 400 Bundle* — Est. ₦115,000 · `₦100 / entry` · 4 days
  - *MacBook Air M4 (13-inch, 16GB/256GB)* — Est. ₦1,850,000 · `₦500 / entry` · 12 days
  - *Nike Air Jordan 4 Retro (Size 43)* — Est. ₦260,000 · `₦150 / entry` · 6 days
  - *Closed/Verified Draw*: *Apple Watch Series 10 (46mm)* — Est. ₦720,000 · Won by `Amina B.` with ticket `KD-007-0142`

### SEO Target per Public Route
- `/` (Home / Marketplace): `<title>KoloDraw — Transparent peer-to-peer raffle draws in Nigeria</title>`, `<h1>` focused on live draws from ₦100, `WebSite` + `ItemList` JSON-LD.
- `/raffles/[id]` (Raffle Detail): `<title>{Item Title} — Enter for ₦{price} | KoloDraw</title>`, `Product` / `Offer` JSON-LD with NGN currency.
- `/winners` (Verified Winners Ledger): `<title>Verified draw winners & provably fair proofs | KoloDraw</title>`.
- `/host`, `/wallet`, `/tickets`, `/auth`: Authenticated/transactional views marked `noindex, nofollow`.
