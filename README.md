# KoloDraw

**KoloDraw** is a Nigerian peer-to-peer raffle draw marketplace built with **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS v4**, and **TypeScript**, backed by a unified async database layer supporting **MySQL 8+ (`mysql2/promise`)** in production and **SQLite (`node:sqlite`)** for zero-config local development.

Members pay **₦500/month** for **KoloPass** to get automatically entered with 1 free ticket into every live draw, buy extra tickets from **₦50** to boost their odds, verify their identity to host their own draws, and inspect cryptographically verifiable draw results.

---

## Demo Accounts (Pre-Seeded on First Boot)

On first run against an empty MySQL or SQLite database, KoloDraw automatically creates the schema and seeds 3 demo personas, 6 raffle listings (with multi-image galleries), tickets, and 1 already-drawn verified winner:

- **Chinedu Okafor** (`chinedu@kolodraw.ng`) — Verified Host, active KoloPass, ₦45,000 wallet
- **Amina Bello** (`amina@kolodraw.ng`) — Verified Host & active entrant, active KoloPass, ₦12,500 wallet
- **Tunde Adeyemi** (`tunde@kolodraw.ng`) — New member, no KoloPass yet, unverified host, ₦2,000 wallet

*(Demo password for manual sign-in: `KoloDraw2026!`)*

---

## Deploying to Vercel + MySQL (3 Steps)

KoloDraw runs natively on **Vercel** with any managed **MySQL 8+** database (**Railway**, **Aiven**, **PlanetScale**, **AWS RDS**, or **DigitalOcean**).

### Step 1: Provision a MySQL 8+ Database

Create a MySQL database on Railway, Aiven, or PlanetScale and copy its connection URI:

```env
DATABASE_URL="mysql://user:password@host:3306/database_name"
```

*(You do not need to run migrations manually — on cold start, `src/lib/database.ts` automatically applies `db/schema.mysql.sql` with `CREATE TABLE IF NOT EXISTS` and seeds demo data if the `users` table is empty. You can also apply `db/schema.mysql.sql` manually via CLI if preferred.)*

### Step 2: Import into Vercel & Set Environment Variables

1. Import this repository in the [Vercel Dashboard](https://vercel.com/new).
2. In **Project Settings → Environment Variables**, add `DATABASE_URL` (or `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`).
3. Ensure Node.js version is **22.x** (configured automatically via `"engines": { "node": ">=22.5.0" }` in `package.json`).

```env
DATABASE_URL="mysql://user:password@host:3306/kolodraw"

# Or individual variables instead of DATABASE_URL:
# MYSQL_HOST=host
# MYSQL_PORT=3306
# MYSQL_USER=user
# MYSQL_PASSWORD=password
# MYSQL_DATABASE=kolodraw

# Optional: set to 1 to hold host KYC submissions for manual review instead of instant approval
# HOST_KYC_MANUAL_REVIEW=0
```

### Step 3: Deploy & Verify Health

Click **Deploy**. Once live, verify database connectivity at:

```text
GET https://<your-vercel-domain>/api/health
```

Expected response when MySQL is connected:

```json
{ "ok": true, "driver": "mysql", "timestamp": "..." }
```

*(If `DATABASE_URL` is not yet configured on Vercel, KoloDraw gracefully falls back to an ephemeral SQLite database at `/tmp/kolodraw.db` so previews work out of the box.)*

---

## Local Development

Requires **Node.js 22.5+** (uses built-in `node:sqlite` at `data/kolodraw.db` when MySQL env vars are not set).

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

### Useful Scripts

```bash
npm run dev        # Start Next.js dev server on port 3000
npm run typecheck  # Run TypeScript type check
npm run test       # Run Vitest unit & service tests
npm run build      # Production server build
```
