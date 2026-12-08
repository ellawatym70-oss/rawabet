import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { NextRequest } from "next/server.js";

const proxyUrl = new URL("../../src/proxy.ts", import.meta.url);
const sourceRoot = new URL("../../src/", import.meta.url);
const origin = "http://rawabet.test";
let lookup;

export function getPublicSupabaseEnv() {
  return { url: origin, publishableKey: "local-fixture" };
}
export function isSupabaseConfigured() {
  return true;
}
export function createServerClient() {
  return {
    auth: { async getUser() { return { data: { user: { id: "stale-studio-user" } } }; } },
    from() {
      // Simulate restrictive authenticated RLS blocking article queries when studio session is inactive.
      const blocked = {
        select() { return blocked; },
        eq() { return blocked; },
        async maybeSingle() { return { data: null, error: null }; },
      };
      return blocked;
    },
  };
}

export function createPublicClient() {
  return {
    from(table) {
      const filters = new Map();
      const query = {
        select() { return query; },
        eq(key, value) { filters.set(key, value); return query; },
        async maybeSingle() {
          if (table === "articles") {
            assert.equal(filters.get("slug"), "رابط-سابق");
            assert.equal(filters.get("status"), "published");
            return { data: lookup.published, error: lookup.error };
          }
          assert.equal(table, "article_slug_redirects");
          assert.equal(filters.get("old_slug"), "رابط-سابق");
          assert.equal(filters.get("articles.status"), "published");
          return { data: lookup.redirect, error: null };
        },
      };
      return query;
    },
  };
}

test("article documents respect current slugs and published redirects", async (t) => {
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === proxyUrl.href) {
        if (["@supabase/ssr", "@/lib/env", "@/lib/supabase/public"].includes(specifier)) {
          return nextResolve(import.meta.url, context);
        }
        if (specifier === "next/server") return nextResolve("next/server.js", context);
        if (specifier.startsWith("@/")) {
          return nextResolve(new URL(specifier.slice(2) + ".ts", sourceRoot).href, context);
        }
      }
      return nextResolve(specifier, context);
    },
  });
  let proxy;
  try {
    ({ proxy } = await import(proxyUrl.href));
  } finally {
    hooks.deregister();
  }

  const path = "/articles/" + encodeURIComponent("رابط-سابق");
  const redirect = { articles: { slug: "رابط-جديد" } };
  await t.test("redirects the old URL to the current published URL with 308", async () => {
    lookup = { redirect };
    const response = await proxy(new NextRequest(origin + path));
    assert.equal(response.status, 308);
    assert.equal(response.headers.get("location"), origin + "/articles/" + encodeURIComponent("رابط-جديد"));
  });
  await t.test("returns 404 for a missing or unpublished target", async () => {
    lookup = {};
    const response = await proxy(new NextRequest(origin + path));
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("x-middleware-rewrite"), origin + "/404");
  });
  await t.test("uses a published article occupying the requested URL before historical redirects", async () => {
    lookup = { redirect, published: { id: "current-article" } };
    const response = await proxy(new NextRequest(origin + path));
    assert.equal(response.headers.get("location"), null);
    assert.equal(response.headers.get("x-middleware-next"), "1");
  });
  await t.test("preloads public article JSON only on a published document request", async () => {
    const headers = { "sec-fetch-dest": "document" };
    lookup = { published: { id: "current-article" } };
    const document = await proxy(new NextRequest(origin + path, { headers }));
    assert.equal(
      document.headers.get("link"),
      `</api/public${path}?part=reading>; rel=preload; as=fetch; crossorigin=anonymous`,
    );
    const navigation = await proxy(new NextRequest(origin + path, { headers: { rsc: "1" } }));
    assert.equal(navigation.headers.get("link"), null);
    lookup = {};
    const missing = await proxy(new NextRequest(origin + path, { headers }));
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("link"), null);
  });
  await t.test("does not issue a permanent redirect when current-slug lookup fails", async () => {
    lookup = { redirect, error: { message: "fixture lookup failure" } };
    const response = await proxy(new NextRequest(origin + path));
    assert.equal(response.headers.get("location"), null);
    assert.equal(response.headers.get("x-middleware-next"), "1");
  });
  await t.test("preloads frontpage data only for the unfiltered document", async () => {
    const headers = { "sec-fetch-dest": "document" };
    const document = await proxy(new NextRequest(origin + "/", { headers }));
    assert.equal(document.headers.get("link"),
      "</api/public/views/feed>; rel=preload; as=fetch; crossorigin=anonymous");
    for (const request of [
      new NextRequest(origin + "/?page=2", { headers }),
      new NextRequest(origin + "/", { headers: { rsc: "1" } }),
    ]) {
      assert.equal((await proxy(request)).headers.get("link"), null);
    }
  });
  await t.test("preloads a section only for a known section document without filters", async () => {
    const headers = { "sec-fetch-dest": "document" };
    const path = "/sections/news";
    const page = await proxy(new NextRequest(origin + path, { headers }));
    assert.equal(page.headers.get("link"),
      "</api/public/views/section?slug=news>; rel=preload; as=fetch; crossorigin=anonymous");
    for (const request of [
      new NextRequest(origin + path + "?page=2", { headers }),
      new NextRequest(origin + path + "?angle=screen-habits", { headers }),
      new NextRequest(origin + "/sections/unknown", { headers }),
      new NextRequest(origin + path, { headers: { rsc: "1" } }),
    ]) {
      assert.equal((await proxy(request)).headers.get("link"), null);
    }
  });
});
