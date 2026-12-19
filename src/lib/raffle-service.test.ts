import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { authenticateUser, getDemoUser, registerUser } from "./auth";
import { computeDrawVerificationHash } from "./crypto-utils";
import { getDbExecutor, resetDatabaseForTests } from "./database";
import { checkDatabaseHealth } from "./mysql";
import {
  AppError,
  createRaffle,
  drawRaffleWinner,
  getHostVerification,
  getRaffleBySlug,
  getUserDashboard,
  listDrawWinners,
  listRaffles,
  purchasePassAndTickets,
  submitHostVerification,
  topUpWallet,
} from "./raffle-service";
import { KOLOPASS_FEE_NGN } from "./types";

describe("KoloDraw backend domain services", () => {
  let tempDir: string;
  let dbPath: string;

  beforeEach(() => {
    resetDatabaseForTests();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "kolodraw-test-"));
    dbPath = path.join(tempDir, "test.db");
    process.env.KOLODRAW_DB_PATH = dbPath;
  });

  afterEach(() => {
    resetDatabaseForTests();
    delete process.env.KOLODRAW_DB_PATH;
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore Windows file lock cleanup warnings
    }
  });

  it("seeds the iPhone 17 Pro Max (₦100, 10 days) and the already-drawn MacBook Air M3", async () => {
    const raffles = await listRaffles({ status: "all" });
    expect(raffles.length).toBe(6);

    const iphone = raffles.find((r) => r.title.includes("iPhone 17 Pro Max"));
    expect(iphone).toBeDefined();
    expect(iphone?.entry_fee_ngn).toBe(100);
    expect(iphone?.retail_value_ngn).toBe(2150000);
    expect(iphone?.status).toBe("active");
    expect(iphone?.tickets_sold).toBe(48);
    expect(iphone?.image_url).toBe("/images/raffle-iphone.jpg");
    expect(iphone?.images).toEqual([
      "/images/raffle-iphone.jpg",
      "/images/raffle-iphone-2.jpg",
    ]);
    expect(iphone?.host_name).toBe("Chinedu Okafor");
    expect(iphone?.host_verified).toBe(true);

    const remainingMs = Date.parse(iphone!.ends_at) - Date.now();
    const remainingDays = remainingMs / (24 * 60 * 60 * 1000);
    expect(remainingDays).toBeGreaterThan(9.5);
    expect(remainingDays).toBeLessThanOrEqual(10.1);

    const macbook = raffles.find((r) => r.title.includes("MacBook Air M3"));
    expect(macbook).toBeDefined();
    expect(macbook?.status).toBe("drawn");
    expect(macbook?.images).toEqual([
      "/images/raffle-macbook.jpg",
      "/images/raffle-macbook-2.jpg",
      "/images/raffle-macbook-3.jpg",
    ]);
    expect(macbook?.draw_result).not.toBeNull();
    expect(macbook?.draw_result?.winner_name).toBe("Ngozi Eze");
    expect(macbook?.draw_result?.winner_city).toBe("GRA, Port Harcourt");

    // Verify seeded SHA-256 hash matches formula
    const dr = macbook!.draw_result!;
    const recomputed = computeDrawVerificationHash({
      raffleId: macbook!.id,
      totalTickets: dr.total_tickets,
      serverSeed: dr.server_seed,
      winningTicketCode: dr.winning_ticket_code,
    });
    expect(dr.verification_hash).toBe(recomputed);

    // Demo personas authenticate with KoloDraw2026!
    const amina = await authenticateUser({
      email: "amina@kolodraw.ng",
      password: "KoloDraw2026!",
    });
    expect(amina).not.toBeNull();
    expect(amina?.has_active_pass).toBe(true);
    expect(amina?.wallet_balance_ngn).toBe(12500);
    expect(amina?.is_verified_host).toBe(true);
    expect((await getHostVerification(amina!.id))?.status).toBe("approved");

    const chinedu = await getDemoUser("chinedu");
    expect(chinedu?.is_verified_host).toBe(true);
    expect((await getHostVerification(chinedu!.id))?.status).toBe("approved");

    const tunde = await getDemoUser("tunde");
    expect(tunde?.is_verified_host).toBe(false);
    expect(await getHostVerification(tunde!.id)).toBeNull();
  });

  it("blocks a user without KoloPass from buying tickets unless includePass is true", async () => {
    const tunde = await getDemoUser("tunde");
    expect(tunde).not.toBeNull();
    expect(tunde?.has_active_pass).toBe(false);

    const iphone = await getRaffleBySlug(
      "iphone-17-pro-max-256gb-desert-titanium"
    );
    expect(iphone).not.toBeNull();

    await expect(
      purchasePassAndTickets(tunde!.id, {
        raffleId: iphone!.id,
        quantity: 3,
        includePass: false,
        paymentMethod: "wallet",
      })
    ).rejects.toThrowError(AppError);

    try {
      await purchasePassAndTickets(tunde!.id, {
        raffleId: iphone!.id,
        quantity: 3,
        includePass: false,
        paymentMethod: "wallet",
      });
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe("KOLOPASS_REQUIRED");
      expect((err as AppError).statusCode).toBe(403);
    }
  });

  it("activates KoloPass and issues sequential ticket codes in one atomic bundled checkout", async () => {
    const tunde = (await getDemoUser("tunde"))!;
    expect(tunde.wallet_balance_ngn).toBe(2000);
    expect(tunde.has_active_pass).toBe(false);

    const iphoneBefore = (await getRaffleBySlug(
      "iphone-17-pro-max-256gb-desert-titanium"
    ))!;
    const beforeSold = iphoneBefore.tickets_sold;

    const result = await purchasePassAndTickets(tunde.id, {
      raffleSlug: iphoneBefore.slug,
      quantity: 5,
      includePass: true,
      paymentMethod: "wallet",
    });

    expect(result.passActivated).toBe(true);
    expect(result.autoEnteredRafflesCount).toBe(5);
    expect(result.user.has_active_pass).toBe(true);
    expect(result.totalChargedNgn).toBe(KOLOPASS_FEE_NGN + 5 * 100);
    expect(result.user.wallet_balance_ngn).toBe(2000 - (500 + 500));
    expect(result.tickets).toHaveLength(5);

    // 1 free KoloPass auto-entry was issued first (beforeSold + 1), followed by the 5 paid tickets
    result.tickets.forEach((ticket, idx) => {
      expect(ticket.ticket_number).toBe(beforeSold + idx + 2);
      expect(ticket.ticket_code).toMatch(/^KD-[A-Z0-9]{4}-\d{4}$/);
    });

    // Ledger recorded both pass_purchase and ticket_purchase
    expect(result.transactions.map((t) => t.type)).toEqual([
      "pass_purchase",
      "ticket_purchase",
    ]);

    const dashboard = await getUserDashboard(tunde.id);
    // 5 free KoloPass auto-entries across all 5 active raffles + 5 paid iPhone tickets = 10 total tickets
    expect(dashboard.tickets.length).toBe(10);
    expect(dashboard.transactions.length).toBeGreaterThanOrEqual(3);
  });

  it("rejects ticket entries on an expired raffle and auto-settles it on read", async () => {
    const chinedu = (await getDemoUser("chinedu"))!;
    const amina = (await getDemoUser("amina"))!;
    const db = await getDbExecutor();

    // Create a raffle and sell 2 tickets
    const created = await createRaffle(chinedu.id, {
      title: "Sony WH-1000XM6 Wireless Headphones",
      description:
        "Brand new noise-cancelling headphones sealed in box from Ikeja.",
      category: "Audio & Wearables",
      condition: "Brand New (Sealed)",
      city: "Ikeja, Lagos",
      image_url: "/images/raffle-airpods.jpg",
      retail_value_ngn: 550000,
      entry_fee_ngn: 100,
      max_tickets: 100,
      duration_days: 3,
    });

    await purchasePassAndTickets(amina.id, {
      raffleId: created.id,
      quantity: 2,
      paymentMethod: "wallet",
    });

    // Force ends_at into the past
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    await db.execute("UPDATE raffles SET ends_at = ? WHERE id = ?", [
      pastIso,
      created.id,
    ]);

    // Direct entry attempt must be rejected
    await expect(
      purchasePassAndTickets(amina.id, {
        raffleId: created.id,
        quantity: 1,
        paymentMethod: "wallet",
      })
    ).rejects.toThrowError(/expired/i);

    // Reading the raffle auto-settles it to 'drawn' with a valid winner
    const settled = await getRaffleBySlug(created.slug);
    expect(settled?.status).toBe("drawn");
    expect(settled?.draw_result).not.toBeNull();
    // Winner must be one of the valid ticket holders (Amina or another auto-entered KoloPass member)
    expect(settled?.draw_result?.winner_user_id).toBeTruthy();
    expect(settled?.draw_result?.total_tickets).toBeGreaterThanOrEqual(2);
  });

  it("performs a provably fair cryptographic draw with SHA-256 verification and prevents double-draw", async () => {
    const chinedu = (await getDemoUser("chinedu"))!;
    const ps5 = (await getRaffleBySlug(
      "playstation-5-slim-disc-edition-2-dualsense"
    ))!;
    expect(ps5.status).toBe("active");
    expect(ps5.tickets_sold).toBeGreaterThan(0);

    // Non-host cannot trigger manual early draw
    const amina = (await getDemoUser("amina"))!;
    await expect(drawRaffleWinner(ps5.id, amina.id)).rejects.toThrowError(
      AppError
    );

    // Host triggers cryptographic draw
    const draw = await drawRaffleWinner(ps5.id, chinedu.id);
    expect(draw).not.toBeNull();
    expect(draw!.total_tickets).toBe(ps5.tickets_sold);
    expect(draw!.winning_index).toBeGreaterThanOrEqual(0);
    expect(draw!.winning_index).toBeLessThan(ps5.tickets_sold);
    expect(draw!.server_seed).toMatch(/^[a-f0-9]{32}$/);

    // Verify SHA-256 hash
    const expectedHash = computeDrawVerificationHash({
      raffleId: ps5.id,
      totalTickets: draw!.total_tickets,
      serverSeed: draw!.server_seed,
      winningTicketCode: draw!.winning_ticket_code,
    });
    expect(draw!.verification_hash).toBe(expectedHash);

    // Second draw attempt must fail with ALREADY_DRAWN
    try {
      await drawRaffleWinner(ps5.id, chinedu.id);
      expect.unreachable("Should not allow double-draw");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe("ALREADY_DRAWN");
      expect((err as AppError).statusCode).toBe(409);
    }

    // Appears in verified winners ledger
    const winners = await listDrawWinners();
    expect(winners.some((w) => w.raffle.id === ps5.id)).toBe(true);
  });

  it("enforces KoloPass and host identity verification before creating a multi-image raffle", async () => {
    const newUser = await registerUser({
      name: "Funke Olawale",
      email: "funke@example.ng",
      password: "SecurePassword123",
      city: "Bodija, Ibadan",
    });

    const galleryImages = [
      "/images/raffle-ps5.jpg",
      "/images/raffle-ps5-2.jpg",
      "/images/raffle-airpods-3.jpg",
    ];

    const rafflePayload = {
      title: "Nintendo Switch OLED White",
      description:
        "Clean Nintendo Switch OLED with Dock, Joy-Cons, and Mario Kart 8.",
      category: "Gaming",
      condition: "Mint — Used 1 Month",
      city: "Bodija, Ibadan",
      images: galleryImages,
      retail_value_ngn: 480000,
      entry_fee_ngn: 150,
      max_tickets: 4000,
      duration_days: 5,
    };

    // 1. Without KoloPass, creating a raffle is blocked with 403 KOLOPASS_REQUIRED
    try {
      await createRaffle(newUser.id, rafflePayload);
      expect.unreachable("Should block hosting without KoloPass");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
      expect((err as AppError).code).toBe("KOLOPASS_REQUIRED");
    }

    // Top up wallet and activate KoloPass
    await topUpWallet(newUser.id, 3000, "bank_transfer");
    const activation = await purchasePassAndTickets(newUser.id, {
      includePass: true,
      paymentMethod: "wallet",
    });
    expect(activation.user.has_active_pass).toBe(true);
    expect(activation.user.wallet_balance_ngn).toBe(2500);
    expect(activation.user.is_verified_host).toBe(false);

    // 2. With active KoloPass but unverified host identity, blocked with 403 HOST_VERIFICATION_REQUIRED
    try {
      await createRaffle(newUser.id, rafflePayload);
      expect.unreachable("Should block hosting before host KYC verification");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
      expect((err as AppError).code).toBe("HOST_VERIFICATION_REQUIRED");
    }

    // 3. Complete host identity verification
    const kycResult = await submitHostVerification(newUser.id, {
      full_name: "Funke Olawale",
      phone: "0803 555 0199",
      id_type: "NIN",
      id_number: "12345678901",
      pickup_address: "18 Awolowo Avenue, Bodija Estate",
      city: "Bodija, Ibadan",
    });

    expect(kycResult.verification.status).toBe("approved");
    expect(kycResult.verification.id_number_last4).toBe("8901");
    expect(kycResult.verification.phone).toBe("08035550199");
    expect(kycResult.verification.verified_at).not.toBeNull();
    expect(kycResult.user.is_verified_host).toBe(true);

    // 4. Now creating the raffle with 3 gallery images succeeds
    const created = await createRaffle(newUser.id, rafflePayload);

    expect(created.entry_fee_ngn).toBe(150);
    expect(created.max_tickets).toBe(4000);
    expect(created.status).toBe("active");
    expect(created.host_name).toBe("Funke Olawale");
    expect(created.host_verified).toBe(true);
    expect(created.image_url).toBe(galleryImages[0]);
    expect(created.images).toEqual(galleryImages);

    const durationDays =
      (Date.parse(created.ends_at) - Date.parse(created.starts_at)) /
      (24 * 60 * 60 * 1000);
    expect(durationDays).toBeCloseTo(5, 2);
  });

  it("reports healthy sqlite database connectivity when MySQL is not configured", async () => {
    const health = await checkDatabaseHealth();
    expect(health.ok).toBe(true);
    expect(health.driver).toBe("sqlite");
    expect(Date.parse(health.timestamp)).not.toBeNaN();
  });
});
