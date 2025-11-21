import { redis } from "./redis";

/**
 * Simple IP-based rate limiter using Redis INCR + EXPIRE.
 * Allows max `limit` requests per `windowSeconds`. Returns false if exceeded.
 */
export async function rateLimit(
  ip: string,
  keyPrefix: string,
  limit: number,
  windowSeconds: number
) {
  const key = `rl:${keyPrefix}:${ip}`;
  const count = await redis.incr(key);

  if (count === 1) {
    await redis.expire(key, windowSeconds);
  }

  return count <= limit;
}
