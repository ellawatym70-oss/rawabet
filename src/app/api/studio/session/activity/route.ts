import { NextResponse } from "next/server";
import { checkEditorialTabSession } from "@/lib/auth/firebase-editorial-session";
import { getPublicSiteUrl } from "@/lib/env";

export async function POST(request: Request) {
  const noCache = { "Cache-Control": "private, no-store" };
  const origin = getPublicSiteUrl()?.origin;
  if (!origin || request.headers.get("sec-fetch-site") !== "same-origin" || request.headers.get("origin") !== origin) {
    return new NextResponse(null, { status: 403, headers: noCache });
  }
  const profile = await checkEditorialTabSession(true);
  return new NextResponse(null, { status: profile ? 204 : 401, headers: noCache });
}
