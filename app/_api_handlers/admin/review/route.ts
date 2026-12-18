import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendReviewNotificationEmail } from "@/lib/email/review-notify";

// GET: Fetch REAL pending/reviewed videos + counts + open incidents from PostgreSQL
export async function GET() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = await prisma.user.findUnique({ where: { email } });
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const [videos, pendingCount, approvedCount, rejectedCount, openIncidents] =
    await Promise.all([
      prisma.video.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          user: { select: { id: true, email: true, name: true } },
        },
      }),
      prisma.video.count({ where: { status: { in: ["pending", "pending_review", "draft"] } } }),
      prisma.video.count({ where: { status: "approved" } }),
      prisma.video.count({ where: { status: "rejected" } }),
      prisma.incident.findMany({
        where: { status: "open" },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

  return NextResponse.json({
    ok: true,
    counts: {
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount,
      openIncidents: openIncidents.length,
    },
    videos,
    openIncidents,
  });
}

// POST: Save real admin decision + Notification + send real Resend email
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
    const video = await prisma.video.findUnique({
      where: { id: targetId },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    if (!video) {
      return NextResponse.json({ error: "Video not found in database" }, { status: 404 });
    }

    const newStatus =
      decision === "approved"
        ? "approved"
        : decision === "rejected"
          ? "rejected"
          : decision === "hold"
            ? "hold"
            : "changes-required";

    const note = reason || feedback || `Status updated to ${newStatus}`;

    const [review, updatedVideo] = await prisma.$transaction([
      prisma.reviewDecision.create({
        data: {
          targetType: "video",
          targetId: video.id,
          userId: video.userId,
          reviewerId: admin.id,
          decision,
          affectedSection,
          reason: note,
        },
      }),
      prisma.video.update({
        where: { id: video.id },
        data: { status: newStatus },
      }),
    ]);

    const emailResult = video.user?.email
      ? await sendReviewNotificationEmail({
          to: video.user.email,
          subject: `YouTubeAuto.ai Review: ${newStatus.toUpperCase()} — ${video.title}`,
          html: `
            <p>Hello ${video.user.name || "Creator"},</p>
            <p><strong>Video:</strong> ${video.title}</p>
            <p><strong>Status:</strong> ${newStatus}</p>
            <p><strong>Affected Section:</strong> ${affectedSection}</p>
            <p><strong>Reviewer Feedback:</strong> ${note}</p>
            <p><em>Note: Admin approval does not guarantee immunity from future copyright claims or platform restrictions.</em></p>
          `,
        })
      : { sent: false, error: "User email missing" };

    return NextResponse.json({
      ok: true,
      review,
      video: updatedVideo,
      emailResult,
    });
  }

  return NextResponse.json({ error: `Unsupported targetType: ${targetType}` }, { status: 400 });
}
