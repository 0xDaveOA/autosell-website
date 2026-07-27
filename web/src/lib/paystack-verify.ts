import { createHmac, timingSafeEqual } from "crypto";

export function verifyPaystackSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;

  const expected = createHmac("sha512", secret).update(rawBody).digest();

  // The received signature is hex; a malformed value must not throw.
  let received: Buffer;
  try {
    received = Buffer.from(signature, "hex");
  } catch {
    return false;
  }

  // timingSafeEqual throws on length mismatch, so guard first. Comparing
  // digests byte-by-byte in constant time avoids leaking, through response
  // timing, how much of a forged signature was correct.
  if (received.length !== expected.length) return false;

  return timingSafeEqual(expected, received);
}
