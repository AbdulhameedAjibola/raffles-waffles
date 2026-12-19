import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-utils";
import { getCurrentUser } from "@/lib/auth";
import { activateKoloPass, AppError } from "@/lib/raffle-service";
import type { PaymentMethod } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(
        "Sign in to activate your KoloPass.",
        401,
        "UNAUTHORIZED"
      );
    }

    const body = await parseJsonBody<{ paymentMethod?: PaymentMethod }>(request);
    const result = await activateKoloPass(user.id, body.paymentMethod ?? "wallet");

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
