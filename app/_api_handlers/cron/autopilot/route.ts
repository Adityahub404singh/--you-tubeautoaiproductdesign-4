import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { executeAutopilotRun, AutopilotPipelineError } from "@/lib/autopilot/pipeline-runner";
import { parseCron, cronFiredInWindow } from "@/lib/autopilot/cron";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// One cron call can start at most this many runs / spend at most this long.
// Anything beyond that is skipped for this slot (use a real job queue when you outgrow this).
const MAX_RUNS_PER_CALL = 25;
const TIME_BUDGET_MS = 240_000;

type ResultRow = { userId: string; status: string; detail?: string };

// Users whose run is being started right now in this server process. It stops two overlapping
// cron calls (scheduler retry, slow response) from both passing the "already ran" check.
const inFlight = new Set<string>();

function isAuthorized(request: Request, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(request.headers.get("authorization") || "");
  return got.length === expected.length && timingSafeEqual(got, expected);
}

// How often your scheduler calls this endpoint (minutes). A schedule "fires" if its time
// fell inside the last TICK minutes. Recommended: AUTOPILOT_TICK_MINUTES=15 and call every 15 min.
function tickMinutes(): number {
  const n = Number(process.env.AUTOPILOT_TICK_MINUTES);
  return Number.isFinite(n) && n >= 5 && n <= 1440 ? Math.floor(n) : 60;
}

function summarize(results: ResultRow[]): Record<string, number> {
  return results.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] || 0) + 1;
    return acc;
  }, {});
}

/**
 * Query params (all optional):
 *   dryRun=1          report what would run, start nothing
 *   userId=<id>       only look at this user (handy for testing)
 *   force=1           with userId only: ignore the schedule and run now through the cron path
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured, so the cron endpoint is disabled." },
      { status: 503 }
    );
  }
  if (!isAuthorized(request, secret)) {
    return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const dryRun = params.get("dryRun") === "1";
  const userIdFilter = params.get("userId")?.trim() || null;
  // force is only honoured together with a userId, so it can never fire for everyone.
  const force = params.get("force") === "1" && Boolean(userIdFilter);

  const started = Date.now();
  const now = new Date();
  const tick = tickMinutes();
  const windowStart = new Date(now.getTime() - tick * 60_000);

  let activeUsers;
  try {
    activeUsers = await prisma.autopilotSettings.findMany({
      where: { isActive: true, ...(userIdFilter ? { userId: userIdFilter } : {}) },
    });
  } catch (err: unknown) {
    console.error("[AUTOPILOT CRON] could not load active users", err);
    return NextResponse.json({ ok: false, error: "Could not load Autopilot users." }, { status: 500 });
  }

  const results: ResultRow[] = [];
  let launched = 0;

  for (const settings of activeUsers) {
    const { userId } = settings;
    try {
      let slotStart: Date;

      if (force) {
        slotStart = windowStart;
      } else {
        const parsed = parseCron(settings.cronSchedule);
        if (!parsed) {
          results.push({ userId, status: "skipped_invalid_schedule", detail: String(settings.cronSchedule) });
          continue;
        }
        const fired = cronFiredInWindow(parsed, now, tick);
        if (!fired) {
          results.push({ userId, status: "skipped_schedule" });
          continue;
        }
        slotStart = fired;
      }

      // One scheduled run per slot per user: anything created since the slot time counts.
      // A failed project does not count, so a failed slot can be retried on the next call.
      const already = await prisma.project.findFirst({
        where: {
          userId,
          createdAt: { gte: slotStart },
          status: { not: "failed" },
          settingsJson: { contains: '"source":"autopilot_cron"' },
        },
        select: { id: true },
      });
      if (already) {
        results.push({ userId, status: "skipped_already_ran_this_slot", detail: already.id });
        continue;
      }

      if (dryRun) {
        results.push({ userId, status: "would_run", detail: slotStart.toISOString() });
        continue;
      }

      if (launched >= MAX_RUNS_PER_CALL || Date.now() - started > TIME_BUDGET_MS) {
        results.push({ userId, status: "skipped_over_capacity" });
        continue;
      }

      if (inFlight.has(userId)) {
        results.push({ userId, status: "skipped_already_starting" });
        continue;
      }

      inFlight.add(userId);
      launched += 1;
      try {
        const runRes = await executeAutopilotRun({
          userId,
          source: "autopilot_cron",
          forceManualTest: false,
          allowConcurrent: false,
        });
        results.push({ userId, status: "queued", detail: `${runRes.projectId}:${runRes.jobId}` });
        await prisma.notification
          .create({
            data: {
              userId,
              type: "autopilot_run_started",
              title: "Your scheduled video is being created",
              message: `Topic: "${runRes.topic}"`,
              link: "/dashboard/autopilot",
            },
          })
          .catch(() => undefined);
      } finally {
        inFlight.delete(userId);
      }
    } catch (err: unknown) {
      if (err instanceof AutopilotPipelineError) {
        results.push({ userId, status: `skipped_${err.status}`, detail: err.message });
      } else {
        console.error("[AUTOPILOT CRON] unexpected error", { userId, err });
        results.push({ userId, status: "error", detail: err instanceof Error ? err.message : "UNKNOWN" });
      }
    }
  }

  const summary = summarize(results);
  const durationMs = Date.now() - started;

  if (!dryRun && (launched > 0 || summary.error)) {
    console.info("[AUTOPILOT CRON] tick finished", { tick, launched, durationMs, summary });
  }

  return NextResponse.json({
    ok: true,
    dryRun,
    forced: force,
    tickMinutes: tick,
    durationMs,
    processed: results.length,
    summary,
    results,
  });
}

// Some schedulers (cron-job.org, GitHub Actions, uptime pingers) prefer POST. Same behaviour.
export async function POST(request: Request) {
  return GET(request);
}