import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SEEDED_RAFFLE_GALLERIES, seedDatabase } from "./seed";

let cachedDb: DatabaseSync | null = null;
let cachedDbPath: string | null = null;

function resolveDbPath(): string {
  const configured = process.env.KOLODRAW_DB_PATH?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  return path.join(process.cwd(), "data", "kolodraw.db");
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'host')),
      city TEXT NOT NULL DEFAULT 'Lagos',
      is_verified_host INTEGER NOT NULL DEFAULT 0,
      wallet_balance_ngn INTEGER NOT NULL DEFAULT 0,
      pass_expires_at TEXT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS host_verifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      id_type TEXT NOT NULL,
      id_number_last4 TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      city TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      verified_at TEXT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS raffles (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      host_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      condition TEXT NOT NULL,
      city TEXT NOT NULL,
      image_url TEXT NOT NULL,
      images_json TEXT NULL,
      retail_value_ngn INTEGER NOT NULL,
      entry_fee_ngn INTEGER NOT NULL,
      max_tickets INTEGER NULL,
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'drawn', 'cancelled')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (host_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY,
      raffle_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      ticket_number INTEGER NOT NULL,
      ticket_code TEXT NOT NULL UNIQUE,
      amount_paid_ngn INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (raffle_id) REFERENCES raffles(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE (raffle_id, ticket_number)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('pass_purchase', 'wallet_topup', 'ticket_purchase', 'host_payout')),
      amount_ngn INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      reference TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      raffle_id TEXT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (raffle_id) REFERENCES raffles(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS draw_results (
      id TEXT PRIMARY KEY,
      raffle_id TEXT NOT NULL UNIQUE,
      winning_ticket_id TEXT NOT NULL,
      winning_ticket_code TEXT NOT NULL,
      winner_user_id TEXT NOT NULL,
      winner_name TEXT NOT NULL,
      winner_city TEXT NOT NULL,
      total_tickets INTEGER NOT NULL,
      winning_index INTEGER NOT NULL,
      server_seed TEXT NOT NULL,
      verification_hash TEXT NOT NULL,
      drawn_at TEXT NOT NULL,
      FOREIGN KEY (raffle_id) REFERENCES raffles(id) ON DELETE CASCADE,
      FOREIGN KEY (winning_ticket_id) REFERENCES tickets(id) ON DELETE RESTRICT,
      FOREIGN KEY (winner_user_id) REFERENCES users(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_host_verifications_status ON host_verifications(status);
    CREATE INDEX IF NOT EXISTS idx_raffles_status_ends ON raffles(status, ends_at);
    CREATE INDEX IF NOT EXISTS idx_raffles_host_id ON raffles(host_id);
    CREATE INDEX IF NOT EXISTS idx_tickets_raffle_num ON tickets(raffle_id, ticket_number);
    CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON tickets(user_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_user_created ON transactions(user_id, created_at DESC);
  `);

  // Safe migration for pre-existing local SQLite databases missing images_json
  const raffleCols = db
    .prepare("PRAGMA table_info(raffles)")
    .all() as unknown as Array<{ name: string }>;
  const hasImagesJson = raffleCols.some((col) => col.name === "images_json");
  if (!hasImagesJson) {
    db.exec("ALTER TABLE raffles ADD COLUMN images_json TEXT NULL");
  }
}

function backfillExistingDatabase(db: DatabaseSync): void {
  // Backfill seeded multi-image galleries on existing databases where images_json IS NULL
  const updateGallery = db.prepare(
    "UPDATE raffles SET images_json = ? WHERE id = ? AND images_json IS NULL"
  );
  for (const [raffleId, gallery] of Object.entries(SEEDED_RAFFLE_GALLERIES)) {
    updateGallery.run(JSON.stringify(gallery), raffleId);
  }

  // Backfill approved host_verifications for seeded verified hosts if missing
  const nowIso = new Date().toISOString();
  const seededHosts = [
    {
      id: "hvf_chinedu1",
      user_id: "usr_chinedu1",
      full_name: "Chinedu Okafor",
      phone: "08034129876",
      id_type: "NIN",
      id_number_last4: "4821",
      pickup_address: "Suite 14, Otigba Plaza, Computer Village, Ikeja",
      city: "Ikeja, Lagos",
    },
    {
      id: "hvf_amina001",
      user_id: "usr_amina001",
      full_name: "Amina Bello",
      phone: "08097651234",
      id_type: "BVN",
      id_number_last4: "7390",
      pickup_address: "Plot 22, Admiralty Way, Lekki Phase 1",
      city: "Lekki Phase 1, Lagos",
    },
  ];

  const checkUser = db.prepare("SELECT id FROM users WHERE id = ?");
  const insertVerification = db.prepare(`
    INSERT OR IGNORE INTO host_verifications (
      id, user_id, full_name, phone, id_type, id_number_last4,
      pickup_address, city, status, verified_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)
  `);

  for (const host of seededHosts) {
    if (checkUser.get(host.user_id)) {
      insertVerification.run(
        host.id,
        host.user_id,
        host.full_name,
        host.phone,
        host.id_type,
        host.id_number_last4,
        host.pickup_address,
        host.city,
        nowIso,
        nowIso
      );
    }
  }
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDbPath();

  if (cachedDb && cachedDbPath === targetPath) {
    return cachedDb;
  }

  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // Ignore close errors on stale handle
    }
    cachedDb = null;
    cachedDbPath = null;
  }

  if (targetPath !== ":memory:") {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(targetPath);
  initializeSchema(db);
  seedDatabase(db);
  backfillExistingDatabase(db);

  cachedDb = db;
  cachedDbPath = targetPath;
  return db;
}

export function closeDb(): void {
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // Ignore close errors
    }
    cachedDb = null;
    cachedDbPath = null;
  }
}
