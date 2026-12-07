import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const digestPattern = /^([0-9a-f]{32}):([0-9a-f]{64})$/;

export function normalizeReviewPin(input: string): string | null {
  if (!/^[0-9٠-٩۰-۹]{8}$/.test(input)) return null;
  return input.replace(/[٠-٩۰-۹]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)),
  );
}

export async function createReviewPinDigest(input: string): Promise<string> {
  const pin = normalizeReviewPin(input);
  if (pin === null) throw new Error("Invalid review PIN");
  const salt = randomBytes(16);
  const hash = await derive(pin, salt, 32) as Buffer;
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function matchesReviewPin(input: string, digest: string): Promise<boolean> {
  const pin = normalizeReviewPin(input);
  const match = digestPattern.exec(digest);
  if (pin === null || !match) return false;
  const hash = await derive(pin, Buffer.from(match[1], "hex"), 32) as Buffer;
  return timingSafeEqual(hash, Buffer.from(match[2], "hex"));
}
