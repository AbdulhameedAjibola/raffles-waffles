import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-utils";
import { getCurrentUser } from "@/lib/auth";
import { AppError, topUpWallet } from "@/lib/raffle-service";
import type { PaymentMethod } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(
        "Sign in to top up your KoloDraw wallet.",
        401,
        "UNAUTHORIZED"
      );
    }

    const body = await parseJsonBody<{
      amountNgn?: number;
      amount?: number;
      paymentMethod?: Exclude<PaymentMethod, "wallet">;
    }>(request);

    const amount = body.amountNgn ?? body.amount;
    if (!amount || typeof amount !== "number") {
      throw new AppError(
        "Enter a valid Naira amount to top up (minimum ₦100).",
        400,
        "INVALID_AMOUNT"
      );
    }

    const result = await topUpWallet(
      user.id,
      amount,
      body.paymentMethod ?? "bank_transfer"
    );

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
