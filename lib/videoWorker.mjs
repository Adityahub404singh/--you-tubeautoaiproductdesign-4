import { Worker } from "bullmq";

// Legacy worker factory: Redis is opt-in, and a processor must be supplied by the caller.
export function createVideoWorker(processor) {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;
  if (typeof processor !== "function") throw new Error("A configured video render processor is required.");
  return new Worker("video-processing", processor, { connection: { url: redisUrl } });
}

export const videoWorker = null;
