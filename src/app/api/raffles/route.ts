import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-utils";
import { getCurrentUser } from "@/lib/auth";
import {
  AppError,
  createRaffle,
  listRaffles,
  type CreateRaffleInput,
} from "@/lib/raffle-service";
import type { RaffleSort, RaffleStatus } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || undefined;
    const status = (searchParams.get("status") as RaffleStatus | "all" | null) || undefined;
    const search = searchParams.get("search") || undefined;
    const sort = (searchParams.get("sort") as RaffleSort | null) || undefined;
    const hostId = searchParams.get("hostId") || undefined;

    const raffles = await listRaffles({
      category,
      status,
      search,
      sort,
      hostId,
    });

    return NextResponse.json({ raffles });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(
        "Sign in to host a new raffle draw.",
        401,
        "UNAUTHORIZED"
      );
    }

    const body = await parseJsonBody<CreateRaffleInput>(request);
    const raffle = await createRaffle(user.id, body);

    return NextResponse.json({ raffle }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
