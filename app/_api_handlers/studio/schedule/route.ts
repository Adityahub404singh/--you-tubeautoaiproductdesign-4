import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  buildIdempotencyKey,
  computeDualScheduleTimestamps,
  validateStudioPreFlight,
} from "@/lib/studio-orchestrator";

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const records = await prisma.publishRecord.findMany({
      where: {
        userId,
        state: { in: ["scheduled", "approved", "preview", "publishing", "published"] },
      },
      include: {
        project: {
          select: {
            id: true,
            topic: true,
            title: true,
            status: true,
            categoryId: true,
            subcategoryId: true,
            language: true,
            targetDurationSec: true,
          },
        },
      },
      orderBy: { scheduledAt: "asc" },
      take: 100,
    });

    return NextResponse.json({ scheduled: records });
  } catch (err) {
    console.error("[SCHEDULE GET ERROR]", err);
    return NextResponse.json({ error: "Unable to load schedule queue." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const projectId = typeof body?.projectId === "string" ? body.projectId.trim() : "";
  const scheduledFor = typeof body?.scheduledFor === "string" ? body.scheduledFor.trim() : "";
  const platforms: string[] = Array.isArray(body?.platforms)
    ? body.platforms.filter((p: unknown): p is string => typeof p === "string" && p.length > 0)
    : typeof body?.platform === "string" && body.platform.trim()
    ? [body.platform.trim()]
    : ["youtube-shorts"];

  const autoRender = body?.autoRender !== false;
  const autoPublish = Boolean(body?.autoPublish);

  if (!projectId || !scheduledFor) {
    return NextResponse.json(
      { error: "Select a valid date and time before scheduling." },
      { status: 400 }
    );
  }

  try {
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId },
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    let settings: Record<string, unknown> = {};
    try {
      settings = project.settingsJson ? JSON.parse(project.settingsJson) : {};
    } catch {
      settings = {};
    }

    const scriptText = typeof settings.script === "string" ? settings.script : "";
    const aspectRatio = typeof settings.aspectRatio === "string" ? settings.aspectRatio : "9:16";
    const scenesList = Array.isArray(settings.scenes) ? settings.scenes : [];

    // Pre-Flight Compliance Check across all chosen platforms
    for (const plat of platforms) {
      const check = validateStudioPreFlight({
        topic: project.topic,
        script: scriptText,
        platform: plat,
        aspectRatio,
        durationSec: project.targetDurationSec,
        scenesCount: scenesList.length,
      });
      if (!check.ok) {
        const firstErr = check.issues.find((i) => i.severity === "error");
        return NextResponse.json(
          { error: firstErr?.message || "Pre-flight validation failed.", issues: check.issues },
          { status: 400 }
        );
      }
    }

    const { buildAt, publishAt, leadMinutes } = computeDualScheduleTimestamps(scheduledFor, 25);
    const createdRecords: any[] = [];

    for (const plat of platforms) {
      const idempotencyKey = buildIdempotencyKey([
        projectId,
        plat,
        publishAt.slice(0, 16),
      ]);

      // Avoid duplicate PublishRecord for same project + platform + minute
      const existingRecord = await prisma.publishRecord.findFirst({
        where: {
          projectId,
          userId,
          platform: plat,
          state: { in: ["scheduled", "approved", "preview"] },
        },
      });

      const metaPayload = {
        idempotencyKey,
        buildAt,
        publishAt,
        leadMinutes,
        autoRender,
        autoPublish,
        timezone: "Asia/Kolkata",
        topic: project.topic,
        aspectRatio,
      };

      if (existingRecord) {
        const updatedRec = await prisma.publishRecord.update({
          where: { id: existingRecord.id },
          data: {
            state: "scheduled",
            scheduledAt: new Date(publishAt),
            userApproved: autoPublish,
            approvedAt: autoPublish ? new Date() : existingRecord.approvedAt,
            metadataJson: JSON.stringify(metaPayload),
          },
        });
        createdRecords.push(updatedRec);
      } else {
        const newRec = await prisma.publishRecord.create({
          data: {
            projectId,
            userId,
            platform: plat,
            state: "scheduled",
            scheduledAt: new Date(publishAt),
            userApproved: autoPublish,
            approvedAt: autoPublish ? new Date() : null,
            metadataJson: JSON.stringify(metaPayload),
          },
        });
        createdRecords.push(newRec);
      }
    }

    // Save version snapshot + schedule metadata on Project
    const existingVersions = Array.isArray(settings.versionHistory) ? settings.versionHistory : [];
    const nextVersion = {
      version: existingVersions.length + 1,
      savedAt: new Date().toISOString(),
      topic: project.topic,
      script: scriptText,
      scenesCount: scenesList.length,
    };

    await prisma.project.update({
      where: { id: projectId },
      data: {
        status: "scheduled",
        settingsJson: JSON.stringify({
          ...settings,
          versionHistory: [...existingVersions.slice(-9), nextVersion],
          schedule: {
            buildAt,
            publishAt,
            platforms,
            autoRender,
            autoPublish,
          },
        }),
      },
    });

    return NextResponse.json({
      scheduled: true,
      buildAt,
      publishAt,
      records: createdRecords,
    });
  } catch (err) {
    console.error("[STUDIO SCHEDULE POST ERROR]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to schedule video." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const publishRecordId = searchParams.get("publishRecordId");
  const projectId = searchParams.get("projectId");

  if (!publishRecordId && !projectId) {
    return NextResponse.json(
      { error: "publishRecordId or projectId is required." },
      { status: 400 }
    );
  }

  await prisma.publishRecord.updateMany({
    where: {
      userId,
      ...(publishRecordId ? { id: publishRecordId } : {}),
      ...(projectId ? { projectId } : {}),
      state: "scheduled",
    },
    data: {
      state: "draft",
      scheduledAt: null,
    },
  });

  if (projectId) {
    await prisma.project.updateMany({
      where: { id: projectId, userId, status: "scheduled" },
      data: { status: "draft" },
    });
  }

  return NextResponse.json({ cancelled: true });
}