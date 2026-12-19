import crypto from "node:crypto";
import {
  computeDrawVerificationHash,
  formatTicketCode,
  hashPassword,
} from "./crypto-utils";
import type { DbExecutor } from "./database";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const SEEDED_RAFFLE_GALLERIES: Record<string, string[]> = {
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

export async function seedDatabaseIfEmpty(db: DbExecutor): Promise<void> {
  const existing = await db.queryOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM users"
  );

  if (existing && Number(existing.count) > 0) {
    return;
  }

  const demoPasswordHash = hashPassword("KoloDraw2026!");

  const insertUserSql = `
    INSERT INTO users (
      id, name, email, password_hash, role, city,
      is_verified_host, wallet_balance_ngn, pass_expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  // 3 primary demo personas + 2 background entrants
  const seededUsers = [
    [
      "usr_amina001",
      "Amina Bello",
      "amina@kolodraw.ng",
      demoPasswordHash,
      "host",
      "Lekki Phase 1, Lagos",
      1,
      12500,
      isoOffset(30 * DAY_MS),
      isoOffset(-45 * DAY_MS),
    ],
    [
      "usr_chinedu1",
      "Chinedu Okafor",
      "chinedu@kolodraw.ng",
      demoPasswordHash,
      "host",
      "Ikeja, Lagos",
      1,
      45000,
      isoOffset(30 * DAY_MS),
      isoOffset(-90 * DAY_MS),
    ],
    [
      "usr_tunde001",
      "Tunde Adeyemi",
      "tunde@kolodraw.ng",
      demoPasswordHash,
      "user",
      "Wuse II, Abuja",
      0,
      2000,
      null,
      isoOffset(-5 * DAY_MS),
    ],
    [
      "usr_ngozi001",
      "Ngozi Eze",
      "ngozi@kolodraw.ng",
      demoPasswordHash,
      "user",
      "GRA, Port Harcourt",
      0,
      4500,
      isoOffset(20 * DAY_MS),
      isoOffset(-30 * DAY_MS),
    ],
    [
      "usr_ibrahim1",
      "Ibrahim Musa",
      "ibrahim@kolodraw.ng",
      demoPasswordHash,
      "user",
      "Nassarawa, Kano",
      0,
      6800,
      isoOffset(18 * DAY_MS),
      isoOffset(-25 * DAY_MS),
    ],
  ];

  for (const params of seededUsers) {
    await db.execute(insertUserSql, params);
  }

  // Seed approved host KYC verifications for Chinedu Okafor & Amina Bello
  // Tunde Adeyemi intentionally starts unverified (is_verified_host = 0)
  const insertHostVerificationSql = `
    INSERT INTO host_verifications (
      id, user_id, full_name, phone, id_type, id_number_last4,
      pickup_address, city, status, verified_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)
  `;

  await db.execute(insertHostVerificationSql, [
    "hvf_chinedu1",
    "usr_chinedu1",
    "Chinedu Okafor",
    "08034129876",
    "NIN",
    "4821",
    "Suite 14, Otigba Plaza, Computer Village, Ikeja",
    "Ikeja, Lagos",
    isoOffset(-88 * DAY_MS),
    isoOffset(-89 * DAY_MS),
  ]);

  await db.execute(insertHostVerificationSql, [
    "hvf_amina001",
    "usr_amina001",
    "Amina Bello",
    "08097651234",
    "BVN",
    "7390",
    "Plot 22, Admiralty Way, Lekki Phase 1",
    "Lekki Phase 1, Lagos",
    isoOffset(-43 * DAY_MS),
    isoOffset(-44 * DAY_MS),
  ]);

  const insertRaffleSql = `
    INSERT INTO raffles (
      id, slug, host_id, title, description, category, \`condition\`, city,
      image_url, images_json, retail_value_ngn, entry_fee_ngn, max_tickets,
      starts_at, ends_at, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const seededRaffles = [
    // 1. iPhone 17 Pro Max 256GB — Desert Titanium
    [
      "raf_ip17",
      "iphone-17-pro-max-256gb-desert-titanium",
      "usr_chinedu1",
      "iPhone 17 Pro Max 256GB — Desert Titanium",
      "Factory-sealed Nigerian-warranty iPhone 17 Pro Max (256GB, Desert Titanium) sourced directly from an authorized Ikeja Computer Village partner. Includes original receipt, AppleCare eligibility check, and insured nationwide DHL/GIGL delivery or in-person pickup in Ikeja.",
      "Phones & Tech",
      "Brand New (Sealed)",
      "Ikeja, Lagos",
      SEEDED_RAFFLE_GALLERIES.raf_ip17[0],
      JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_ip17),
      2150000,
      100,
      25000,
      isoOffset(-4 * DAY_MS),
      isoOffset(10 * DAY_MS),
      "active",
      isoOffset(-4 * DAY_MS),
    ],
    // 2. Giant 160cm Honey Plush Teddy Bear
    [
      "raf_td16",
      "giant-160cm-honey-plush-teddy-bear",
      "usr_amina001",
      "Giant 160cm Honey Plush Teddy Bear",
      "Ultra-soft 160cm jumbo honey-beige plush teddy bear with hypoallergenic PP-cotton filling and stitched ribbon bow. Brand new in vacuum-sealed gift bag—ready for same-day Lagos dispatch or interstate courier.",
      "Toys & Gifts",
      "Brand New",
      "Lekki, Lagos",
      SEEDED_RAFFLE_GALLERIES.raf_td16[0],
      JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_td16),
      65000,
      50,
      1500,
      isoOffset(-2 * DAY_MS),
      isoOffset(4 * DAY_MS),
      "active",
      isoOffset(-2 * DAY_MS),
    ],
    // 3. PlayStation 5 Slim (Disc Edition) + 2 DualSense Controllers (ends in 18h for urgent ochre countdown)
    [
      "raf_ps5s",
      "playstation-5-slim-disc-edition-2-dualsense",
      "usr_chinedu1",
      "PlayStation 5 Slim (Disc Edition) + 2 DualSense Controllers",
      "Clean PlayStation 5 Slim 1TB Disc Edition bundled with two genuine DualSense wireless controllers (White + Midnight Black), HDMI 2.1 cable, and original box. Used lightly for 2 months and verified in perfect working order.",
      "Gaming",
      "Mint — Used 2 Months",
      "Ikeja, Lagos",
      SEEDED_RAFFLE_GALLERIES.raf_ps5s[0],
      JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_ps5s),
      980000,
      200,
      6000,
      isoOffset(-6 * DAY_MS),
      isoOffset(18 * HOUR_MS),
      "active",
      isoOffset(-6 * DAY_MS),
    ],
    // 4. Apple AirPods Max (USB-C, Midnight)
    [
      "raf_apm4",
      "apple-airpods-max-usbc-midnight",
      "usr_chinedu1",
      "Apple AirPods Max (USB-C, Midnight)",
      "Brand new sealed Apple AirPods Max (USB-C edition, Midnight finish) with Smart Case and lossless USB-C audio support. Serial number verified on Apple Check Coverage before listing.",
      "Audio & Wearables",
      "Brand New (Sealed)",
      "Victoria Island, Lagos",
      SEEDED_RAFFLE_GALLERIES.raf_apm4[0],
      JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_apm4),
      890000,
      100,
      10000,
      isoOffset(-3 * DAY_MS),
      isoOffset(6 * DAY_MS),
      "active",
      isoOffset(-3 * DAY_MS),
    ],
    // 5. Samsung Galaxy S25 Ultra 512GB
    [
      "raf_s25u",
      "samsung-galaxy-s25-ultra-512gb",
      "usr_amina001",
      "Samsung Galaxy S25 Ultra 512GB",
      "Open-box Samsung Galaxy S25 Ultra (512GB, Titanium Gray) with S Pen, original braided USB-C cable, and zero scratches. Inspected and unlocked for all Nigerian 5G networks (MTN, Airtel, Glo).",
      "Phones & Tech",
      "Open Box",
      "Wuse II, Abuja",
      SEEDED_RAFFLE_GALLERIES.raf_s25u[0],
      JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_s25u),
      1850000,
      150,
      15000,
      isoOffset(-2 * DAY_MS),
      isoOffset(8 * DAY_MS),
      "active",
      isoOffset(-2 * DAY_MS),
    ],
    // 6. MacBook Air M3 13-inch (16GB / 512GB) — ALREADY DRAWN
    [
      "raf_mbm3",
      "macbook-air-m3-13-inch-16gb-512gb",
      "usr_chinedu1",
      "MacBook Air M3 13-inch (16GB / 512GB)",
      "Brand new sealed MacBook Air 13-inch powered by Apple M3 chip with 16GB unified memory and 512GB SSD (Midnight). Draw concluded and cryptographically verified.",
      "Phones & Tech",
      "Brand New (Sealed)",
      "Ikeja, Lagos",
      SEEDED_RAFFLE_GALLERIES.raf_mbm3[0],
      JSON.stringify(SEEDED_RAFFLE_GALLERIES.raf_mbm3),
      1750000,
      200,
      10000,
      isoOffset(-11 * DAY_MS),
      isoOffset(-1 * DAY_MS),
      "drawn",
      isoOffset(-11 * DAY_MS),
    ],
  ];

  for (const params of seededRaffles) {
    await db.execute(insertRaffleSql, params);
  }

  const insertTicketSql = `
    INSERT INTO tickets (
      id, raffle_id, user_id, ticket_number, ticket_code,
      amount_paid_ngn, payment_method, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const seedTicketsForRaffle = async (
    raffleId: string,
    entryFee: number,
    batches: Array<{
      userId: string;
      count: number;
      method: string;
      hoursAgo: number;
    }>
  ): Promise<Array<{ id: string; code: string; userId: string; number: number }>> => {
    let ticketNumber = 0;
    const created: Array<{
      id: string;
      code: string;
      userId: string;
      number: number;
    }> = [];

    for (const batch of batches) {
      const ts = isoOffset(-batch.hoursAgo * HOUR_MS);
      for (let i = 0; i < batch.count; i++) {
        ticketNumber += 1;
        const id = `tkt_${raffleId.slice(-4)}_${String(ticketNumber).padStart(4, "0")}`;
        const code = formatTicketCode(raffleId, ticketNumber);
        await db.execute(insertTicketSql, [
          id,
          raffleId,
          batch.userId,
          ticketNumber,
          code,
          entryFee,
          batch.method,
          ts,
        ]);
        created.push({ id, code, userId: batch.userId, number: ticketNumber });
      }
    }
    return created;
  };

  // 48 seeded tickets on iPhone 17 Pro Max
  await seedTicketsForRaffle("raf_ip17", 100, [
    { userId: "usr_ngozi001", count: 15, method: "bank_transfer", hoursAgo: 72 },
    { userId: "usr_ibrahim1", count: 18, method: "wallet", hoursAgo: 48 },
    { userId: "usr_amina001", count: 10, method: "wallet", hoursAgo: 16 },
    { userId: "usr_ngozi001", count: 5, method: "card", hoursAgo: 4 },
  ]);

  // 24 seeded tickets on Giant Teddy Bear
  await seedTicketsForRaffle("raf_td16", 50, [
    { userId: "usr_ngozi001", count: 10, method: "wallet", hoursAgo: 36 },
    { userId: "usr_ibrahim1", count: 10, method: "ussd", hoursAgo: 20 },
    { userId: "usr_chinedu1", count: 4, method: "wallet", hoursAgo: 6 },
  ]);

  // 35 seeded tickets on PlayStation 5 Slim
  await seedTicketsForRaffle("raf_ps5s", 200, [
    { userId: "usr_amina001", count: 10, method: "wallet", hoursAgo: 96 },
    { userId: "usr_ibrahim1", count: 15, method: "bank_transfer", hoursAgo: 40 },
    { userId: "usr_ngozi001", count: 10, method: "card", hoursAgo: 8 },
  ]);

  // 19 seeded tickets on AirPods Max
  await seedTicketsForRaffle("raf_apm4", 100, [
    { userId: "usr_amina001", count: 5, method: "wallet", hoursAgo: 44 },
    { userId: "usr_ngozi001", count: 8, method: "bank_transfer", hoursAgo: 22 },
    { userId: "usr_ibrahim1", count: 6, method: "wallet", hoursAgo: 5 },
  ]);

  // 28 seeded tickets on Galaxy S25 Ultra
  await seedTicketsForRaffle("raf_s25u", 150, [
    { userId: "usr_ibrahim1", count: 12, method: "bank_transfer", hoursAgo: 32 },
    { userId: "usr_ngozi001", count: 10, method: "wallet", hoursAgo: 18 },
    { userId: "usr_chinedu1", count: 6, method: "wallet", hoursAgo: 3 },
  ]);

  // 30 seeded tickets on MacBook Air M3 (drawn yesterday, won by Ngozi Eze)
  const macbookTickets = await seedTicketsForRaffle("raf_mbm3", 200, [
    { userId: "usr_amina001", count: 8, method: "wallet", hoursAgo: 180 },
    { userId: "usr_ibrahim1", count: 10, method: "bank_transfer", hoursAgo: 120 },
    { userId: "usr_ngozi001", count: 12, method: "card", hoursAgo: 48 },
  ]);

  // Deterministic winning ticket belonging to Ngozi Eze (index 22 -> ticket #23)
  const winningIndex = 22;
  const winningTicket = macbookTickets[winningIndex];
  const serverSeed = crypto
    .createHash("sha256")
    .update("kolodraw-seed-macbook-m3-2026")
    .digest("hex")
    .slice(0, 32);
  const verificationHash = computeDrawVerificationHash({
    raffleId: "raf_mbm3",
    totalTickets: macbookTickets.length,
    serverSeed,
    winningTicketCode: winningTicket.code,
  });

  await db.execute(
    `
      INSERT INTO draw_results (
        id, raffle_id, winning_ticket_id, winning_ticket_code,
        winner_user_id, winner_name, winner_city, total_tickets,
        winning_index, server_seed, verification_hash, drawn_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      "drw_mbm30001",
      "raf_mbm3",
      winningTicket.id,
      winningTicket.code,
      "usr_ngozi001",
      "Ngozi Eze",
      "GRA, Port Harcourt",
      macbookTickets.length,
      winningIndex,
      serverSeed,
      verificationHash,
      isoOffset(-23 * HOUR_MS),
    ]
  );

  // Seed realistic ledger transactions for demo personas
  const insertTxSql = `
    INSERT INTO transactions (
      id, user_id, type, amount_ngn, payment_method,
      reference, description, raffle_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const seededTransactions = [
    [
      "tx_seed_001",
      "usr_amina001",
      "wallet_topup",
      15000,
      "bank_transfer",
      "KD-TX-SEED-AM01",
      "Wallet funding via Bank Transfer",
      null,
      isoOffset(-20 * DAY_MS),
    ],
    [
      "tx_seed_002",
      "usr_amina001",
      "pass_purchase",
      500,
      "wallet",
      "KD-TX-SEED-AM02",
      "KoloPass 30-day platform access",
      null,
      isoOffset(-19 * DAY_MS),
    ],
    [
      "tx_seed_003",
      "usr_amina001",
      "ticket_purchase",
      1000,
      "wallet",
      "KD-TX-SEED-AM03",
      "10 tickets for iPhone 17 Pro Max 256GB — Desert Titanium",
      "raf_ip17",
      isoOffset(-16 * HOUR_MS),
    ],
    [
      "tx_seed_004",
      "usr_amina001",
      "ticket_purchase",
      2000,
      "wallet",
      "KD-TX-SEED-AM04",
      "10 tickets for PlayStation 5 Slim (Disc Edition) + 2 DualSense Controllers",
      "raf_ps5s",
      isoOffset(-96 * HOUR_MS),
    ],
    [
      "tx_seed_005",
      "usr_chinedu1",
      "wallet_topup",
      50000,
      "bank_transfer",
      "KD-TX-SEED-CH01",
      "Wallet funding via Bank Transfer",
      null,
      isoOffset(-15 * DAY_MS),
    ],
    [
      "tx_seed_006",
      "usr_chinedu1",
      "pass_purchase",
      500,
      "wallet",
      "KD-TX-SEED-CH02",
      "KoloPass 30-day platform access",
      null,
      isoOffset(-15 * DAY_MS),
    ],
    [
      "tx_seed_007",
      "usr_tunde001",
      "wallet_topup",
      2000,
      "ussd",
      "KD-TX-SEED-TU01",
      "Wallet funding via USSD (*737#)",
      null,
      isoOffset(-2 * DAY_MS),
    ],
    [
      "tx_seed_008",
      "usr_ngozi001",
      "ticket_purchase",
      2400,
      "card",
      "KD-TX-SEED-NG01",
      "12 tickets for MacBook Air M3 13-inch (16GB / 512GB)",
      "raf_mbm3",
      isoOffset(-48 * HOUR_MS),
    ],
  ];

  for (const params of seededTransactions) {
    await db.execute(insertTxSql, params);
  }
}

export async function backfillSeededData(db: DbExecutor): Promise<void> {
  // Backfill seeded multi-image galleries on pre-existing databases where images_json IS NULL
  for (const [raffleId, gallery] of Object.entries(SEEDED_RAFFLE_GALLERIES)) {
    await db.execute(
      "UPDATE raffles SET images_json = ? WHERE id = ? AND images_json IS NULL",
      [JSON.stringify(gallery), raffleId]
    );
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

  for (const host of seededHosts) {
    const userExists = await db.queryOne<{ id: string }>(
      "SELECT id FROM users WHERE id = ?",
      [host.user_id]
    );
    if (!userExists) continue;

    const verificationExists = await db.queryOne<{ id: string }>(
      "SELECT id FROM host_verifications WHERE user_id = ?",
      [host.user_id]
    );
    if (verificationExists) continue;

    await db.execute(
      `
        INSERT INTO host_verifications (
          id, user_id, full_name, phone, id_type, id_number_last4,
          pickup_address, city, status, verified_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)
      `,
      [
        host.id,
        host.user_id,
        host.full_name,
        host.phone,
        host.id_type,
        host.id_number_last4,
        host.pickup_address,
        host.city,
        nowIso,
        nowIso,
      ]
    );
  }
}
