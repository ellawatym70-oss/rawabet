import { connection, NextResponse } from "next/server";
import { getCurrentEditorialUser } from "@/lib/auth/session";
import { studioViews, type StudioViewName } from "@/lib/editorial/studio-views";

const headers = { "Cache-Control": "private, no-store" };

function failure(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers });
}

export async function GET(request: Request, context: { params: Promise<{ view: string }> }) {
  await connection();
  const { view } = await context.params;
  if (!Object.hasOwn(studioViews, view)) return failure(404, "الصفحة غير موجودة.");

  try {
    const profile = await getCurrentEditorialUser();
    if (!profile) return failure(401, "انتهت جلسة الدخول.");
    const config = studioViews[view as StudioViewName];
    if (!profile.is_active || ("allows" in config && !config.allows(profile))) {
      return failure(403, "لا توجد صلاحية كافية.");
    }
    const data = await config.load(profile, new URL(request.url).searchParams);
    if (!data) return failure(404, "المادة غير موجودة.");
    return NextResponse.json(data, { headers });
  } catch (error) {
    console.error("Studio view failed", view, error);
    return failure(503, "تعذّر تحميل بيانات غرفة التحرير.");
  }
}
