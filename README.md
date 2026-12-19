# KoloDraw

**KoloDraw** is a Nigerian peer-to-peer raffle draw marketplace built with **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS v4**, and **TypeScript**.

Members pay **₦500/month** for **KoloPass** to get automatically entered with 1 free ticket into every live draw, buy extra tickets from **₦50** to boost their odds, verify their identity to host their own draws, and inspect cryptographically verifiable draw results.

---

## Live Interactive Preview (GitHub Pages)

Visit the static preview deployed automatically from `main`:

**https://abdulhameedajibola.github.io/raffles-waffles/**

In GitHub Pages static preview mode (`STATIC_EXPORT=1`), all interactive flows run directly in your browser using a `localStorage`-backed demo API (`src/lib/static-demo-api.ts`) pre-seeded with the same 3 demo personas and 6 raffle listings:

- **Chinedu Okafor** (`chinedu@kolodraw.ng`) — Verified Host, active KoloPass, ₦45,000 wallet
- **Amina Bello** (`amina@kolodraw.ng`) — Verified Host & active entrant, active KoloPass, ₦12,500 wallet
- **Tunde Adeyemi** (`tunde@kolodraw.ng`) — New member, no KoloPass yet, unverified host, ₦2,000 wallet

*(Demo password for manual sign-in: `KoloDraw2026!`)*

---

## Local Development (Full-Stack Mode)

Requires **Node.js 22.5+** (Node 24 recommended, using built-in `node:sqlite` for zero-config local persistence).

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in your browser. On first boot, KoloDraw automatically initializes and seeds the local SQLite database with the 3 demo personas, 6 raffles, tickets, and a concluded verified draw.

### Useful Scripts

```bash
npm run dev        # Start Next.js dev server on port 3000
npm run typecheck  # Run TypeScript type check
npm run test       # Run Vitest unit & service tests
npm run build      # Production server build (full-stack mode)
node scripts/build-pages.mjs  # Build static GitHub Pages bundle into out/
```

---

## Going Live with MySQL (Production)

KoloDraw supports full-stack production deployments backed by **MySQL 8+** (`mysql2` driver) on platforms like **Vercel**, **Railway**, **Render**, or any Node.js host.

### 1. Provision MySQL & Apply Schema

Create a MySQL database (e.g., on Railway, PlanetScale, AWS RDS, or DigitalOcean) and apply the included schema:

```bash
mysql -h <host> -u <user> -p <database> < db/schema.mysql.sql
```

### 2. Configure Environment Variables

Set either `DATABASE_URL` or individual MySQL variables in your deployment environment:

```env
DATABASE_URL="mysql://user:password@host:3306/kolodraw"

# Or individual variables:
# MYSQL_HOST=host
# MYSQL_PORT=3306
# MYSQL_USER=user
# MYSQL_PASSWORD=password
# MYSQL_DATABASE=kolodraw

# Optional: set to 1 to hold host KYC submissions for manual review instead of instant approval
# HOST_KYC_MANUAL_REVIEW=0
```

### 3. Deploy to Vercel or Railway

- **Vercel**: Import this repository, set `DATABASE_URL` in Project Settings → Environment Variables, and deploy. Verify connectivity at `GET /api/health`.
- **Railway**: Connect the repository, add a Railway MySQL service, link `DATABASE_URL`, and deploy (`npm run build && npm run start`).

---

## Static GitHub Pages Export

To test the GitHub Pages static bundle locally:

```bash
node scripts/build-pages.mjs
```

This script temporarily stashes server-only API routes, strips `force-dynamic` exports, runs `next build` with `STATIC_EXPORT=1` and `NEXT_PUBLIC_BASE_PATH=/raffles-waffles`, writes `out/.nojekyll`, and restores your working tree cleanly.
