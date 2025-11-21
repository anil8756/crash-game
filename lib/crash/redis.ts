import Redis from "ioredis";

// Redis Stack (redis/redis-stack-server) includes RedisJSON
export const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  commandTimeout: 10000,
});
