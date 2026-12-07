import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const action = new URL("../../src/app/studio/team/remove-member.ts", import.meta.url);
const adminId = "c0487aaa-8a82-4b82-8580-fb8866570e6a";
const memberId = "70300c48-8a42-4d77-895c-1d9162e16459";
const email = "admin@example.test";
const password = "fixture-password";
let actor, firebaseSession, identity, legacyUser, retryAfter, removed, calls;

export const getCurrentEditorialUser = async () => actor;
export const canManageUsers = (user) => user?.role === "admin" && user.is_active;
export const getServerSupabaseSecretEnv = () => ({ secretKey: "local-fixture" });
export const getPublicSupabaseEnv = () => ({ url: "https://fixture.invalid", publishableKey: "local-fixture" });
export const getFirebaseEditorialDbSession = async () => firebaseSession;
export const getFirebaseEditorialAccounts = () => ({
  async signIn(userEmail, userPassword) {
    assert.equal(userEmail, email);
    calls.push("firebase-password");
    return userPassword === password ? identity : null;
  },
});
export const revalidatePath = (path) => calls.push(path);
export function createClient(_url, _key, options) {
  if (options) {
    assert.equal(options.auth.persistSession, false);
    return { auth: { async signInWithPassword(input) {
      calls.push("legacy-password");
      assert.equal(input.email, email);
      return { data: { user: input.password === password ? legacyUser : null } };
    } } };
  }
  return { auth: { async getUser() { return { data: { user: { id: adminId, email } } }; } } };
}
export function createAdminClient() {
  return { rpc(name, args) {
    calls.push(name);
    if (name === "consume_request_budget") {
      assert.equal(args.request_scope, "login");
      assert.match(args.client_digest, /^[0-9a-f]{64}$/);
      return { abortSignal: async () => ({ data: retryAfter }) };
    }
    assert.equal(name, "remove_editorial_member");
    assert.deepEqual(args, { actor_id: adminId, member_id: memberId });
    return Promise.resolve({ data: removed });
  } };
}

test("team removal requires the active administrator's password and delegates only a verified removal", async () => {
  const mocked = new Set([
    "@/lib/auth/session", "@/lib/auth/rbac", "@/lib/env", "@supabase/supabase-js",
    "@/lib/supabase/admin", "@/lib/supabase/server", "next/cache",
    "@/lib/auth/firebase-editorial-session", "@/lib/auth/firebase-editorial-enrollment",
  ]);
  const hooks = registerHooks({ resolve(specifier, context, next) {
    return context.parentURL === action.href && mocked.has(specifier)
      ? next(import.meta.url, context) : next(specifier, context);
  } });
  const oldEnrollment = process.env.RAWABET_FIREBASE_ENROLLMENT;
  try {
    const { removeTeamMemberAction: remove } = await import(action.href);
    process.env.RAWABET_FIREBASE_ENROLLMENT = "1";
    actor = { id: adminId, email, is_active: true, role: "editor" };
    calls = [];
    assert.equal((await remove({ id: memberId, password })).ok, false);
    actor.role = "admin";
    assert.equal((await remove({ id: adminId, password })).ok, false);
    assert.equal((await remove({ id: memberId, password: "" })).ok, false);
    assert.deepEqual(calls, []);

    firebaseSession = { profileId: adminId };
    identity = { uid: adminId, emailVerified: true };
    retryAfter = 15;
    assert.equal((await remove({ id: memberId, password })).ok, false);
    assert.deepEqual(calls.splice(0), ["consume_request_budget"]);

    retryAfter = 0;
    assert.equal((await remove({ id: memberId, password: "incorrect" })).ok, false);
    identity = { uid: memberId, emailVerified: true };
    assert.equal((await remove({ id: memberId, password })).ok, false);
    assert.deepEqual(calls.splice(0), ["consume_request_budget", "firebase-password", "consume_request_budget", "firebase-password"]);

    identity.uid = adminId;
    removed = true;
    assert.equal((await remove({ id: memberId, password })).ok, true);
    assert.deepEqual(calls.splice(0), ["consume_request_budget", "firebase-password", "remove_editorial_member", "/studio/team"]);

    removed = false;
    assert.equal((await remove({ id: memberId, password })).ok, false);
    assert.deepEqual(calls.splice(0), ["consume_request_budget", "firebase-password", "remove_editorial_member"]);

    process.env.RAWABET_FIREBASE_ENROLLMENT = "0";
    legacyUser = { id: adminId };
    removed = true;
    assert.equal((await remove({ id: memberId, password })).ok, true);
    assert.deepEqual(calls, ["consume_request_budget", "legacy-password", "remove_editorial_member", "/studio/team"]);
  } finally {
    hooks.deregister();
    if (oldEnrollment === undefined) delete process.env.RAWABET_FIREBASE_ENROLLMENT;
    else process.env.RAWABET_FIREBASE_ENROLLMENT = oldEnrollment;
  }
});
