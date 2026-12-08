import { connection, NextResponse } from "next/server";
import { getPublishedArticleBySlug, getPublishedArticleFooter, getPublishedReadingArticle } from "@/lib/public/article-queries";
import { getPublicSiteSettings } from "@/lib/public/queries";

function safeDecodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  await connection();
  const { slug } = await context.params;
  const decoded = safeDecodeSlug(slug);

  const part = new URL(request.url).searchParams.get("part");
  if (part === "footer") {
    const footer = await getPublishedArticleFooter(decoded);
    return NextResponse.json(footer ?? { error: "المادة غير موجودة أو غير منشورة." }, {
      status: footer ? 200 : 404, headers: { "Cache-Control": "no-store" },
    });
  }
  const [article, settings] = await Promise.all([
    part === "reading" ? getPublishedReadingArticle(decoded) : getPublishedArticleBySlug(decoded),
    getPublicSiteSettings(),
  ]);
  if (!article) {
    return NextResponse.json(
      { error: "المادة غير موجودة أو غير منشورة." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { article, numeralStyle: settings.numeralStyle.article },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
