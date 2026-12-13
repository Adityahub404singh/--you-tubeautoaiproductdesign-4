import { prisma } from "@/lib/prisma";
import { resolveStudioSelection } from "@/lib/category-registry.mjs";
import {
  CircuitBreakerSnapshot,
  CronScheduleDiagnostics,
  EnrichedRenderJobRecord,
  HistoricalVelocityMetrics,
  STALE_JOB_THRESHOLD_MS,
  diagnoseCronSchedule,
  inspectQueueTelemetryAndCircuit,
} from "@/lib/autopilot/run-telemetry-engine";

export const ALLOWED_LANGUAGES = ["hi", "hinglish", "en"] as const;
export type SupportedLanguage = (typeof ALLOWED_LANGUAGES)[number];

export const TRIGGER_COOLDOWN_MS = 8_000;
export const DEFAULT_DURATION_SEC = 45;
export const MIN_DURATION_SEC = 25;
export const MAX_DURATION_SEC = 60;
export const MAX_BATCH_COUNT = 5;

export interface ValidatedRunPayload {
  manualRun: boolean;
  allowConcurrent: boolean;
  autoRecoverStale: boolean;
  forceBypassCircuit: boolean;
  overrideCategory?: string;
  overrideSubCategory?: string;
  overrideLanguage?: SupportedLanguage;
  durationSec: number;
  batchCount: number;
  dryRunCheckOnly: boolean;
  customTopicHint?: string;
}

export interface FullReadinessSnapshot {
  isAuthenticated: boolean;
  readinessScore: number;
  hasConnectedPlatform: boolean;
  connectedPlatforms: Array<{ provider: string; accountName: string }>;
  hasCriticalIncident: boolean;
  criticalIncidentDetails: string | null;
  hasActiveJob: boolean;
  activeJob: EnrichedRenderJobRecord | null;
  staleJobsCount: number;
  autopilotEnabled: boolean;
  autoApproveEnabled: boolean;
  configuredCategory: string;
  configuredSubCategory: string;
  configuredLanguage: string;
  cronDiagnostics: CronScheduleDiagnostics;
  creditBalance: number | null;
  hasEnoughCreditsForBatch: boolean;
  circuitBreaker: CircuitBreakerSnapshot;
  velocity: HistoricalVelocityMetrics;
  recentJobs: EnrichedRenderJobRecord[];
  canRunNow: boolean;
  blockingReasons: string[];
  warnings: string[];
  recommendations: string[];
}

export function sanitizeSlug(value: unknown, maxLen = 64): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, maxLen);
  return normalized.length > 0 ? normalized : undefined;
}

export function sanitizeLanguage(value: unknown): SupportedLanguage | undefined {
  if (typeof value !== "string") return undefined;
  const norm = value.trim().toLowerCase();
  if (norm === "hi" || norm === "hindi" || norm === "hi-in") return "hi";
  if (norm === "hinglish" || norm === "hi-en") return "hinglish";
  if (norm === "en" || norm === "english" || norm.startsWith("en-")) return "en";
  return undefined;
}

export function sanitizeDuration(value: unknown): number {
  if (value === undefined || value === null || value === "") return DEFAULT_DURATION_SEC;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_DURATION_SEC;
  return Math.min(MAX_DURATION_SEC, Math.max(MIN_DURATION_SEC, Math.round(parsed)));
}

export function sanitizeBatchCount(value: unknown): number {
  if (value === undefined || value === null || value === "") return 1;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 1;
  return Math.min(MAX_BATCH_COUNT, Math.max(1, Math.round(parsed)));
}

export function validateRunPayload(
  raw: unknown
): { ok: true; data: ValidatedRunPayload } | { ok: false; error: string } {
  if (raw === null || raw === undefined) {
    return {
      ok: true,
      data: {
        manualRun: true,
        allowConcurrent: false,
        autoRecoverStale: false,
        forceBypassCircuit: false,
        durationSec: DEFAULT_DURATION_SEC,
        batchCount: 1,
        dryRunCheckOnly: false,
      },
    };
  }

  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Request payload must be a valid JSON object." };
  }

  const body = raw as Record<string, unknown>;

  if (body.overrideLanguage !== undefined && body.overrideLanguage !== null && body.overrideLanguage !== "") {
    const lang = sanitizeLanguage(body.overrideLanguage);
    if (!lang) {
      return {
        ok: false,
        error: `Unsupported overrideLanguage "${String(body.overrideLanguage)}". Allowed: hi, hinglish, en.`,
      };
    }
  }

  if (body.durationSec !== undefined && body.durationSec !== null && body.durationSec !== "") {
    const num = Number(body.durationSec);
    if (!Number.isFinite(num)) {
      return { ok: false, error: "durationSec must be a valid number between 25 and 60." };
    }
  }

  if (body.batchCount !== undefined && body.batchCount !== null && body.batchCount !== "") {
    const bNum = Number(body.batchCount);
    if (!Number.isFinite(bNum) || bNum < 1 || bNum > MAX_BATCH_COUNT) {
      return {
        ok: false,
        error: `batchCount must be an integer between 1 and ${MAX_BATCH_COUNT}.`,
      };
    }
  }

  let overrideCategory = sanitizeSlug(body.overrideCategory);
  let overrideSubCategory = sanitizeSlug(body.overrideSubCategory);

  if (overrideCategory) {
    const directCheck = resolveStudioSelection(overrideCategory, overrideSubCategory || "");
    if (directCheck.ok) {
      overrideCategory = directCheck.categoryKey;
      overrideSubCategory = overrideSubCategory ? directCheck.subcategoryId : overrideSubCategory;
    } else {
      // Fallback: check if category exists with any default subcategory or map to psychology/cinematic
      const fallbackCheck = resolveStudioSelection(overrideCategory, "mindset_triggers");
      if (fallbackCheck.ok) {
        overrideCategory = fallbackCheck.categoryKey;
      }
      // Do not hard-block valid Autopilot niche slugs; pipeline-runner resolves studio engine safely
    }
  }

  const customTopicHint =
    typeof body.customTopicHint === "string" && body.customTopicHint.trim().length > 0
      ? body.customTopicHint.trim().slice(0, 180)
      : undefined;

  return {
    ok: true,
    data: {
      manualRun: body.manualRun === true,
      allowConcurrent: body.allowConcurrent === true,
      autoRecoverStale: body.autoRecoverStale === true,
      forceBypassCircuit: body.forceBypassCircuit === true,
      overrideCategory,
      overrideSubCategory,
      overrideLanguage: sanitizeLanguage(body.overrideLanguage),
      durationSec: sanitizeDuration(body.durationSec),
      batchCount: sanitizeBatchCount(body.batchCount),
      dryRunCheckOnly: body.dryRunCheckOnly === true,
      customTopicHint,
    },
  };
}

export async function recoverStaleAutopilotJobs(
  userId: string,
  specificJobId?: string
): Promise<{ recoveredCount: number; recoveredIds: string[] }> {
  const cutoff = new Date(Date.now() - STALE_JOB_THRESHOLD_MS);

  const candidates = await prisma.renderJob
    .findMany({
      where: {
        userId,
        status: { in: ["queued", "active"] },
        ...(specificJobId ? { id: specificJobId } : { createdAt: { lt: cutoff } }),
      },
      select: { id: true },
    })
    .catch(() => []);

  if (candidates.length === 0) {
    return { recoveredCount: 0, recoveredIds: [] };
  }

  const ids = candidates.map((c) => c.id);
  const updated = await prisma.renderJob
    .updateMany({
      where: { id: { in: ids }, userId },
      data: {
        status: "failed",
        errorCode: specificJobId ? "MANUAL_ABORT_BY_USER" : "STALE_JOB_RECOVERED",
      },
    })
    .catch(() => ({ count: 0 }));

  return {
    recoveredCount: updated.count,
    recoveredIds: ids,
  };
}

export async function buildFullReadinessSnapshot(
  userId: string,
  options: {
    allowConcurrent?: boolean;
    forceBypassCircuit?: boolean;
    requestedBatchCount?: number;
    requestedDurationSec?: number;
  } = {}
): Promise<FullReadinessSnapshot> {
  const allowConcurrent = Boolean(options.allowConcurrent);
  const forceBypassCircuit = Boolean(options.forceBypassCircuit);
  const batchCount = sanitizeBatchCount(options.requestedBatchCount);
  const durationSec = sanitizeDuration(options.requestedDurationSec);

  const [settings, openCritical, connectedAccounts, userRecord, telemetry] = await Promise.all([
    prisma.autopilotSettings.findUnique({
      where: { userId },
      select: {
        isActive: true,
        isAutoApprove: true,
        category: true,
        subCategory: true,
        language: true,
        cronSchedule: true,
      },
    }),
    prisma.incident.findFirst({
      where: { userId, status: "open", severity: "critical" },
      select: { details: true },
    }),
    prisma.socialAccount.findMany({
      where: { userId, isConnected: true },
      select: { provider: true, accountName: true },
    }),
    prisma.user
      .findUnique({
        where: { id: userId },
        select: { paidVideoCredits: true },
      })
      .catch(() => null),
    inspectQueueTelemetryAndCircuit(userId),
  ]);

  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  const recommendations: string[] = [];

  if (openCritical) {
    blockingReasons.push(`Critical safety incident open: ${openCritical.details}`);
  }

  if (connectedAccounts.length === 0) {
    blockingReasons.push("No connected YouTube or Instagram account found.");
    recommendations.push("Connect at least one YouTube or Instagram account to unlock Autopilot.");
  }

  if (telemetry.circuitBreaker.state === "OPEN" && !forceBypassCircuit) {
    blockingReasons.push(telemetry.circuitBreaker.advisoryMessage);
  } else if (telemetry.circuitBreaker.state === "HALF_OPEN") {
    warnings.push(telemetry.circuitBreaker.advisoryMessage);
  }

  const activeJobs = telemetry.recentJobs.filter(
    (j) => j.status === "queued" || j.status === "active"
  );
  const activeJob = activeJobs[0] || null;
  const staleJobsCount = activeJobs.filter((j) => j.isPotentiallyStale).length;

  if (activeJob && !allowConcurrent) {
    blockingReasons.push(
      activeJob.isPotentiallyStale
        ? `Render job ${activeJob.id.slice(0, 8)} appears stalled (${activeJob.ageMinutes}m old). Pass autoRecoverStale=true or allowConcurrent=true.`
        : `Render job ${activeJob.id.slice(0, 8)} is currently ${activeJob.status} (${activeJob.progress}%).`
    );
  }

  const creditBalance =
    typeof (userRecord as { paidVideoCredits?: number } | null)?.paidVideoCredits === "number"
      ? (userRecord as { paidVideoCredits: number }).paidVideoCredits
      : null;

  const singleCreditCost = durationSec <= 30 ? 2 : durationSec <= 45 ? 3 : 4;
  const requiredCredits = singleCreditCost * batchCount;
  const hasEnoughCreditsForBatch =
    creditBalance === null ? true : creditBalance >= requiredCredits;

  if (creditBalance !== null && creditBalance <= 0) {
    blockingReasons.push("Insufficient credits (0 remaining) to start a new render.");
  } else if (creditBalance !== null && !hasEnoughCreditsForBatch) {
    warnings.push(
      `Batch of ${batchCount} requires ~${requiredCredits} credits, but balance is ${creditBalance}. Partial batch may execute.`
    );
  }

  const cronDiagnostics = diagnoseCronSchedule(settings?.cronSchedule);
  if (cronDiagnostics.optimizationHint) {
    recommendations.push(cronDiagnostics.optimizationHint);
  }

  if (!settings?.isAutoApprove) {
    recommendations.push(
      "Manual Approval Gate is active: rendered MP4s will appear in Vault & Approvals for review before publishing."
    );
  }

  let readinessScore = 100;
  if (openCritical) readinessScore -= 50;
  if (connectedAccounts.length === 0) readinessScore -= 40;
  if (telemetry.circuitBreaker.state === "OPEN") readinessScore -= 25;
  if (activeJob && !allowConcurrent) readinessScore -= 20;
  if (creditBalance !== null && creditBalance <= 0) readinessScore -= 35;
  if (!cronDiagnostics.isValid) readinessScore -= 10;
  readinessScore = Math.max(0, readinessScore);

  return {
    isAuthenticated: true,
    readinessScore,
    hasConnectedPlatform: connectedAccounts.length > 0,
    connectedPlatforms: connectedAccounts.map((acc) => ({
      provider: acc.provider,
      accountName: acc.accountName,
    })),
    hasCriticalIncident: Boolean(openCritical),
    criticalIncidentDetails: openCritical?.details ?? null,
    hasActiveJob: Boolean(activeJob),
    activeJob,
    staleJobsCount,
    autopilotEnabled: Boolean(settings?.isActive),
    autoApproveEnabled: Boolean(settings?.isAutoApprove),
    configuredCategory: settings?.category || "psychology",
    configuredSubCategory: settings?.subCategory || "psychology_shorts",
    configuredLanguage: settings?.language || "hi",
    cronDiagnostics,
    creditBalance,
    hasEnoughCreditsForBatch,
    circuitBreaker: telemetry.circuitBreaker,
    velocity: telemetry.velocity,
    recentJobs: telemetry.recentJobs,
    canRunNow: blockingReasons.length === 0,
    blockingReasons,
    warnings,
    recommendations,
  };
}