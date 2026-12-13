import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = await prisma.user.findUnique({ where: { email } });
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const body = await req.json();
  const {
    targetType = "video",
    targetId,
    decision,
    affectedSection = "Video",
    reason = "",
    feedback = "",
  } = body;

  if (!targetId || !["approved", "rejected", "changes_required", "hold"].includes(decision)) {
    return NextResponse.json({ error: "Invalid targetId or decision" }, { status: 400 });
  }

  if (targetType === "video") {
    const video = await prisma.video.findUnique({ where: { id: targetId } });
    if (!video) {
      return NextResponse.json({ ok: true, skippedDb: true, reason: "local_only_video" });
    }

    const newStatus =
      decision === "approved"
        ? "approved"
        : decision === "rejected"
          ? "rejected"
          : "changes-required";

    const [review] = await prisma.$transaction([
      prisma.reviewDecision.create({
        data: {
          targetType: "video",
          targetId: video.id,
          userId: video.userId,
          reviewerId: admin.id,
          decision,
          affectedSection,
          reason,
          feedback,
        },
      }),
      prisma.video.update({
        where: { id: video.id },
        data: {
          status: newStatus,
          adminApproved: decision === "approved",
          adminApprovedBy: admin.id,
          adminApprovedAt: decision === "approved" ? new Date() : null,
        },
      }),
      prisma.notification.create({
        data: {
          userId: video.userId,
          type: decision === "approved" ? "admin_approved" : "admin_rejected",
          title:
            decision === "approved"
              ? `Video Approved: ${video.title}`
              : `Review Update (${affectedSection}): ${video.title}`,
          message:
            decision === "approved"
              ? "Your video passed quality & compliance checks and is ready to publish."
              : feedback || reason || "Please review the admin feedback and regenerate.",
          link: "/dashboard/my-videos",
        },
      }),
    ]);

    return NextResponse.json({ ok: true, review, status: newStatus });
  }

  const project = await prisma.project.findUnique({ where: { id: targetId } });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const newStatus =
    decision === "approved"
      ? "approved"
      : decision === "rejected"
        ? "rejected"
        : "changes_required";

  const [review] = await prisma.$transaction([
    prisma.reviewDecision.create({
      data: {
        targetType: "project",
        targetId: project.id,
        userId: project.userId,
        reviewerId: admin.id,
        decision,
        affectedSection,
        reason,
        feedback,
      },
    }),
    prisma.project.update({
      where: { id: project.id },
      data: { status: newStatus },
    }),
    prisma.notification.create({
      data: {
        userId: project.userId,
        type: decision === "approved" ? "admin_approved" : "admin_rejected",
        title:
          decision === "approved"
            ? `Project Approved: ${project.title}`
            : `Project Review (${affectedSection}): ${project.title}`,
        message:
          decision === "approved"
            ? "Your studio project passed review and is queued for publishing."
            : feedback || reason || "Changes requested by review team.",
        link: "/dashboard/studio",
      },
    }),
  ]);

  return NextResponse.json({ ok: true, review, status: newStatus });
}