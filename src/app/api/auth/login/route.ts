import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-utils";
import { authenticateUser, createSession, setSessionCookie } from "@/lib/auth";
import { AppError } from "@/lib/raffle-service";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody<{ email: string; password: string }>(request);
    const user = await authenticateUser({
      email: body.email,
      password: body.password,
    });

    if (!user) {
      throw new AppError(
        "Incorrect email or password. Check your details and try again.",
        401,
        "INVALID_CREDENTIALS"
      );
    }

    const session = await createSession(user.id);
    await setSessionCookie(session.token);

    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
