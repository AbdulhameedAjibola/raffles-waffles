import crypto from "node:crypto";
import { z } from "zod";
import { hasActivePass, toPublicUser } from "./auth";
import {
  computeDrawVerificationHash,
  formatTicketCode,
  generateId,
  generateTransactionReference,
} from "./crypto-utils";
import {
  getDbExecutor,
  withTransaction,
  type DbExecutor,
} from "./database";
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

async function grantKoloPassAutoEntriesForUser(
  tx: DbExecutor,
  userId: string,
  nowIso: string
): Promise<number> {
  const activeRaffles = await tx.query<{
    id: string;
    max_tickets: number | null;
  }>(
    `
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
    `,
    [nowIso, userId, userId]
  );

  let entered = 0;
  for (const r of activeRaffles) {
    const countRow = await tx.queryOne<{ count: number; max_num: number }>(
      "SELECT COUNT(*) AS count, COALESCE(MAX(ticket_number), 0) AS max_num FROM tickets WHERE raffle_id = ?",
      [r.id]
    );
    const sold = Number(countRow?.count ?? 0);
    if (r.max_tickets !== null && sold >= Number(r.max_tickets)) {
      continue;
    }
    const nextNumber = Number(countRow?.max_num ?? 0) + 1;
    await tx.execute(
      `
        INSERT INTO tickets (
          id, raffle_id, user_id, ticket_number, ticket_code,
          amount_paid_ngn, payment_method, created_at
        ) VALUES (?, ?, ?, ?, ?, 0, 'kolopass_auto', ?)
      `,
      [
        generateId("tkt"),
        r.id,
        userId,
        nextNumber,
        formatTicketCode(r.id, nextNumber),
        nowIso,
      ]
    );
    entered += 1;
  }

  return entered;
}

async function grantKoloPassAutoEntriesForNewRaffle(
  tx: DbExecutor,
  raffleId: string,
  hostId: string,
  maxTickets: number | null,
  nowIso: string
): Promise<number> {
  const activeMembers = await tx.query<{ id: string }>(
    `
      SELECT id FROM users
      WHERE pass_expires_at IS NOT NULL
        AND pass_expires_at > ?
        AND id != ?
      ORDER BY created_at ASC
    `,
    [nowIso, hostId]
  );

  let nextNumber = 0;
  for (const member of activeMembers) {
    if (maxTickets !== null && nextNumber >= maxTickets) {
      break;
    }
    nextNumber += 1;
    await tx.execute(
      `
        INSERT INTO tickets (
          id, raffle_id, user_id, ticket_number, ticket_code,
          amount_paid_ngn, payment_method, created_at
        ) VALUES (?, ?, ?, ?, ?, 0, 'kolopass_auto', ?)
      `,
      [
        generateId("tkt"),
        raffleId,
        member.id,
        nextNumber,
        formatTicketCode(raffleId, nextNumber),
        nowIso,
      ]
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

async function hydrateDrawResults(
  raffleIds: string[]
): Promise<Map<string, DrawResult>> {
  const map = new Map<string, DrawResult>();
  if (raffleIds.length === 0) return map;

  const db = await getDbExecutor();
  const placeholders = raffleIds.map(() => "?").join(", ");
  const rows = await db.query<DrawResult>(
    `SELECT * FROM draw_results WHERE raffle_id IN (${placeholders})`,
    raffleIds
  );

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
  imagesJson: string | string[] | null | undefined,
  fallbackImageUrl: string
): string[] {
  if (Array.isArray(imagesJson)) {
    const cleaned = imagesJson.filter(
      (item): item is string =>
        typeof item === "string" && item.trim().length > 0
    );
    if (cleaned.length > 0) {
      return cleaned;
    }
  } else if (imagesJson) {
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

export async function settleExpiredRaffles(): Promise<number> {
  const db = await getDbExecutor();
  const nowIso = new Date().toISOString();

  const expired = await db.query<{ id: string }>(
    `SELECT id FROM raffles WHERE status = 'active' AND ends_at <= ?`,
    [nowIso]
  );

  let settledCount = 0;
  for (const row of expired) {
    try {
      await drawRaffleWinner(row.id, null);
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

export async function listRaffles(
  filters: ListRafflesFilters = {}
): Promise<RaffleSummary[]> {
  await settleExpiredRaffles();
  const db = await getDbExecutor();

  const whereClauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters.status && filters.status !== "all") {
    whereClauses.push("r.status = ?");
    params.push(filters.status);
  }

  if (
    filters.category &&
    filters.category !== "all" &&
    filters.category !== "All"
  ) {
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

  const rows = await db.query<RawRaffleWithHost>(
    `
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
      GROUP BY r.id, u.id
      ORDER BY ${orderSql}
    `,
    params
  );

  const drawMap = await hydrateDrawResults(rows.map((r) => r.id));
  return rows.map((row) => mapRaffleSummary(row, drawMap));
}

export async function listDrawWinners(): Promise<WinnerLedgerItem[]> {
  await settleExpiredRaffles();
  const db = await getDbExecutor();

  const rows = await db.query<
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
  >(
    `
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
    `
  );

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

export async function getRaffleBySlug(
  slugOrId: string,
  currentUserId?: string | null
): Promise<RaffleDetail | null> {
  await settleExpiredRaffles();
  const db = await getDbExecutor();

  const row = await db.queryOne<RawRaffleWithHost>(
    `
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
      GROUP BY r.id, u.id
      LIMIT 1
    `,
    [slugOrId, slugOrId]
  );

  if (!row) return null;

  const drawMap = await hydrateDrawResults([row.id]);
  const summary = mapRaffleSummary(row, drawMap);

  const recentEntrants = await db.query<RecentEntrant>(
    `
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
      GROUP BY u.id, u.name, u.city
      ORDER BY last_entered_at DESC
      LIMIT 12
    `,
    [row.id]
  );

  const userTickets = currentUserId
    ? await db.query<Ticket>(
        `
          SELECT * FROM tickets
          WHERE raffle_id = ? AND user_id = ?
          ORDER BY ticket_number ASC
        `,
        [row.id, currentUserId]
      )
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

export async function createRaffle(
  userId: string,
  input: CreateRaffleInput
): Promise<RaffleSummary> {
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
  const db = await getDbExecutor();

  const user = await db.queryOne<UserRow>(
    "SELECT * FROM users WHERE id = ?",
    [userId]
  );

  if (!user) {
    throw new AppError(
      "Account not found. Sign in to host a raffle.",
      401,
      "UNAUTHORIZED"
    );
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

  await withTransaction(async (tx) => {
    await tx.execute(
      `
        INSERT INTO raffles (
          id, slug, host_id, title, description, category, \`condition\`, city,
          image_url, images_json, retail_value_ngn, entry_fee_ngn, max_tickets,
          starts_at, ends_at, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
      `,
      [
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
        startsAt,
      ]
    );

    if (user.role !== "host") {
      await tx.execute("UPDATE users SET role = 'host' WHERE id = ?", [userId]);
    }

    await grantKoloPassAutoEntriesForNewRaffle(
      tx,
      id,
      userId,
      data.max_tickets ?? null,
      startsAt
    );
  });

  const created = await getRaffleBySlug(slug, userId);
  if (!created) {
    throw new AppError("Failed to load created raffle.", 500, "INTERNAL_ERROR");
  }
  return created;
}

export async function purchasePassAndTickets(
  userId: string,
  input: PurchaseInput
): Promise<PurchaseResult> {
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

  const now = new Date();
  const nowIso = now.toISOString();

  return withTransaction(async (tx) => {
    const user = await tx.queryOne<UserRow>(
      "SELECT * FROM users WHERE id = ?",
      [userId]
    );

    if (!user) {
      throw new AppError(
        "Account not found. Sign in to continue.",
        401,
        "UNAUTHORIZED"
      );
    }

    let raffle: RaffleRow | undefined;
    if (wantsTickets) {
      const lookup = data.raffleId || data.raffleSlug || "";
      raffle = await tx.queryOne<RaffleRow>(
        "SELECT * FROM raffles WHERE id = ? OR slug = ? LIMIT 1",
        [lookup, lookup]
      );

      if (!raffle) {
        throw new AppError(
          "This raffle could not be found.",
          404,
          "RAFFLE_NOT_FOUND"
        );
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

      const countRow = await tx.queryOne<{ count: number; max_num: number }>(
        "SELECT COUNT(*) AS count, COALESCE(MAX(ticket_number), 0) AS max_num FROM tickets WHERE raffle_id = ?",
        [raffle.id]
      );

      const sold = Number(countRow?.count ?? 0);
      if (
        raffle.max_tickets !== null &&
        sold + quantity > Number(raffle.max_tickets)
      ) {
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

    await tx.execute(
      "UPDATE users SET wallet_balance_ngn = ?, pass_expires_at = ? WHERE id = ?",
      [updatedWalletBalance, nextPassExpiresAt, userId]
    );

    const createdTransactions: Transaction[] = [];

    const recordTransaction = async (
      type: Transaction["type"],
      amountNgn: number,
      description: string,
      raffleId: string | null
    ): Promise<Transaction> => {
      const txRecord: Transaction = {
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
      await tx.execute(
        `
          INSERT INTO transactions (
            id, user_id, type, amount_ngn, payment_method,
            reference, description, raffle_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          txRecord.id,
          txRecord.user_id,
          txRecord.type,
          txRecord.amount_ngn,
          txRecord.payment_method,
          txRecord.reference,
          txRecord.description,
          txRecord.raffle_id,
          txRecord.created_at,
        ]
      );
      createdTransactions.push(txRecord);
      return txRecord;
    };

    if (walletTopupNgn > 0) {
      await recordTransaction(
        "wallet_topup",
        walletTopupNgn,
        `Wallet top-up via ${formatPaymentMethodLabel(data.paymentMethod)}`,
        null
      );
    }

    let autoEnteredRafflesCount = 0;
    if (wantsPass) {
      await recordTransaction(
        "pass_purchase",
        KOLOPASS_FEE_NGN,
        `KoloPass ${KOLOPASS_DURATION_DAYS}-day membership (auto-enters every live draw)`,
        null
      );
      autoEnteredRafflesCount = await grantKoloPassAutoEntriesForUser(
        tx,
        userId,
        nowIso
      );
    }

    const createdTickets: Ticket[] = [];
    if (raffle && quantity > 0) {
      const maxRow = await tx.queryOne<{ max_num: number }>(
        "SELECT COALESCE(MAX(ticket_number), 0) AS max_num FROM tickets WHERE raffle_id = ?",
        [raffle.id]
      );

      let nextNumber = Number(maxRow?.max_num ?? 0);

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
        await tx.execute(
          `
            INSERT INTO tickets (
              id, raffle_id, user_id, ticket_number, ticket_code,
              amount_paid_ngn, payment_method, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            ticket.id,
            ticket.raffle_id,
            ticket.user_id,
            ticket.ticket_number,
            ticket.ticket_code,
            ticket.amount_paid_ngn,
            ticket.payment_method,
            ticket.created_at,
          ]
        );
        createdTickets.push(ticket);
      }

      await recordTransaction(
        "ticket_purchase",
        ticketsCost,
        `${quantity} ticket${quantity === 1 ? "" : "s"} for ${raffle.title}`,
        raffle.id
      );
    }

    const updatedUserRow = await tx.queryOne<UserRow>(
      "SELECT * FROM users WHERE id = ?",
      [userId]
    );

    if (!updatedUserRow) {
      throw new AppError("Failed to reload updated account.", 500, "INTERNAL_ERROR");
    }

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
  });
}

export async function activateKoloPass(
  userId: string,
  paymentMethod: PaymentMethod = "wallet"
): Promise<PurchaseResult> {
  return purchasePassAndTickets(userId, {
    includePass: true,
    paymentMethod,
  });
}

export async function topUpWallet(
  userId: string,
  amountNgn: number,
  paymentMethod: Exclude<PaymentMethod, "wallet"> = "bank_transfer"
): Promise<PurchaseResult> {
  return purchasePassAndTickets(userId, {
    walletTopupNgn: amountNgn,
    paymentMethod,
  });
}

export async function drawRaffleWinner(
  raffleIdOrSlug: string,
  actorUserId: string | null = null
): Promise<DrawResult | null> {
  return withTransaction(async (tx) => {
    const raffle = await tx.queryOne<RaffleRow>(
      "SELECT * FROM raffles WHERE id = ? OR slug = ? LIMIT 1",
      [raffleIdOrSlug, raffleIdOrSlug]
    );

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

    const tickets = await tx.query<
      Ticket & { entrant_name: string; entrant_city: string }
    >(
      `
        SELECT t.*, u.name AS entrant_name, u.city AS entrant_city
        FROM tickets t
        JOIN users u ON u.id = t.user_id
        WHERE t.raffle_id = ?
        ORDER BY t.ticket_number ASC
      `,
      [raffle.id]
    );

    if (tickets.length === 0) {
      if (actorUserId === null) {
        await tx.execute("UPDATE raffles SET status = 'closed' WHERE id = ?", [
          raffle.id,
        ]);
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

    await tx.execute(
      `
        INSERT INTO draw_results (
          id, raffle_id, winning_ticket_id, winning_ticket_code,
          winner_user_id, winner_name, winner_city, total_tickets,
          winning_index, server_seed, verification_hash, drawn_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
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
        drawResult.drawn_at,
      ]
    );

    await tx.execute("UPDATE raffles SET status = 'drawn' WHERE id = ?", [
      raffle.id,
    ]);

    return drawResult;
  });
}

export async function getUserDashboard(
  userId: string
): Promise<UserDashboardData> {
  await settleExpiredRaffles();
  const db = await getDbExecutor();

  const userRow = await db.queryOne<UserRow>(
    "SELECT * FROM users WHERE id = ?",
    [userId]
  );

  if (!userRow) {
    throw new AppError("Account not found.", 404, "USER_NOT_FOUND");
  }

  const tickets = await db.query<
    Omit<UserTicketWithRaffle, "is_winner"> & { is_winner: number }
  >(
    `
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
    `,
    [userId]
  );

  const [hostedRaffles, allWinners, transactions] = await Promise.all([
    listRaffles({ hostId: userId, sort: "newest" }),
    listDrawWinners(),
    db.query<Transaction>(
      `
        SELECT * FROM transactions
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 100
      `,
      [userId]
    ),
  ]);

  const wins = allWinners.filter((w) => w.draw.winner_user_id === userId);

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

export async function getHostVerification(
  userId: string
): Promise<HostVerification | null> {
  const db = await getDbExecutor();
  const row = await db.queryOne<HostVerification>(
    "SELECT * FROM host_verifications WHERE user_id = ? LIMIT 1",
    [userId]
  );

  return row ?? null;
}

export async function submitHostVerification(
  userId: string,
  input: SubmitHostVerificationInput
): Promise<{ verification: HostVerification; user: PublicUser }> {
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
  const db = await getDbExecutor();

  const user = await db.queryOne<UserRow>(
    "SELECT * FROM users WHERE id = ?",
    [userId]
  );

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

  return withTransaction(async (tx) => {
    const existing = await tx.queryOne<{ id: string }>(
      "SELECT id FROM host_verifications WHERE user_id = ? LIMIT 1",
      [userId]
    );

    if (existing) {
      await tx.execute(
        `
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
        `,
        [
          data.full_name,
          data.phone,
          data.id_type,
          idNumberLast4,
          data.pickup_address,
          data.city,
          status,
          verifiedAt,
          userId,
        ]
      );
    } else {
      await tx.execute(
        `
          INSERT INTO host_verifications (
            id, user_id, full_name, phone, id_type, id_number_last4,
            pickup_address, city, status, verified_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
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
          nowIso,
        ]
      );
    }

    await tx.execute("UPDATE users SET is_verified_host = ? WHERE id = ?", [
      manualReview ? 0 : 1,
      userId,
    ]);

    const verification = await tx.queryOne<HostVerification>(
      "SELECT * FROM host_verifications WHERE user_id = ? LIMIT 1",
      [userId]
    );

    const updatedUser = await tx.queryOne<UserRow>(
      "SELECT * FROM users WHERE id = ?",
      [userId]
    );

    if (!verification || !updatedUser) {
      throw new AppError(
        "Failed to reload host verification status.",
        500,
        "INTERNAL_ERROR"
      );
    }

    return {
      verification,
      user: toPublicUser(updatedUser),
    };
  });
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
