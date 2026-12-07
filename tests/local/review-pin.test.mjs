import assert from "node:assert/strict";
import test from "node:test";
import { createReviewPinDigest, matchesReviewPin, normalizeReviewPin } from "../../src/lib/auth/review-pin.ts";

test("accepts eight Arabic or Latin digits and rejects weak input shapes", () => {
  assert.equal(normalizeReviewPin("١٢٣٤٥٦٧٨"), "12345678");
  assert.equal(normalizeReviewPin("۱۲۳۴۵۶۷۸"), "12345678");
  for (const invalid of ["1234", "123456789", "12 345678", "1234567x"]) {
    assert.equal(normalizeReviewPin(invalid), null);
  }
});

test("salts each digest and checks only valid matching PINs", async () => {
  const first = await createReviewPinDigest("12345678");
  assert.notEqual(first, await createReviewPinDigest("12345678"));
  assert.equal(await matchesReviewPin("١٢٣٤٥٦٧٨", first), true);
  assert.equal(await matchesReviewPin("12345679", first), false);
  assert.equal(await matchesReviewPin("12345678", first.slice(0, -1)), false);
  await assert.rejects(() => createReviewPinDigest("1234"));
});
