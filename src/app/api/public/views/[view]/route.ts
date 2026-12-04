import { connection, NextResponse } from "next/server";
import { publicViewLoaders, type PublicView } from "@/lib/public/view-loaders";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request, context: { params: Promise<{ view: string }> }) {
  await connection();
  const { view } = await context.params;
  if (!Object.hasOwn(publicViewLoaders, view)) {
    return NextResponse.json({ error: "الصفحة غير موجودة." }, { status: 404, headers });
  }

  try {
    const data = await publicViewLoaders[view as PublicView](new URL(request.url).searchParams);
    if (!data) {
      return NextResponse.json({ error: "الصفحة غير موجودة." }, { status: 404, headers });
    }
    return NextResponse.json(data, { headers });
  } catch (error) {
    console.error("Public view failed", view, error);
    return NextResponse.json({ error: "تعذّر تحميل الصفحة." }, { status: 503, headers });
  }
}
