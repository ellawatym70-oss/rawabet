import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { matchesReviewPin } from "../../src/lib/auth/review-pin.ts";

const actionUrl = new URL("../../src/app/studio/review/setup/actions.ts", import.meta.url);
const root = new URL("../../src/", import.meta.url);
const stubs = new Set([
  "@supabase/supabase-js", "@/lib/auth/session", "@/lib/env",
  "@/lib/supabase/admin", "@/lib/supabase/server",
]);
const user = { id: "chief-fixture", email: "chief@example.test" };
let role;
let retryAfter;
let passwordMatches;
let storedDigest;
let calls;

export async function getCurrentEditorialUser() {
  return { id: user.id, role, is_active: true };
}
export function getServerSupabaseSecretEnv() { return { secretKey: "local-fixture" }; }
export function getPublicSupabaseEnv() { return { url: "http://fixture.invalid", publishableKey: "local" }; }
export function createAdminClient() {
  return {
    rpc(name, args) {
      calls.push(name);
      if (name === "consume_request_budget") {
        assert.match(args.client_digest, /^[0-9a-f]{64}$/);
        return { abortSignal: async () => ({ data: retryAfter }) };
      }
      assert.equal(name, "initialize_review_pin");
      assert.equal(args.actor_id, user.id);
      if (storedDigest) return Promise.resolve({ data: false });
      storedDigest = args.digest;
      return Promise.resolve({ data: true });
    },
  };
}
export function createClient(_url, _key, options) {
  if (options) {
    assert.equal(options.auth.persistSession, false);
    return { auth: { async signInWithPassword() {
      calls.push("password");
      return { data: { user: passwordMatches ? user : null } };
    } } };
  }
  return { auth: { async getUser() { return { data: { user } }; } } };
}

test("first setup requires the chief role, budget and password and never overwrites a PIN", async () => {
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === actionUrl.href && stubs.has(specifier)) {
        return nextResolve(import.meta.url, context);
      }
      if (context.parentURL === actionUrl.href && specifier.startsWith("@/")) {
        return nextResolve(new URL(specifier.slice(2) + ".ts", root).href, context);
      }
      return nextResolve(specifier, context);
    },
  });
  let initialize;
  try {
    ({ initializeReviewPinAction: initialize } = await import(actionUrl.href));
  } finally {
    hooks.deregister();
  }
  const form = new FormData();
  form.set("pin", "١٢٣٤٥٦٧٨");
  form.set("confirmation", "12345678");
  form.set("password", "fixture");
  calls = [];
  role = "admin";
  assert.ok((await initialize({}, form)).error);
  assert.deepEqual(calls, []);
  role = "editor_in_chief";
  retryAfter = 15;
  assert.ok((await initialize({}, form)).error);
  assert.deepEqual(calls, ["consume_request_budget"]);
  calls = [];
  retryAfter = 0;
  passwordMatches = false;
  assert.ok((await initialize({}, form)).error);
  assert.deepEqual(calls, ["consume_request_budget", "password"]);
  passwordMatches = true;
  assert.deepEqual(await initialize({}, form), { saved: true });
  const original = storedDigest;
  assert.equal(await matchesReviewPin("12345678", original), true);
  form.set("pin", "22345678");
  form.set("confirmation", "22345678");
  assert.ok((await initialize({}, form)).error);
  assert.equal(storedDigest, original);
});
