import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { listDrawWinners } from "@/lib/raffle-service";

export async function GET() {
  try {
    const winners = listDrawWinners();
    return NextResponse.json({ winners });
  } catch (err) {
    return handleApiError(err);
  }
}
