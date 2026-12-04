import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const limiter = new URL("../../src/lib/security/request-budget.ts", import.meta.url);
const login = new URL("../../src/app/login/actions.ts", import.meta.url);
let calls;
let rpcResult;

export function getServerSupabaseSecretEnv() {
  return { secretKey: "test-only-key" };
}

export function createAdminClient() {
  return {
    rpc(name, args) {
      calls.push({ name, args });
      return { async abortSignal() { return rpcResult; } };
    },
  };
}

export function headers() { return new Headers(); }
export function redirect() { throw new Error("Unexpected redirect"); }
export function isSupabaseConfigured() { return true; }
export function createClient() { throw new Error("The login must be blocked before authentication"); }
export function safeRedirectPath(path) { return path; }

let actionBudget;
export async function checkRequestBudget(scope) {
  assert.equal(scope, "login");
  return actionBudget;
}

test("request budget obeys the database and fails closed when configured", async () => {
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === limiter.href && ["@/lib/env", "@/lib/supabase/admin"].includes(specifier)) {
        return nextResolve(import.meta.url, context);
      }
      return nextResolve(specifier, context);
    },
  });
  let checkRequestBudget;
  try {
    ({ checkRequestBudget } = await import(limiter.href));
  } finally {
    hooks.deregister();
  }
  const envKey = "RAWABET_RATE_LIMIT_IP_HEADER";
  const previous = process.env[envKey];
  const address = "192.0.2.10";
  const incoming = new Headers({ "x-fixture-client": address });
  calls = [];
  try {
    delete process.env[envKey];
    assert.deepEqual(await checkRequestBudget("search", incoming), { status: "allowed" });
    assert.deepEqual(calls, []);

    process.env[envKey] = "x-fixture-client";
    assert.deepEqual(await checkRequestBudget("search", new Headers()), { status: "unavailable" });
    assert.deepEqual(await checkRequestBudget("search", new Headers({
      "x-fixture-client": address + ", 192.0.2.11",
    })), { status: "unavailable" });
    assert.deepEqual(calls, []);

    rpcResult = { data: 0, error: null };
    assert.deepEqual(await checkRequestBudget("search", incoming), { status: "allowed" });
    assert.equal(calls[0].name, "consume_request_budget");
    assert.match(calls[0].args.client_digest, /^[a-f0-9]{64}$/);
    assert.equal(JSON.stringify(calls[0]).includes(address), false);
    rpcResult = { data: 14, error: null };
    assert.deepEqual(await checkRequestBudget("login", incoming), { status: "limited", retryAfter: 14 });
    assert.equal(calls[1].args.request_scope, "login");
    assert.notEqual(calls[1].args.client_digest, calls[0].args.client_digest);
    rpcResult = { data: null, error: { code: "fixture" } };
    assert.deepEqual(await checkRequestBudget("search", incoming), { status: "unavailable" });
  } finally {
    if (previous === undefined) delete process.env[envKey];
    else process.env[envKey] = previous;
  }
});

test("login stops before authentication if the request is limited or the budget is unavailable", async () => {
  const modules = new Set([
    "next/headers", "next/navigation", "@/lib/auth/rbac", "@/lib/env",
    "@/lib/security/request-budget", "@/lib/supabase/server",
  ]);
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === login.href && modules.has(specifier)) {
        return nextResolve(import.meta.url, context);
      }
      return nextResolve(specifier, context);
    },
  });
  let loginAction;
  try {
    ({ loginAction } = await import(login.href));
  } finally {
    hooks.deregister();
  }
  const form = new FormData();
  form.set("email", "editor@example.test");
  form.set("password", "temporary-fixture");
  actionBudget = { status: "limited", retryAfter: 7 };
  assert.match((await loginAction({}, form)).error, /الحد|للحد/);
  actionBudget = { status: "unavailable" };
  assert.match((await loginAction({}, form)).error, /غير متاح مؤقتًا/);
});
