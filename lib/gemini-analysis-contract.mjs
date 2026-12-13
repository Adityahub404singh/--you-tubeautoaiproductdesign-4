import path from "node:path";
import { existsSync, statSync } from "node:fs";

export const GEMINI_ANALYSIS_QUEUE = "gemini-video-analysis";
export const DEFAULT_GEMINI_VIDEO_MODEL = "gemini-3.8-flash";
export const DEFAULT_GEMINI_MAX_VIDEO_BYTES = 500 * 1024 * 1024;

export function resolveOwnedVideoPath(videoFileUrl, storageRoot) {
  if (typeof videoFileUrl !== "string" || !videoFileUrl.trim()) throw Object.assign(new Error("Video has no stored media URL."), { code: "missing_video" });
  let pathname;
  try { pathname = new URL(videoFileUrl, "http://local.invalid").pathname; }
  catch { throw Object.assign(new Error("Video media reference is invalid."), { code: "invalid_video_path" }); }
  const match = /^\/storage\/videos\/([a-zA-Z0-9][a-zA-Z0-9._-]{0,180}\.mp4)$/.exec(pathname);
  if (!match) throw Object.assign(new Error("Video media reference is outside managed video storage."), { code: "invalid_video_path" });
  const root = path.resolve(storageRoot, "videos");
  const filePath = path.resolve(root, match[1]);
  if (!filePath.startsWith(root + path.sep) || !existsSync(filePath) || !statSync(filePath).isFile()) {
    throw Object.assign(new Error("Stored video file does not exist."), { code: "missing_video" });
  }
  return filePath;
}

export function validateAnalysisRequest(videoId) {
  if (typeof videoId !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(videoId)) {
    throw Object.assign(new Error("A valid video ID is required."), { code: "invalid_video_id" });
  }
  return videoId;
}

export async function findOwnedVideo(prisma, userId, videoId, query = {}) {
  validateAnalysisRequest(videoId);
  if (typeof userId !== "string" || !userId) return null;
  return prisma.video.findFirst({ where: { id: videoId, userId }, ...query });
}

export function buildHybridQualityResult(technicalReport, semanticReport) {
  const technicalReady = technicalReport?.ready === true;
  return {
    readyForReview: technicalReady,
    status: technicalReady ? "ready_for_review" : "technical_failed",
    technical: technicalReport,
    semantic: semanticReport || null,
    notes: [
      "Gemini findings are subjective content feedback, not factual verification or an objective quality score.",
      "Scene regeneration recommendations require explicit creator approval.",
    ],
  };
}
