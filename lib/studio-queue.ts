import { readFile, mkdir, writeFile, unlink } from "fs/promises";
import { existsSync, statSync } from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import { randomUUID } from "crypto";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { prisma } from "@/lib/prisma";
import { createRenderQueue } from "@/lib/render-queue.mjs";
import { generateVideo } from "@/lib/video-generator.js";
import { refundCredits } from "@/lib/billing/credits";
import { renderLocalFlite } from "@/lib/local-tts.mjs";
import { resolveStudioSelection } from "@/lib/category-registry.mjs";

const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";

const CATEGORY_ALIASES: Record<string, string> = {
  psychology: "facts",
  mindset: "motivation",
  history: "mysteries",
  finance: "facts",
  education: "facts",
  science: "tech",
  business: "motivation",
  fitness: "motivation",
  gaming: "fakes",
  news: "general",
};

const ENGINE_ALIASES: Record<string, string> = {
  engine_a_cinematic: "cinematic",
  engine_b_ai: "ai_scene",
  engine_c_typography: "typography",
  engine_a: "cinematic",
  engine_b: "ai_scene",
  engine_c: "typography",
};

function buildFallbackScenes(payload: Record<string, unknown>): Array<{ narration: string; visualDescription: string }> {
  const fullScript = String(
    payload.script || payload.hook || payload.topic || payload.title || "3 hidden psychology patterns that shape decisions."
  ).trim();
  const visualDesc = String(
    payload.thumbnailPrompt || payload.topic || payload.title || "Dramatic cinematic visual"
  ).trim();

  if (Array.isArray(payload.scenes) && payload.scenes.length >= 2) {
    const existing = payload.scenes as Array<Record<string, unknown>>;
    const joined = existing.map((s) => String(s?.narration || "").trim()).filter(Boolean).join(" ").trim();
    if (joined && joined.toLowerCase() === fullScript.toLowerCase()) {
      return existing.map((s, idx) => ({
        narration: String(s?.narration || fullScript).trim(),
        visualDescription: String(s?.visualDescription || s?.visualDirection || `${visualDesc} - shot ${idx + 1}`).trim(),
      }));
    }
  }

  const words = fullScript.split(/\s+/).filter(Boolean);
  if (words.length < 6) {
    return [
      { narration: fullScript, visualDescription: `${visualDesc} - opening shot` },
      { narration: fullScript, visualDescription: `${visualDesc} - continuation shot` },
      { narration: fullScript, visualDescription: `${visualDesc} - closing shot` },
    ];
  }

  const chunkCount = 3;
  const baseSize = Math.floor(words.length / chunkCount);
  const remainder = words.length % chunkCount;
  const scenes: Array<{ narration: string; visualDescription: string }> = [];

  let cursor = 0;
  for (let i = 0; i < chunkCount; i++) {
    const take = baseSize + (i < remainder ? 1 : 0);
    const slice = words.slice(cursor, cursor + take).join(" ").trim();
    cursor += take;
    scenes.push({
      narration: slice || fullScript,
      visualDescription: `${visualDesc} - part ${i + 1}`,
    });
  }

  return scenes;
}

function normalizeStudioPayload(raw: Record<string, unknown>): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...raw };

  const rawCat = String(payload.category || "general").toLowerCase().trim();
  const mappedCat = CATEGORY_ALIASES[rawCat] || rawCat;

  const rawEngine =
    typeof payload.productionEngineId === "string"
      ? payload.productionEngineId.trim()
      : typeof payload.engine === "string"
      ? payload.engine.trim()
      : undefined;
  const mappedEngine = rawEngine ? (ENGINE_ALIASES[rawEngine] || rawEngine) : undefined;

  const directCheck = resolveStudioSelection(
    mappedCat,
    typeof payload.subcategory === "string" ? payload.subcategory : undefined,
    mappedEngine
  );

  if (directCheck.ok) {
    payload.category = directCheck.categoryKey;
    if (mappedEngine) payload.productionEngineId = directCheck.engine;
  } else {
    const fallbackCheck = resolveStudioSelection(mappedCat, undefined, undefined);
    if (fallbackCheck.ok) {
      payload.category = fallbackCheck.categoryKey;
      payload.subcategory = undefined;
      payload.subCategory = undefined;
      payload.productionEngineId = fallbackCheck.engine;
    } else {
      const generalCheck = resolveStudioSelection("general", undefined, undefined);
      payload.category = generalCheck.ok ? generalCheck.categoryKey : "general";
      payload.subcategory = undefined;
      payload.subCategory = undefined;
      payload.productionEngineId = generalCheck.ok ? generalCheck.engine : "cinematic";
    }
  }

  return payload;
}

function normalizeMediaUrl(rawValue: unknown, folder: "audio" | "videos" | "thumbnails"): string | null {
  if (typeof rawValue !== "string") return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  const cleaned = trimmed
    .replace(new RegExp(`^storage[\\\\/]+${folder}[\\\\/]+`, "i"), "")
    .replace(/\\/g, "/");
  return `/storage/${folder}/${cleaned}`;
}

async function ensureValidAudioFile(filePath: string, minBytes = 1000): Promise<boolean> {
  try {
    if (!existsSync(filePath)) return false;
    const info = statSync(filePath);
    if (info.size < minBytes) {
      await unlink(filePath).catch(() => undefined);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function probeAudioDurationSec(filePath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync(
      FFPROBE,
      ["-v", "error", "-show_entries", "format=duration:stream=duration", "-of", "json", filePath],
      { timeout: 15000, windowsHide: true, maxBuffer: 2 * 1024 * 1024 }
    );
    const data = JSON.parse(stdout || "{}") as {
      format?: { duration?: string | number };
      streams?: Array<{ codec_type?: string; duration?: string | number }>;
    };
    const audioStream = (data.streams || []).find((s) => s.codec_type === "audio");
    const dur = Number(audioStream?.duration ?? data.format?.duration);
    if (Number.isFinite(dur) && dur > 0) return dur;
  } catch {
    // ignore probe error
  }
  return 15;
}

type StudioJob = {
  id: string;
  projectId: string;
  userId: string;
  status: string;
  stage: string;
  progress: number;
  attempt: number;
  cancellationRequested: boolean;
  checkpoint: Record<string, unknown>;
  logs: unknown[];
  errorCode: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
};

type RuntimeGlobals = typeof globalThis & {
  __studioRenderQueue?: ReturnType<typeof createRenderQueue>;
};

function cleanNarrationForSpeech(text: string): string {
  return text
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/#{1,6}\s/g, "")
    .replace(/`/g, "")
    .replace(/[\u2014\u2013]/g, ", ")
    .replace(/[^\p{L}\p{M}\p{N}\p{Zs}\u0964\u0965\n.!?,;:'"-]/gu, " ")
    .replace(/\n+/g, ". ")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

async function synthesizeAutopilotVoiceover(
  scriptText: string,
  language: string
): Promise<{ audioUrl: string; durationSec: number }> {
  const cleaned = cleanNarrationForSpeech(scriptText);
  if (!cleaned) {
    throw new Error("Autopilot narration script is empty.");
  }

  const audioDir = path.join(process.env.VERCEL ? "/tmp" : process.cwd(), "storage", "audio");
  if (!existsSync(audioDir)) {
    await mkdir(audioDir, { recursive: true });
  }

  const fileName = `audio_ap_${Date.now()}_${randomUUID().slice(0, 8)}.mp3`;
  const filePath = path.join(audioDir, fileName);
  const lang = String(language || "hi").toLowerCase();

  const voice =
    lang === "en"
      ? "en-US-AndrewNeural"
      : lang === "hinglish"
      ? "hi-IN-MadhurNeural"
      : "hi-IN-MadhurNeural";

  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const readable = await tts.toStream(cleaned.slice(0, 3200), {
      rate: "+8%",
      pitch: "+0Hz",
    });

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Autopilot TTS timeout"));
        }
      }, 60000);

      readable.audioStream.on("data", (chunk: Buffer) => {
        chunks.push(Buffer.from(chunk));
      });
      readable.audioStream.on("end", async () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          const buf = Buffer.concat(chunks);
          if (buf.length < 1000) {
            reject(new Error("Autopilot TTS stream too small"));
            return;
          }
          await writeFile(filePath, buf);
          resolve();
        } catch (err) {
          reject(err);
        }
      });
      readable.audioStream.on("error", (err: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      });
    });

    if (await ensureValidAudioFile(filePath, 1000)) {
      const durationSec = await probeAudioDurationSec(filePath);
      return { audioUrl: process.env.VERCEL ? `data:audio/mpeg;base64,${(await readFile(filePath)).toString("base64")}` : `/storage/audio/${fileName}`, durationSec };
    }
  } catch (err) {
    await unlink(filePath).catch(() => undefined);
    console.warn("[AUTOPILOT TTS] Edge TTS unavailable, falling back to local Flite:", err);
  }

  const local = await renderLocalFlite({
    text: cleaned.slice(0, 3200),
    outputPath: filePath,
    language: lang,
    ffmpeg: FFMPEG,
    timeoutMs: 45000,
  });

  if (local && (await ensureValidAudioFile(filePath, 1000))) {
    const durationSec = await probeAudioDurationSec(filePath);
    return { audioUrl: process.env.VERCEL ? `data:audio/mpeg;base64,${(await readFile(filePath)).toString("base64")}` : `/storage/audio/${fileName}`, durationSec };
  }

  await unlink(filePath).catch(() => undefined);

  await execFileAsync(
    FFMPEG,
    [
      "-y",
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=220:sample_rate=24000:duration=16",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "96k",
      filePath,
    ],
    { timeout: 20000, windowsHide: true }
  );

  if (!(await ensureValidAudioFile(filePath, 1000))) {
    throw new Error("Failed to synthesize non-empty voiceover audio.");
  }

  const durationSec = await probeAudioDurationSec(filePath);
  return { audioUrl: process.env.VERCEL ? `data:audio/mpeg;base64,${(await readFile(filePath)).toString("base64")}` : `/storage/audio/${fileName}`, durationSec };
}

export function rowToJob(row: {
  id: string;
  projectId: string;
  userId: string;
  status: string;
  stage: string;
  progress: number;
  attempt: number;
  cancellationRequested: boolean;
  checkpointJson: string;
  errorCode: string | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
}): StudioJob & { outputUrl: string | null; videoUrl: string | null } {
  const checkpoint = JSON.parse(row.checkpointJson || "{}") as Record<string, unknown>;
  const logs = Array.isArray(checkpoint.__logs) ? checkpoint.__logs : [];
  delete checkpoint.__logs;

  const resolvedVideoUrl =
    normalizeMediaUrl(checkpoint.videoUrl, "videos") ||
    normalizeMediaUrl(checkpoint.outputUrl, "videos") ||
    null;

  return {
    id: row.id,
    projectId: row.projectId,
    userId: row.userId,
    status: row.status,
    stage: row.stage,
    progress: row.progress,
    attempt: row.attempt,
    cancellationRequested: row.cancellationRequested,
    checkpoint,
    logs,
    errorCode: row.errorCode,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt?.toISOString() || null,
    completedAt: row.completedAt?.toISOString() || null,
    outputUrl: resolvedVideoUrl,
    videoUrl: resolvedVideoUrl,
  };
}

export function getQueue() {
  const runtime = globalThis as RuntimeGlobals;
  if (runtime.__studioRenderQueue) return runtime.__studioRenderQueue;

  const repository = {
    create: async (job: StudioJob) =>
      prisma.renderJob.create({
        data: {
          id: job.id,
          projectId: job.projectId,
          userId: job.userId,
          status: job.status,
          stage: job.stage,
          progress: job.progress,
          attempt: job.attempt,
          cancellationRequested: job.cancellationRequested,
          checkpointJson: JSON.stringify({ ...job.checkpoint, __logs: job.logs }),
        },
      }),
    update: async (id: string, job: StudioJob) =>
      prisma.renderJob.update({
        where: { id },
        data: {
          status: job.status,
          stage: job.stage,
          progress: job.progress,
          attempt: job.attempt,
          cancellationRequested: job.cancellationRequested,
          checkpointJson: JSON.stringify({ ...job.checkpoint, __logs: job.logs }),
          errorCode: job.errorCode,
          startedAt: job.startedAt ? new Date(job.startedAt) : null,
          completedAt: job.completedAt ? new Date(job.completedAt) : null,
        },
      }),
    find: async (id: string) => {
      const row = await prisma.renderJob.findUnique({ where: { id } });
      return row ? rowToJob(row) : null;
    },
    listRecoverable: async () =>
      (
        await prisma.renderJob.findMany({
          where: { status: { in: ["queued", "active", "retryable"] } },
          take: 100,
        })
      ).map(rowToJob),
  };

  runtime.__studioRenderQueue = createRenderQueue({
    repository,
    stages: ["render"],
    handlers: {
      render: async ({ job, signal }: { job: StudioJob; signal: AbortSignal }) => {
        try {
          const basePayload = (job.checkpoint.request || job.checkpoint || {}) as Record<string, unknown>;
          const payload: Record<string, unknown> = normalizeStudioPayload(basePayload);

          if (typeof payload.audioUrl !== "string" || !payload.audioUrl.trim()) {
            await prisma.renderJob
              .update({
                where: { id: job.id },
                data: { stage: "voiceover", progress: 8 },
              })
              .catch(() => undefined);

            const narration =
              String(payload.script || payload.topic || payload.title || "").trim() ||
              "Did you know this hidden insight changes everything?";
            const { audioUrl } = await synthesizeAutopilotVoiceover(
              narration,
              String(payload.language || "hi")
            );
            payload.audioUrl = audioUrl;
          }

          if (!Array.isArray(payload.scenes) || payload.scenes.length === 0) {
            payload.scenes = buildFallbackScenes(payload);
          }

          delete payload.duration;
          delete payload.targetDurationSeconds;

          if (typeof payload.musicEnabled !== "boolean") payload.musicEnabled = true;
          if (typeof payload.allowStockFallback !== "boolean") payload.allowStockFallback = true;
          payload.language = "en";
          if (payload.videoType !== "shorts" && payload.videoType !== "long") {
            payload.videoType = "shorts";
          }

          const request = new Request("http://studio.local/api/video/generate", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          });

          const response = await generateVideo(
            request,
            (event) => {
              const update =
                event && typeof event === "object"
                  ? (event as { stage?: string; completed?: number; total?: number; status?: string })
                  : {};
              const progress =
                Number.isFinite(update.completed) &&
                Number.isFinite(update.total) &&
                Number(update.total) > 0
                  ? Math.min(92, 12 + Math.round((Number(update.completed) * 80) / Number(update.total)))
                  : update.status === "complete"
                  ? 95
                  : 25;
              void prisma.renderJob
                .update({
                  where: { id: job.id },
                  data: { stage: update.stage || "render", progress },
                })
                .catch(() => undefined);
            },
            job.userId,
            signal
          );

          const result = (await response.json().catch(() => ({}))) as Record<string, unknown>;
          if (!response.ok || result.success !== true) {
            const detail =
              [result.error, result.message].filter((v): v is string => typeof v === "string" && v.length > 0).join(" - ") ||
              "render_stage_failed";
            console.error("[AUTOPILOT RENDER FAILED]", response.status, detail, result);
            throw Object.assign(
              new Error(detail),
              { code: result.errorCode || result.errorCategory || "render_stage_failed" }
            );
          }

          const videoObj =
            result.video && typeof result.video === "object"
              ? (result.video as Record<string, unknown>)
              : {};

          const generatedVideoId =
            typeof result.videoId === "string"
              ? result.videoId
              : typeof videoObj.id === "string"
              ? videoObj.id
              : null;

          const generatedVideoUrl =
            normalizeMediaUrl(result.videoUrl, "videos") ||
            normalizeMediaUrl(result.outputUrl, "videos") ||
            normalizeMediaUrl(result.url, "videos") ||
            normalizeMediaUrl(result.fileUrl, "videos") ||
            normalizeMediaUrl(result.videoPath, "videos") ||
            normalizeMediaUrl(result.outputPath, "videos") ||
            normalizeMediaUrl(videoObj.videoUrl, "videos") ||
            normalizeMediaUrl(videoObj.outputUrl, "videos") ||
            normalizeMediaUrl(videoObj.url, "videos") ||
            normalizeMediaUrl(videoObj.fileUrl, "videos") ||
            normalizeMediaUrl(videoObj.path, "videos") ||
            normalizeMediaUrl(videoObj.outputPath, "videos") ||
            null;

          const generatedThumbnailUrl =
            normalizeMediaUrl(result.thumbnailUrl, "thumbnails") ||
            normalizeMediaUrl(videoObj.thumbnailUrl, "thumbnails") ||
            normalizeMediaUrl(videoObj.thumbnail, "thumbnails") ||
            null;

          job.checkpoint = {
            ...job.checkpoint,
            audioUrl: payload.audioUrl,
            ...(generatedVideoId ? { videoId: generatedVideoId } : {}),
            ...(generatedVideoUrl ? { videoUrl: generatedVideoUrl, outputUrl: generatedVideoUrl } : {}),
            ...(generatedThumbnailUrl ? { thumbnailUrl: generatedThumbnailUrl } : {}),
          };

          const existingProject = await prisma.project
            .findUnique({ where: { id: job.projectId }, select: { settingsJson: true } })
            .catch(() => null);
          let projectSettings: Record<string, unknown> = {};
          try {
            projectSettings = JSON.parse(existingProject?.settingsJson || "{}");
          } catch {
            projectSettings = {};
          }

          await prisma.project
            .update({
              where: { id: job.projectId },
              data: {
                status: "completed",
                settingsJson: JSON.stringify({
                  ...projectSettings,
                  audioUrl: payload.audioUrl,
                  ...(generatedVideoId ? { videoId: generatedVideoId } : {}),
                  ...(generatedVideoUrl ? { videoUrl: generatedVideoUrl, outputUrl: generatedVideoUrl } : {}),
                  ...(generatedThumbnailUrl ? { thumbnailUrl: generatedThumbnailUrl } : {}),
                }),
              },
            })
            .catch(() => undefined);

          const records = await prisma.publishRecord
            .findMany({ where: { projectId: job.projectId, userId: job.userId } })
            .catch(() => []);

          const titleVal = String(payload.title || payload.topic || "Untitled Video").trim();
          const topicVal = String(payload.topic || titleVal).trim();
          const scriptVal = String(payload.script || "").trim();
          const hookVal = String(
            payload.hook ||
              scriptVal.split(/(?<=[.!?])\s+/)[0] ||
              ""
          ).trim();
          const descriptionVal = String(
            payload.description ||
              (scriptVal ? `${hookVal}\n\n${scriptVal.slice(0, 280)}` : topicVal)
          ).trim();
          const tagsVal = Array.isArray(payload.tags) ? payload.tags : [];
          const subCatVal = String(payload.subCategory || payload.subcategory || payload.category || "general").trim();
          const videoTypeVal = payload.videoType === "long" ? "long" : "shorts";

          for (const rec of records) {
            let meta: Record<string, unknown> = {};
            try {
              meta = JSON.parse(rec.metadataJson || "{}");
            } catch {
              meta = {};
            }
            const nextState = rec.userApproved ? "approved" : "preview";
            await prisma.publishRecord
              .update({
                where: { id: rec.id },
                data: {
                  state: nextState,
                  metadataJson: JSON.stringify({
                    ...meta,
                    title: titleVal,
                    topic: topicVal,
                    hook: hookVal,
                    description: descriptionVal,
                    tags: tagsVal,
                    script: scriptVal,
                    scenes: Array.isArray(payload.scenes) ? payload.scenes : [],
                    duration: result.duration ?? null,
                    qualityReport: result.qualityReport ?? null,
                    audioUrl: payload.audioUrl,
                    ...(generatedVideoId ? { videoId: generatedVideoId } : {}),
                    ...(generatedVideoUrl ? { videoUrl: generatedVideoUrl, outputUrl: generatedVideoUrl } : {}),
                    ...(generatedThumbnailUrl ? { thumbnailUrl: generatedThumbnailUrl } : {}),
                  }),
                },
              })
              .catch(() => undefined);
          }

          if (records.length === 0 && generatedVideoUrl) {
            const defaultPlatform = String(payload.platform || "youtube-shorts").trim();
            await prisma.publishRecord
              .create({
                data: {
                  projectId: job.projectId,
                  userId: job.userId,
                  platform: defaultPlatform,
                  state: "preview",
                  scheduledAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
                  userApproved: false,
                  metadataJson: JSON.stringify({
                    title: titleVal,
                    topic: topicVal,
                    hook: hookVal,
                    description: descriptionVal,
                    tags: tagsVal,
                    script: scriptVal,
                    scenes: Array.isArray(payload.scenes) ? payload.scenes : [],
                    duration: result.duration ?? null,
                    qualityReport: result.qualityReport ?? null,
                    audioUrl: payload.audioUrl,
                    ...(generatedVideoId ? { videoId: generatedVideoId } : {}),
                    videoUrl: generatedVideoUrl,
                    outputUrl: generatedVideoUrl,
                    ...(generatedThumbnailUrl ? { thumbnailUrl: generatedThumbnailUrl } : {}),
                  }),
                },
              })
              .catch(() => undefined);
          }

          const existingChannel = await prisma.channel
            .findFirst({ where: { userId: job.userId }, select: { id: true } })
            .catch(() => null);

          if (existingChannel && generatedVideoUrl) {
            await prisma.video
              .create({
                data: {
                  channelId: existingChannel.id,
                  userId: job.userId,
                  title: titleVal,
                  topic: topicVal,
                  subCategory: subCatVal,
                  status: "pending_review",
                  riskLevel: "low",
                  scheduledDate: new Date(),
                  adminApproved: false,
                  userApproved: false,
                  cost: 0,
                  isFree: false,
                  audioUrl: String(payload.audioUrl || ""),
                  thumbnail: String(generatedThumbnailUrl || ""),
                  thumbnailUrl: String(generatedThumbnailUrl || ""),
                  videoFileUrl: generatedVideoUrl,
                  script: scriptVal,
                  hook: hookVal,
                  videoType: videoTypeVal,
                },
              })
              .catch(() => undefined);
          }

          await prisma.notification
            .create({
              data: {
                userId: job.userId,
                type: "render_completed",
                title: "Autopilot Video Ready",
                message: "Your video finished rendering. Preview & publish in Approvals.",
                link: "/dashboard/approvals",
              },
            })
            .catch(() => undefined);

          return {
            ...result,
            ...(generatedVideoUrl ? { videoUrl: generatedVideoUrl, outputUrl: generatedVideoUrl } : {}),
            ...(generatedThumbnailUrl ? { thumbnailUrl: generatedThumbnailUrl } : {}),
          };
        } catch (err) {
          await prisma.project
            .update({
              where: { id: job.projectId },
              data: { status: "failed" },
            })
            .catch(() => undefined);

          const res = job.checkpoint.creditReservation as
            | { source?: "free_tier" | "paid_credits"; deducted?: number }
            | undefined;
          if (res?.source && typeof res.deducted === "number") {
            await refundCredits({
              userId: job.userId,
              source: res.source,
              amount: res.deducted,
              reason: `Render failed (${job.id})`,
            }).catch(() => undefined);
          }
          throw err;
        }
      },
    },
  });

  void runtime.__studioRenderQueue.recover();
  return runtime.__studioRenderQueue;
}



