import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-utils";
import { getCurrentUser } from "@/lib/auth";
import {
  AppError,
  getHostVerification,
  submitHostVerification,
  type SubmitHostVerificationInput,
} from "@/lib/raffle-service";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(
        "Sign in to view your host verification status.",
        401,
        "UNAUTHORIZED"
      );
    }

    const verification = await getHostVerification(user.id);
    return NextResponse.json({
      verification,
      is_verified_host: user.is_verified_host,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      throw new AppError(
        "Sign in to submit host identity verification.",
        401,
        "UNAUTHORIZED"
      );
    }

    const body = await parseJsonBody<SubmitHostVerificationInput>(request);
    const result = await submitHostVerification(user.id, body);

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
