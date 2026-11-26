import { NextResponse } from "next/server";
import { z } from "zod";
import { canCreateArticle } from "@/lib/auth/rbac";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const profile = await getCurrentEditorialUser();
  if (!profile) {
    return NextResponse.json(
      { error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً." },
      { status: 401 }
    );
  }

  if (!canCreateArticle(profile)) {
    return NextResponse.json(
      { error: "لا تملك صلاحية البحث في المواد." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const queryText = (searchParams.get("q") ?? "").trim().replace(/[,%()]/g, " ");
  const excludeRaw = (searchParams.get("excludeId") ?? "").trim();
  const parsedExclude = excludeRaw ? z.uuid().safeParse(excludeRaw) : null;

  const supabase = await createClient();
  let query = supabase
    .from("articles")
    .select("id, slug, title, type, status, published_at")
    .neq("status", "archived")
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .limit(20);

  if (parsedExclude?.success) {
    query = query.neq("id", parsedExclude.data);
  }

  if (queryText.length > 0) {
    query = query.or(
      `title.ilike.%${queryText}%,slug.ilike.%${queryText}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "تعذّر البحث في المواد التحريرية." },
      { status: 500 }
    );
  }

  return NextResponse.json({ articles: data ?? [] });
}
