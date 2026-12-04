import { connection, NextResponse } from "next/server";
import { getCurrentEditorialUser } from "@/lib/auth/session";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  await connection();
  const profile = await getCurrentEditorialUser();
  return profile
    ? NextResponse.json({ profile }, { headers })
    : NextResponse.json({ error: "انتهت جلسة الدخول." }, { status: 401, headers });
}
