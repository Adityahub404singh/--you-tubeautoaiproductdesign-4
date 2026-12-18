import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { publishDueRecords } from "@/lib/youtube-publish";
import { getQueue, rowToJob } from "@/lib/studio-queue";
import {
  BUILD_LEAD_MINUTES,
  MAX_BUILD_ATTEMPTS,
  OVERDUE_GRACE_MS,
  RETRY_COOLDOWN_MS,
  friendlyRenderError,
  metaNumber,
  metaString,
  parseScheduleMeta,
  resolveBuildAt,
  toValidDate,
  type ScheduleMeta,
} from "@/lib/studio-schedule-utils";

const MAX_BUILDS_PER_TICK = 3;
const SYNCABLE_STATES = new Set(["scheduled", "preview", "draft", "approved"]);

export interface PreFlightIssue {
  code: string;
  severity: "error" | "warning";
  message: string;
}

export interface PreFlightReport {
  ok: boolean;
  issues: PreFlightIssue[];
}

export function validateStudioPreFlight(params: {
  topic: string;
  script: string;
  platform: string;
  aspectRatio: string;
  durationSec: number;
  scenesCount: number;
}): PreFlightReport {
  const issues: PreFlightIssue[] = [];

  if (!params.topic || params.topic.trim().length < 4) {
    issues.push({
      code: "TOPIC_TOO_SHORT",
      severity: "error",
      message: "Please enter a video topic (at least 4 characters).",
    });
  }

  const words = (params.script || "").trim().split(/\s+/).filter(Boolean);
  if (words.length < 8) {
    issues.push({
      code: "SCRIPT_TOO_SHORT",
      severity: "error",
      message: "The script is missing or too short. Open the project, click Generate Plan, and save.",
    });
  }

  if (params.platform === "youtube-shorts" && params.durationSec > 180) {
    issues.push({
      code: "SHORTS_DURATION_EXCEEDED",
      severity: "error",
      message: "YouTube Shorts cannot exceed 180 seconds. Switch channel to YouTube Widescreen.",
    });
  }

  if (params.platform === "instagram-reels" && params.durationSec > 90) {
    issues.push({
      code: "REELS_DURATION_EXCEEDED",
      severity: "error",
      message: "Instagram Reels supports up to 90 seconds.",
    });
  }

  if (params.scenesCount === 0) {
    issues.push({
      code: "NO_SCENES",
      severity: "warning",
      message: "No scenes saved. Scenes will be auto-created from the script.",
    });
  }

  return {
    ok: !issues.some((i) => i.severity === "error"),
    issues,
  };
}

export function buildIdempotencyKey(parts: string[]): string {
  return createHash("sha256").update(parts.join("::")).digest("hex").slice(0, 24);
}

export function computeDualScheduleTimestamps(publishAtIso: string, leadMinutes = BUILD_LEAD_MINUTES) {
  const publishDate = new Date(publishAtIso);
  if (Number.isNaN(publishDate.getTime())) {
    throw new Error("Please select a valid publish date and time.");
  }
  const now = Date.now();
  if (publishDate.getTime() < now + 2 * 60 * 1000) {
    throw new Error("That time has already passed. Please pick a time at least 2 minutes from now.");
  }
  const buildTimeMs = Math.max(now, publishDate.getTime() - leadMinutes * 60 * 1000);
  return {
    buildAt: new Date(buildTimeMs).toISOString(),
    publishAt: publishDate.toISOString(),
    leadMinutes,
  };
}

export function extractJobOutputUrl(
  job: { checkpoint?: unknown; outputUrl?: unknown; videoUrl?: unknown } | null | undefined
): string | null {
  if (!job) return null;
  const cp = ((job.checkpoint as Record<string, unknown> | null | undefined) || {}) as Record<
    string,
    unknown
  >;
  const result = ((cp.result as Record<string, unknown> | null | undefined) || {}) as Record<
    string,
    unknown
  >;
  const videoObj = ((result.video as Record<string, unknown> | null | undefined) || {}) as Record<
    string,
    unknown
  >;

  const raw = [
    result.videoUrl,
    result.outputUrl,
    result.url,
    result.fileUrl,
    videoObj.videoUrl,
    videoObj.outputUrl,
    videoObj.url,
    cp.videoUrl,
    cp.outputUrl,
    cp.url,
    cp.fileUrl,
    job.outputUrl,
    job.videoUrl,
  ].find((v): v is string => typeof v === "string" && v.trim().length > 0);

  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  const cleaned = trimmed.replace(/^storage[\\/]+videos[\\/]+/i, "").replace(/\\/g, "/");
  return `/storage/videos/${cleaned}`;
}

async function loadJob(jobId: string, userId: string) {
  const queue = getQueue();
  let job = await queue.get(jobId);
  if (!job) {
    const row = await prisma.renderJob.findFirst({ where: { id: jobId, userId } });
    if (row) job = rowToJob(row);
  }
  return job;
}

export async function syncCompletedRenderToPublishRecord(params: {
  projectId: string;
  userId: string;
  videoUrl: string;
  platform?: string;
}) {
  const { projectId, userId, videoUrl, platform } = params;
  if (!projectId || !videoUrl) return;

  const project = await prisma.project.findFirst({ where: { id: projectId, userId } });
  if (!project) return;

  if (project.status !== "completed") {
    await prisma.project.update({ where: { id: projectId }, data: { status: "completed" } });
  }

  const existingRecords = await prisma.publishRecord.findMany({ where: { projectId, userId } });

  if (existingRecords.length === 0) {
    await prisma.publishRecord.create({
      data: {
        projectId,
        userId,
        platform: platform || "youtube-shorts",
        state: "preview",
        userApproved: false,
        metadataJson: JSON.stringify({
          videoUrl,
          topic: project.topic,
          renderedAt: new Date().toISOString(),
        }),
      },
    });
    return;
  }

  for (const rec of existingRecords) {
    if (!SYNCABLE_STATES.has(String(rec.state))) continue;

    const meta = parseScheduleMeta(rec.metadataJson);
    const nextState = rec.userApproved ? "approved" : "preview";
    if (String(rec.state) === nextState && metaString(meta, "videoUrl") === videoUrl) continue;

    await prisma.publishRecord.update({
      where: { id: rec.id },
      data: {
        state: nextState,
        metadataJson: JSON.stringify({
          ...meta,
          videoUrl,
          renderedAt: new Date().toISOString(),
          lastError: undefined,
          lastErrorCode: undefined,
          buildBlocked: undefined,
        }),
      },
    });
  }
}

export async function recordRenderFailure(params: {
  projectId: string;
  userId: string;
  jobId: string;
  code?: string | null;
  status: string;
}) {
  const { projectId, userId, jobId, code, status } = params;
  const message = friendlyRenderError(code);

  const records = await prisma.publishRecord.findMany({
    where: { projectId, userId, state: "scheduled" },
  });

  for (const rec of records) {
    const meta = parseScheduleMeta(rec.metadataJson);
    if (metaString(meta, "renderJobId") !== jobId) continue;
    if (metaString(meta, "lastError") === message && metaString(meta, "jobStatus") === status) continue;
    await prisma.publishRecord.update({
      where: { id: rec.id },
      data: {
        metadataJson: JSON.stringify({
          ...meta,
          lastError: message,
          lastErrorCode: code || undefined,
          jobStatus: status,
          buildBlocked: undefined,
        }),
      },
    });
  }

  if (records.length > 0) {
    await prisma.project
      .updateMany({ where: { id: projectId, userId, status: "queued" }, data: { status: "draft" } })
      .catch(() => undefined);
  }
}

export interface ProcessSchedulesOptions {
  userId?: string;
  publishRecordIds?: string[];
  forceImmediate?: boolean;
}

export interface ProcessSchedulesResult {
  checked: number;
  triggeredCount: number;
  reconciledCount: number;
  triggered: Array<{ publishRecordId: string; projectId: string; jobId: string; topic: string }>;
  skipped: Array<{ publishRecordId: string; reason: string; detail: string }>;
  publishedCount?: number;
  publishFailures?: Array<{ publishRecordId: string; error: string; retryable: boolean }>;
}

async function processDueStudioSchedulesCore(
  options: ProcessSchedulesOptions = {}
): Promise<ProcessSchedulesResult> {
  const { userId, forceImmediate = false } = options;
  const explicitIds = (options.publishRecordIds || []).filter(Boolean).slice(0, 10);
  const manual = forceImmediate || explicitIds.length > 0;
  const now = new Date();
  const buildCap = explicitIds.length > 0 ? explicitIds.length : MAX_BUILDS_PER_TICK;

  const loadRecords = () =>
    prisma.publishRecord.findMany({
      where: {
        state: "scheduled",
        ...(userId ? { userId } : {}),
        ...(explicitIds.length ? { id: { in: explicitIds } } : {}),
      },
      include: { project: true },
      orderBy: { scheduledAt: "asc" },
      take: 200,
    });

  const firstPass = await loadRecords();
  const activeJobByProject = new Map<string, string>();
  const jobCache = new Map<string, Awaited<ReturnType<typeof loadJob>> | null>();
  const syncedProjects = new Set<string>();
  let reconciledCount = 0;

  for (const record of firstPass) {
    const meta = parseScheduleMeta(record.metadataJson);
    const jobId = metaString(meta, "renderJobId");
    if (!jobId || syncedProjects.has(record.projectId)) continue;

    if (!jobCache.has(jobId)) {
      jobCache.set(jobId, await loadJob(jobId, record.userId).catch(() => null));
    }
    const job = jobCache.get(jobId);
    if (!job) continue;

    const status = String(job.status);
    if (status === "completed" || status === "complete") {
      const url = extractJobOutputUrl(job);
      if (url) {
        await syncCompletedRenderToPublishRecord({
          projectId: record.projectId,
          userId: record.userId,
          videoUrl: url,
          platform: record.platform,
        });
        syncedProjects.add(record.projectId);
        reconciledCount++;
      }
    } else if (status === "queued" || status === "active") {
      activeJobByProject.set(record.projectId, jobId);
    } else if (status === "failed" || status === "retryable") {
      await recordRenderFailure({
        projectId: record.projectId,
        userId: record.userId,
        jobId,
        code: job.errorCode ? String(job.errorCode) : null,
        status,
      });
    }
  }

  const records = await loadRecords();
  const triggered: ProcessSchedulesResult["triggered"] = [];
  const skipped: ProcessSchedulesResult["skipped"] = [];
  const jobByProject = new Map<string, string>();
  let started = 0;

  const writeMeta = (id: string, meta: ScheduleMeta) =>
    prisma.publishRecord.update({ where: { id }, data: { metadataJson: JSON.stringify(meta) } });

  for (const record of records) {
    if (syncedProjects.has(record.projectId)) continue;

    const meta = parseScheduleMeta(record.metadataJson);
    const publishAt = toValidDate(record.scheduledAt);
    const buildAt = resolveBuildAt(meta, record.scheduledAt);
    const topic = record.project.topic;
    const skip = (reason: string, detail: string) =>
      skipped.push({ publishRecordId: record.id, reason, detail });

    const sharedJobId = jobByProject.get(record.projectId) || activeJobByProject.get(record.projectId);
    if (sharedJobId) {
      if (metaString(meta, "renderJobId") !== sharedJobId) {
        await writeMeta(record.id, {
          ...meta,
          renderJobId: sharedJobId,
          lastError: undefined,
          lastErrorCode: undefined,
          buildBlocked: undefined,
        });
      }
      continue;
    }

    if (!manual) {
      if (!buildAt || !publishAt) {
        skip("no-time", "No publish time is saved for this item.");
        continue;
      }
      if (buildAt.getTime() > now.getTime()) continue;
      if (now.getTime() - publishAt.getTime() > OVERDUE_GRACE_MS) {
        skip(
          "overdue",
          "Publish time passed more than 6 hours ago. Build it manually if you still want it."
        );
        continue;
      }
      const attempts = metaNumber(meta, "buildAttempts", 0);
      if (attempts >= MAX_BUILD_ATTEMPTS) {
        skip("max-attempts", "Automatic retries are used up. Click Retry now.");
        continue;
      }
      const lastTriggered = toValidDate(metaString(meta, "buildTriggeredAt") || null);
      if (
        metaString(meta, "renderJobId") &&
        lastTriggered &&
        now.getTime() - lastTriggered.getTime() < RETRY_COOLDOWN_MS
      ) {
        continue;
      }
    }

    const existingVideoUrl = metaString(meta, "videoUrl");
    if (existingVideoUrl) {
      await syncCompletedRenderToPublishRecord({
        projectId: record.projectId,
        userId: record.userId,
        videoUrl: existingVideoUrl,
        platform: record.platform,
      });
      syncedProjects.add(record.projectId);
      reconciledCount++;
      continue;
    }

    if (started >= buildCap) {
      skip("queue-limit", "Too many builds at once. This one will start in the next round.");
      continue;
    }

    const settings = parseScheduleMeta(record.project.settingsJson);
    const script = metaString(settings, "script");
    const scenes = Array.isArray(settings.scenes) ? settings.scenes : [];
    const report = validateStudioPreFlight({
      topic,
      script,
      platform: record.platform,
      aspectRatio: metaString(settings, "aspectRatio", "9:16"),
      durationSec: record.project.targetDurationSec || 45,
      scenesCount: scenes.length,
    });
    if (!report.ok) {
      const message = report.issues
        .filter((i) => i.severity === "error")
        .map((i) => i.message)
        .join(" ");
      if (metaString(meta, "lastError") !== message) {
        await writeMeta(record.id, { ...meta, lastError: message, buildBlocked: true });
      }
      skip("blocked", message);
      continue;
    }

    const attempts = metaNumber(meta, "buildAttempts", 0);
    const claimedMeta: ScheduleMeta = {
      ...meta,
      buildAttempts: manual ? 1 : attempts + 1,
      buildClaimedAt: now.toISOString(),
      lastError: undefined,
      lastErrorCode: undefined,
      buildBlocked: undefined,
      jobStatus: undefined,
    };
    const claim = await prisma.publishRecord.updateMany({
      where: { id: record.id, state: "scheduled", metadataJson: record.metadataJson },
      data: { metadataJson: JSON.stringify(claimedMeta) },
    });
    if (claim.count === 0) {
      skip("busy", "Another process is already handling this item.");
      continue;
    }

    try {
      const job = await getQueue().submit({
        projectId: record.projectId,
        userId: record.userId,
        request: {
          topic,
          script,
          scenes,
          category: record.project.categoryId,
          subcategory: record.project.subcategoryId,
          language: record.project.language || "en",
          voiceId: metaString(settings, "voiceId"),
          voiceStyle: metaString(settings, "voiceStyle", "natural"),
          aspectRatio: metaString(settings, "aspectRatio", "9:16"),
          captionStyle: metaString(settings, "captionStyle", "minimal"),
          musicCategory: metaString(settings, "musicCategory", "ambient"),
          platform: record.platform,
          targetDurationSec: record.project.targetDurationSec,
          quality: "1080p",
          videoBitrate: "5000k",
          audioBitrate: "192k",
          scheduledPublishRecordId: record.id,
        },
      });

      await writeMeta(record.id, {
        ...claimedMeta,
        renderJobId: job.id,
        buildTriggeredAt: now.toISOString(),
      });
      await prisma.project.update({ where: { id: record.projectId }, data: { status: "queued" } });

      jobByProject.set(record.projectId, job.id);
      started++;
      triggered.push({
        publishRecordId: record.id,
        projectId: record.projectId,
        jobId: job.id,
        topic,
      });
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? `Could not start the build: ${error.message}`
          : "Could not start the build. Please retry.";
      await writeMeta(record.id, { ...claimedMeta, lastError: message }).catch(() => undefined);
      skip("submit-failed", message);
    }
  }

  return {
    checked: records.length,
    triggeredCount: triggered.length,
    reconciledCount,
    triggered,
    skipped,
  };
}

/**
 * Public entry used by the studio cron and the manual "run due" actions.
 * 1) build / reconcile renders (core), 2) publish approved + due records to YouTube.
 */
export async function processDueStudioSchedules(
  options: ProcessSchedulesOptions = {}
): Promise<ProcessSchedulesResult> {
  const result = await processDueStudioSchedulesCore(options);

  let publishedCount = 0;
  let publishFailures: NonNullable<ProcessSchedulesResult["publishFailures"]> = [];
  try {
    const pub = await publishDueRecords({ userId: options.userId, deadlineMs: Date.now() + 20_000 });
    publishedCount = pub.published.length;
    publishFailures = pub.failed;
  } catch (error) {
    console.error("[STUDIO CRON] publishDueRecords failed", error);
  }

  return { ...result, publishedCount, publishFailures };
}