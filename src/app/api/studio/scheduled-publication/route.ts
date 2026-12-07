import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { createAdminClient } from "@/lib/supabase/admin";

const headers = { "Cache-Control": "private, no-store" };

function matchesScheduler(request: Request) {
  const token = process.env.RAWABET_SCHEDULER_TOKEN;
  const provided = request.headers.get("authorization");
  if (!token || token.length < 32 || !provided) return false;
  return timingSafeEqual(createHash("sha256").update(provided).digest(),
    createHash("sha256").update(`Bearer ${token}`).digest());
}

export async function POST(request: Request) {
  if (!matchesScheduler(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const { data, error } = await createAdminClient().rpc("publish_due_approved_articles");
  if (error) return NextResponse.json({ error: "Publication is unavailable" }, { status: 503, headers });

  const published = data ?? [];
  if (published.length) {
    for (const tag of [CACHE_TAGS.frontpage, CACHE_TAGS.articles]) revalidateTag(tag, { expire: 0 });
    for (const article of published) {
      revalidateTag(CACHE_TAGS.article(article.article_slug), { expire: 0 });
      for (const slug of article.section_slugs) revalidateTag(CACHE_TAGS.section(slug), { expire: 0 });
    }
    revalidatePath("/", "layout");
    revalidatePath("/sitemap.xml");
    revalidatePath("/rss.xml");
  }
  return NextResponse.json({ published: published.length }, { headers });
}
