import crypto from "node:crypto";
import { z } from "zod";
import { hasActivePass, toPublicUser } from "./auth";
import {
  computeDrawVerificationHash,
  formatTicketCode,
  generateId,
  generateTransactionReference,
} from "./crypto-utils";
import { getDb } from "./db";
import {
  HOST_ID_TYPES,
  KOLOPASS_DURATION_DAYS,
  KOLOPASS_FEE_NGN,
  type DrawResult,
  type HostVerification,
  type HostVerificationStatus,
  type PaymentMethod,
  type PublicUser,
  type RaffleDetail,
  type RaffleRow,
  type RaffleSort,
  type RaffleStatus,
  type RaffleSummary,
  type RecentEntrant,
  type Ticket,
  type Transaction,
  type UserDashboardData,
  type UserRow,
  type UserTicketWithRaffle,
  type WinnerLedgerItem,
} from "./types";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const paymentMethodSchema = z.enum([
  "wallet",
  "card",
  "bank_transfer",
  "ussd",
]);

const imageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (val) =>
      val.startsWith("/") ||
      val.startsWith("https://") ||
      val.startsWith("http://"),
    "Image URL must be a valid path or http(s) URL."
  );

export const createRaffleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, "Item title must be at least 4 characters.")
    .max(120),
  description: z
    .string()
    .trim()
    .min(15, "Provide a clear description of the item (at least 15 characters).")
    .max(2000),
  category: z.string().trim().min(2).max(60),
  condition: z.string().trim().min(2).max(60),
  city: z.string().trim().min(2, "Specify pickup or dispatch city.").max(80),
  image_url: imageUrlSchema.default("/images/raffle-iphone.jpg"),
  images: z
    .array(imageUrlSchema)
    .min(1, "Add at least one item photo.")
    .max(8, "You can attach up to 8 item photos.")
    .optional(),
  retail_value_ngn: z.coerce
    .number()
    .int("Retail value must be a whole Naira amount.")
    .min(1000, "Retail value must be at least ₦1,000.")
    .max(500_000_000),
  entry_fee_ngn: z.coerce
    .number()
    .int("Entry fee must be a whole Naira amount.")
    .min(50, "Minimum entry fee is ₦50.")
    .max(100_000, "Maximum entry fee is ₦100,000."),
  max_tickets: z.coerce
    .number()
    .int("Ticket cap must be a whole number.")
    .min(2, "Ticket cap must allow at least 2 tickets.")
    .max(1_000_000)
    .nullable()
    .optional(),
  duration_days: z.coerce
    .number()
    .int("Duration must be a whole number of days.")
    .min(1, "Duration must be between 1 and 60 days.")
    .max(60, "Duration must be between 1 and 60 days.")
    .optional(),
  duration_hours: z.coerce
    .number()
    .int("Duration must be a whole number of hours.")
    .min(1, "Duration must be at least 1 hour.")
    .max(60 * 24, "Duration cannot exceed 60 days.")
    .optional(),
});

export const purchaseInputSchema = z.object({
  raffleId: z.string().trim().optional(),
  raffleSlug: z.string().trim().optional(),
  quantity: z.coerce.number().int().min(1).max(50).optional(),
  includePass: z.boolean().optional().default(false),
  walletTopupNgn: z.coerce.number().int().min(100).max(5_000_000).optional(),
  paymentMethod: paymentMethodSchema.default("wallet"),
});

export const hostVerificationSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(3, "Enter your legal full name (at least 3 characters).")
    .max(100),
  phone: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s()-]+/g, ""))
    .refine(
      (val) => /^(?:\+?234|0)[789][01]\d{8}$/.test(val),
      "Enter a valid Nigerian phone number (e.g. 0803 123 4567 or +2348031234567)."
    ),
  id_type: z.enum(HOST_ID_TYPES, {
    errorMap: () => ({
      message:
        "Select a valid government ID type (NIN, BVN, Drivers License, or International Passport).",
    }),
  }),
  id_number: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-]+/g, ""))
    .refine(
      (val) => /^[A-Za-z0-9]{6,16}$/.test(val),
      "ID number must be 6 to 16 letters or digits."
    ),
  pickup_address: z
    .string()
    .trim()
    .min(6, "Enter a complete pickup or dispatch street address.")
    .max(240),
  city: z
    .string()
    .trim()
    .min(2, "Enter your city in Nigeria.")
    .max(80),
});

export type CreateRaffleInput = z.input<typeof createRaffleSchema>;
export type PurchaseInput = z.input<typeof purchaseInputSchema>;
export type SubmitHostVerificationInput = z.input<typeof hostVerificationSchema>;

export interface PurchaseResult {
  user: PublicUser;
  tickets: Ticket[];
  autoEnteredRafflesCount: number;
  totalChargedNgn: number;
  passActivated: boolean;
  passExpiresAt: string | null;
  walletCreditedNgn: number;
  receiptReference: string;
  transactions: Transaction[];
}

function grantKoloPassAutoEntriesForUser(
  db: ReturnType<typeof getDb>,
  userId: string,
  nowIso: string
): number {
  const activeRaffles = db
    .prepare(`
      SELECT r.id, r.max_tickets
      FROM raffles r
      WHERE r.status = 'active'
        AND r.ends_at > ?
        AND r.host_id != ?
        AND NOT EXISTS (
          SELECT 1 FROM tickets t
          WHERE t.raffle_id = r.id
            AND t.user_id = ?
            AND t.payment_method = 'kolopass_auto'
        )
    `)
    .all(nowIso, userId, userId) as unknown as Array<{
    id: string;
    max_tickets: number | null;
  }>;

  const insertTicket = db.prepare(`
    INSERT INTO tickets (
      id, raffle_id, user_id, ticket_number, ticket_code,
      amount_paid_ngn, payment_method, created_at
    ) VALUES (?, ?, ?, ?, ?, 0, 'kolopass_auto', ?)
  `);

  let entered = 0;
  for (const r of activeRaffles) {
    const countRow = db
      .prepare(
        "SELECT COUNT(*) AS count, COALESCE(MAX(ticket_number), 0) AS max_num FROM tickets WHERE raffle_id = ?"
      )
      .get(r.id) as { count: number; max_num: number };
    const sold = Number(countRow.count);
    if (r.max_tickets !== null && sold >= Number(r.max_tickets)) {
      continue;
    }
    const nextNumber = Number(countRow.max_num) + 1;
    insertTicket.run(
      generateId("tkt"),
      r.id,
      userId,
      nextNumber,
      formatTicketCode(r.id, nextNumber),
      nowIso
    );
    entered += 1;
  }

  return entered;
}

function grantKoloPassAutoEntriesForNewRaffle(
  db: ReturnType<typeof getDb>,
  raffleId: string,
  hostId: string,
  maxTickets: number | null,
  nowIso: string
): number {
  const activeMembers = db
    .prepare(`
      SELECT id FROM users
      WHERE pass_expires_at IS NOT NULL
        AND pass_expires_at > ?
        AND id != ?
      ORDER BY created_at ASC
    `)
    .all(nowIso, hostId) as unknown as Array<{ id: string }>;

  const insertTicket = db.prepare(`
    INSERT INTO tickets (
      id, raffle_id, user_id, ticket_number, ticket_code,
      amount_paid_ngn, payment_method, created_at
    ) VALUES (?, ?, ?, ?, ?, 0, 'kolopass_auto', ?)
  `);

  let nextNumber = 0;
  for (const member of activeMembers) {
    if (maxTickets !== null && nextNumber >= maxTickets) {
      break;
    }
    nextNumber += 1;
    insertTicket.run(
      generateId("tkt"),
      raffleId,
      member.id,
      nextNumber,
      formatTicketCode(raffleId, nextNumber),
      nowIso
    );
  }
  return nextNumber;
}

interface RawRaffleWithHost extends RaffleRow {
  host_name: string;
  host_city: string;
  host_verified: number;
  tickets_sold: number;
  unique_entrants: number;
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "raffle"}-${suffix}`;
}

function hydrateDrawResults(raffleIds: string[]): Map<string, DrawResult> {
  const map = new Map<string, DrawResult>();
  if (raffleIds.length === 0) return map;

  const db = getDb();
  const placeholders = raffleIds.map(() => "?").join(", ");
  const rows = db
    .prepare(`SELECT * FROM draw_results WHERE raffle_id IN (${placeholders})`)
    .all(...raffleIds) as unknown as DrawResult[];

  for (const row of rows) {
    map.set(row.raffle_id, {
      ...row,
      total_tickets: Number(row.total_tickets),
      winning_index: Number(row.winning_index),
    });
  }
  return map;
}

function parseRaffleImages(
  imagesJson: string | null | undefined,
  fallbackImageUrl: string
): string[] {
  if (imagesJson) {
    try {
      const parsed: unknown = JSON.parse(imagesJson);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0
        );
        if (cleaned.length > 0) {
          return cleaned;
        }
      }
    } catch {
      // Fall back to primary image_url if JSON is malformed
    }
  }
  return [fallbackImageUrl];
}

function mapRaffleSummary(
  row: RawRaffleWithHost,
  drawMap: Map<string, DrawResult>
): RaffleSummary {
  const images = parseRaffleImages(row.images_json, row.image_url);
  return {
    id: row.id,
    slug: row.slug,
    host_id: row.host_id,
    title: row.title,
    description: row.description,
    category: row.category,
    condition: row.condition,
    city: row.city,
    image_url: row.image_url,
    images_json: row.images_json ?? null,
    images,
    retail_value_ngn: Number(row.retail_value_ngn),
    entry_fee_ngn: Number(row.entry_fee_ngn),
    max_tickets: row.max_tickets === null ? null : Number(row.max_tickets),
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    status: row.status,
    created_at: row.created_at,
    host_name: row.host_name,
    host_city: row.host_city,
    host_verified: Boolean(row.host_verified),
    tickets_sold: Number(row.tickets_sold ?? 0),
    unique_entrants: Number(row.unique_entrants ?? 0),
    draw_result: drawMap.get(row.id) ?? null,
  };
}

export function settleExpiredRaffles(): number {
  const db = getDb();
  const nowIso = new Date().toISOString();

  const expired = db
    .prepare(
      `SELECT id FROM raffles WHERE status = 'active' AND ends_at <= ?`
    )
    .all(nowIso) as unknown as Array<{ id: string }>;

  let settledCount = 0;
  for (const row of expired) {
    try {
      drawRaffleWinner(row.id, null);
      settledCount += 1;
    } catch {
      // Ignore concurrent settlement races
    }
  }
  return settledCount;
}

export interface ListRafflesFilters {
  category?: string;
  status?: RaffleStatus | "all";
  search?: string;
  sort?: RaffleSort;
  hostId?: string;
}

export function listRaffles(filters: ListRafflesFilters = {}): RaffleSummary[] {
  settleExpiredRaffles();
  const db = getDb();

  const whereClauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters.status && filters.status !== "all") {
    whereClauses.push("r.status = ?");
    params.push(filters.status);
  }

  if (filters.category && filters.category !== "all" && filters.category !== "All") {
    whereClauses.push("r.category = ?");
    params.push(filters.category);
  }

  if (filters.hostId) {
    whereClauses.push("r.host_id = ?");
    params.push(filters.hostId);
  }

  if (filters.search && filters.search.trim().length > 0) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    whereClauses.push(
      "(lower(r.title) LIKE ? OR lower(r.description) LIKE ? OR lower(r.city) LIKE ? OR lower(r.category) LIKE ?)"
    );
    params.push(q, q, q, q);
  }

  const whereSql =
    whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

  let orderSql =
    "CASE WHEN r.status = 'active' THEN 0 ELSE 1 END ASC, r.ends_at ASC";
  switch (filters.sort) {
    case "newest":
      orderSql = "r.created_at DESC";
      break;
    case "lowest_fee":
      orderSql = "r.entry_fee_ngn ASC, r.ends_at ASC";
      break;
    case "most_entries":
      orderSql = "tickets_sold DESC, r.ends_at ASC";
      break;
    case "ending_soon":
    default:
      orderSql =
        "CASE WHEN r.status = 'active' THEN 0 ELSE 1 END ASC, r.ends_at ASC";
      break;
  }

  const rows = db
    .prepare(`
      SELECT
        r.*,
        u.name AS host_name,
        u.city AS host_city,
        u.is_verified_host AS host_verified,
        COUNT(t.id) AS tickets_sold,
        COUNT(DISTINCT t.user_id) AS unique_entrants
      FROM raffles r
      JOIN users u ON u.id = r.host_id
      LEFT JOIN tickets t ON t.raffle_id = r.id
      ${whereSql}
      GROUP BY r.id
      ORDER BY ${orderSql}
    `)
    .all(...params) as unknown as RawRaffleWithHost[];

  const drawMap = hydrateDrawResults(rows.map((r) => r.id));
  return rows.map((row) => mapRaffleSummary(row, drawMap));
}

export function listDrawWinners(): WinnerLedgerItem[] {
  settleExpiredRaffles();
  const db = getDb();

  const rows = db
    .prepare(`
      SELECT
        d.*,
        r.slug AS raffle_slug,
        r.title AS raffle_title,
        r.category AS raffle_category,
        r.city AS raffle_city,
        r.image_url AS raffle_image_url,
        r.retail_value_ngn AS raffle_retail_value_ngn,
        r.entry_fee_ngn AS raffle_entry_fee_ngn,
        u.name AS host_name,
        u.is_verified_host AS host_verified
      FROM draw_results d
      JOIN raffles r ON r.id = d.raffle_id
      JOIN users u ON u.id = r.host_id
      ORDER BY d.drawn_at DESC
    `)
    .all() as unknown as Array<
    DrawResult & {
      raffle_slug: string;
      raffle_title: string;
      raffle_category: string;
      raffle_city: string;
      raffle_image_url: string;
      raffle_retail_value_ngn: number;
      raffle_entry_fee_ngn: number;
      host_name: string;
      host_verified: number;
    }
  >;

  return rows.map((row) => ({
    draw: {
      id: row.id,
      raffle_id: row.raffle_id,
      winning_ticket_id: row.winning_ticket_id,
      winning_ticket_code: row.winning_ticket_code,
      winner_user_id: row.winner_user_id,
      winner_name: row.winner_name,
      winner_city: row.winner_city,
      total_tickets: Number(row.total_tickets),
      winning_index: Number(row.winning_index),
      server_seed: row.server_seed,
      verification_hash: row.verification_hash,
      drawn_at: row.drawn_at,
    },
    raffle: {
      id: row.raffle_id,
      slug: row.raffle_slug,
      title: row.raffle_title,
      category: row.raffle_category,
      city: row.raffle_city,
      image_url: row.raffle_image_url,
      retail_value_ngn: Number(row.raffle_retail_value_ngn),
      entry_fee_ngn: Number(row.raffle_entry_fee_ngn),
      host_name: row.host_name,
      host_verified: Boolean(row.host_verified),
    },
  }));
}

export function getRaffleBySlug(
  slugOrId: string,
  currentUserId?: string | null
): RaffleDetail | null {
  settleExpiredRaffles();
  const db = getDb();

  const row = db
    .prepare(`
      SELECT
        r.*,
        u.name AS host_name,
        u.city AS host_city,
        u.is_verified_host AS host_verified,
        COUNT(t.id) AS tickets_sold,
        COUNT(DISTINCT t.user_id) AS unique_entrants
      FROM raffles r
      JOIN users u ON u.id = r.host_id
      LEFT JOIN tickets t ON t.raffle_id = r.id
      WHERE r.slug = ? OR r.id = ?
      GROUP BY r.id
      LIMIT 1
    `)
    .get(slugOrId, slugOrId) as unknown as RawRaffleWithHost | undefined;

  if (!row) return null;

  const drawMap = hydrateDrawResults([row.id]);
  const summary = mapRaffleSummary(row, drawMap);

  const recentEntrants = db
    .prepare(`
      SELECT
        u.id AS user_id,
        u.name AS name,
        u.city AS city,
        COUNT(t.id) AS ticket_count,
        MAX(t.ticket_code) AS latest_ticket_code,
        MAX(t.created_at) AS last_entered_at
      FROM tickets t
      JOIN users u ON u.id = t.user_id
      WHERE t.raffle_id = ?
      GROUP BY u.id
      ORDER BY last_entered_at DESC
      LIMIT 12
    `)
    .all(row.id) as unknown as RecentEntrant[];

  const userTickets = currentUserId
    ? (db
        .prepare(`
          SELECT * FROM tickets
          WHERE raffle_id = ? AND user_id = ?
          ORDER BY ticket_number ASC
        `)
        .all(row.id, currentUserId) as unknown as Ticket[])
    : [];

  return {
    ...summary,
    recent_entrants: recentEntrants.map((e) => ({
      ...e,
      ticket_count: Number(e.ticket_count),
    })),
    user_tickets: userTickets.map((t) => ({
      ...t,
      ticket_number: Number(t.ticket_number),
      amount_paid_ngn: Number(t.amount_paid_ngn),
    })),
  };
}

export function createRaffle(
  userId: string,
  input: CreateRaffleInput
): RaffleSummary {
  const parsed = createRaffleSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new AppError(
      firstIssue?.message || "Invalid raffle details.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const data = parsed.data;
  const db = getDb();

  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(userId) as unknown as UserRow | undefined;

  if (!user) {
    throw new AppError("Account not found. Sign in to host a raffle.", 401, "UNAUTHORIZED");
  }

  if (!hasActivePass(user)) {
    throw new AppError(
      `An active KoloPass (₦${KOLOPASS_FEE_NGN} / ${KOLOPASS_DURATION_DAYS} days) is required to host a raffle. Activate KoloPass first.`,
      403,
      "KOLOPASS_REQUIRED"
    );
  }

  if (!Boolean(user.is_verified_host)) {
    throw new AppError(
      "Complete host identity verification before listing an item.",
      403,
      "HOST_VERIFICATION_REQUIRED"
    );
  }

  const galleryImages =
    data.images && data.images.length > 0 ? data.images : [data.image_url];
  const primaryImageUrl = galleryImages[0];
  const imagesJson = JSON.stringify(galleryImages);

  const durationMs =
    data.duration_hours !== undefined
      ? data.duration_hours * HOUR_MS
      : (data.duration_days ?? 7) * DAY_MS;

  const now = new Date();
  const startsAt = now.toISOString();
  const endsAt = new Date(now.getTime() + durationMs).toISOString();
  const id = generateId("raf");
  const slug = slugify(data.title);

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(`
      INSERT INTO raffles (
        id, slug, host_id, title, description, category, condition, city,
        image_url, images_json, retail_value_ngn, entry_fee_ngn, max_tickets,
        starts_at, ends_at, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
    `).run(
      id,
      slug,
      userId,
      data.title,
      data.description,
      data.category,
      data.condition,
      data.city,
      primaryImageUrl,
      imagesJson,
      data.retail_value_ngn,
      data.entry_fee_ngn,
      data.max_tickets ?? null,
      startsAt,
      endsAt,
      startsAt
    );

    if (user.role !== "host") {
      db.prepare("UPDATE users SET role = 'host' WHERE id = ?").run(userId);
    }

    grantKoloPassAutoEntriesForNewRaffle(
      db,
      id,
      userId,
      data.max_tickets ?? null,
      startsAt
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const created = getRaffleBySlug(slug, userId);
  if (!created) {
    throw new AppError("Failed to load created raffle.", 500, "INTERNAL_ERROR");
  }
  return created;
}

export function purchasePassAndTickets(
  userId: string,
  input: PurchaseInput
): PurchaseResult {
  const parsed = purchaseInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new AppError(
      firstIssue?.message || "Invalid checkout request.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const data = parsed.data;
  const wantsTickets = Boolean(data.raffleId || data.raffleSlug);
  const quantity = wantsTickets ? (data.quantity ?? 1) : 0;
  const wantsPass = Boolean(data.includePass);
  const walletTopupNgn = data.walletTopupNgn ?? 0;

  if (!wantsTickets && !wantsPass && walletTopupNgn === 0) {
    throw new AppError(
      "Select tickets, KoloPass activation, or a wallet top-up amount to continue.",
      400,
      "EMPTY_CHECKOUT"
    );
  }

  if (walletTopupNgn > 0 && data.paymentMethod === "wallet") {
    throw new AppError(
      "Choose Bank Transfer, Card, or USSD to top up your KoloDraw wallet.",
      400,
      "INVALID_PAYMENT_METHOD"
    );
  }

  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();

  db.exec("BEGIN IMMEDIATE");
  try {
    const user = db
      .prepare("SELECT * FROM users WHERE id = ?")
      .get(userId) as unknown as UserRow | undefined;

    if (!user) {
      throw new AppError("Account not found. Sign in to continue.", 401, "UNAUTHORIZED");
    }

    let raffle: RaffleRow | undefined;
    if (wantsTickets) {
      const lookup = data.raffleId || data.raffleSlug || "";
      raffle = db
        .prepare("SELECT * FROM raffles WHERE id = ? OR slug = ? LIMIT 1")
        .get(lookup, lookup) as unknown as RaffleRow | undefined;

      if (!raffle) {
        throw new AppError("This raffle could not be found.", 404, "RAFFLE_NOT_FOUND");
      }

      if (raffle.status !== "active") {
        throw new AppError(
          "This raffle is no longer open for new entries.",
          409,
          "RAFFLE_CLOSED"
        );
      }

      if (Date.parse(raffle.ends_at) <= now.getTime()) {
        throw new AppError(
          "This raffle has expired and is awaiting draw settlement.",
          409,
          "RAFFLE_EXPIRED"
        );
      }

      const passAlreadyActive = hasActivePass(user, now);
      if (!passAlreadyActive && !wantsPass) {
        throw new AppError(
          `Active KoloPass (₦${KOLOPASS_FEE_NGN} / ${KOLOPASS_DURATION_DAYS} days) is required to buy tickets. Include KoloPass in this checkout to proceed.`,
          403,
          "KOLOPASS_REQUIRED"
        );
      }

      const countRow = db
        .prepare(
          "SELECT COUNT(*) AS count, COALESCE(MAX(ticket_number), 0) AS max_num FROM tickets WHERE raffle_id = ?"
        )
        .get(raffle.id) as { count: number; max_num: number };

      const sold = Number(countRow.count);
      if (raffle.max_tickets !== null && sold + quantity > Number(raffle.max_tickets)) {
        const remaining = Math.max(0, Number(raffle.max_tickets) - sold);
        throw new AppError(
          remaining === 0
            ? "All tickets for this raffle have been sold out."
            : `Only ${remaining} ticket${remaining === 1 ? "" : "s"} remaining for this raffle. Reduce your quantity and try again.`,
          409,
          "TICKET_CAP_EXCEEDED"
        );
      }
    }

    const passCost = wantsPass ? KOLOPASS_FEE_NGN : 0;
    const ticketsCost = raffle ? Number(raffle.entry_fee_ngn) * quantity : 0;
    const totalCharge = passCost + ticketsCost + walletTopupNgn;

    let updatedWalletBalance = Number(user.wallet_balance_ngn);
    if (data.paymentMethod === "wallet") {
      if (updatedWalletBalance < totalCharge) {
        const shortfall = totalCharge - updatedWalletBalance;
        throw new AppError(
          `Your wallet balance is ₦${updatedWalletBalance.toLocaleString("en-NG")}. Top up ₦${shortfall.toLocaleString("en-NG")} or pay directly via Bank Transfer, Card, or USSD.`,
          402,
          "INSUFFICIENT_WALLET_BALANCE"
        );
      }
      updatedWalletBalance -= totalCharge;
    }

    if (walletTopupNgn > 0) {
      updatedWalletBalance += walletTopupNgn;
    }

    let nextPassExpiresAt = user.pass_expires_at;
    if (wantsPass) {
      const baseMs =
        user.pass_expires_at && Date.parse(user.pass_expires_at) > now.getTime()
          ? Date.parse(user.pass_expires_at)
          : now.getTime();
      nextPassExpiresAt = new Date(
        baseMs + KOLOPASS_DURATION_DAYS * DAY_MS
      ).toISOString();
    }

    db.prepare(
      "UPDATE users SET wallet_balance_ngn = ?, pass_expires_at = ? WHERE id = ?"
    ).run(updatedWalletBalance, nextPassExpiresAt, userId);

    const createdTransactions: Transaction[] = [];
    const insertTx = db.prepare(`
      INSERT INTO transactions (
        id, user_id, type, amount_ngn, payment_method,
        reference, description, raffle_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const recordTransaction = (
      type: Transaction["type"],
      amountNgn: number,
      description: string,
      raffleId: string | null
    ): Transaction => {
      const tx: Transaction = {
        id: generateId("tx"),
        user_id: userId,
        type,
        amount_ngn: amountNgn,
        payment_method: data.paymentMethod,
        reference: generateTransactionReference(),
        description,
        raffle_id: raffleId,
        created_at: nowIso,
      };
      insertTx.run(
        tx.id,
        tx.user_id,
        tx.type,
        tx.amount_ngn,
        tx.payment_method,
        tx.reference,
        tx.description,
        tx.raffle_id,
        tx.created_at
      );
      createdTransactions.push(tx);
      return tx;
    };

    if (walletTopupNgn > 0) {
      recordTransaction(
        "wallet_topup",
        walletTopupNgn,
        `Wallet top-up via ${formatPaymentMethodLabel(data.paymentMethod)}`,
        null
      );
    }

    let autoEnteredRafflesCount = 0;
    if (wantsPass) {
      recordTransaction(
        "pass_purchase",
        KOLOPASS_FEE_NGN,
        `KoloPass ${KOLOPASS_DURATION_DAYS}-day membership (auto-enters every live draw)`,
        null
      );
      autoEnteredRafflesCount = grantKoloPassAutoEntriesForUser(
        db,
        userId,
        nowIso
      );
    }

    const createdTickets: Ticket[] = [];
    if (raffle && quantity > 0) {
      const maxRow = db
        .prepare(
          "SELECT COALESCE(MAX(ticket_number), 0) AS max_num FROM tickets WHERE raffle_id = ?"
        )
        .get(raffle.id) as { max_num: number };

      let nextNumber = Number(maxRow.max_num);
      const insertTicket = db.prepare(`
        INSERT INTO tickets (
          id, raffle_id, user_id, ticket_number, ticket_code,
          amount_paid_ngn, payment_method, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (let i = 0; i < quantity; i++) {
        nextNumber += 1;
        const ticket: Ticket = {
          id: generateId("tkt"),
          raffle_id: raffle.id,
          user_id: userId,
          ticket_number: nextNumber,
          ticket_code: formatTicketCode(raffle.id, nextNumber),
          amount_paid_ngn: Number(raffle.entry_fee_ngn),
          payment_method: data.paymentMethod,
          created_at: nowIso,
        };
        insertTicket.run(
          ticket.id,
          ticket.raffle_id,
          ticket.user_id,
          ticket.ticket_number,
          ticket.ticket_code,
          ticket.amount_paid_ngn,
          ticket.payment_method,
          ticket.created_at
        );
        createdTickets.push(ticket);
      }

      recordTransaction(
        "ticket_purchase",
        ticketsCost,
        `${quantity} ticket${quantity === 1 ? "" : "s"} for ${raffle.title}`,
        raffle.id
      );
    }

    const updatedUserRow = db
      .prepare("SELECT * FROM users WHERE id = ?")
      .get(userId) as unknown as UserRow;

    db.exec("COMMIT");

    const receiptReference =
      createdTransactions[createdTransactions.length - 1]?.reference ??
      generateTransactionReference();

    return {
      user: toPublicUser(updatedUserRow),
      tickets: createdTickets,
      autoEnteredRafflesCount,
      totalChargedNgn: totalCharge,
      passActivated: wantsPass,
      passExpiresAt: nextPassExpiresAt,
      walletCreditedNgn: walletTopupNgn,
      receiptReference,
      transactions: createdTransactions,
    };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function activateKoloPass(
  userId: string,
  paymentMethod: PaymentMethod = "wallet"
): PurchaseResult {
  return purchasePassAndTickets(userId, {
    includePass: true,
    paymentMethod,
  });
}

export function topUpWallet(
  userId: string,
  amountNgn: number,
  paymentMethod: Exclude<PaymentMethod, "wallet"> = "bank_transfer"
): PurchaseResult {
  return purchasePassAndTickets(userId, {
    walletTopupNgn: amountNgn,
    paymentMethod,
  });
}

export function drawRaffleWinner(
  raffleIdOrSlug: string,
  actorUserId: string | null = null
): DrawResult | null {
  const db = getDb();

  db.exec("BEGIN IMMEDIATE");
  try {
    const raffle = db
      .prepare("SELECT * FROM raffles WHERE id = ? OR slug = ? LIMIT 1")
      .get(raffleIdOrSlug, raffleIdOrSlug) as unknown as RaffleRow | undefined;

    if (!raffle) {
      throw new AppError("Raffle not found.", 404, "RAFFLE_NOT_FOUND");
    }

    if (raffle.status === "drawn") {
      throw new AppError(
        "A winner has already been drawn and verified for this raffle.",
        409,
        "ALREADY_DRAWN"
      );
    }

    if (raffle.status !== "active") {
      throw new AppError(
        "This raffle is closed and cannot be drawn.",
        409,
        "RAFFLE_NOT_ACTIVE"
      );
    }

    if (actorUserId !== null && actorUserId !== raffle.host_id) {
      throw new AppError(
        "Only the host of this raffle can trigger an early draw.",
        403,
        "FORBIDDEN"
      );
    }

    const tickets = db
      .prepare(`
        SELECT t.*, u.name AS entrant_name, u.city AS entrant_city
        FROM tickets t
        JOIN users u ON u.id = t.user_id
        WHERE t.raffle_id = ?
        ORDER BY t.ticket_number ASC
      `)
      .all(raffle.id) as unknown as Array<
      Ticket & { entrant_name: string; entrant_city: string }
    >;

    if (tickets.length === 0) {
      if (actorUserId === null) {
        db.prepare("UPDATE raffles SET status = 'closed' WHERE id = ?").run(
          raffle.id
        );
        db.exec("COMMIT");
        return null;
      }
      throw new AppError(
        "At least 1 ticket must be sold before a winner can be drawn.",
        400,
        "NO_TICKETS"
      );
    }

    const winningIndex = crypto.randomInt(0, tickets.length);
    const winningTicket = tickets[winningIndex];
    const serverSeed = crypto.randomBytes(16).toString("hex");
    const verificationHash = computeDrawVerificationHash({
      raffleId: raffle.id,
      totalTickets: tickets.length,
      serverSeed,
      winningTicketCode: winningTicket.ticket_code,
    });

    const drawnAt = new Date().toISOString();
    const drawResult: DrawResult = {
      id: generateId("drw"),
      raffle_id: raffle.id,
      winning_ticket_id: winningTicket.id,
      winning_ticket_code: winningTicket.ticket_code,
      winner_user_id: winningTicket.user_id,
      winner_name: winningTicket.entrant_name,
      winner_city: winningTicket.entrant_city,
      total_tickets: tickets.length,
      winning_index: winningIndex,
      server_seed: serverSeed,
      verification_hash: verificationHash,
      drawn_at: drawnAt,
    };

    db.prepare(`
      INSERT INTO draw_results (
        id, raffle_id, winning_ticket_id, winning_ticket_code,
        winner_user_id, winner_name, winner_city, total_tickets,
        winning_index, server_seed, verification_hash, drawn_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      drawResult.id,
      drawResult.raffle_id,
      drawResult.winning_ticket_id,
      drawResult.winning_ticket_code,
      drawResult.winner_user_id,
      drawResult.winner_name,
      drawResult.winner_city,
      drawResult.total_tickets,
      drawResult.winning_index,
      drawResult.server_seed,
      drawResult.verification_hash,
      drawResult.drawn_at
    );

    db.prepare("UPDATE raffles SET status = 'drawn' WHERE id = ?").run(raffle.id);

    db.exec("COMMIT");
    return drawResult;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function getUserDashboard(userId: string): UserDashboardData {
  settleExpiredRaffles();
  const db = getDb();

  const userRow = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(userId) as unknown as UserRow | undefined;

  if (!userRow) {
    throw new AppError("Account not found.", 404, "USER_NOT_FOUND");
  }

  const tickets = db
    .prepare(`
      SELECT
        t.*,
        r.slug AS raffle_slug,
        r.title AS raffle_title,
        r.image_url AS raffle_image_url,
        r.status AS raffle_status,
        r.ends_at AS raffle_ends_at,
        r.entry_fee_ngn AS raffle_entry_fee_ngn,
        CASE WHEN d.winning_ticket_id = t.id THEN 1 ELSE 0 END AS is_winner
      FROM tickets t
      JOIN raffles r ON r.id = t.raffle_id
      LEFT JOIN draw_results d ON d.raffle_id = r.id
      WHERE t.user_id = ?
      ORDER BY t.created_at DESC, t.ticket_number DESC
    `)
    .all(userId) as unknown as Array<
    Omit<UserTicketWithRaffle, "is_winner"> & { is_winner: number }
  >;

  const hostedRaffles = listRaffles({ hostId: userId, sort: "newest" });
  const allWinners = listDrawWinners();
  const wins = allWinners.filter((w) => w.draw.winner_user_id === userId);

  const transactions = db
    .prepare(`
      SELECT * FROM transactions
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 100
    `)
    .all(userId) as unknown as Transaction[];

  return {
    user: toPublicUser(userRow),
    tickets: tickets.map((t) => ({
      ...t,
      ticket_number: Number(t.ticket_number),
      amount_paid_ngn: Number(t.amount_paid_ngn),
      raffle_entry_fee_ngn: Number(t.raffle_entry_fee_ngn),
      is_winner: Boolean(t.is_winner),
    })),
    hosted_raffles: hostedRaffles,
    wins,
    transactions: transactions.map((tx) => ({
      ...tx,
      amount_ngn: Number(tx.amount_ngn),
    })),
  };
}

export function getHostVerification(userId: string): HostVerification | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM host_verifications WHERE user_id = ? LIMIT 1")
    .get(userId) as unknown as HostVerification | undefined;

  return row ?? null;
}

export function submitHostVerification(
  userId: string,
  input: SubmitHostVerificationInput
): { verification: HostVerification; user: PublicUser } {
  const parsed = hostVerificationSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new AppError(
      firstIssue?.message || "Invalid host verification details.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const data = parsed.data;
  const db = getDb();

  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(userId) as unknown as UserRow | undefined;

  if (!user) {
    throw new AppError(
      "Account not found. Sign in to complete host verification.",
      401,
      "UNAUTHORIZED"
    );
  }

  const manualReview = process.env.HOST_KYC_MANUAL_REVIEW === "1";
  const status: HostVerificationStatus = manualReview ? "pending" : "approved";
  const nowIso = new Date().toISOString();
  const verifiedAt = manualReview ? null : nowIso;
  const idNumberLast4 = data.id_number.slice(-4).toUpperCase();

  db.exec("BEGIN IMMEDIATE");
  try {
    const existing = db
      .prepare("SELECT id FROM host_verifications WHERE user_id = ? LIMIT 1")
      .get(userId) as { id: string } | undefined;

    if (existing) {
      db.prepare(`
        UPDATE host_verifications
        SET full_name = ?,
            phone = ?,
            id_type = ?,
            id_number_last4 = ?,
            pickup_address = ?,
            city = ?,
            status = ?,
            verified_at = ?
        WHERE user_id = ?
      `).run(
        data.full_name,
        data.phone,
        data.id_type,
        idNumberLast4,
        data.pickup_address,
        data.city,
        status,
        verifiedAt,
        userId
      );
    } else {
      db.prepare(`
        INSERT INTO host_verifications (
          id, user_id, full_name, phone, id_type, id_number_last4,
          pickup_address, city, status, verified_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        generateId("hvf"),
        userId,
        data.full_name,
        data.phone,
        data.id_type,
        idNumberLast4,
        data.pickup_address,
        data.city,
        status,
        verifiedAt,
        nowIso
      );
    }

    db.prepare("UPDATE users SET is_verified_host = ? WHERE id = ?").run(
      manualReview ? 0 : 1,
      userId
    );

    const verification = db
      .prepare("SELECT * FROM host_verifications WHERE user_id = ? LIMIT 1")
      .get(userId) as unknown as HostVerification;

    const updatedUser = db
      .prepare("SELECT * FROM users WHERE id = ?")
      .get(userId) as unknown as UserRow;

    db.exec("COMMIT");

    return {
      verification,
      user: toPublicUser(updatedUser),
    };
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function formatPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case "bank_transfer":
      return "Bank Transfer";
    case "card":
      return "Card";
    case "ussd":
      return "USSD";
    case "wallet":
    default:
      return "KoloDraw Wallet";
  }
}
