import path from "node:path";
import { Worker } from "bullmq";
import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { analyzeRenderedVideo, inspectVideoTechnically } from "../lib/gemini-video-analysis.mjs";
import { buildHybridQualityResult, findOwnedVideo, GEMINI_ANALYSIS_QUEUE, resolveOwnedVideoPath } from "../lib/gemini-analysis-contract.mjs";
import { createAnalysisRepository } from "../lib/gemini-analysis-repository.mjs";

// Match Next.js runtime configuration for local worker startup, including
// .env.local, while preserving environment variables injected by deployment.
loadEnvConfig(process.cwd());

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required by the Gemini analysis worker.");
if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is required by the Gemini analysis worker.");

const fileMatch = /^file:(.*?)(\?.*)?$/.exec(process.env.DATABASE_URL);
const databaseUrl = fileMatch
  ? `file:${(path.isAbsolute(fileMatch[1]) ? fileMatch[1] : path.resolve(process.cwd(), "prisma", fileMatch[1])).replace(/\\/g, "/")}${fileMatch[2] || ""}`
  : process.env.DATABASE_URL;
const prisma = new PrismaClient({ adapter: new PrismaLibSQL({ url: databaseUrl, authToken: process.env.TURSO_AUTH_TOKEN }), log: ["error"] });
const analyses = createAnalysisRepository();
const connection = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: Number(process.env.REDIS_PORT) || 6379,
  ...(process.env.REDIS_PASSWORD ? { password: process.env.REDIS_PASSWORD } : {}),
  maxRetriesPerRequest: null,
};

const worker = new Worker(GEMINI_ANALYSIS_QUEUE, async (job) => {
  const { analysisId, videoId, userId } = job.data;
  const record = await analyses.find(videoId, userId);
  const video = await findOwnedVideo(prisma, userId, videoId, { include: { channel: true } });
  if (!record || record.id !== analysisId || !video || record.userId !== userId || video.userId !== userId) throw new Error("Owned analysis video no longer exists.");
  if (!await analyses.claim(analysisId, userId)) return { status: "already_claimed" };
  try {
    const filePath = resolveOwnedVideoPath(video.videoFileUrl, path.resolve(process.cwd(), "storage"));
    const technical = await inspectVideoTechnically({ filePath, videoId, videoType: video.videoType, storageRoot: path.resolve(process.cwd(), "storage") });
    await analyses.update(analysisId, userId, { technicalReport: JSON.stringify(technical) });
    if (!technical.ready) {
      const hybrid = buildHybridQualityResult(technical, null);
      await analyses.update(analysisId, userId, { status: "technical_failed", semanticReport: null, errorCode: "technical_validation_failed" });
      return hybrid;
    }

    const captionsPath = path.join(process.cwd(), "storage", "subtitles", `${videoId}.ass`);
    let captions = "";
    try {
      const fs = await import("node:fs/promises");
      const text = await fs.readFile(captionsPath, "utf8");
      captions = text.split(/\r?\n/).filter((line) => line.startsWith("Dialogue:")).map((line) => line.split(",").slice(9).join(",").replace(/\{[^}]*\}/g, "").replace(/\\N/g, " ")).join("\n").slice(0, 16000);
    } catch { /* No sidecar means Gemini evaluates rendered, visible captions directly. */ }

    const semantic = await analyzeRenderedVideo({ filePath, category: video.channel.category, subcategory: video.subCategory, script: video.script, captions });
    const hybrid = buildHybridQualityResult(technical, semantic.analysis);
    await analyses.update(analysisId, userId, { status: "complete", model: semantic.model, technicalReport: JSON.stringify(technical), semanticReport: JSON.stringify(semantic.analysis), errorCode: null });
    return hybrid;
  } catch (error) {
    const code = typeof error?.code === "string" && /^[a-z0-9_]{1,60}$/i.test(error.code) ? error.code : "analysis_failed";
    await analyses.update(analysisId, userId, { status: "failed", errorCode: code });
    throw new Error(code);
  }
}, { connection, concurrency: 1, limiter: { max: 2, duration: 60_000 } });

worker.on("failed", (_job, error) => {
  console.error("Gemini analysis job failed.", { code: error?.message || "analysis_failed" });
});

async function shutdown() {
  await worker.close();
  await analyses.close();
  await prisma.$disconnect();
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

console.info("Gemini video analysis worker started.");
