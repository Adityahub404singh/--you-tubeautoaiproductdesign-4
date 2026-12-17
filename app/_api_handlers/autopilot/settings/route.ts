import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseCron } from "@/lib/autopilot/cron";
import {
  DEFAULT_DURATION_SEC,
  buildFullReadinessSnapshot,
} from "@/lib/autopilot/run-orchestrator-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_LANGUAGES: readonly string[] = ["hi", "hinglish", "en"];

// Defaults are only used when a user has no saved row yet.
// 30 12 * * * = 12:30 UTC = 6:00 PM IST (peak evening window).
const DEFAULTS = {
  category: "psychology",
  subCategory: "psychology_shorts",
  cronSchedule: "30 12 * * *",
  isAutoApprove: false,
  language: "hi",
  isActive: false,
};

function validCron(value: string): boolean {
  if (value.length > 100) return false;
  const fields = value.trim().split(/\s+/);
  return fields.length === 5 && fields.every((field) => /^[0-9*/,-]+$/.test(field));
}

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

// undefined = not sent, null = sent but invalid, string = valid
function optionalString(value: unknown, max: number): string | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

// undefined = not sent, null = sent but invalid, boolean = valid
function optionalBool(value: unknown): boolean | undefined | null {
  if (value === undefined) return undefined;
  return typeof value === "boolean" ? value : null;
}

async function getUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  return typeof userId === "string" && userId.length > 0 ? userId : null;
}

async function buildReadiness(userId: string) {
  const [approvedVideosCount, connectedCount, snapshot] = await Promise.all([
    prisma.video.count({ where: { userId, adminApproved: true } }).catch(() => 0),
    prisma.socialAccount.count({ where: { userId, isConnected: true } }).catch(() => 0),
    buildFullReadinessSnapshot(userId, {
      allowConcurrent: false,
      requestedDurationSec: DEFAULT_DURATION_SEC,
      requestedBatchCount: 1,
    }).catch(() => null),
  ]);

  const hasCriticalIncident = Boolean(snapshot?.hasCriticalIncident);

  return {
    hasConnectedPlatform: snapshot ? Boolean(snapshot.hasConnectedPlatform) : connectedCount > 0,
    hasCriticalIncident,
    criticalIncidentDetails: hasCriticalIncident
      ? snapshot?.blockingReasons?.[0] || "A safety incident is blocking Autopilot."
      : null,
    // Direct auto-publish unlocks after at least one video was approved by a human.
    canEnableAutoApprove: approvedVideosCount > 0,
    canRunNow: snapshot ? Boolean(snapshot.canRunNow) : false,
    blockingReasons: snapshot?.blockingReasons ?? [],
    approvedVideosCount,
  };
}

async function loadChannelProfile(userId: string) {
  const latest = await prisma.channelProfile
    .findFirst({
      where: { userId },
      orderBy: { lastAnalyzedAt: "desc" },
      select: {
        platform: true,
        detectedNiche: true,
        audienceLanguage: true,
        contentStyle: true,
        lastAnalyzedAt: true,
      },
    })
    .catch(() => null);

  if (!latest) return null;
  return { ...latest, lastAnalyzedAt: latest.lastAnalyzedAt.toISOString() };
}

export async function GET() {
  try {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    const [settings, readiness, channelProfile] = await Promise.all([
      prisma.autopilotSettings.findUnique({ where: { userId } }),
      buildReadiness(userId),
      loadChannelProfile(userId),
    ]);

    return NextResponse.json({
      settings: settings ?? { ...DEFAULTS },
      readiness,
      channelProfile,
    });
  } catch (error) {
    console.error("Autopilot settings GET error:", error);
    return NextResponse.json({ error: "Unable to load autopilot settings." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return badRequest("Invalid JSON request body.");
    }

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return badRequest("Request body must be a JSON object.");
    }

    const data = body as Record<string, unknown>;

    const category = optionalString(data.category, 64);
    const subCategory = optionalString(data.subCategory, 80);
    const language = optionalString(data.language, 20);
    const cronInput = optionalString(data.cronSchedule, 100);
    const isActive = optionalBool(data.isActive);
    const isAutoApprove = optionalBool(data.isAutoApprove);

    if (category === null) return badRequest("Invalid category.");
    if (subCategory === null) return badRequest("Invalid subCategory.");
    if (language === null || (language !== undefined && !ALLOWED_LANGUAGES.includes(language))) {
      return badRequest('Language must be "hi", "hinglish" or "en".');
    }
    if (cronInput === null) return badRequest("Invalid schedule.");
    if (isActive === null) return badRequest("isActive must be true or false.");
    if (isAutoApprove === null) return badRequest("isAutoApprove must be true or false.");

    const cronSchedule = cronInput === undefined ? undefined : cronInput.replace(/\s+/g, " ");
    if (cronSchedule !== undefined && (!validCron(cronSchedule) || !parseCron(cronSchedule))) {
      return badRequest("Schedule must be a valid 5-field cron expression (minute hour day month weekday).");
    }

    if (cronSchedule !== undefined) {
      const [minute, hour] = cronSchedule.split(" ");
      // At most 4 runs a day, so one schedule cannot drain a user's credits.
      if (!/^\d{1,2}$/.test(minute) || !/^(\d{1,2}(,\d{1,2}){0,3}|\*\/(6|8|12))$/.test(hour)) {
        return badRequest("Autopilot can run at most 4 times a day.");
      }
    }

    const existing = await prisma.autopilotSettings.findUnique({ where: { userId } });

    // Server-side guards: the UI disables these, but the API must enforce them too.
    if (isActive === true && existing?.isActive !== true) {
      const connected = await prisma.socialAccount.count({ where: { userId, isConnected: true } });
      if (connected === 0) {
        return badRequest("Connect YouTube or Instagram before turning Autopilot on.");
      }
    }

    if (isAutoApprove === true && existing?.isAutoApprove !== true) {
      const approved = await prisma.video.count({ where: { userId, adminApproved: true } });
      if (approved === 0) {
        return badRequest("Approve at least one rendered video before enabling Direct Auto-Publish.");
      }
    }

    // Only fields that were actually sent are updated (no accidental resets).
    const settings = await prisma.autopilotSettings.upsert({
      where: { userId },
      create: {
        userId,
        category: category ?? DEFAULTS.category,
        subCategory: subCategory ?? DEFAULTS.subCategory,
        language: language ?? DEFAULTS.language,
        cronSchedule: cronSchedule ?? DEFAULTS.cronSchedule,
        isAutoApprove: isAutoApprove ?? DEFAULTS.isAutoApprove,
        isActive: isActive ?? DEFAULTS.isActive,
      },
      update: {
        ...(category !== undefined && { category }),
        ...(subCategory !== undefined && { subCategory }),
        ...(language !== undefined && { language }),
        ...(cronSchedule !== undefined && { cronSchedule }),
        ...(isAutoApprove !== undefined && { isAutoApprove }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    const readiness = await buildReadiness(userId);

    return NextResponse.json({ success: true, settings, readiness });
  } catch (error) {
    console.error("Autopilot settings POST error:", error);
    return NextResponse.json({ error: "Unable to save autopilot settings." }, { status: 500 });
  }
}