import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const src = new URL("../../src/", import.meta.url);
const action = new URL("app/studio/team/requests/actions.ts", src);
const linking = new URL("app/studio/team/requests/firebase-admin-actions.ts", src);
const view = new URL("lib/editorial/views/team-requests.ts", src);
const actor = { id: "87a26e04-8fd4-4a26-ad9a-000000000006" };
const calls = [];
let firebaseEnabled = true;
let legacyAllowed = false;

export const isFirebaseEnrollmentEnabled = () => firebaseEnabled;
export const allowsLegacyEditorialLogin = () => legacyAllowed;
export const canManageUsers = () => true;
export const getCurrentEditorialUser = async () => actor;
export const createLegacyAuthClient = () => { throw new Error("Unexpected legacy session lookup"); };
export const getFirebaseEditorialAccounts = () => { throw new Error("Unexpected Firebase password check"); };
export const getFirebaseEditorialIssuer = () => "https://securetoken.google.com/rawabet-fixture";
export const getPublicSiteUrl = () => null;
export const revalidatePath = () => {};
export const createAdminClient = () => ({
  async rpc(name) {
    calls.push(name);
    return { data: [], error: null };
  },
});

test("Firebase-only mode closes legacy request decisions and removes the bootstrap form", async () => {
  const mocked = new Set(["next/cache", "@/lib/auth/rbac", "@/lib/auth/session", "@/lib/env",
    "@/lib/supabase/admin", "@/lib/supabase/server", "@/lib/auth/firebase-editorial-enrollment"]);
  const parents = [action.href, linking.href, view.href];
  const hooks = registerHooks({ resolve(specifier, context, next) {
    if (!parents.includes(context.parentURL)) return next(specifier, context);
    if (mocked.has(specifier)) return next(import.meta.url, context);
    return next(specifier.startsWith("@/") ? new URL(specifier.slice(2) + ".ts", src).href : specifier, context);
  } });
  try {
    const { decideEditorialMembership } = await import(action.href);
    const { linkCurrentAdminToFirebase } = await import(linking.href);
    const { loadTeamRequests } = await import(view.href);

    const result = await loadTeamRequests(actor);
    assert.equal(result.firebaseEnrollment, true);
    assert.equal(result.canLinkFirebaseAdmin, false);
    assert.deepEqual(calls.splice(0), ["list_firebase_memberships"]);

    const form = new FormData();
    form.set("id", "87a26e04-8fd4-4a26-ad9a-000000000007");
    form.set("decision", "approve");
    form.set("role", "editor");
    assert.match((await decideEditorialMembership({}, form)).error, /Firebase/);
    assert.match((await linkCurrentAdminToFirebase({}, new FormData())).error, /ربط Firebase/);
    assert.deepEqual(calls, []);

    legacyAllowed = true;
    assert.equal((await loadTeamRequests(actor)).canLinkFirebaseAdmin, true);
    assert.deepEqual(calls.splice(0), ["list_editorial_requests", "list_firebase_memberships"]);

    firebaseEnabled = false;
    assert.equal((await loadTeamRequests(actor)).canLinkFirebaseAdmin, false);
    assert.deepEqual(calls, ["list_editorial_requests"]);
  } finally {
    hooks.deregister();
  }
});
