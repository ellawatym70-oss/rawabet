import { NextResponse } from "next/server";
import { canUploadMedia } from "@/lib/auth/rbac";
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

  if (!canUploadMedia(profile)) {
    return NextResponse.json(
      { error: "لا تملك صلاحية عرض مكتبة الوسائط." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const queryText = (searchParams.get("q") ?? "").trim().replace(/[,%()]/g, " ");
  const limitParam = Number(searchParams.get("limit") ?? "48");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.round(limitParam), 1), 100)
    : 48;

  const supabase = await createClient();
  let query = supabase
    .from("media")
    .select(
      "id, storage_path, mime_type, size_bytes, width, height, alt_text, caption, credit, license, focal_x, focal_y, uploaded_by, created_at, updated_at"
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (queryText.length > 0) {
    query = query.or(
      `alt_text.ilike.%${queryText}%,caption.ilike.%${queryText}%,credit.ilike.%${queryText}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "تعذّر تحميل مكتبة الوسائط الآن." },
      { status: 500 }
    );
  }

  return NextResponse.json({ assets: data ?? [] });
}
