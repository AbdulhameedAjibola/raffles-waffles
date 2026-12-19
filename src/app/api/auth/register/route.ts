import { NextResponse } from "next/server";
import { handleApiError, parseJsonBody } from "@/lib/api-utils";
import { createSession, registerUser, setSessionCookie } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody<{
      name: string;
      email: string;
      password: string;
      city?: string;
    }>(request);

    const user = await registerUser({
      name: body.name,
      email: body.email,
      password: body.password,
      city: body.city || "Lagos",
    });

    const session = await createSession(user.id);
    await setSessionCookie(session.token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
