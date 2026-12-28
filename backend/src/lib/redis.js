import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config();

// Upstash requires TLS (rediss://) and maxRetriesPerRequest: null for BullMQ/adapters
export const redis = new Redis(process.env.UPSTASH_REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

redis.on("connect", () => {
  console.log("Connected to Upstash Redis");
});

redis.on("error", (err) => {
  console.error("Upstash Redis error:", err);
});
