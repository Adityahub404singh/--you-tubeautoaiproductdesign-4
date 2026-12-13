import { prisma } from "@/lib/prisma";

export async function reportPlatformIncident(params: {
  userId: string;
  platform: "youtube" | "instagram";
  type: "copyright_claim" | "copyright_strike" | "publish_error" | "license_unverified";
  videoId?: string;
  projectId?: string;
  socialAccountId?: string;
  details: string;
}) {
  const isCritical = params.type === "copyright_strike" || params.type === "license_unverified";

  return prisma.$transaction(async (tx) => {
    let autopilotPaused = false;

    if (isCritical) {
      await tx.autopilotSettings.updateMany({
        where: { userId: params.userId },
        data: { isActive: false },
      });
      autopilotPaused = true;
    }

    const incident = await tx.incident.create({
      data: {
        userId: params.userId,
        socialAccountId: params.socialAccountId,
        projectId: params.projectId,
        videoId: params.videoId,
        platform: params.platform,
        type: params.type,
        severity: isCritical ? "critical" : "warning",
        status: "open",
        autopilotPaused,
        details: params.details,
      },
    });

    await tx.notification.create({
      data: {
        userId: params.userId,
        type: "incident",
        title: isCritical
          ? `Action Required: Autopilot paused (${params.platform})`
          : `Content Alert on ${params.platform}`,
        message: params.details,
        link: "/dashboard/autopilot",
      },
    });

    return incident;
  });
}