import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { digestInvitation } from "../../src/lib/auth/editorial-invitation.ts";

const root = new URL("../../src/", import.meta.url);
const joinUrl = new URL("app/join/actions.ts", root);
const teamUrl = new URL("app/studio/team/requests/actions.ts", root);
const adminId = "8a0a3410-e69d-4021-9415-372cd44b41a0";
const memberId = "6e38d02e-245e-41f5-b460-bd587f145a4b";
const invitedEmail = "member@example.test";
const profile = { id: adminId, role: "admin", is_active: true };
const calls = [];
let invitation;
let available = true;
let verifiedEmail = invitedEmail;
let confirmEmail = true;
let otpValid = true;

export function getCurrentEditorialUser() { return profile; }
export function isFirebaseEnrollmentEnabled() { return false; }
export function allowsLegacyEditorialLogin() { return true; }
export function getFirebaseEditorialAccounts() { return null; }
export function getFirebaseEditorialIssuer() { return null; }
export function getPublicSiteUrl() { return new URL("https://rawabet.example.test"); }
export function getServerSupabaseSecretEnv() { return { secretKey: "fixture" }; }
export function revalidatePath() {}
export function createClient() {
  return {
    auth: {
      async signUp({ email, password }) {
        assert.equal(email, invitedEmail);
        assert.equal(password, "fixture-password");
        calls.push("signup");
        return { data: { session: confirmEmail ? null : {} }, error: null };
      },
      async signOut() { calls.push("logout"); },
      async signInWithOtp({ email, options }) {
        assert.equal(email, invitedEmail);
        assert.equal(options.shouldCreateUser, false);
        return { error: null };
      },
      async verifyOtp({ email, token, type }) {
        assert.deepEqual({ email, token, type }, { email: invitedEmail, token: "123456", type: "email" });
        return { data: { user: { id: memberId, email: verifiedEmail, email_confirmed_at: "2026-12-05" } }, error: otpValid ? null : {} };
      },
    },
  };
}
export function createAdminClient() {
  return { rpc(name, args) {
    calls.push(name);
    switch (name) {
      case "create_editorial_invitation":
        assert.equal(args.admin_id, adminId);
        assert.equal(args.invited_email, invitedEmail);
        if (invitation?.status === "pending") return Promise.resolve({ data: false });
        invitation = { digest: args.invitation_digest, status: "invited", active: false };
        return Promise.resolve({ data: true });
      case "find_editorial_invitation":
        return Promise.resolve({ data: available && invitation?.status === "invited" && invitation.digest === args.invitation_digest ? invitedEmail : null });
      case "consume_request_budget":
        return { abortSignal: async () => ({ data: 0 }) };
      case "submit_editorial_request":
        assert.equal(args.account_id, memberId);
        assert.equal(args.invitation_digest, invitation.digest);
        invitation.status = "pending";
        return Promise.resolve({ data: "pending" });
      case "decide_editorial_request":
        assert.equal(args.admin_id, adminId);
        assert.equal(args.target_id, memberId);
        if (invitation.status !== "pending") return Promise.resolve({ data: false });
        invitation.status = args.assigned_role ? "approved" : "rejected";
        invitation.active = Boolean(args.assigned_role);
        invitation.role = args.assigned_role;
        return Promise.resolve({ data: true });
      default: throw new Error(`Unexpected call ${name}`);
    }
  } };
}

test("invitation uses a confirmed email and only the administrator can grant the editorial role", async () => {
  const stubs = new Set(["next/cache", "@/lib/auth/session", "@/lib/env", "@/lib/supabase/server", "@/lib/supabase/admin", "@/lib/auth/firebase-editorial-enrollment"]);
  const hooks = registerHooks({ resolve(specifier, context, resolve) {
    if ([joinUrl.href, teamUrl.href].includes(context.parentURL)) {
      if (stubs.has(specifier)) return resolve(import.meta.url, context);
      if (specifier.startsWith("@/")) return resolve(new URL(specifier.slice(2) + ".ts", root).href, context);
    }
    return resolve(specifier, context);
  } });
  let join, team;
  try {
    [join, team] = await Promise.all([import(joinUrl.href), import(teamUrl.href)]);
  } finally {
    hooks.deregister();
  }

  const issue = new FormData();
  issue.set("email", "Member@Example.test");
  profile.role = "editor_in_chief";
  assert.ok((await team.issueEditorialInvitation({}, issue)).error);
  assert.deepEqual(calls, []);
  profile.role = "admin";
  const firstLink = new URL((await team.issueEditorialInvitation({}, issue)).link);
  const firstToken = firstLink.searchParams.get("invite");
  assert.equal(firstLink.origin, "https://rawabet.example.test");
  assert.equal(firstLink.pathname, "/join");
  assert.equal(invitation.digest, digestInvitation(firstToken));
  assert.ok(!firstLink.href.includes(invitedEmail));

  const secondLink = new URL((await team.issueEditorialInvitation({}, issue)).link);
  const secondToken = secondLink.searchParams.get("invite");
  assert.notEqual(firstToken, secondToken);
  const signup = new FormData();
  signup.set("invite", firstToken);
  signup.set("name", "رئيس التحرير");
  signup.set("password", "fixture-password");
  assert.ok((await join.requestInvitationCode({}, signup)).error);
  assert.ok(!calls.includes("signup"));

  signup.set("invite", secondToken);
  available = false;
  assert.ok((await join.requestInvitationCode({}, signup)).error);
  available = true;
  confirmEmail = false;
  assert.ok((await join.requestInvitationCode({}, signup)).error);
  assert.equal(calls.at(-1), "logout");
  confirmEmail = true;
  assert.deepEqual(await join.requestInvitationCode({}, signup), { stage: "code" });

  const confirm = new FormData();
  confirm.set("invite", secondToken);
  confirm.set("code", "١٢٣٤٥٦");
  otpValid = false;
  assert.ok((await join.submitInvitationRequest({}, confirm)).error);
  otpValid = true;
  verifiedEmail = "other@example.test";
  assert.ok((await join.submitInvitationRequest({}, confirm)).error);
  assert.equal(invitation.status, "invited");
  verifiedEmail = invitedEmail;
  assert.deepEqual(await join.submitInvitationRequest({}, confirm), { stage: "pending" });
  assert.equal(invitation.active, false);
  assert.ok((await team.issueEditorialInvitation({}, issue)).error);

  const decision = new FormData();
  decision.set("id", memberId);
  decision.set("decision", "approve");
  decision.set("role", "admin");
  assert.ok((await team.decideEditorialMembership({}, decision)).error);
  decision.set("role", "editor_in_chief");
  profile.role = "editor_in_chief";
  assert.ok((await team.decideEditorialMembership({}, decision)).error);
  profile.role = "admin";
  assert.ok((await team.decideEditorialMembership({}, decision)).notice);
  assert.equal(invitation.active, true);
  assert.equal(invitation.role, "editor_in_chief");
  decision.set("decision", "reject");
  assert.ok((await team.decideEditorialMembership({}, decision)).error);
  assert.equal(invitation.status, "approved");
  assert.equal(profile.role, "admin");
});
