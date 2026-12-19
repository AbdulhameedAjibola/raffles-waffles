import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-utils";
import { createSession, getDemoUser, setSessionCookie } from "@/lib/auth";
import { AppError } from "@/lib/raffle-service";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody<{ persona?: string; email?: string }>(request);
    const identifier = body.persona || body.email || "";
    const user = await getDemoUser(identifier);

    if (!user) {
      throw new AppError(
        "Unknown demo account. Choose Amina, Chinedu, or Tunde.",
        400,
        "INVALID_DEMO_ACCOUNT"
      );
    }

    const session = await createSession(user.id);
    await setSessionCookie(session.token);

    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
