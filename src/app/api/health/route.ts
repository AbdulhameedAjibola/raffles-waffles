import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/mysql";

export async function GET() {
  const health = await checkDatabaseHealth();

  if (!health.ok) {
    return NextResponse.json(health, { status: 503 });
  }

  return NextResponse.json({
    ok: true,
    driver: health.driver,
    timestamp: health.timestamp,
  });
}
