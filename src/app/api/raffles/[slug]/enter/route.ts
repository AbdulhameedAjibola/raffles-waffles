import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-utils";
import { getCurrentUser } from "@/lib/auth";
import { AppError, purchasePassAndTickets } from "@/lib/raffle-service";
import type { PaymentMethod } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(
        "Sign in to enter this raffle draw.",
        401,
        "UNAUTHORIZED"
      );
    }

    const { slug } = await context.params;
    const body = await parseJsonBody<{
      quantity?: number;
      includePass?: boolean;
      paymentMethod?: PaymentMethod;
    }>(request);

    const result = await purchasePassAndTickets(user.id, {
      raffleSlug: slug,
      quantity: body.quantity ?? 1,
      includePass: Boolean(body.includePass),
      paymentMethod: body.paymentMethod ?? "wallet",
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
