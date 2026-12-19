import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getCurrentUser } from "@/lib/auth";
import { AppError, getUserDashboard } from "@/lib/raffle-service";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(
        "Sign in to view your tickets, wallet, and hosted raffles.",
        401,
        "UNAUTHORIZED"
      );
    }

    const dashboard = await getUserDashboard(user.id);
    return NextResponse.json(dashboard);
  } catch (err) {
    return handleApiError(err);
  }
}
