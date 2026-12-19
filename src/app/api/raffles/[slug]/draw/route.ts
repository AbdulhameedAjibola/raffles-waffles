import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getCurrentUser } from "@/lib/auth";
import { AppError, drawRaffleWinner } from "@/lib/raffle-service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(
        "Sign in as the raffle host to run this draw.",
        401,
        "UNAUTHORIZED"
      );
    }

    const { slug } = await context.params;
    const drawResult = await drawRaffleWinner(slug, user.id);

    return NextResponse.json({ draw_result: drawResult });
  } catch (err) {
    return handleApiError(err);
  }
}
