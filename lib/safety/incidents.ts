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
      // Per-platform isolation using exact SocialAccount schema fields
      if (params.socialAccountId) {
        await tx.socialAccount.updateMany({
          where: { id: params.socialAccountId, userId: params.userId },
          data: { isConnected: false },
        });
      } else {
        await tx.socialAccount.updateMany({
          where: { userId: params.userId, provider: params.platform },
          data: { isConnected: false },
        });
      }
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
        type: isCritical ? "copyright_strike" : params.type,
        title: isCritical
          ? `Critical ${params.platform.toUpperCase()} Alert: ${params.type}`
          : `${params.platform.toUpperCase()} Warning: ${params.type}`,
        message: params.details,
        isRead: false,
        emailSent: false,
      },
    });

    return incident;
  });
}
