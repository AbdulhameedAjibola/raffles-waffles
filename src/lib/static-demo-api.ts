import {
  HOST_ID_TYPES,
  KOLOPASS_DURATION_DAYS,
  KOLOPASS_FEE_NGN,
  type DrawResult,
  type HostIdType,
  type HostVerification,
  type PaymentMethod,
  type PublicUser,
  type RaffleDetail,
  type RaffleRow,
  type RaffleSort,
  type RaffleSummary,
  type RecentEntrant,
  type Ticket,
  type TicketSource,
  type Transaction,
  type UserDashboardData,
  type UserRole,
  type UserTicketWithRaffle,
  type WinnerLedgerItem,
} from "./types";

const STORAGE_KEY = "kolodraw_static_demo_v1";
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

interface StoredUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  city: string;
  is_verified_host: boolean;
  wallet_balance_ngn: number;
  pass_expires_at: string | null;
  created_at: string;
}

interface StoredRaffle extends RaffleRow {
  images: string[];
}

interface DemoState {
  currentUserId: string | null;
  users: StoredUser[];
  hostVerifications: HostVerification[];
  raffles: StoredRaffle[];
  tickets: Ticket[];
  drawResults: DrawResult[];
  transactions: Transaction[];
}

const SEEDED_RAFFLE_GALLERIES: Record<string, string[]> = {
  raf_ip17: ["/images/raffle-iphone.jpg", "/images/raffle-iphone-2.jpg"],
  raf_td16: ["/images/raffle-teddy.jpg", "/images/raffle-teddy-2.jpg"],
  raf_ps5s: ["/images/raffle-ps5.jpg", "/images/raffle-ps5-2.jpg"],
  raf_apm4: [
    "/images/raffle-airpods.jpg",
    "/images/raffle-airpods-2.jpg",
    "/images/raffle-airpods-3.jpg",
  ],
  raf_s25u: [
    "/images/raffle-s25.jpg",
    "/images/raffle-s25-2.jpg",
    "/images/raffle-s25-3.jpg",
  ],
  raf_mbm3: [
    "/images/raffle-macbook.jpg",
    "/images/raffle-macbook-2.jpg",
    "/images/raffle-macbook-3.jpg",
  ],
};

function isoOffset(msOffset: number): string {
  return new Date(Date.now() + msOffset).toISOString();
}

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteCount; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateId(prefix: string): string {
  return `${prefix}_${randomHex(8)}`;
}

function generateTransactionReference(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = randomHex(3).toUpperCase();
  return `KD-TX-${stamp}-${rand}`;
}

function formatTicketCode(raffleId: string, ticketNumber: number): string {
  const cleaned = raffleId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const shortCode =
    cleaned.length >= 4 ? cleaned.slice(-4) : cleaned.padStart(4, "0");
  return `KD-${shortCode}-${String(ticketNumber).padStart(4, "0")}`;
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${base || "raffle"}-${randomHex(3)}`;
}

async function sha256Hex(payload: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0")
    ).join("");
  }
  // Deterministic fallback hash if SubtleCrypto is unavailable
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${part1}${part2}${part1}${part2}${part1}${part2}${part1}${part2}`;
}

function hasActivePass(
  user: Pick<StoredUser, "pass_expires_at"> | null | undefined,
  now: Date = new Date()
): boolean {
  if (!user?.pass_expires_at) return false;
  const expiresMs = Date.parse(user.pass_expires_at);
  return Number.isFinite(expiresMs) && expiresMs > now.getTime();
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    city: user.city,
    is_verified_host: Boolean(user.is_verified_host),
    wallet_balance_ngn: Number(user.wallet_balance_ngn),
    pass_expires_at: user.pass_expires_at,
    has_active_pass: hasActivePass(user),
    created_at: user.created_at,
  };
}

function createSeedState(): DemoState {
  const users: StoredUser[] = [
    {
      id: "usr_amina001",
      name: "Amina Bello",
      email: "amina@kolodraw.ng",
      password: "KoloDraw2026!",
      role: "host",
      city: "Lekki Phase 1, Lagos",
      is_verified_host: true,
      wallet_balance_ngn: 12500,
      pass_expires_at: isoOffset(30 * DAY_MS),
      created_at: isoOffset(-45 * DAY_MS),
    },
    {
      id: "usr_chinedu1",
      name: "Chinedu Okafor",
      email: "chinedu@kolodraw.ng",
      password: "KoloDraw2026!",
      role: "host",
      city: "Ikeja, Lagos",
      is_verified_host: true,
      wallet_balance_ngn: 45000,
      pass_expires_at: isoOffset(30 * DAY_MS),
      created_at: isoOffset(-90 * DAY_MS),
    },
    {
      id: "usr_tunde001",
      name: "Tunde Adeyemi",
      email: "tunde@kolodraw.ng",
      password: "KoloDraw2026!",
      role: "user",
      city: "Wuse II, Abuja",
      is_verified_host: false,
      wallet_balance_ngn: 2000,
      pass_expires_at: null,
      created_at: isoOffset(-5 * DAY_MS),
    },
    {
      id: "usr_ngozi001",
      name: "Ngozi Eze",
      email: "ngozi@kolodraw.ng",
      password: "KoloDraw2026!",
      role: "user",
      city: "GRA, Port Harcourt",
      is_verified_host: false,
      wallet_balance_ngn: 4500,
      pass_expires_at: isoOffset(20 * DAY_MS),
      created_at: isoOffset(-30 * DAY_MS),
    },
    {
      id: "usr_ibrahim1",
      name: "Ibrahim Musa",
      email: "ibrahim@kolodraw.ng",
      password: "KoloDraw2026!",
      role: "user",
      city: "Nassarawa, Kano",
      is_verified_host: false,
      wallet_balance_ngn: 6800,
      pass_expires_at: isoOffset(18 * DAY_MS),
      created_at: isoOffset(-25 * DAY_MS),
    },
  ];

  const hostVerifications: HostVerification[] = [
    {
      id: "hvf_chinedu1",
      user_id: "usr_chinedu1",
      full_name: "Chinedu Okafor",
      phone: "08034129876",
      id_type: "NIN",
      id_number_last4: "4821",
      pickup_address: "Suite 14, Otigba Plaza, Computer Village, Ikeja",
      city: "Ikeja, Lagos",
      status: "approved",
      verified_at: isoOffset(-88 * DAY_MS),
      created_at: isoOffset(-89 * DAY_MS),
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
      status: "approved",
      verified_at: isoOffset(-43 * DAY_MS),
      created_at: isoOffset(-44 * DAY_MS),
    },
  ];

  const raffles: StoredRaffle[] = [
    {
      id: "raf_ip17",
      slug: "iphone-17-pro-max-256gb-desert-titanium",
      host_id: "usr_chinedu1",
      title: "iPhone 17 Pro Max 256GB — Desert Titanium",
      description:
        "Factory-sealed Nigerian-warranty iPhone 17 Pro Max (256GB, Desert Titanium) sourced directly from an authorized Ikeja Computer Village partner. Includes original receipt, AppleCare eligibility check, and insured nationwide DHL/GIGL delivery or in-person pickup in Ikeja.",
      category: "Phones & Tech",
      condition: "Brand New (Sealed)",
      city: "Ikeja, Lagos",
      image_url: SEEDED_RAFFLE_GALLERIES.raf_ip17[0],
      images_json: JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_ip17),
      images: [...SEEDED_RAFFLE_GALLERIES.raf_ip17],
      retail_value_ngn: 2150000,
      entry_fee_ngn: 100,
      max_tickets: 25000,
      starts_at: isoOffset(-4 * DAY_MS),
      ends_at: isoOffset(10 * DAY_MS),
      status: "active",
      created_at: isoOffset(-4 * DAY_MS),
    },
    {
      id: "raf_td16",
      slug: "giant-160cm-honey-plush-teddy-bear",
      host_id: "usr_amina001",
      title: "Giant 160cm Honey Plush Teddy Bear",
      description:
        "Ultra-soft 160cm jumbo honey-beige plush teddy bear with hypoallergenic PP-cotton filling and stitched ribbon bow. Brand new in vacuum-sealed gift bag—ready for same-day Lagos dispatch or interstate courier.",
      category: "Toys & Gifts",
      condition: "Brand New",
      city: "Lekki, Lagos",
      image_url: SEEDED_RAFFLE_GALLERIES.raf_td16[0],
      images_json: JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_td16),
      images: [...SEEDED_RAFFLE_GALLERIES.raf_td16],
      retail_value_ngn: 65000,
      entry_fee_ngn: 50,
      max_tickets: 1500,
      starts_at: isoOffset(-2 * DAY_MS),
      ends_at: isoOffset(4 * DAY_MS),
      status: "active",
      created_at: isoOffset(-2 * DAY_MS),
    },
    {
      id: "raf_ps5s",
      slug: "playstation-5-slim-disc-edition-2-dualsense",
      host_id: "usr_chinedu1",
      title: "PlayStation 5 Slim (Disc Edition) + 2 DualSense Controllers",
      description:
        "Clean PlayStation 5 Slim 1TB Disc Edition bundled with two genuine DualSense wireless controllers (White + Midnight Black), HDMI 2.1 cable, and original box. Used lightly for 2 months and verified in perfect working order.",
      category: "Gaming",
      condition: "Mint — Used 2 Months",
      city: "Ikeja, Lagos",
      image_url: SEEDED_RAFFLE_GALLERIES.raf_ps5s[0],
      images_json: JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_ps5s),
      images: [...SEEDED_RAFFLE_GALLERIES.raf_ps5s],
      retail_value_ngn: 980000,
      entry_fee_ngn: 200,
      max_tickets: 6000,
      starts_at: isoOffset(-6 * DAY_MS),
      ends_at: isoOffset(18 * HOUR_MS),
      status: "active",
      created_at: isoOffset(-6 * DAY_MS),
    },
    {
      id: "raf_apm4",
      slug: "apple-airpods-max-usbc-midnight",
      host_id: "usr_chinedu1",
      title: "Apple AirPods Max (USB-C, Midnight)",
      description:
        "Brand new sealed Apple AirPods Max (USB-C edition, Midnight finish) with Smart Case and lossless USB-C audio support. Serial number verified on Apple Check Coverage before listing.",
      category: "Audio & Wearables",
      condition: "Brand New (Sealed)",
      city: "Victoria Island, Lagos",
      image_url: SEEDED_RAFFLE_GALLERIES.raf_apm4[0],
      images_json: JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_apm4),
      images: [...SEEDED_RAFFLE_GALLERIES.raf_apm4],
      retail_value_ngn: 890000,
      entry_fee_ngn: 100,
      max_tickets: 10000,
      starts_at: isoOffset(-3 * DAY_MS),
      ends_at: isoOffset(6 * DAY_MS),
      status: "active",
      created_at: isoOffset(-3 * DAY_MS),
    },
    {
      id: "raf_s25u",
      slug: "samsung-galaxy-s25-ultra-512gb",
      host_id: "usr_amina001",
      title: "Samsung Galaxy S25 Ultra 512GB",
      description:
        "Open-box Samsung Galaxy S25 Ultra (512GB, Titanium Gray) with S Pen, original braided USB-C cable, and zero scratches. Inspected and unlocked for all Nigerian 5G networks (MTN, Airtel, Glo).",
      category: "Phones & Tech",
      condition: "Open Box",
      city: "Wuse II, Abuja",
      image_url: SEEDED_RAFFLE_GALLERIES.raf_s25u[0],
      images_json: JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_s25u),
      images: [...SEEDED_RAFFLE_GALLERIES.raf_s25u],
      retail_value_ngn: 1850000,
      entry_fee_ngn: 150,
      max_tickets: 15000,
      starts_at: isoOffset(-2 * DAY_MS),
      ends_at: isoOffset(8 * DAY_MS),
      status: "active",
      created_at: isoOffset(-2 * DAY_MS),
    },
    {
      id: "raf_mbm3",
      slug: "macbook-air-m3-13-inch-16gb-512gb",
      host_id: "usr_chinedu1",
      title: "MacBook Air M3 13-inch (16GB / 512GB)",
      description:
        "Brand new sealed MacBook Air 13-inch powered by Apple M3 chip with 16GB unified memory and 512GB SSD (Midnight). Draw concluded and cryptographically verified.",
      category: "Phones & Tech",
      condition: "Brand New (Sealed)",
      city: "Ikeja, Lagos",
      image_url: SEEDED_RAFFLE_GALLERIES.raf_mbm3[0],
      images_json: JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_mbm3),
      images: [...SEEDED_RAFFLE_GALLERIES.raf_mbm3],
      retail_value_ngn: 1750000,
      entry_fee_ngn: 200,
      max_tickets: 10000,
      starts_at: isoOffset(-11 * DAY_MS),
      ends_at: isoOffset(-1 * DAY_MS),
      status: "drawn",
      created_at: isoOffset(-11 * DAY_MS),
    },
  ];

  const tickets: Ticket[] = [];
  const seedTicketsForRaffle = (
    raffleId: string,
    entryFee: number,
    batches: Array<{
      userId: string;
      count: number;
      method: TicketSource;
      hoursAgo: number;
    }>
  ): Ticket[] => {
    let ticketNumber = 0;
    const created: Ticket[] = [];
    for (const batch of batches) {
      const ts = isoOffset(-batch.hoursAgo * HOUR_MS);
      for (let i = 0; i < batch.count; i++) {
        ticketNumber += 1;
        const ticket: Ticket = {
          id: `tkt_${raffleId.slice(-4)}_${String(ticketNumber).padStart(4, "0")}`,
          raffle_id: raffleId,
          user_id: batch.userId,
          ticket_number: ticketNumber,
          ticket_code: formatTicketCode(raffleId, ticketNumber),
          amount_paid_ngn: entryFee,
          payment_method: batch.method,
          created_at: ts,
        };
        tickets.push(ticket);
        created.push(ticket);
      }
    }
    return created;
  };

  seedTicketsForRaffle("raf_ip17", 100, [
    { userId: "usr_ngozi001", count: 15, method: "bank_transfer", hoursAgo: 72 },
    { userId: "usr_ibrahim1", count: 18, method: "wallet", hoursAgo: 48 },
    { userId: "usr_amina001", count: 10, method: "wallet", hoursAgo: 16 },
    { userId: "usr_ngozi001", count: 5, method: "card", hoursAgo: 4 },
  ]);

  seedTicketsForRaffle("raf_td16", 50, [
    { userId: "usr_ngozi001", count: 10, method: "wallet", hoursAgo: 36 },
    { userId: "usr_ibrahim1", count: 10, method: "ussd", hoursAgo: 20 },
    { userId: "usr_chinedu1", count: 4, method: "wallet", hoursAgo: 6 },
  ]);

  seedTicketsForRaffle("raf_ps5s", 200, [
    { userId: "usr_amina001", count: 10, method: "wallet", hoursAgo: 96 },
    { userId: "usr_ibrahim1", count: 15, method: "bank_transfer", hoursAgo: 40 },
    { userId: "usr_ngozi001", count: 10, method: "card", hoursAgo: 8 },
  ]);

  seedTicketsForRaffle("raf_apm4", 100, [
    { userId: "usr_amina001", count: 5, method: "wallet", hoursAgo: 44 },
    { userId: "usr_ngozi001", count: 8, method: "bank_transfer", hoursAgo: 22 },
    { userId: "usr_ibrahim1", count: 6, method: "wallet", hoursAgo: 5 },
  ]);

  seedTicketsForRaffle("raf_s25u", 150, [
    { userId: "usr_ibrahim1", count: 12, method: "bank_transfer", hoursAgo: 32 },
    { userId: "usr_ngozi001", count: 10, method: "wallet", hoursAgo: 18 },
    { userId: "usr_chinedu1", count: 6, method: "wallet", hoursAgo: 3 },
  ]);

  const macbookTickets = seedTicketsForRaffle("raf_mbm3", 200, [
    { userId: "usr_amina001", count: 8, method: "wallet", hoursAgo: 180 },
    { userId: "usr_ibrahim1", count: 10, method: "bank_transfer", hoursAgo: 120 },
    { userId: "usr_ngozi001", count: 12, method: "card", hoursAgo: 48 },
  ]);

  const winningIndex = 22;
  const winningTicket = macbookTickets[winningIndex];

  const drawResults: DrawResult[] = [
    {
      id: "drw_mbm30001",
      raffle_id: "raf_mbm3",
      winning_ticket_id: winningTicket.id,
      winning_ticket_code: winningTicket.ticket_code,
      winner_user_id: "usr_ngozi001",
      winner_name: "Ngozi Eze",
      winner_city: "GRA, Port Harcourt",
      total_tickets: macbookTickets.length,
      winning_index: winningIndex,
      server_seed: "8f4c1a9d2e7b6053c8a1f4e2d9b7036a",
      verification_hash:
        "9c7e2a4b1f8d3065e4a9c2b7f1d8043e6a5c9b2d7f0e4183a6c5d9b2e7f01482",
      drawn_at: isoOffset(-23 * HOUR_MS),
    },
  ];

  const transactions: Transaction[] = [
    {
      id: "tx_seed_001",
      user_id: "usr_amina001",
      type: "wallet_topup",
      amount_ngn: 15000,
      payment_method: "bank_transfer",
      reference: "KD-TX-SEED-AM01",
      description: "Wallet funding via Bank Transfer",
      raffle_id: null,
      created_at: isoOffset(-20 * DAY_MS),
    },
    {
      id: "tx_seed_002",
      user_id: "usr_amina001",
      type: "pass_purchase",
      amount_ngn: 500,
      payment_method: "wallet",
      reference: "KD-TX-SEED-AM02",
      description: "KoloPass 30-day platform access",
      raffle_id: null,
      created_at: isoOffset(-19 * DAY_MS),
    },
    {
      id: "tx_seed_003",
      user_id: "usr_amina001",
      type: "ticket_purchase",
      amount_ngn: 1000,
      payment_method: "wallet",
      reference: "KD-TX-SEED-AM03",
      description: "10 tickets for iPhone 17 Pro Max 256GB — Desert Titanium",
      raffle_id: "raf_ip17",
      created_at: isoOffset(-16 * HOUR_MS),
    },
    {
      id: "tx_seed_004",
      user_id: "usr_amina001",
      type: "ticket_purchase",
      amount_ngn: 2000,
      payment_method: "wallet",
      reference: "KD-TX-SEED-AM04",
      description:
        "10 tickets for PlayStation 5 Slim (Disc Edition) + 2 DualSense Controllers",
      raffle_id: "raf_ps5s",
      created_at: isoOffset(-96 * HOUR_MS),
    },
    {
      id: "tx_seed_005",
      user_id: "usr_chinedu1",
      type: "wallet_topup",
      amount_ngn: 50000,
      payment_method: "bank_transfer",
      reference: "KD-TX-SEED-CH01",
      description: "Wallet funding via Bank Transfer",
      raffle_id: null,
      created_at: isoOffset(-15 * DAY_MS),
    },
    {
      id: "tx_seed_006",
      user_id: "usr_chinedu1",
      type: "pass_purchase",
      amount_ngn: 500,
      payment_method: "wallet",
      reference: "KD-TX-SEED-CH02",
      description: "KoloPass 30-day platform access",
      raffle_id: null,
      created_at: isoOffset(-15 * DAY_MS),
    },
    {
      id: "tx_seed_007",
      user_id: "usr_tunde001",
      type: "wallet_topup",
      amount_ngn: 2000,
      payment_method: "ussd",
      reference: "KD-TX-SEED-TU01",
      description: "Wallet funding via USSD (*737#)",
      raffle_id: null,
      created_at: isoOffset(-2 * DAY_MS),
    },
    {
      id: "tx_seed_008",
      user_id: "usr_ngozi001",
      type: "ticket_purchase",
      amount_ngn: 2400,
      payment_method: "card",
      reference: "KD-TX-SEED-NG01",
      description: "12 tickets for MacBook Air M3 13-inch (16GB / 512GB)",
      raffle_id: "raf_mbm3",
      created_at: isoOffset(-48 * HOUR_MS),
    },
  ];

  return {
    currentUserId: null,
    users,
    hostVerifications,
    raffles,
    tickets,
    drawResults,
    transactions,
  };
}

function loadState(): DemoState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.raffles)) {
        return parsed;
      }
    }
  } catch {
    // Fall through to fresh seed
  }
  const seeded = createSeedState();
  saveState(seeded);
  return seeded;
}

function saveState(state: DemoState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in restricted browsing modes
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(
  message: string,
  status = 400,
  code = "BAD_REQUEST"
): Response {
  return jsonResponse({ error: message, code }, status);
}

function getCurrentStoredUser(state: DemoState): StoredUser | null {
  if (!state.currentUserId) return null;
  return state.users.find((u) => u.id === state.currentUserId) ?? null;
}

function buildRaffleSummary(
  state: DemoState,
  raffle: StoredRaffle
): RaffleSummary {
  const host = state.users.find((u) => u.id === raffle.host_id);
  const raffleTickets = state.tickets.filter((t) => t.raffle_id === raffle.id);
  const uniqueUsers = new Set(raffleTickets.map((t) => t.user_id));
  const drawResult =
    state.drawResults.find((d) => d.raffle_id === raffle.id) ?? null;

  return {
    ...raffle,
    images:
      raffle.images && raffle.images.length > 0
        ? raffle.images
        : [raffle.image_url],
    host_name: host?.name ?? "Verified Host",
    host_city: host?.city ?? raffle.city,
    host_verified: Boolean(host?.is_verified_host),
    tickets_sold: raffleTickets.length,
    unique_entrants: uniqueUsers.size,
    draw_result: drawResult,
  };
}

function buildRaffleDetail(
  state: DemoState,
  raffle: StoredRaffle,
  viewerUserId: string | null
): RaffleDetail {
  const summary = buildRaffleSummary(state, raffle);
  const raffleTickets = state.tickets.filter((t) => t.raffle_id === raffle.id);

  const entrantsMap = new Map<string, RecentEntrant>();
  for (const ticket of raffleTickets) {
    const entrant = state.users.find((u) => u.id === ticket.user_id);
    if (!entrant) continue;
    const existing = entrantsMap.get(ticket.user_id);
    if (!existing) {
      entrantsMap.set(ticket.user_id, {
        user_id: entrant.id,
        name: entrant.name,
        city: entrant.city,
        ticket_count: 1,
        latest_ticket_code: ticket.ticket_code,
        last_entered_at: ticket.created_at,
      });
    } else {
      existing.ticket_count += 1;
      if (ticket.created_at >= existing.last_entered_at) {
        existing.last_entered_at = ticket.created_at;
        existing.latest_ticket_code = ticket.ticket_code;
      }
    }
  }

  const recentEntrants = Array.from(entrantsMap.values())
    .sort((a, b) => Date.parse(b.last_entered_at) - Date.parse(a.last_entered_at))
    .slice(0, 12);

  const userTickets = viewerUserId
    ? raffleTickets
        .filter((t) => t.user_id === viewerUserId)
        .sort((a, b) => b.ticket_number - a.ticket_number)
    : [];

  return {
    ...summary,
    recent_entrants: recentEntrants,
    user_tickets: userTickets,
  };
}

function buildWinnersList(state: DemoState): WinnerLedgerItem[] {
  return [...state.drawResults]
    .sort((a, b) => Date.parse(b.drawn_at) - Date.parse(a.drawn_at))
    .map((draw) => {
      const raffle = state.raffles.find((r) => r.id === draw.raffle_id);
      const host = raffle
        ? state.users.find((u) => u.id === raffle.host_id)
        : null;
      return {
        draw,
        raffle: {
          id: raffle?.id ?? draw.raffle_id,
          slug: raffle?.slug ?? "",
          title: raffle?.title ?? "KoloDraw Prize",
          category: raffle?.category ?? "Phones & Tech",
          city: raffle?.city ?? "Lagos",
          image_url: raffle?.image_url ?? "/images/raffle-macbook.jpg",
          retail_value_ngn: raffle?.retail_value_ngn ?? 0,
          entry_fee_ngn: raffle?.entry_fee_ngn ?? 100,
          host_name: host?.name ?? "Verified Host",
          host_verified: Boolean(host?.is_verified_host),
        },
      };
    });
}

function grantKoloPassAutoEntriesForUser(
  state: DemoState,
  userId: string,
  nowIso: string
): number {
  const nowMs = Date.parse(nowIso);
  let entered = 0;

  for (const raffle of state.raffles) {
    if (raffle.status !== "active") continue;
    if (Date.parse(raffle.ends_at) <= nowMs) continue;
    if (raffle.host_id === userId) continue;

    const raffleTickets = state.tickets.filter((t) => t.raffle_id === raffle.id);
    const alreadyAutoEntered = raffleTickets.some(
      (t) => t.user_id === userId && t.payment_method === "kolopass_auto"
    );
    if (alreadyAutoEntered) continue;

    if (
      raffle.max_tickets !== null &&
      raffleTickets.length >= raffle.max_tickets
    ) {
      continue;
    }

    const maxNum = raffleTickets.reduce(
      (max, t) => Math.max(max, t.ticket_number),
      0
    );
    const nextNumber = maxNum + 1;
    state.tickets.push({
      id: generateId("tkt"),
      raffle_id: raffle.id,
      user_id: userId,
      ticket_number: nextNumber,
      ticket_code: formatTicketCode(raffle.id, nextNumber),
      amount_paid_ngn: 0,
      payment_method: "kolopass_auto",
      created_at: nowIso,
    });
    entered += 1;
  }

  return entered;
}

function grantKoloPassAutoEntriesForNewRaffle(
  state: DemoState,
  raffle: StoredRaffle,
  nowIso: string
): number {
  const now = new Date(nowIso);
  const activeMembers = state.users.filter(
    (u) => u.id !== raffle.host_id && hasActivePass(u, now)
  );

  let nextNumber = 0;
  for (const member of activeMembers) {
    if (raffle.max_tickets !== null && nextNumber >= raffle.max_tickets) {
      break;
    }
    nextNumber += 1;
    state.tickets.push({
      id: generateId("tkt"),
      raffle_id: raffle.id,
      user_id: member.id,
      ticket_number: nextNumber,
      ticket_code: formatTicketCode(raffle.id, nextNumber),
      amount_paid_ngn: 0,
      payment_method: "kolopass_auto",
      created_at: nowIso,
    });
  }
  return nextNumber;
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

function performCheckout(
  state: DemoState,
  user: StoredUser,
  input: {
    raffleSlug?: string;
    quantity?: number;
    includePass?: boolean;
    walletTopupNgn?: number;
    paymentMethod?: PaymentMethod;
  }
): Response {
  const now = new Date();
  const nowIso = now.toISOString();
  const paymentMethod: PaymentMethod = input.paymentMethod ?? "wallet";
  const wantsTickets = Boolean(input.raffleSlug);
  const quantity = wantsTickets ? Math.max(1, Math.min(50, Number(input.quantity ?? 1))) : 0;
  const wantsPass = Boolean(input.includePass);
  const walletTopupNgn = Number(input.walletTopupNgn ?? 0);

  if (!wantsTickets && !wantsPass && walletTopupNgn <= 0) {
    return errorResponse(
      "Select tickets, KoloPass activation, or a wallet top-up amount to continue.",
      400,
      "EMPTY_CHECKOUT"
    );
  }

  if (walletTopupNgn > 0 && paymentMethod === "wallet") {
    return errorResponse(
      "Choose Bank Transfer, Card, or USSD to top up your KoloDraw wallet.",
      400,
      "INVALID_PAYMENT_METHOD"
    );
  }

  let raffle: StoredRaffle | undefined;
  if (wantsTickets && input.raffleSlug) {
    raffle = state.raffles.find(
      (r) => r.slug === input.raffleSlug || r.id === input.raffleSlug
    );
    if (!raffle) {
      return errorResponse("This raffle could not be found.", 404, "RAFFLE_NOT_FOUND");
    }
    if (raffle.status !== "active") {
      return errorResponse(
        "This raffle is no longer open for new entries.",
        409,
        "RAFFLE_CLOSED"
      );
    }
    if (Date.parse(raffle.ends_at) <= now.getTime()) {
      return errorResponse(
        "This raffle has expired and is awaiting draw settlement.",
        409,
        "RAFFLE_EXPIRED"
      );
    }
    if (!hasActivePass(user, now) && !wantsPass) {
      return errorResponse(
        `Active KoloPass (₦${KOLOPASS_FEE_NGN} / ${KOLOPASS_DURATION_DAYS} days) is required to buy tickets. Include KoloPass in this checkout to proceed.`,
        403,
        "KOLOPASS_REQUIRED"
      );
    }

    const sold = state.tickets.filter((t) => t.raffle_id === raffle!.id).length;
    if (raffle.max_tickets !== null && sold + quantity > raffle.max_tickets) {
      const remaining = Math.max(0, raffle.max_tickets - sold);
      return errorResponse(
        remaining === 0
          ? "All tickets for this raffle have been sold out."
          : `Only ${remaining} ticket${remaining === 1 ? "" : "s"} remaining for this raffle.`,
        409,
        "TICKET_CAP_EXCEEDED"
      );
    }
  }

  const passCost = wantsPass ? KOLOPASS_FEE_NGN : 0;
  const ticketsCost = raffle ? raffle.entry_fee_ngn * quantity : 0;
  const totalCharge = passCost + ticketsCost + walletTopupNgn;

  if (paymentMethod === "wallet") {
    if (user.wallet_balance_ngn < totalCharge) {
      const shortfall = totalCharge - user.wallet_balance_ngn;
      return errorResponse(
        `Your wallet balance is ₦${user.wallet_balance_ngn.toLocaleString("en-NG")}. Top up ₦${shortfall.toLocaleString("en-NG")} or pay directly via Bank Transfer, Card, or USSD.`,
        402,
        "INSUFFICIENT_WALLET_BALANCE"
      );
    }
    user.wallet_balance_ngn -= totalCharge;
  }

  if (walletTopupNgn > 0) {
    user.wallet_balance_ngn += walletTopupNgn;
  }

  if (wantsPass) {
    const baseMs =
      user.pass_expires_at && Date.parse(user.pass_expires_at) > now.getTime()
        ? Date.parse(user.pass_expires_at)
        : now.getTime();
    user.pass_expires_at = new Date(
      baseMs + KOLOPASS_DURATION_DAYS * DAY_MS
    ).toISOString();
  }

  const createdTransactions: Transaction[] = [];
  const recordTx = (
    type: Transaction["type"],
    amountNgn: number,
    description: string,
    raffleId: string | null
  ) => {
    const tx: Transaction = {
      id: generateId("tx"),
      user_id: user.id,
      type,
      amount_ngn: amountNgn,
      payment_method: paymentMethod,
      reference: generateTransactionReference(),
      description,
      raffle_id: raffleId,
      created_at: nowIso,
    };
    state.transactions.push(tx);
    createdTransactions.push(tx);
  };

  if (walletTopupNgn > 0) {
    recordTx(
      "wallet_topup",
      walletTopupNgn,
      `Wallet top-up via ${formatPaymentMethodLabel(paymentMethod)}`,
      null
    );
  }

  let autoEnteredRafflesCount = 0;
  if (wantsPass) {
    recordTx(
      "pass_purchase",
      KOLOPASS_FEE_NGN,
      `KoloPass ${KOLOPASS_DURATION_DAYS}-day membership (auto-enters every live draw)`,
      null
    );
    autoEnteredRafflesCount = grantKoloPassAutoEntriesForUser(
      state,
      user.id,
      nowIso
    );
  }

  const createdTickets: Ticket[] = [];
  if (raffle && quantity > 0) {
    const raffleTickets = state.tickets.filter((t) => t.raffle_id === raffle!.id);
    let nextNumber = raffleTickets.reduce(
      (max, t) => Math.max(max, t.ticket_number),
      0
    );

    for (let i = 0; i < quantity; i++) {
      nextNumber += 1;
      const ticket: Ticket = {
        id: generateId("tkt"),
        raffle_id: raffle.id,
        user_id: user.id,
        ticket_number: nextNumber,
        ticket_code: formatTicketCode(raffle.id, nextNumber),
        amount_paid_ngn: raffle.entry_fee_ngn,
        payment_method: paymentMethod,
        created_at: nowIso,
      };
      state.tickets.push(ticket);
      createdTickets.push(ticket);
    }

    recordTx(
      "ticket_purchase",
      ticketsCost,
      `${quantity} ticket${quantity === 1 ? "" : "s"} for ${raffle.title}`,
      raffle.id
    );
  }

  saveState(state);

  const receiptReference =
    createdTransactions[createdTransactions.length - 1]?.reference ??
    generateTransactionReference();

  return jsonResponse(
    {
      user: toPublicUser(user),
      tickets: createdTickets,
      autoEnteredRafflesCount,
      totalChargedNgn: totalCharge,
      passActivated: wantsPass,
      passExpiresAt: user.pass_expires_at,
      walletCreditedNgn: walletTopupNgn,
      receiptReference,
      transactions: createdTransactions,
    },
    201
  );
}

async function readJsonBody(init?: RequestInit): Promise<Record<string, unknown>> {
  if (!init?.body) return {};
  if (typeof init.body === "string") {
    try {
      return JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

async function handleApiRequest(
  apiPath: string,
  searchParams: URLSearchParams,
  method: string,
  init?: RequestInit
): Promise<Response> {
  const state = loadState();
  const normalizedMethod = method.toUpperCase();

  // GET /api/health
  if (apiPath === "/api/health" && normalizedMethod === "GET") {
    return jsonResponse({
      ok: true,
      driver: "static-demo",
      timestamp: new Date().toISOString(),
    });
  }

  // GET /api/auth/me
  if (apiPath === "/api/auth/me" && normalizedMethod === "GET") {
    const user = getCurrentStoredUser(state);
    return jsonResponse({ user: user ? toPublicUser(user) : null });
  }

  // POST /api/auth/logout
  if (apiPath === "/api/auth/logout" && normalizedMethod === "POST") {
    state.currentUserId = null;
    saveState(state);
    return jsonResponse({ ok: true });
  }

  // POST /api/auth/demo
  if (apiPath === "/api/auth/demo" && normalizedMethod === "POST") {
    const body = await readJsonBody(init);
    const identifier = String(body.persona || body.email || "")
      .trim()
      .toLowerCase();
    const map: Record<string, string> = {
      amina: "amina@kolodraw.ng",
      "amina@kolodraw.ng": "amina@kolodraw.ng",
      chinedu: "chinedu@kolodraw.ng",
      "chinedu@kolodraw.ng": "chinedu@kolodraw.ng",
      tunde: "tunde@kolodraw.ng",
      "tunde@kolodraw.ng": "tunde@kolodraw.ng",
    };
    const email = map[identifier];
    const user = email
      ? state.users.find((u) => u.email.toLowerCase() === email)
      : undefined;

    if (!user) {
      return errorResponse(
        "Unknown demo account. Choose Amina, Chinedu, or Tunde.",
        400,
        "INVALID_DEMO_ACCOUNT"
      );
    }

    state.currentUserId = user.id;
    saveState(state);
    return jsonResponse({ user: toPublicUser(user) });
  }

  // POST /api/auth/login
  if (apiPath === "/api/auth/login" && normalizedMethod === "POST") {
    const body = await readJsonBody(init);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const user = state.users.find(
      (u) => u.email.toLowerCase() === email && u.password === password
    );
    if (!user) {
      return errorResponse(
        "Incorrect email or password. Check your details and try again.",
        401,
        "INVALID_CREDENTIALS"
      );
    }
    state.currentUserId = user.id;
    saveState(state);
    return jsonResponse({ user: toPublicUser(user) });
  }

  // POST /api/auth/register
  if (apiPath === "/api/auth/register" && normalizedMethod === "POST") {
    const body = await readJsonBody(init);
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const city = String(body.city || "Lagos").trim() || "Lagos";

    if (name.length < 2) {
      return errorResponse(
        "Enter your full name (at least 2 characters).",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (!email.includes("@")) {
      return errorResponse("Enter a valid email address.", 400, "VALIDATION_ERROR");
    }
    if (password.length < 6) {
      return errorResponse(
        "Password must be at least 6 characters long.",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      return errorResponse(
        "An account with this email already exists. Sign in instead.",
        409,
        "EMAIL_EXISTS"
      );
    }

    const newUser: StoredUser = {
      id: generateId("usr"),
      name,
      email,
      password,
      role: "user",
      city,
      is_verified_host: false,
      wallet_balance_ngn: 0,
      pass_expires_at: null,
      created_at: new Date().toISOString(),
    };
    state.users.push(newUser);
    state.currentUserId = newUser.id;
    saveState(state);
    return jsonResponse({ user: toPublicUser(newUser) }, 201);
  }

  // GET /api/raffles
  if (apiPath === "/api/raffles" && normalizedMethod === "GET") {
    const category = searchParams.get("category") || undefined;
    const status = searchParams.get("status") || "active";
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const sort = (searchParams.get("sort") as RaffleSort | null) || "ending_soon";
    const hostId = searchParams.get("hostId") || undefined;

    let summaries = state.raffles.map((r) => buildRaffleSummary(state, r));

    if (status && status !== "all") {
      summaries = summaries.filter((r) => r.status === status);
    }
    if (category && category !== "all") {
      summaries = summaries.filter(
        (r) => r.category.toLowerCase() === category.toLowerCase()
      );
    }
    if (hostId) {
      summaries = summaries.filter((r) => r.host_id === hostId);
    }
    if (search) {
      summaries = summaries.filter(
        (r) =>
          r.title.toLowerCase().includes(search) ||
          r.description.toLowerCase().includes(search) ||
          r.city.toLowerCase().includes(search) ||
          r.category.toLowerCase().includes(search)
      );
    }

    summaries.sort((a, b) => {
      switch (sort) {
        case "newest":
          return Date.parse(b.created_at) - Date.parse(a.created_at);
        case "lowest_fee":
          return a.entry_fee_ngn - b.entry_fee_ngn;
        case "most_entries":
          return b.tickets_sold - a.tickets_sold;
        case "ending_soon":
        default:
          return Date.parse(a.ends_at) - Date.parse(b.ends_at);
      }
    });

    return jsonResponse({ raffles: summaries });
  }

  // POST /api/raffles
  if (apiPath === "/api/raffles" && normalizedMethod === "POST") {
    const user = getCurrentStoredUser(state);
    if (!user) {
      return errorResponse(
        "Sign in to host a new raffle draw.",
        401,
        "UNAUTHORIZED"
      );
    }
    if (!hasActivePass(user)) {
      return errorResponse(
        `An active KoloPass (₦${KOLOPASS_FEE_NGN}/month) is required to host a raffle draw.`,
        403,
        "KOLOPASS_REQUIRED"
      );
    }
    if (!user.is_verified_host) {
      return errorResponse(
        "Complete host identity verification before listing an item.",
        403,
        "HOST_VERIFICATION_REQUIRED"
      );
    }

    const body = await readJsonBody(init);
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const category = String(body.category || "Phones & Tech").trim();
    const condition = String(body.condition || "Brand New").trim();
    const city = String(body.city || user.city).trim();
    const retailValue = Math.round(Number(body.retail_value_ngn || 0));
    const entryFee = Math.round(Number(body.entry_fee_ngn || 0));
    const maxTickets =
      body.max_tickets !== undefined &&
      body.max_tickets !== null &&
      body.max_tickets !== ""
        ? Math.round(Number(body.max_tickets))
        : null;

    if (title.length < 4) {
      return errorResponse(
        "Item title must be at least 4 characters.",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (description.length < 15) {
      return errorResponse(
        "Provide a clear description of the item (at least 15 characters).",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (retailValue < 1000) {
      return errorResponse(
        "Retail value must be at least ₦1,000.",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (entryFee < 50 || entryFee > 100000) {
      return errorResponse(
        "Entry fee must be between ₦50 and ₦100,000.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const rawImages = Array.isArray(body.images)
      ? body.images.filter(
          (img): img is string => typeof img === "string" && img.trim().length > 0
        )
      : [];
    const fallbackImg =
      typeof body.image_url === "string" && body.image_url.trim().length > 0
        ? body.image_url.trim()
        : "/images/raffle-iphone.jpg";
    const galleryImages = rawImages.length > 0 ? rawImages : [fallbackImg];

    const durationHours =
      body.duration_hours !== undefined
        ? Number(body.duration_hours)
        : Number(body.duration_days ?? 7) * 24;
    const now = new Date();
    const startsAt = now.toISOString();
    const endsAt = new Date(
      now.getTime() + Math.max(1, durationHours) * HOUR_MS
    ).toISOString();

    const newRaffle: StoredRaffle = {
      id: generateId("raf"),
      slug: slugify(title),
      host_id: user.id,
      title,
      description,
      category,
      condition,
      city,
      image_url: galleryImages[0],
      images_json: JSON.stringify(galleryImages),
      images: galleryImages,
      retail_value_ngn: retailValue,
      entry_fee_ngn: entryFee,
      max_tickets: maxTickets,
      starts_at: startsAt,
      ends_at: endsAt,
      status: "active",
      created_at: startsAt,
    };

    state.raffles.unshift(newRaffle);
    user.role = "host";
    grantKoloPassAutoEntriesForNewRaffle(state, newRaffle, startsAt);
    saveState(state);

    return jsonResponse(
      { raffle: buildRaffleDetail(state, newRaffle, user.id) },
      201
    );
  }

  // /api/raffles/[slug]/enter
  const enterMatch = apiPath.match(/^\/api\/raffles\/([^/]+)\/enter$/);
  if (enterMatch && normalizedMethod === "POST") {
    const user = getCurrentStoredUser(state);
    if (!user) {
      return errorResponse(
        "Sign in to enter this raffle draw.",
        401,
        "UNAUTHORIZED"
      );
    }
    const slug = decodeURIComponent(enterMatch[1]);
    const body = await readJsonBody(init);
    return performCheckout(state, user, {
      raffleSlug: slug,
      quantity: Number(body.quantity ?? 1),
      includePass: Boolean(body.includePass),
      paymentMethod: (body.paymentMethod as PaymentMethod | undefined) ?? "wallet",
    });
  }

  // /api/raffles/[slug]/draw
  const drawMatch = apiPath.match(/^\/api\/raffles\/([^/]+)\/draw$/);
  if (drawMatch && normalizedMethod === "POST") {
    const user = getCurrentStoredUser(state);
    if (!user) {
      return errorResponse(
        "Sign in as the raffle host to run this draw.",
        401,
        "UNAUTHORIZED"
      );
    }
    const slug = decodeURIComponent(drawMatch[1]);
    const raffle = state.raffles.find((r) => r.slug === slug || r.id === slug);
    if (!raffle) {
      return errorResponse("Raffle not found.", 404, "RAFFLE_NOT_FOUND");
    }
    if (raffle.status === "drawn") {
      return errorResponse(
        "A winner has already been drawn and verified for this raffle.",
        409,
        "ALREADY_DRAWN"
      );
    }
    if (raffle.status !== "active") {
      return errorResponse(
        "This raffle is closed and cannot be drawn.",
        409,
        "RAFFLE_NOT_ACTIVE"
      );
    }
    if (raffle.host_id !== user.id) {
      return errorResponse(
        "Only the host of this raffle can trigger an early draw.",
        403,
        "FORBIDDEN"
      );
    }

    const raffleTickets = state.tickets
      .filter((t) => t.raffle_id === raffle.id)
      .sort((a, b) => a.ticket_number - b.ticket_number);

    if (raffleTickets.length === 0) {
      return errorResponse(
        "At least 1 ticket must be sold before a winner can be drawn.",
        400,
        "NO_TICKETS"
      );
    }

    const winningIndex = Math.floor(Math.random() * raffleTickets.length);
    const winningTicket = raffleTickets[winningIndex];
    const winnerUser = state.users.find((u) => u.id === winningTicket.user_id);
    const serverSeed = randomHex(16);
    const verificationHash = await sha256Hex(
      `${raffle.id}:${raffleTickets.length}:${serverSeed}:${winningTicket.ticket_code}`
    );

    const drawResult: DrawResult = {
      id: generateId("drw"),
      raffle_id: raffle.id,
      winning_ticket_id: winningTicket.id,
      winning_ticket_code: winningTicket.ticket_code,
      winner_user_id: winningTicket.user_id,
      winner_name: winnerUser?.name ?? "KoloDraw Member",
      winner_city: winnerUser?.city ?? "Lagos",
      total_tickets: raffleTickets.length,
      winning_index: winningIndex,
      server_seed: serverSeed,
      verification_hash: verificationHash,
      drawn_at: new Date().toISOString(),
    };

    state.drawResults.push(drawResult);
    raffle.status = "drawn";
    saveState(state);

    return jsonResponse({ draw_result: drawResult });
  }

  // GET /api/raffles/[slug]
  const raffleDetailMatch = apiPath.match(/^\/api\/raffles\/([^/]+)$/);
  if (raffleDetailMatch && normalizedMethod === "GET") {
    const slug = decodeURIComponent(raffleDetailMatch[1]);
    const raffle = state.raffles.find((r) => r.slug === slug || r.id === slug);
    if (!raffle) {
      return errorResponse("Raffle not found.", 404, "RAFFLE_NOT_FOUND");
    }
    const viewer = getCurrentStoredUser(state);
    return jsonResponse({
      raffle: buildRaffleDetail(state, raffle, viewer?.id ?? null),
    });
  }

  // POST /api/account/pass
  if (apiPath === "/api/account/pass" && normalizedMethod === "POST") {
    const user = getCurrentStoredUser(state);
    if (!user) {
      return errorResponse(
        "Sign in to activate your KoloPass.",
        401,
        "UNAUTHORIZED"
      );
    }
    const body = await readJsonBody(init);
    return performCheckout(state, user, {
      includePass: true,
      paymentMethod: (body.paymentMethod as PaymentMethod | undefined) ?? "wallet",
    });
  }

  // POST /api/account/wallet
  if (apiPath === "/api/account/wallet" && normalizedMethod === "POST") {
    const user = getCurrentStoredUser(state);
    if (!user) {
      return errorResponse(
        "Sign in to top up your KoloDraw wallet.",
        401,
        "UNAUTHORIZED"
      );
    }
    const body = await readJsonBody(init);
    const amount = Number(body.amountNgn ?? body.amount ?? 0);
    if (!Number.isFinite(amount) || amount < 100) {
      return errorResponse(
        "Enter a valid Naira amount to top up (minimum ₦100).",
        400,
        "INVALID_AMOUNT"
      );
    }
    return performCheckout(state, user, {
      walletTopupNgn: Math.round(amount),
      paymentMethod:
        (body.paymentMethod as PaymentMethod | undefined) ?? "bank_transfer",
    });
  }

  // GET /api/account/verify-host
  if (apiPath === "/api/account/verify-host" && normalizedMethod === "GET") {
    const user = getCurrentStoredUser(state);
    if (!user) {
      return errorResponse(
        "Sign in to view your host verification status.",
        401,
        "UNAUTHORIZED"
      );
    }
    const verification =
      state.hostVerifications.find((v) => v.user_id === user.id) ?? null;
    return jsonResponse({
      verification,
      is_verified_host: user.is_verified_host,
    });
  }

  // POST /api/account/verify-host
  if (apiPath === "/api/account/verify-host" && normalizedMethod === "POST") {
    const user = getCurrentStoredUser(state);
    if (!user) {
      return errorResponse(
        "Sign in to submit host identity verification.",
        401,
        "UNAUTHORIZED"
      );
    }

    const body = await readJsonBody(init);
    const fullName = String(body.full_name || "").trim();
    const phone = String(body.phone || "").replace(/[\s()-]+/g, "");
    const idType = String(body.id_type || "") as HostIdType;
    const idNumber = String(body.id_number || "").replace(/[\s-]+/g, "");
    const pickupAddress = String(body.pickup_address || "").trim();
    const city = String(body.city || "").trim();

    if (fullName.length < 3) {
      return errorResponse(
        "Enter your legal full name (at least 3 characters).",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (!/^(?:\+?234|0)[789][01]\d{8}$/.test(phone)) {
      return errorResponse(
        "Enter a valid Nigerian phone number (e.g. 0803 123 4567 or +2348031234567).",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (!HOST_ID_TYPES.includes(idType)) {
      return errorResponse(
        "Select a valid government ID type (NIN, BVN, Drivers License, or International Passport).",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (!/^[A-Za-z0-9]{6,16}$/.test(idNumber)) {
      return errorResponse(
        "ID number must be 6 to 16 letters or digits.",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (pickupAddress.length < 6) {
      return errorResponse(
        "Enter a complete pickup or dispatch street address.",
        400,
        "VALIDATION_ERROR"
      );
    }
    if (city.length < 2) {
      return errorResponse("Enter your city in Nigeria.", 400, "VALIDATION_ERROR");
    }

    const nowIso = new Date().toISOString();
    const existing = state.hostVerifications.find((v) => v.user_id === user.id);
    const verification: HostVerification = existing
      ? {
          ...existing,
          full_name: fullName,
          phone,
          id_type: idType,
          id_number_last4: idNumber.slice(-4).toUpperCase(),
          pickup_address: pickupAddress,
          city,
          status: "approved",
          verified_at: nowIso,
        }
      : {
          id: generateId("hvf"),
          user_id: user.id,
          full_name: fullName,
          phone,
          id_type: idType,
          id_number_last4: idNumber.slice(-4).toUpperCase(),
          pickup_address: pickupAddress,
          city,
          status: "approved",
          verified_at: nowIso,
          created_at: nowIso,
        };

    if (existing) {
      const idx = state.hostVerifications.findIndex((v) => v.user_id === user.id);
      state.hostVerifications[idx] = verification;
    } else {
      state.hostVerifications.push(verification);
    }

    user.is_verified_host = true;
    saveState(state);

    return jsonResponse({ verification, user: toPublicUser(user) }, 201);
  }

  // GET /api/account/dashboard
  if (apiPath === "/api/account/dashboard" && normalizedMethod === "GET") {
    const user = getCurrentStoredUser(state);
    if (!user) {
      return errorResponse(
        "Sign in to view your tickets, wallet, and hosted raffles.",
        401,
        "UNAUTHORIZED"
      );
    }

    const tickets: UserTicketWithRaffle[] = state.tickets
      .filter((t) => t.user_id === user.id)
      .sort((a, b) => {
        const diff = Date.parse(b.created_at) - Date.parse(a.created_at);
        return diff !== 0 ? diff : b.ticket_number - a.ticket_number;
      })
      .map((ticket) => {
        const raffle = state.raffles.find((r) => r.id === ticket.raffle_id);
        const draw = state.drawResults.find(
          (d) => d.raffle_id === ticket.raffle_id
        );
        return {
          ...ticket,
          raffle_slug: raffle?.slug ?? "",
          raffle_title: raffle?.title ?? "KoloDraw Prize",
          raffle_image_url: raffle?.image_url ?? "/images/raffle-iphone.jpg",
          raffle_status: raffle?.status ?? "active",
          raffle_ends_at: raffle?.ends_at ?? new Date().toISOString(),
          raffle_entry_fee_ngn: raffle?.entry_fee_ngn ?? ticket.amount_paid_ngn,
          is_winner: draw?.winning_ticket_id === ticket.id,
        };
      });

    const hostedRaffles = state.raffles
      .filter((r) => r.host_id === user.id)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((r) => buildRaffleSummary(state, r));

    const wins = buildWinnersList(state).filter(
      (w) => w.draw.winner_user_id === user.id
    );

    const transactions = state.transactions
      .filter((tx) => tx.user_id === user.id)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, 100);

    const payload: UserDashboardData = {
      user: toPublicUser(user),
      tickets,
      hosted_raffles: hostedRaffles,
      wins,
      transactions,
    };

    return jsonResponse(payload);
  }

  // GET /api/winners
  if (apiPath === "/api/winners" && normalizedMethod === "GET") {
    return jsonResponse({ winners: buildWinnersList(state) });
  }

  return errorResponse(`Endpoint not found: ${apiPath}`, 404, "NOT_FOUND");
}

let installed = false;

export function installStaticDemoApi(): void {
  if (installed) return;
  if (typeof window === "undefined") return;
  if (process.env.NEXT_PUBLIC_STATIC_EXPORT !== "1") return;

  installed = true;
  const originalFetch = window.fetch.bind(window);
  const rawBasePath = (process.env.NEXT_PUBLIC_BASE_PATH || "/raffles-waffles").replace(
    /\/+$/,
    ""
  );

  window.fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }

    if (parsedUrl.origin !== window.location.origin) {
      return originalFetch(input, init);
    }

    let pathname = parsedUrl.pathname;
    if (rawBasePath && pathname.startsWith(`${rawBasePath}/api/`)) {
      pathname = pathname.slice(rawBasePath.length);
    } else if (rawBasePath && pathname === `${rawBasePath}/api`) {
      pathname = "/api";
    }

    if (!pathname.startsWith("/api/")) {
      return originalFetch(input, init);
    }

    // Strip any trailing slash added by trailingSlash: true
    const cleanPath =
      pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    const method =
      init?.method ||
      (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET");

    return handleApiRequest(cleanPath, parsedUrl.searchParams, method, init);
  };
}
