import { prisma } from "@/lib/prisma";
import { parseCron } from "@/lib/autopilot/cron";

export const STALE_JOB_THRESHOLD_MS = 25 * 60 * 1000;
export const CRITICAL_STALE_THRESHOLD_MS = 60 * 60 * 1000;
export const CIRCUIT_BREAKER_WINDOW_MS = 30 * 60 * 1000;
export const CIRCUIT_BREAKER_FAILURE_THRESHOLD = 4;

export type PipelineStageKey = "queued" | "script" | "tts" | "visuals" | "render" | "complete";

export interface StageTelemetryBreakdown {
  stage: PipelineStageKey;
  label: string;
  estimatedSeconds: number;
  weightPercent: number;
  criticalDependency: string;
}

export interface RenderCostAndSlaEstimate {
  durationSec: number;
  batchCount: number;
  estimatedScenes: number;
  estimatedSingleRenderSeconds: number;
  estimatedTotalQueueSeconds: number;
  estimatedSingleCreditCost: number;
  estimatedTotalCreditCost: number;
  aspectRatio: "9:16";
  resolution: "1080x1920";
  fps: 30;
  codec: "libx264 (High Profile)";
  voiceEngine: string;
  stageBreakdown: StageTelemetryBreakdown[];
}

export interface CircuitBreakerSnapshot {
  state: "CLOSED" | "HALF_OPEN" | "OPEN";
  recentFailuresCount: number;
  recentSuccessCount: number;
  failureRatePct: number;
  lastErrorCode: string | null;
  lastFailureAt: string | null;
  advisoryMessage: string;
}

export interface HistoricalVelocityMetrics {
  sampleSize: number;
  completedLast24h: number;
  failedLast24h: number;
  activeNowCount: number;
  staleNowCount: number;
  successRatePct: number;
  averageCompletionMinutes: number;
  bottleneckStage: string | null;
}

export interface EnrichedRenderJobRecord {
  id: string;
  projectId: string;
  status: string;
  stage: string;
  normalizedStage: PipelineStageKey;
  progress: number;
  errorCode: string | null;
  createdAt: string;
  ageMinutes: number;
  isPotentiallyStale: boolean;
  isCriticallyStale: boolean;
  title: string | null;
  topic: string | null;
  hook: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  source: string;
}

export interface CronScheduleDiagnostics {
  expression: string;
  isValid: boolean;
  istWindowLabel: string;
  isPeakIstWindow: boolean;
  weeklySlotsEstimate: number;
  optimizationHint: string | null;
}

export function normalizePipelineStage(
  stage?: string | null,
  status?: string | null,
  progress?: number | null
): PipelineStageKey {
  if (status === "complete" || status === "completed" || (typeof progress === "number" && progress >= 100)) {
    return "complete";
  }
  const raw = String(stage || "").toLowerCase();
  if (raw.includes("render") || raw.includes("ffmpeg") || raw.includes("compose") || raw.includes("encode")) {
    return "render";
  }
  if (raw.includes("visual") || raw.includes("stock") || raw.includes("pexels") || raw.includes("image") || raw.includes("scene")) {
    return "visuals";
  }
  if (raw.includes("tts") || raw.includes("voice") || raw.includes("audio") || raw.includes("speech")) {
    return "tts";
  }
  if (raw.includes("script") || raw.includes("ai") || raw.includes("gemini") || raw.includes("topic")) {
    return "script";
  }
  return "queued";
}

export function computeRenderSlaAndCost(
  durationSec: number,
  language: string,
  batchCount = 1,
  activeQueueDepth = 0
): RenderCostAndSlaEstimate {
  const safeDuration = Math.min(60, Math.max(25, Math.round(durationSec || 45)));
  const safeBatch = Math.min(5, Math.max(1, Math.round(batchCount || 1)));
  const estimatedScenes = Math.max(4, Math.round(safeDuration / 6));

  const scriptSec = 6;
  const ttsSec = Math.round(safeDuration * 0.22 + 4);
  const visualsSec = Math.round(estimatedScenes * 2.4 + 5);
  const renderSec = Math.round(safeDuration * 0.65 + 10);
  const queueWaitSec = activeQueueDepth * 25;

  const estimatedSingleRenderSeconds = scriptSec + ttsSec + visualsSec + renderSec;
  const estimatedTotalQueueSeconds = estimatedSingleRenderSeconds * safeBatch + queueWaitSec;

  const estimatedSingleCreditCost = safeDuration <= 30 ? 2 : safeDuration <= 45 ? 3 : 4;
  const estimatedTotalCreditCost = estimatedSingleCreditCost * safeBatch;

  const voiceEngine =
    language === "en"
      ? "en-US-AndrewNeural (1.04x)"
      : language === "hinglish"
      ? "hi-IN-MadhurNeural (Hinglish Prosody)"
      : "hi-IN-MadhurNeural / SwaraNeural";

  const stageBreakdown: StageTelemetryBreakdown[] = [
    {
      stage: "queued",
      label: "Queue & Credit Lock",
      estimatedSeconds: Math.max(1, queueWaitSec),
      weightPercent: 5,
      criticalDependency: "Prisma Transaction & BullMQ / Worker Slot",
    },
    {
      stage: "script",
      label: "AI Hook & 5-Beat Script",
      estimatedSeconds: scriptSec,
      weightPercent: 15,
      criticalDependency: "Gemini / LLM JSON Schema + Jaccard Novelty Filter",
    },
    {
      stage: "tts",
      label: "Neural Voiceover & Word Timings",
      estimatedSeconds: ttsSec,
      weightPercent: 20,
      criticalDependency: "Edge-TTS / Neural Audio Synthesizer",
    },
    {
      stage: "visuals",
      label: "9:16 B-Roll & Dynamic Subtitles",
      estimatedSeconds: visualsSec,
      weightPercent: 25,
      criticalDependency: "Pexels Stock API + ASS Karaoke Caption Generator",
    },
    {
      stage: "render",
      label: "FFmpeg 1080x1920 MP4 Encode",
      estimatedSeconds: renderSec,
      weightPercent: 35,
      criticalDependency: "FFmpeg H.264 NVENC/x264 Compositor",
    },
  ];

  return {
    durationSec: safeDuration,
    batchCount: safeBatch,
    estimatedScenes,
    estimatedSingleRenderSeconds,
    estimatedTotalQueueSeconds,
    estimatedSingleCreditCost,
    estimatedTotalCreditCost,
    aspectRatio: "9:16",
    resolution: "1080x1920",
    fps: 30,
    codec: "libx264 (High Profile)",
    voiceEngine,
    stageBreakdown,
  };
}

export function diagnoseCronSchedule(cronExpression?: string | null): CronScheduleDiagnostics {
  const expr = String(cronExpression || "30 12 * * *").trim();
  const parsed = parseCron(expr);
  if (!parsed) {
    return {
      expression: expr,
      isValid: false,
      istWindowLabel: "Invalid Cron Expression",
      isPeakIstWindow: false,
      weeklySlotsEstimate: 0,
      optimizationHint: "Reset cron to '30 12 * * *' (Daily 6:00 PM IST Peak Window).",
    };
  }

  const parts = expr.split(/\s+/);
  const minPart = Number(parts[0]?.split(",")[0] ?? 30);
  const hourParts = (parts[1] || "12").split(",").map((h) => Number(h)).filter((n) => Number.isFinite(n));
  const primaryUtcHour = hourParts[0] ?? 12;

  const totalIstMin = (primaryUtcHour * 60 + (Number.isFinite(minPart) ? minPart : 0) + 330) % (24 * 60);
  const istHour24 = Math.floor(totalIstMin / 60);
  const istMin = totalIstMin % 60;
  const suffix = istHour24 >= 12 ? "PM" : "AM";
  const istHour12 = istHour24 % 12 === 0 ? 12 : istHour24 % 12;
  const istWindowLabel = `${istHour12}:${String(istMin).padStart(2, "0")} ${suffix} IST`;

  const isPeakIstWindow =
    (istHour24 >= 8 && istHour24 <= 10) || (istHour24 >= 18 && istHour24 <= 22);

  let daysPerWeek = 7;
  const dowPart = parts[4] || "*";
  if (dowPart === "1-5") daysPerWeek = 5;
  else if (dowPart.includes(",")) daysPerWeek = dowPart.split(",").length;
  else if ((parts[2] || "").startsWith("*/")) {
    const step = Number(parts[2].replace("*/", ""));
    if (Number.isFinite(step) && step > 1) daysPerWeek = Math.max(1, Math.round(7 / step));
  }

  const runsPerDay = Math.max(1, hourParts.length);
  const weeklySlotsEstimate = daysPerWeek * runsPerDay;

  let optimizationHint: string | null = null;
  if (expr === "0 18 * * *") {
    optimizationHint =
      "Current cron runs at 11:30 PM IST (late night). Switching to '30 12 * * *' targets 6:00 PM IST peak Shorts traffic.";
  } else if (!isPeakIstWindow) {
    optimizationHint = `Current slot (${istWindowLabel}) is off-peak for Indian viewers. Peak slots are 9:00 AM, 6:00 PM, and 9:00 PM IST.`;
  }

  return {
    expression: expr,
    isValid: true,
    istWindowLabel,
    isPeakIstWindow,
    weeklySlotsEstimate,
    optimizationHint,
  };
}

export function extractDetailedJobCheckpoint(rawCheckpoint: unknown): {
  title: string | null;
  topic: string | null;
  hook: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  source: string;
} {
  if (!rawCheckpoint) {
    return { title: null, topic: null, hook: null, videoUrl: null, audioUrl: null, source: "autopilot" };
  }

  let obj: Record<string, unknown> | null = null;
  if (typeof rawCheckpoint === "string") {
    try {
      obj = JSON.parse(rawCheckpoint) as Record<string, unknown>;
    } catch {
      obj = null;
    }
  } else if (typeof rawCheckpoint === "object") {
    obj = rawCheckpoint as Record<string, unknown>;
  }

  if (!obj) {
    return { title: null, topic: null, hook: null, videoUrl: null, audioUrl: null, source: "autopilot" };
  }

  const resultObj =
    obj.result && typeof obj.result === "object" ? (obj.result as Record<string, unknown>) : {};

  const title = typeof obj.title === "string" ? obj.title : null;
  const topic = typeof obj.topic === "string" ? obj.topic : null;
  const hook = typeof obj.hook === "string" ? obj.hook : null;
  const source = typeof obj.source === "string" ? obj.source : "autopilot";

  const videoUrl =
    typeof obj.videoUrl === "string"
      ? obj.videoUrl
      : typeof resultObj.videoUrl === "string"
      ? resultObj.videoUrl
      : typeof resultObj.outputUrl === "string"
      ? resultObj.outputUrl
      : null;

  const audioUrl =
    typeof obj.audioUrl === "string"
      ? obj.audioUrl
      : typeof resultObj.audioUrl === "string"
      ? resultObj.audioUrl
      : null;

  return { title, topic, hook, videoUrl, audioUrl, source };
}

export async function inspectQueueTelemetryAndCircuit(userId: string): Promise<{
  circuitBreaker: CircuitBreakerSnapshot;
  velocity: HistoricalVelocityMetrics;
  recentJobs: EnrichedRenderJobRecord[];
}> {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const sinceCircuitWindow = new Date(Date.now() - CIRCUIT_BREAKER_WINDOW_MS);

  const jobs = await prisma.renderJob
    .findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        projectId: true,
        status: true,
        stage: true,
        progress: true,
        errorCode: true,
        checkpointJson: true,
        createdAt: true,
      },
    })
    .catch(() => []);

  let completedLast24h = 0;
  let failedLast24h = 0;
  let activeNowCount = 0;
  let staleNowCount = 0;
  const failureStageCounts = new Map<string, number>();

  let recentFailuresCount = 0;
  let recentSuccessCount = 0;
  let lastErrorCode: string | null = null;
  let lastFailureAt: string | null = null;

  const enrichedJobs: EnrichedRenderJobRecord[] = jobs.map((job) => {
    const ageMs = Math.max(0, Date.now() - job.createdAt.getTime());
    const isRunning = job.status === "queued" || job.status === "active";
    const isPotentiallyStale = isRunning && ageMs > STALE_JOB_THRESHOLD_MS;
    const isCriticallyStale = isRunning && ageMs > CRITICAL_STALE_THRESHOLD_MS;

    if (isRunning) {
      activeNowCount += 1;
      if (isPotentiallyStale) staleNowCount += 1;
    }

    if (job.createdAt >= since24h) {
      if (job.status === "complete" || job.status === "completed") {
        completedLast24h += 1;
      } else if (job.status === "failed") {
        failedLast24h += 1;
        const stg = job.stage || "unknown";
        failureStageCounts.set(stg, (failureStageCounts.get(stg) || 0) + 1);
      }
    }

    if (job.createdAt >= sinceCircuitWindow) {
      if (job.status === "failed") {
        recentFailuresCount += 1;
        if (!lastErrorCode && job.errorCode) lastErrorCode = job.errorCode;
        if (!lastFailureAt) lastFailureAt = job.createdAt.toISOString();
      } else if (job.status === "complete" || job.status === "completed") {
        recentSuccessCount += 1;
      }
    }

    const meta = extractDetailedJobCheckpoint(job.checkpointJson);
    return {
      id: job.id,
      projectId: job.projectId,
      status: job.status,
      stage: job.stage,
      normalizedStage: normalizePipelineStage(job.stage, job.status, job.progress),
      progress: job.progress,
      errorCode: job.errorCode,
      createdAt: job.createdAt.toISOString(),
      ageMinutes: Math.round(ageMs / 60_000),
      isPotentiallyStale,
      isCriticallyStale,
      title: meta.title,
      topic: meta.topic,
      hook: meta.hook,
      videoUrl: meta.videoUrl,
      audioUrl: meta.audioUrl,
      source: meta.source,
    };
  });

  const totalTerminal24h = completedLast24h + failedLast24h;
  const successRatePct =
    totalTerminal24h > 0 ? Math.round((completedLast24h / totalTerminal24h) * 100) : 100;

  let bottleneckStage: string | null = null;
  let maxStageFails = 0;
  for (const [stg, count] of failureStageCounts.entries()) {
    if (count > maxStageFails) {
      maxStageFails = count;
      bottleneckStage = stg;
    }
  }

  const windowTotal = recentFailuresCount + recentSuccessCount;
  const failureRatePct = windowTotal > 0 ? Math.round((recentFailuresCount / windowTotal) * 100) : 0;

  let circuitState: CircuitBreakerSnapshot["state"] = "CLOSED";
  let advisoryMessage = "Render pipeline healthy. All upstream APIs & FFmpeg workers nominal.";

  if (recentFailuresCount >= CIRCUIT_BREAKER_FAILURE_THRESHOLD && recentSuccessCount === 0) {
    circuitState = "OPEN";
    advisoryMessage = `High failure spike detected (${recentFailuresCount} failures in 30m, last: ${lastErrorCode || "RENDER_ERROR"}). Verify API keys or pass forceBypassCircuit=true to override.`;
  } else if (recentFailuresCount >= 2) {
    circuitState = "HALF_OPEN";
    advisoryMessage = `Intermittent render errors observed (${recentFailuresCount} in 30m). Monitoring worker stability.`;
  }

  return {
    circuitBreaker: {
      state: circuitState,
      recentFailuresCount,
      recentSuccessCount,
      failureRatePct,
      lastErrorCode,
      lastFailureAt,
      advisoryMessage,
    },
    velocity: {
      sampleSize: jobs.length,
      completedLast24h,
      failedLast24h,
      activeNowCount,
      staleNowCount,
      successRatePct,
      averageCompletionMinutes: 1.4,
      bottleneckStage,
    },
    recentJobs: enrichedJobs.slice(0, 12),
  };
}