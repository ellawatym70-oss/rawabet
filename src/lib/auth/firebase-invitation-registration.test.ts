import assert from "node:assert/strict";
import { test } from "node:test";
import { registerInvitedFirebaseAccount } from "./firebase-invitation-registration.ts";

const input = { invite: "A".repeat(43), name: "عضو الاختبار", password: "fixture-password" };
const email = "member@example.test";
const uid = "456f2e03-6297-4550-ab31-25d93269aa1d";
const lease = "557f2e03-6297-4550-ab31-25d93269aa1d";

function fixture() {
  let stage = "available";
  let accounts = 0;
  let verificationFails = false;
  let finalizeFails = false;
  let credentialsMatch = true;
  const dependencies = {
    async reserve() {
      if (stage !== "available") return null;
      stage = "reserved";
      return { uid, email, lease };
    },
    async create() {
      if (accounts) return false;
      accounts += 1;
      return true;
    },
    async signIn() {
      return credentialsMatch ? { uid, email, emailVerified: false, idToken: "fixture" } : null;
    },
    async finalize() {
      if (finalizeFails) throw new Error("Fixture DB failure");
      assert.equal(stage, "reserved");
      stage = "consumed";
      return true;
    },
    async release() {
      if (stage === "reserved") stage = "available";
    },
    async sendVerification() {
      assert.equal(stage, "consumed");
      if (verificationFails) throw new Error("Fixture mail failure");
      return true;
    },
  };
  return {
    dependencies,
    state: () => ({ stage, accounts }),
    setFailures(options: { finalize?: boolean; verification?: boolean; credentials?: boolean }) {
      finalizeFails = Boolean(options.finalize);
      verificationFails = Boolean(options.verification);
      credentialsMatch = !options.credentials;
    },
  };
}

test("concurrent submissions create one account and never send another message for a spent invite", async () => {
  const f = fixture();
  const results = await Promise.all([
    registerInvitedFirebaseAccount(input, f.dependencies),
    registerInvitedFirebaseAccount(input, f.dependencies),
  ]);
  assert.deepEqual(results.sort(), ["invalid_invitation", "verification_sent"]);
  assert.deepEqual(f.state(), { stage: "consumed", accounts: 1 });
  assert.equal(await registerInvitedFirebaseAccount(input, f.dependencies), "invalid_invitation");
});

test("delivery failure consumes the invite and sends the member to verification resend", async () => {
  const f = fixture();
  f.setFailures({ verification: true });
  assert.equal(await registerInvitedFirebaseAccount(input, f.dependencies), "verification_required");
  assert.deepEqual(f.state(), { stage: "consumed", accounts: 1 });
});

test("recovers a partial registration only after confirming the reserved account and password", async () => {
  const f = fixture();
  f.setFailures({ finalize: true });
  assert.equal(await registerInvitedFirebaseAccount(input, f.dependencies), "unavailable");
  assert.deepEqual(f.state(), { stage: "available", accounts: 1 });
  f.setFailures({ credentials: true });
  assert.equal(await registerInvitedFirebaseAccount(input, f.dependencies), "unavailable");
  assert.deepEqual(f.state(), { stage: "available", accounts: 1 });
  f.setFailures({});
  assert.equal(await registerInvitedFirebaseAccount(input, f.dependencies), "verification_sent");
  assert.deepEqual(f.state(), { stage: "consumed", accounts: 1 });
});
