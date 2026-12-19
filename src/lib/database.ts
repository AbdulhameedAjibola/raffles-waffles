import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { getMysqlPool, isMysqlConfigured } from "./mysql";
import { backfillSeededData, seedDatabaseIfEmpty } from "./seed";

export interface DbExecutor {
  driver: "mysql" | "sqlite";
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  execute(sql: string, params?: unknown[]): Promise<{ changes: number }>;
}

const ISO_UTC_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

function normalizeMysqlParam(value: unknown): string | number | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number") return value;
  if (value instanceof Date) {
    return value.toISOString().replace("T", " ").replace("Z", "");
  }
  if (typeof value === "string") {
    if (ISO_UTC_REGEX.test(value)) {
      return value.replace("T", " ").replace("Z", "");
    }
    return value;
  }
  return String(value);
}

function normalizeSqliteParam(value: unknown): SQLInputValue {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number" || typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function normalizeMysqlRow<T>(row: Record<string, unknown>): T {
  const normalized: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(row)) {
    if (val instanceof Date) {
      normalized[key] = val.toISOString();
    } else if (Buffer.isBuffer(val)) {
      normalized[key] = val.toString("utf8");
    } else if (key === "images_json" && val !== null && typeof val === "object") {
      normalized[key] = JSON.stringify(val);
    } else {
      normalized[key] = val;
    }
  }
  return normalized as T;
}

function createMysqlExecutor(client: Pool | PoolConnection): DbExecutor {
  return {
    driver: "mysql",
    async query<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<T[]> {
      const normalized = params.map(normalizeMysqlParam);
      const [rows] = await client.query<RowDataPacket[]>(sql, normalized);
      return rows.map((row) => normalizeMysqlRow<T>(row as Record<string, unknown>));
    },
    async queryOne<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<T | undefined> {
      const rows = await this.query<T>(sql, params);
      return rows[0];
    },
    async execute(
      sql: string,
      params: unknown[] = []
    ): Promise<{ changes: number }> {
      const normalized = params.map(normalizeMysqlParam);
      const [result] = await client.query<ResultSetHeader>(sql, normalized);
      return { changes: Number(result.affectedRows ?? 0) };
    },
  };
}

function createSqliteExecutor(db: DatabaseSync): DbExecutor {
  return {
    driver: "sqlite",
    async query<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<T[]> {
      const normalized = params.map(normalizeSqliteParam);
      return db.prepare(sql).all(...normalized) as unknown as T[];
    },
    async queryOne<T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ): Promise<T | undefined> {
      const normalized = params.map(normalizeSqliteParam);
      return db.prepare(sql).get(...normalized) as unknown as T | undefined;
    },
    async execute(
      sql: string,
      params: unknown[] = []
    ): Promise<{ changes: number }> {
      const normalized = params.map(normalizeSqliteParam);
      const info = db.prepare(sql).run(...normalized);
      return { changes: Number(info.changes ?? 0) };
    },
  };
}

function resolveSqlitePath(): string {
  const configured = process.env.KOLODRAW_DB_PATH?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  if (process.env.VERCEL) {
    return path.join("/tmp", "kolodraw.db");
  }
  return path.join(process.cwd(), "data", "kolodraw.db");
}

function getCurrentConfigSignature(): string {
  if (isMysqlConfigured()) {
    return [
      "mysql",
      process.env.DATABASE_URL?.trim() ?? "",
      process.env.MYSQL_HOST?.trim() ?? "",
      process.env.MYSQL_PORT?.trim() ?? "",
      process.env.MYSQL_USER?.trim() ?? "",
      process.env.MYSQL_DATABASE?.trim() ?? "",
    ].join("|");
  }
  return `sqlite|${resolveSqlitePath()}`;
}

function initializeSqliteSchema(db: DatabaseSync): void {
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

async function initializeMysqlSchema(pool: Pool): Promise<void> {
  const schemaPath = path.join(process.cwd(), "db", "schema.mysql.sql");
  const rawSql = fs.readFileSync(schemaPath, "utf8");

  const strippedSql = rawSql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  const statements = strippedSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((stmt) => stmt.trim())
    .filter((stmt) => {
      if (stmt.length === 0) return false;
      // Skip CREATE DATABASE and USE statements when running against a managed DB
      // (Railway, Aiven, PlanetScale, etc.) where the database is already selected in DATABASE_URL.
      if (/^CREATE\s+DATABASE\b/i.test(stmt)) return false;
      if (/^USE\s+/i.test(stmt)) return false;
      return true;
    });

  const conn = await pool.getConnection();
  try {
    for (const statement of statements) {
      await conn.query(statement);
    }
  } finally {
    conn.release();
  }
}

let cachedSignature: string | null = null;
let cachedSqliteDb: DatabaseSync | null = null;
let cachedExecutor: DbExecutor | null = null;
let initPromise: Promise<DbExecutor> | null = null;

function closeSqliteHandle(): void {
  if (cachedSqliteDb) {
    try {
      cachedSqliteDb.close();
    } catch {
      // Ignore close errors
    }
    cachedSqliteDb = null;
  }
}

export function resetDatabaseForTests(): void {
  closeSqliteHandle();
  cachedExecutor = null;
  cachedSignature = null;
  initPromise = null;
}

async function ensureInitialized(): Promise<DbExecutor> {
  const signature = getCurrentConfigSignature();

  if (cachedExecutor && cachedSignature === signature) {
    return cachedExecutor;
  }

  if (initPromise && cachedSignature === signature) {
    return initPromise;
  }

  // Configuration changed (e.g., new test DB path)
  closeSqliteHandle();
  cachedExecutor = null;
  cachedSignature = signature;

  initPromise = (async () => {
    try {
      if (isMysqlConfigured()) {
        const pool = getMysqlPool();
        await initializeMysqlSchema(pool);
        const executor = createMysqlExecutor(pool);
        await seedDatabaseIfEmpty(executor);
        await backfillSeededData(executor);
        cachedExecutor = executor;
        return executor;
      }

      const targetPath = resolveSqlitePath();
      if (targetPath !== ":memory:") {
        const dir = path.dirname(targetPath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
      }

      const db = new DatabaseSync(targetPath);
      initializeSqliteSchema(db);
      const executor = createSqliteExecutor(db);
      await seedDatabaseIfEmpty(executor);
      await backfillSeededData(executor);

      cachedSqliteDb = db;
      cachedExecutor = executor;
      return executor;
    } catch (err) {
      cachedSignature = null;
      cachedExecutor = null;
      initPromise = null;
      closeSqliteHandle();
      throw err;
    }
  })();

  return initPromise;
}

export async function getDbExecutor(): Promise<DbExecutor> {
  return ensureInitialized();
}

export async function withTransaction<T>(
  fn: (tx: DbExecutor) => Promise<T>
): Promise<T> {
  const executor = await ensureInitialized();

  if (executor.driver === "mysql") {
    const pool = getMysqlPool();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const txExecutor = createMysqlExecutor(conn);
      const result = await fn(txExecutor);
      await conn.commit();
      return result;
    } catch (err) {
      try {
        await conn.rollback();
      } catch {
        // Ignore rollback errors after original failure
      }
      throw err;
    } finally {
      conn.release();
    }
  }

  if (!cachedSqliteDb) {
    throw new Error("SQLite database handle is not initialized.");
  }

  const db = cachedSqliteDb;
  db.exec("BEGIN IMMEDIATE");
  try {
    const txExecutor = createSqliteExecutor(db);
    const result = await fn(txExecutor);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback errors after original failure
    }
    throw err;
  }
}
