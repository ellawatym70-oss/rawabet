import assert from "node:assert/strict";
import { test } from "node:test";
import { createFirebaseAccounts } from "./firebase-accounts.ts";

const config = { projectId: "rawabet-fixture", apiKey: "fixture-web-key" };
const uid = "456f2e03-6297-4550-ab31-25d93269aa1d";
const email = "member@example.test";

test("creates invite accounts using the hosting identity and an explicit UUID", async () => {
  const calls: { url: URL; options?: RequestInit }[] = [];
  const accounts = createFirebaseAccounts(config, async (input, options) => {
    const url = new URL(String(input));
    calls.push({ url, options });
    return url.hostname === "metadata.google.internal"
      ? Response.json({ access_token: "fixture-hosting-token" }, { headers: { "Metadata-Flavor": "Google" } })
      : Response.json({ localId: uid });
  });

  assert.equal(await accounts.create({ uid, email, name: "عضو", password: "fixture-password" }), true);
  assert.equal(new Headers(calls[0].options?.headers).get("Metadata-Flavor"), "Google");
  assert.equal(calls[1].url.search, "");
  assert.equal(new Headers(calls[1].options?.headers).get("Authorization"), "Bearer fixture-hosting-token");
  const body = JSON.parse(String(calls[1].options?.body));
  assert.equal(body.targetProjectId, config.projectId);
  assert.equal(body.localId, uid);
  assert.equal(body.emailVerified, false);
  assert.equal(calls[1].options?.redirect, "error");
});

test("treats a password sign-in as verified only after checking the returned Firebase account", async () => {
  const requests: string[] = [];
  const accounts = createFirebaseAccounts(config, async (input, options) => {
    const url = new URL(String(input));
    requests.push(url.pathname);
    assert.equal(url.searchParams.get("key"), config.apiKey);
    const body = JSON.parse(String(options?.body));
    if (url.pathname.endsWith(":signInWithPassword")) {
      assert.equal(body.email, email);
      return Response.json({ idToken: "fixture-id", localId: uid, refreshToken: "fixture-refresh" });
    }
    assert.deepEqual(body, { idToken: "fixture-id" });
    return Response.json({ users: [{ email, localId: uid, emailVerified: true }] });
  });
  assert.deepEqual(await accounts.signIn(email, "fixture-password"), {
    uid, email, emailVerified: true, idToken: "fixture-id",
  });
  assert.deepEqual(requests, ["/v1/accounts:signInWithPassword", "/v1/accounts:lookup"]);
});

test("does not trust a different account or expose a provider error", async () => {
  const mismatch = createFirebaseAccounts(config, async (input) =>
    String(input).includes(":lookup")
      ? Response.json({ users: [{ email: "other@example.test", localId: uid, emailVerified: true }] })
      : Response.json({ idToken: "fixture-id", localId: uid }));
  assert.equal(await mismatch.signIn(email, "fixture-password"), null);

  const invalid = createFirebaseAccounts(config, async () => Response.json({
    error: { message: "INVALID_LOGIN_CREDENTIALS" },
  }, { status: 400 }));
  assert.equal(await invalid.signIn(email, "fixture-password"), null);
  const unstable = createFirebaseAccounts(config, async () => Response.json({
    error: { message: "sensitive details" },
  }, { status: 503 }));
  await assert.rejects(() => unstable.signIn(email, "fixture-password"), /^Error: Firebase Authentication is unavailable$/);
});

test("asks Firebase to send the verification link and permits only the configured origin", async () => {
  const accounts = createFirebaseAccounts({
    ...config, signInUrl: "https://app.example.test/login",
  }, async (input, options) => {
    assert.equal(new URL(String(input)).pathname, "/v1/accounts:sendOobCode");
    assert.deepEqual(JSON.parse(String(options?.body)), {
      requestType: "VERIFY_EMAIL", idToken: "fixture-id", continueUrl: "https://app.example.test/login",
    });
    return Response.json({ email });
  });
  assert.equal(await accounts.sendVerification("fixture-id"), true);
});

test("email verification returns only the Firebase-confirmed email and account ID", async () => {
  const accounts = createFirebaseAccounts(config, async (input, options) => {
    assert.equal(new URL(String(input)).pathname, "/v1/accounts:update");
    assert.deepEqual(JSON.parse(String(options?.body)), { oobCode: "fixture-link-code" });
    return Response.json({ localId: uid, email, emailVerified: true });
  });
  assert.deepEqual(await accounts.verifyEmailCode("fixture-link-code"), { uid, email });
});
