import crypto from "node:crypto";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expected = Buffer.from(expectedHex, "hex");
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

export function generateTransactionReference(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `KD-TX-${stamp}-${rand}`;
}

export function deriveRaffleShortCode(raffleId: string): string {
  const cleaned = raffleId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  if (cleaned.length >= 4) {
    return cleaned.slice(-4);
  }
  return cleaned.padStart(4, "0");
}

export function formatTicketCode(raffleId: string, ticketNumber: number): string {
  const shortCode = deriveRaffleShortCode(raffleId);
  const paddedNumber = String(ticketNumber).padStart(4, "0");
  return `KD-${shortCode}-${paddedNumber}`;
}

export function computeDrawVerificationHash(params: {
  raffleId: string;
  totalTickets: number;
  serverSeed: string;
  winningTicketCode: string;
}): string {
  const payload = `${params.raffleId}:${params.totalTickets}:${params.serverSeed}:${params.winningTicketCode}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}
