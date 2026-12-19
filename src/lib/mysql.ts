import fs from "node:fs";
import path from "node:path";
import mysql, { type Pool, type PoolOptions } from "mysql2/promise";

let cachedPool: Pool | null = null;
let cachedPoolSignature: string | null = null;

function getMysqlConfigSignature(): string {
  return [
    process.env.DATABASE_URL?.trim() ?? "",
    process.env.MYSQL_HOST?.trim() ?? "",
    process.env.MYSQL_PORT?.trim() ?? "",
    process.env.MYSQL_USER?.trim() ?? "",
    process.env.MYSQL_PASSWORD ?? "",
    process.env.MYSQL_DATABASE?.trim() ?? "",
  ].join("|");
}

export function isMysqlConfigured(): boolean {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl && /^mysql2?:\/\//i.test(databaseUrl)) {
    return true;
  }

  const host = process.env.MYSQL_HOST?.trim();
  const user = process.env.MYSQL_USER?.trim();
  const database = process.env.MYSQL_DATABASE?.trim();
  return Boolean(host && user && database);
}

function buildPoolOptions(): PoolOptions {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl && /^mysql2?:\/\//i.test(databaseUrl)) {
    const parsed = new URL(databaseUrl);
    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 3306,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, "") || undefined,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: "utf8mb4",
      timezone: "Z",
      multipleStatements: false,
    };
  }

  const host = process.env.MYSQL_HOST?.trim();
  const user = process.env.MYSQL_USER?.trim();
  const database = process.env.MYSQL_DATABASE?.trim();

  if (!host || !user || !database) {
    throw new Error(
      "MySQL is not configured. Set DATABASE_URL or MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE."
    );
  }

  const port = process.env.MYSQL_PORT?.trim()
    ? Number(process.env.MYSQL_PORT.trim())
    : 3306;

  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 3306,
    user,
    password: process.env.MYSQL_PASSWORD ?? "",
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: "utf8mb4",
    timezone: "Z",
    multipleStatements: false,
  };
}

export function getMysqlPool(): Pool {
  const signature = getMysqlConfigSignature();
  if (cachedPool && cachedPoolSignature === signature) {
    return cachedPool;
  }

  if (cachedPool) {
    void cachedPool.end().catch(() => {
      // Ignore pool teardown errors on config reload
    });
    cachedPool = null;
    cachedPoolSignature = null;
  }

  cachedPool = mysql.createPool(buildPoolOptions());
  cachedPoolSignature = signature;
  return cachedPool;
}

export interface DatabaseHealthStatus {
  ok: boolean;
  driver: "mysql" | "sqlite";
  timestamp: string;
  error?: string;
}

export async function checkDatabaseHealth(): Promise<DatabaseHealthStatus> {
  const timestamp = new Date().toISOString();
  const driver: "mysql" | "sqlite" = isMysqlConfigured() ? "mysql" : "sqlite";

  try {
    const { getDbExecutor } = await import("./database");
    const db = await getDbExecutor();
    await db.queryOne("SELECT 1 AS ok");
    return { ok: true, driver: db.driver, timestamp };
  } catch (err) {
    return {
      ok: false,
      driver,
      timestamp,
      error:
        err instanceof Error
          ? err.message
          : `${driver === "mysql" ? "MySQL" : "SQLite"} connectivity check failed.`,
    };
  }
}

export async function applyMysqlSchema(): Promise<{ statementsExecuted: number }> {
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
      if (/^CREATE\s+DATABASE\b/i.test(stmt)) return false;
      if (/^USE\s+/i.test(stmt)) return false;
      return true;
    });

  const pool = getMysqlPool();
  const conn = await pool.getConnection();
  try {
    let executed = 0;
    for (const statement of statements) {
      await conn.query(statement);
      executed += 1;
    }
    return { statementsExecuted: executed };
  } finally {
    conn.release();
  }
}
