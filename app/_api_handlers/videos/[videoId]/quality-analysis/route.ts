import { NextRequest, NextResponse } from "next/server";
import { Queue } from "bullmq";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";
import { createAnalysisRepository } from "@/lib/gemini-analysis-repository.mjs";
import { categoryGuidance } from "@/lib/gemini-video-analysis.mjs";
import { DEFAULT_GEMINI_VIDEO_MODEL, findOwnedVideo, GEMINI_ANALYSIS_QUEUE, resolveOwnedVideoPath, validateAnalysisRequest } from "@/lib/gemini-analysis-contract.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ videoId: string }> };

function redisConnection() {
  return {
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT) || 6379,
    ...(process.env.REDIS_PASSWORD ? { password: process.env.REDIS_PASSWORD } : {}),
    maxRetriesPerRequest: null,
  };
}

async function authenticatedUserId() {
  const session = await getServerSession(authOptions);
  const id = (session?.user as { id?: string } | undefined)?.id;
  return typeof id === "string" && id ? id : null;
}

function formatAnalysis(record: { id: string; status: string; model: string; technicalReport: string | null; semanticReport: string | null; errorCode: string | null; createdAt: string; updatedAt: string }) {
  return {
    id: record.id,
    status: record.status,
    model: record.model,
    technicalReport: typeof record.technicalReport === "string" ? JSON.parse(record.technicalReport) : null,
    semanticReport: typeof record.semanticReport === "string" ? JSON.parse(record.semanticReport) : null,
    errorCode: record.errorCode,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await authenticatedUserId();
    if (!userId) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    const { videoId: rawId } = await context.params;
    const videoId = validateAnalysisRequest(rawId);
    const video = await findOwnedVideo(prisma, userId, videoId, { select: { id: true } });
    if (!video) return NextResponse.json({ error: "Video not found." }, { status: 404 });
    const repository = createAnalysisRepository();
    let record;
    try { record = await repository.find(videoId, userId); }
    finally { await repository.close(); }
    if (!record) return NextResponse.json({ status: "not_started" });
    return NextResponse.json(formatAnalysis(record));
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "invalid_video_id") return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
    console.error("Gemini quality analysis status read failed.");
    return NextResponse.json({ error: "Unable to read analysis status." }, { status: 500 });
  }
}

export async function POST(_request: NextRequest, context: RouteContext) {
  let queue: Queue | undefined;
  let repository: ReturnType<typeof createAnalysisRepository> | undefined;
  let activeAnalysisId: string | undefined;
  let activeUserId: string | undefined;
  try {
    const userId = await authenticatedUserId();
    if (!userId) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    activeUserId = userId;
    if (!process.env.GEMINI_API_KEY) return NextResponse.json({ error: "Gemini video analysis is not configured on the server." }, { status: 503 });

    const { videoId: rawId } = await context.params;
    const videoId = validateAnalysisRequest(rawId);
    const video = await findOwnedVideo(prisma, userId, videoId, {
      include: { channel: { select: { category: true } } },
    });
    if (!video) return NextResponse.json({ error: "Video not found." }, { status: 404 });

    const filePath = resolveOwnedVideoPath(video.videoFileUrl, `${process.cwd()}/storage`);
    const maxBytes = Number(process.env.GEMINI_MAX_VIDEO_BYTES) || 500 * 1024 * 1024;
    const { statSync } = await import("node:fs");
    const size = statSync(filePath).size;
    if (size < 50000 || size > maxBytes) return NextResponse.json({ error: "Video is empty or exceeds the Gemini analysis upload limit." }, { status: 413 });

    const category = video.channel.category;
    const subcategory = video.subCategory;
    try { categoryGuidance(category, subcategory); }
    catch { return NextResponse.json({ error: "This video's category or subcategory is not valid in the current category registry." }, { status: 422 }); }

    const model = process.env.GEMINI_VIDEO_MODEL?.trim() || DEFAULT_GEMINI_VIDEO_MODEL;
    repository = createAnalysisRepository();
    const existing = await repository.find(videoId, userId);
    if (existing && ["queued", "processing", "complete", "technical_failed"].includes(existing.status)) {
      return NextResponse.json(formatAnalysis(existing), { status: existing.status === "complete" || existing.status === "technical_failed" ? 200 : 202 });
    }

    const analysis = await repository.upsert({ videoId, userId, model });
    if (!analysis) throw new Error("Could not save the analysis job record.");
    activeAnalysisId = analysis.id;
    queue = new Queue(GEMINI_ANALYSIS_QUEUE, { connection: redisConnection() });
    await queue.add("analyze-video", { analysisId: analysis.id, videoId, userId }, {
      jobId: analysis.id,
      attempts: 1,
      removeOnComplete: true,
      removeOnFail: true,
    });
    return NextResponse.json(formatAnalysis(analysis), { status: 202 });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "invalid_video_id") return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
    if (["missing_video", "invalid_video_path"].includes(code || "")) return NextResponse.json({ error: (error as Error).message }, { status: 422 });
    if (repository && activeAnalysisId && activeUserId) await repository.update(activeAnalysisId, activeUserId, { status: "failed", errorCode: "queue_unavailable" }).catch(() => undefined);
    console.error("Gemini quality analysis could not be queued.");
    return NextResponse.json({ error: "Analysis could not be queued. Check the video and background worker configuration." }, { status: 503 });
  } finally {
    await queue?.close().catch(() => undefined);
    await repository?.close().catch(() => undefined);
  }
}
