import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const action = new URL("../../src/app/studio/settings/actions.ts", import.meta.url);
let calls = [];
let role = "admin";

export async function getCurrentEditorialUser() {
  return { id: "fixture", role, is_active: true };
}
export async function createClient() {
  calls.push("client");
  return {};
}
export function createAdminClient() {
  calls.push("admin-client");
  return {};
}
export async function seedDemoContent() {
  calls.push("seed");
  return { ok: true };
}
export async function purgeDemoContent() {
  calls.push("purge");
  return { ok: true };
}
export function revalidatePath() {}
export function revalidateEditorialContent() {}

test("the demo seed requires explicit preview configuration and preserves cleanup", async (t) => {
  const stubs = new Set([
    "next/cache", "@/lib/auth/session", "@/lib/cache/tags",
    "@/lib/editorial/demo-content", "@/lib/supabase/server", "@/lib/supabase/admin",
  ]);
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === action.href) {
        if (stubs.has(specifier)) return nextResolve(import.meta.url, context);
        if (specifier.startsWith("@/")) {
          return nextResolve(new URL("../../src/" + specifier.slice(2) + ".ts", import.meta.url).href, context);
        }
      }
      return nextResolve(specifier, context);
    },
  });
  let settings;
  try {
    settings = await import(action.href);
  } finally {
    hooks.deregister();
  }

  const key = "RAWABET_ENABLE_DEMO_CONTENT";
  const previous = process.env[key];
  try {
    await t.test("seed is blocked before a database client is created in release mode", async () => {
      delete process.env[key];
      role = "admin";
      calls = [];
      assert.equal((await settings.seedDemoEditorialContentAction()).ok, false);
      assert.deepEqual(calls, []);
      assert.equal((await settings.purgeDemoEditorialContentAction()).ok, true);
      assert.deepEqual(calls, ["client", "purge"]);
    });
    await t.test("preview opt-in allows only an authorized role", async () => {
      process.env[key] = "1";
      role = "editor";
      calls = [];
      assert.equal((await settings.seedDemoEditorialContentAction()).ok, false);
      assert.deepEqual(calls, []);
      role = "admin";
      assert.equal((await settings.seedDemoEditorialContentAction()).ok, true);
      assert.deepEqual(calls, ["admin-client", "seed"]);
    });
  } finally {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  }
});
