import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { randomUUID } from "crypto";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { executeAutopilotRun, AutopilotPipelineError } from "@/lib/autopilot/pipeline-runner";
import { computeRenderSlaAndCost } from "@/lib/autopilot/run-telemetry-engine";
import {
  ALLOWED_LANGUAGES,
  DEFAULT_DURATION_SEC,
  MAX_BATCH_COUNT,
  MAX_DURATION_SEC,
  MIN_DURATION_SEC,
  TRIGGER_COOLDOWN_MS,
  buildFullReadinessSnapshot,
  recoverStaleAutopilotJobs,
  validateRunPayload,
} from "@/lib/autopilot/run-orchestrator-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Script writing + queuing can take a while on hosts that enforce a function time limit.
export const maxDuration = 300;

// Kept on globalThis so Next.js hot reload in dev does not wipe the cooldown.
// Note: this is per server process. On multiple instances the DB active-job check in the
// readiness snapshot is what protects against duplicates.
const globalStore = globalThis as unknown as { __autopilotLastTrigger?: Map<string, number> };
if (!globalStore.__autopilotLastTrigger) {
  globalStore.__autopilotLastTrigger = new Map<string, number>();
}
const lastTriggerByUser: Map<string, number> = globalStore.__autopilotLastTrigger;

function cooldownRemainingSec(userId: string): number {
  const last = lastTriggerByUser.get(userId);
  if (!last) return 0;
  const left = TRIGGER_COOLDOWN_MS - (Date.now() - last);
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

function classifyPipelineError(err: AutopilotPipelineError): string {
  const msg = err.message.toLowerCase();
  if (err.status === 402 || msg.includes("credit")) return "INSUFFICIENT_CREDITS";
  if (err.status === 403 || msg.includes("incident")) return "INCIDENT_BLOCKED";
  if (err.status === 400 && msg.includes("connect")) return "NO_CONNECTED_PLATFORM";
  if (err.status === 409 && msg.includes("progress")) return "JOB_IN_PROGRESS";
  if (err.status === 409 && msg.includes("paused")) return "AUTOPILOT_PAUSED";
  return "AUTOPILOT_PIPELINE_ERROR";
}

async function getUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  return typeof userId === "string" && userId.length > 0 ? userId : null;
}

function unauthorized(idKey: "requestId" | "runId", id: string) {
  return NextResponse.json(
    { ok: false, [idKey]: id, code: "UNAUTHORIZED", error: "Authentication required." },
    { status: 401 }
  );
}

// Missing or empty body is fine ({}), but a body that is present and not valid JSON is a 400.
async function readJsonBody(request: NextRequest): Promise<{ ok: true; body: unknown } | { ok: false }> {
  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return { ok: false };
  }
  if (!raw.trim()) return { ok: true, body: {} };
  try {
    return { ok: true, body: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

function clampInt(raw: string | null, fallback: number, min: number, max: number): number {
  if (raw === null || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

export async function GET(request: NextRequest) {
  const requestId = randomUUID();
  const startedAt = Date.now();

  try {
    const userId = await getUserId();
    if (!userId) return unauthorized("requestId", requestId);

    const { searchParams } = new URL(request.url);
    const allowConcurrent = searchParams.get("allowConcurrent") === "true";
    const previewDuration = clampInt(
      searchParams.get("durationSec"),
      DEFAULT_DURATION_SEC,
      MIN_DURATION_SEC,
      MAX_DURATION_SEC
    );
    const previewBatch = clampInt(searchParams.get("batchCount"), 1, 1, MAX_BATCH_COUNT);

    const [readiness, pendingApprovalCount, completedVideosCount, approvedVideosCount] =
      await Promise.all([
        buildFullReadinessSnapshot(userId, {
          allowConcurrent,
          requestedDurationSec: previewDuration,
          requestedBatchCount: previewBatch,
        }),
        prisma.video.count({
          where: { userId, adminApproved: false, status: { not: "rejected" } },
        }),
        prisma.video.count({
          where: { userId, videoFileUrl: { not: null } },
        }),
        prisma.video.count({
          where: { userId, adminApproved: true },
        }),
      ]);

    const slaAndCost = computeRenderSlaAndCost(
      previewDuration,
      readiness.configuredLanguage,
      previewBatch,
      readiness.velocity.activeNowCount
    );

    const retryAfterSec = cooldownRemainingSec(userId);

    return NextResponse.json({
      ok: true,
      requestId,
      durationMs: Date.now() - startedAt,
      readiness,
      vaultStats: {
        pendingApprovalCount,
        completedVideosCount,
        approvedVideosCount,
      },
      pendingApprovalCount,
      completedVideosCount,
      slaAndCost,
      recentJobs: readiness.recentJobs,
      cooldown: { active: retryAfterSec > 0, retryAfterSec },
      defaults: {
        durationSec: DEFAULT_DURATION_SEC,
        minDurationSec: MIN_DURATION_SEC,
        maxDurationSec: MAX_DURATION_SEC,
        maxBatchCount: MAX_BATCH_COUNT,
        allowedLanguages: ALLOWED_LANGUAGES,
      },
    });
  } catch (err: unknown) {
    console.error(`[AUTOPILOT RUN GET FAILED] requestId=${requestId}`, err);
    return NextResponse.json(
      {
        ok: false,
        requestId,
        code: "READINESS_CHECK_FAILED",
        error: "Unable to inspect Autopilot run readiness.",
        durationMs: Date.now() - startedAt,
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const runId = randomUUID();
  const startedAt = Date.now();

  const userId = await getUserId();
  if (!userId) return unauthorized("runId", runId);

  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, runId, code: "INVALID_JSON", error: "Malformed JSON request body." },
      { status: 400 }
    );
  }

  const validation = validateRunPayload(parsed.body);
  if (!validation.ok) {
    return NextResponse.json(
      {
        ok: false,
        runId,
        code: "INVALID_PARAMETERS",
        error: validation.error,
        durationMs: Date.now() - startedAt,
      },
      { status: 400 }
    );
  }

  const payload = validation.data;
  // Never let a browser request switch off the circuit breaker.
  payload.forceBypassCircuit = false;

  // Step 1: Optional stale render job recovery before pre-flight evaluation
  let recoveryReport = { recoveredCount: 0, recoveredIds: [] as string[] };
  if (payload.autoRecoverStale) {
    recoveryReport = await recoverStaleAutopilotJobs(userId).catch((err: unknown) => {
      console.error(`[AUTOPILOT RECOVERY FAILED] runId=${runId}`, err);
      return recoveryReport;
    });
    if (recoveryReport.recoveredCount > 0) {
      lastTriggerByUser.delete(userId);
    }
  }

  // Step 2: Dry-run simulation & SLA estimate without locking credits
  if (payload.dryRunCheckOnly) {
    const readiness = await buildFullReadinessSnapshot(userId, {
      allowConcurrent: payload.allowConcurrent,
      forceBypassCircuit: payload.forceBypassCircuit,
      requestedBatchCount: payload.batchCount,
      requestedDurationSec: payload.durationSec,
    });
    const effectiveLang = payload.overrideLanguage || readiness.configuredLanguage;
    const slaAndCost = computeRenderSlaAndCost(
      payload.durationSec,
      effectiveLang,
      payload.batchCount,
      readiness.velocity.activeNowCount
    );

    return NextResponse.json({
      ok: true,
      runId,
      dryRunCheckOnly: true,
      recoveryReport,
      readiness,
      effectiveParameters: {
        category: payload.overrideCategory || readiness.configuredCategory,
        subCategory: payload.overrideSubCategory || readiness.configuredSubCategory,
        language: effectiveLang,
        durationSec: payload.durationSec,
        batchCount: payload.batchCount,
        customTopicHint: payload.customTopicHint || null,
      },
      slaAndCost,
      durationMs: Date.now() - startedAt,
    });
  }

  // Step 3: Anti-double-click cooldown.
  // The slot is reserved HERE, before any await. Reserving it after the readiness check (as the
  // old code did) let two quick clicks both pass the check and start two renders.
  let slotReserved = false;
  const releaseSlot = () => {
    if (slotReserved) {
      lastTriggerByUser.delete(userId);
      slotReserved = false;
    }
  };

  if (!payload.allowConcurrent) {
    const retryAfterSec = cooldownRemainingSec(userId);
    if (retryAfterSec > 0) {
      return NextResponse.json(
        {
          ok: false,
          runId,
          code: "RATE_LIMITED",
          retryAfterSec,
          error: `Autopilot was just triggered. Please wait ${retryAfterSec}s before starting another run.`,
          durationMs: Date.now() - startedAt,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfterSec) },
        }
      );
    }
    lastTriggerByUser.set(userId, Date.now());
    slotReserved = true;
  }

  // Step 4: Full Pre-Flight Readiness & Circuit Breaker Gate
  let readiness: Awaited<ReturnType<typeof buildFullReadinessSnapshot>>;
  try {
    readiness = await buildFullReadinessSnapshot(userId, {
      allowConcurrent: payload.allowConcurrent,
      forceBypassCircuit: payload.forceBypassCircuit,
      requestedBatchCount: payload.batchCount,
      requestedDurationSec: payload.durationSec,
    });
  } catch (err: unknown) {
    releaseSlot();
    console.error(`[AUTOPILOT PREFLIGHT FAILED] runId=${runId}`, err);
    return NextResponse.json(
      {
        ok: false,
        runId,
        code: "PREFLIGHT_FAILED",
        error: "Could not complete the Autopilot pre-flight check. Please try again.",
        durationMs: Date.now() - startedAt,
      },
      { status: 500 }
    );
  }

  if (!readiness.canRunNow) {
    releaseSlot();
    const primaryReason = readiness.blockingReasons[0] || "Autopilot pre-flight check failed.";
    const statusCode = readiness.hasCriticalIncident
      ? 403
      : !readiness.hasConnectedPlatform
      ? 400
      : readiness.circuitBreaker.state === "OPEN"
      ? 503
      : 409;

    return NextResponse.json(
      {
        ok: false,
        runId,
        code: "PREFLIGHT_BLOCKED",
        error: primaryReason,
        blockingReasons: readiness.blockingReasons,
        warnings: readiness.warnings,
        activeJob: readiness.activeJob,
        circuitBreaker: readiness.circuitBreaker,
        recoveryReport,
        durationMs: Date.now() - startedAt,
      },
      { status: statusCode }
    );
  }

  try {
    const firstResult = await executeAutopilotRun({
      userId,
      source: "autopilot",
      forceManualTest: payload.manualRun,
      allowConcurrent: payload.allowConcurrent,
      overrideCategory: payload.overrideCategory,
      overrideSubCategory: payload.overrideSubCategory,
      overrideLanguage: payload.overrideLanguage,
      durationSec: payload.durationSec,
    });

    const batchRuns: Array<Record<string, unknown>> = [
      firstResult as unknown as Record<string, unknown>,
    ];
    const batchErrors: Array<{ index: number; error: string }> = [];

    if (payload.batchCount > 1) {
      for (let i = 1; i < payload.batchCount; i++) {
        try {
          const nextRun = await executeAutopilotRun({
            userId,
            source: "autopilot",
            forceManualTest: payload.manualRun,
            allowConcurrent: true,
            overrideCategory: payload.overrideCategory,
            overrideSubCategory: payload.overrideSubCategory,
            overrideLanguage: payload.overrideLanguage,
            durationSec: payload.durationSec,
          });
          batchRuns.push(nextRun as unknown as Record<string, unknown>);
        } catch (batchErr: unknown) {
          const msg = batchErr instanceof Error ? batchErr.message : "Batch item failed";
          batchErrors.push({ index: i + 1, error: msg });
          break;
        }
      }
    }

    const effectiveLang = payload.overrideLanguage || readiness.configuredLanguage;
    const slaAndCost = computeRenderSlaAndCost(
      payload.durationSec,
      effectiveLang,
      batchRuns.length,
      readiness.velocity.activeNowCount
    );

    await prisma.notification
      .create({
        data: {
          userId,
          type: "autopilot_run_started",
          title:
            batchRuns.length > 1
              ? `Autopilot Batch Queued (${batchRuns.length} Shorts)`
              : `Autopilot Render Started (${payload.durationSec}s)`,
          message: `Topic: "${firstResult.topic}" | Engine: 1080x1920 9:16 | Est. Ready in ~${slaAndCost.estimatedTotalQueueSeconds}s.`,
          link: "/dashboard/autopilot",
        },
      })
      .catch(() => undefined);

    console.info(
      `[AUTOPILOT RUN QUEUED] runId=${runId} queued=${batchRuns.length}/${payload.batchCount} durationMs=${Date.now() - startedAt}`
    );

    return NextResponse.json(
      {
        ...firstResult,
        ok: true,
        runId,
        recoveryReport,
        queuedCount: batchRuns.length,
        batchRuns,
        batchErrors,
        slaAndCost,
        durationMs: Date.now() - startedAt,
        executionMeta: {
          manualRun: payload.manualRun,
          allowConcurrent: payload.allowConcurrent,
          durationSec: payload.durationSec,
          batchCountRequested: payload.batchCount,
          batchCountQueued: batchRuns.length,
          connectedPlatforms: readiness.connectedPlatforms.map((p) => p.provider),
        },
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    // The run did not start, so the user may try again right away.
    releaseSlot();

    if (err instanceof AutopilotPipelineError) {
      const errorCode = classifyPipelineError(err);
      return NextResponse.json(
        {
          ok: false,
          runId,
          code: errorCode,
          error: err.message,
          durationMs: Date.now() - startedAt,
          ...(err.extra || {}),
        },
        { status: err.status }
      );
    }

    console.error(`[AUTOPILOT RUN FAILED] runId=${runId}`, err);
    const message = "Could not start your video. Please try again.";
    return NextResponse.json(
      {
        ok: false,
        runId,
        code: "AUTOPILOT_RUN_FAILED",
        error: message,
        durationMs: Date.now() - startedAt,
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const requestId = randomUUID();
  try {
    const userId = await getUserId();
    if (!userId) return unauthorized("requestId", requestId);

    const body = (await request.json().catch(() => ({}))) as { jobId?: string };
    const specificJobId = typeof body.jobId === "string" && body.jobId.trim() ? body.jobId.trim() : undefined;

    const recovery = await recoverStaleAutopilotJobs(userId, specificJobId);
    lastTriggerByUser.delete(userId);

    return NextResponse.json({
      ok: true,
      requestId,
      recoveredStaleJobs: recovery.recoveredCount,
      recoveredIds: recovery.recoveredIds,
      cooldownCleared: true,
    });
  } catch (err: unknown) {
    console.error(`[AUTOPILOT RUN PATCH FAILED] requestId=${requestId}`, err);
    return NextResponse.json(
      {
        ok: false,
        requestId,
        code: "STALE_RECOVERY_FAILED",
        error: "Failed to recover stale render jobs.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const requestId = randomUUID();
  try {
    const userId = await getUserId();
    if (!userId) return unauthorized("requestId", requestId);

    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get("jobId")?.trim();
    if (!jobId) {
      return NextResponse.json(
        { ok: false, requestId, code: "MISSING_JOB_ID", error: "Provide ?jobId=<id> to abort a job." },
        { status: 400 }
      );
    }

    const aborted = await recoverStaleAutopilotJobs(userId, jobId);
    lastTriggerByUser.delete(userId);

    return NextResponse.json({
      ok: true,
      requestId,
      abortedCount: aborted.recoveredCount,
      abortedJobIds: aborted.recoveredIds,
    });
  } catch (err: unknown) {
    console.error(`[AUTOPILOT RUN DELETE FAILED] requestId=${requestId}`, err);
    return NextResponse.json(
      {
        ok: false,
        requestId,
        code: "JOB_ABORT_FAILED",
        error: "Failed to abort render job.",
      },
      { status: 500 }
    );
  }
}