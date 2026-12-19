import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getCurrentUser } from "@/lib/auth";
import { AppError, getRaffleBySlug } from "@/lib/raffle-service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const user = await getCurrentUser();
    const raffle = await getRaffleBySlug(slug, user?.id ?? null);

    if (!raffle) {
      throw new AppError("Raffle not found.", 404, "RAFFLE_NOT_FOUND");
    }

    return NextResponse.json({ raffle });
  } catch (err) {
    return handleApiError(err);
  }
}
