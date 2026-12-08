import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/auth/rbac";
import { getPublicSupabaseEnv, isSupabaseConfigured } from "@/lib/env";
import { getSectionByUrlSlug } from "@/lib/format/arabic";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

function isStudioPath(pathname: string): boolean {
  return pathname === "/studio" || pathname.startsWith("/studio/");
}

function redirectWithCookies(
  target: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(target);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

/**
 * Next.js 16 Proxy entry point for refreshing Supabase Auth session cookies
 * and enforcing /studio and /login navigation boundaries.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const { pathname, search } = request.nextUrl;
  const studioRequested = isStudioPath(pathname);
  const loginRequested = pathname === "/login";

  if (!isSupabaseConfigured()) {
    if (studioRequested) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const { url, publishableKey } = getPublicSupabaseEnv();

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({
          request,
        });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isDocument = request.headers.get("sec-fetch-dest") === "document";
  if (!search && request.method === "GET" && isDocument) {
    const section = /^\/sections\/([^/]+)$/.exec(pathname)?.[1];
    const descriptor = section ? getSectionByUrlSlug(section) : null;
    const viewPath = pathname === "/"
      ? "/api/public/views/feed"
      : descriptor ? `/api/public/views/section?slug=${descriptor.urlSlug}` : null;
    if (viewPath) {
      response.headers.append("Link", `<${viewPath}>; rel=preload; as=fetch; crossorigin=anonymous`);
    }
  }

  const articleMatch = /^\/articles\/([^/]+)$/.exec(pathname);
  if (articleMatch?.[1]) {
    let decodedSlug = articleMatch[1];
    try {
      decodedSlug = decodeURIComponent(articleMatch[1]);
    } catch {
      decodedSlug = articleMatch[1];
    }

    const publicSupabase = createPublicClient();
    const [{ data: redirectRow, error: redirectError }, { data: published, error: lookupError }] =
      await Promise.all([
        publicSupabase
          .from("article_slug_redirects")
          .select("old_slug, articles!inner(slug, status)")
          .eq("old_slug", decodedSlug)
          .eq("articles.status", "published")
          .maybeSingle(),
        publicSupabase
          .from("articles")
          .select("id")
          .eq("slug", decodedSlug)
          .eq("status", "published")
          .maybeSingle(),
      ]);

    const targetArticle = redirectRow?.articles as unknown as {
      slug?: string;
    } | null;
    if (!published && !lookupError && !redirectError &&
        targetArticle?.slug && targetArticle.slug !== decodedSlug) {
      const targetUrl = new URL(
        `/articles/${encodeURIComponent(targetArticle.slug)}`,
        request.url
      );
      const redirectResponse = NextResponse.redirect(targetUrl, 308);
      response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
      return redirectResponse;
    }
    if (!published && !lookupError && !redirectError) {
      // Resolve missing documents before a streamed loading shell commits HTTP 200.
      const missing = NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
      response.cookies.getAll().forEach((cookie) => missing.cookies.set(cookie));
      return missing;
    }
    if (published && isDocument) {
      const dataPath = `/api/public/articles/${encodeURIComponent(decodedSlug)}?part=reading`;
      response.headers.append("Link", `<${dataPath}>; rel=preload; as=fetch; crossorigin=anonymous`);
    }
  }

  if (studioRequested && !user && process.env.RAWABET_FIREBASE_ENROLLMENT !== "1") {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return redirectWithCookies(loginUrl, response);
  }

  if (loginRequested && user && process.env.RAWABET_FIREBASE_ENROLLMENT !== "1") {
    const nextParam = request.nextUrl.searchParams.get("next");
    const destination = safeRedirectPath(nextParam, "/studio");
    return redirectWithCookies(new URL(destination, request.url), response);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
