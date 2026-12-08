import assert from "node:assert/strict";
import { test } from "node:test";

const origin = process.env.RAWABET_TEST_ORIGIN;
assert.ok(origin, "Set RAWABET_TEST_ORIGIN to a running Rawabet server");

test("studio session endpoint keeps anonymous responses private", async () => {
  const response = await fetch(new URL("/api/studio/session", origin), { redirect: "manual" });
  assert.equal(response.status, 401);
  assert.match(response.headers.get("cache-control") ?? "", /private, no-store/);
});

for (const view of ["overview", "overview-counters", "overview-queues", "overview-activity", "article-list", "article-edit", "article-trash", "team", "settings"]) {
  test(`studio data requires a session for ${view}`, async () => {
    const response = await fetch(new URL(`/api/studio/views/${view}`, origin), {
      redirect: "manual",
    });
    assert.equal(response.status, 401);
    assert.match(response.headers.get("cache-control") ?? "", /private, no-store/);
  });
}

test("anonymous visitors cannot submit media uploads", async () => {
  const response = await fetch(new URL("/api/studio/media/upload", origin), {
    method: "POST",
    body: new FormData(),
    redirect: "manual",
  });
  assert.equal(response.status, 401);
});

for (const path of ["/", "/login", "/api/studio/session"]) {
  test(`security headers are present on ${path}`, async () => {
    const response = await fetch(new URL(path, origin), { redirect: "manual" });
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.match(response.headers.get("strict-transport-security") ?? "", /max-age=[1-9]\d+/);

    const policy = response.headers.get("content-security-policy") ?? "";
    assert.match(policy, /frame-ancestors 'none'/);
    assert.match(policy, /object-src 'none'/);
    assert.match(policy, /frame-src https:\/\/www\.youtube-nocookie\.com/);
    assert.doesNotMatch(policy, /'unsafe-eval'/);
    await response.body?.cancel();
  });
}
