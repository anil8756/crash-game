import crypto from "crypto";
import { CRASH_CONFIG } from "./config";

/**
 * Generates a provably-fair crash point using an HMAC-based approach.
 * This mirrors the Bustabit style formula. HOUSE_EDGE can slightly adjust
 * the final crash point.
 */
export function generateCrashPoint(
  serverSeed: string,
  clientSeed: string,
  nonce: number
): number {
  const hmac = crypto
    .createHmac("sha256", serverSeed)
    .update(`${clientSeed}:${nonce}`)
    .digest("hex");

  const h = parseInt(hmac.substring(0, 13), 16);
  const e = Math.pow(2, 52);

  let crash = Math.floor((100 * e) / (e - h)) / 100;

  crash = Math.max(1.01, crash);

  if (CRASH_CONFIG.HOUSE_EDGE > 0) {
    crash = crash * (1 - CRASH_CONFIG.HOUSE_EDGE);
  }

  return crash;
}
