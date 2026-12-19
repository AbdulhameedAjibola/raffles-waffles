import { cookies } from "next/headers";
import { z } from "zod";
import {
  generateId,
  generateSessionToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "./crypto-utils";
import { getDb } from "./db";
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_DAYS,
  type PublicUser,
  type UserRow,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

export function hasActivePass(
  user: Pick<UserRow, "pass_expires_at"> | Pick<PublicUser, "pass_expires_at"> | null | undefined,
  now: Date = new Date()
): boolean {
  if (!user?.pass_expires_at) return false;
  const expiresMs = Date.parse(user.pass_expires_at);
  return Number.isFinite(expiresMs) && expiresMs > now.getTime();
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    city: row.city,
    is_verified_host: Boolean(row.is_verified_host),
    wallet_balance_ngn: Number(row.wallet_balance_ngn),
    pass_expires_at: row.pass_expires_at,
    has_active_pass: hasActivePass(row),
    created_at: row.created_at,
  };
}

export function getUserById(userId: string): PublicUser | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(userId) as unknown as UserRow | undefined;
  return row ? toPublicUser(row) : null;
}

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name (at least 2 characters).").max(80),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128),
  city: z.string().trim().min(2, "Enter your city in Nigeria.").max(80).default("Lagos"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Enter your password."),
});

export function registerUser(input: z.infer<typeof registerSchema>): PublicUser {
  const parsed = registerSchema.parse(input);
  const db = getDb();

  const existing = db
    .prepare("SELECT id FROM users WHERE lower(email) = lower(?)")
    .get(parsed.email);

  if (existing) {
    throw new Error("An account with this email already exists. Sign in instead.");
  }

  const id = generateId("usr");
  const nowIso = new Date().toISOString();
  const passwordHash = hashPassword(parsed.password);

  db.prepare(`
    INSERT INTO users (
      id, name, email, password_hash, role, city,
      is_verified_host, wallet_balance_ngn, pass_expires_at, created_at
    ) VALUES (?, ?, ?, ?, 'user', ?, 0, 0, NULL, ?)
  `).run(id, parsed.name, parsed.email, passwordHash, parsed.city, nowIso);

  const created = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(id) as unknown as UserRow;
  return toPublicUser(created);
}

export function authenticateUser(input: z.infer<typeof loginSchema>): PublicUser | null {
  const parsed = loginSchema.parse(input);
  const db = getDb();

  const row = db
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?)")
    .get(parsed.email) as unknown as UserRow | undefined;

  if (!row) return null;
  if (!verifyPassword(parsed.password, row.password_hash)) return null;

  return toPublicUser(row);
}

const DEMO_PERSONA_EMAILS: Record<string, string> = {
  amina: "amina@kolodraw.ng",
  chinedu: "chinedu@kolodraw.ng",
  tunde: "tunde@kolodraw.ng",
  "amina@kolodraw.ng": "amina@kolodraw.ng",
  "chinedu@kolodraw.ng": "chinedu@kolodraw.ng",
  "tunde@kolodraw.ng": "tunde@kolodraw.ng",
};

export function getDemoUser(persona: string): PublicUser | null {
  const normalized = persona.trim().toLowerCase();
  const email = DEMO_PERSONA_EMAILS[normalized];
  if (!email) return null;

  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?)")
    .get(email) as unknown as UserRow | undefined;

  return row ? toPublicUser(row) : null;
}

export function createSession(userId: string): {
  token: string;
  expiresAt: string;
} {
  const db = getDb();
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_DURATION_DAYS * DAY_MS
  ).toISOString();

  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(generateId("ses"), userId, tokenHash, expiresAt, now.toISOString());

  return { token, expiresAt };
}

export function deleteSessionByToken(token: string): void {
  const db = getDb();
  const tokenHash = hashToken(token);
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}

export function getUserBySessionToken(token: string): PublicUser | null {
  if (!token) return null;
  const db = getDb();
  const tokenHash = hashToken(token);

  const row = db
    .prepare(`
      SELECT u.*, s.expires_at AS session_expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash) as unknown as (UserRow & { session_expires_at: string }) | undefined;

  if (!row) return null;

  if (Date.parse(row.session_expires_at) <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }

  return toPublicUser(row);
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existing) {
    deleteSessionByToken(existing);
  }
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return getUserBySessionToken(token);
  } catch {
    return null;
  }
}
