import { NextRequest, NextResponse } from "next/server";
import { sendYouTubeAutoEmail, type EmailTemplateKey } from "@/lib/email/review-notify";

function mapEventToTemplate(type?: string): EmailTemplateKey {
  switch (type) {
    case "welcome":
      return "welcome";
    case "video-generated":
    case "video_generated":
      return "video_generated";
    case "video-approved":
    case "admin_approved":
      return "admin_approved";
    case "video-rejected":
    case "admin_rejected":
      return "admin_rejected";
    case "video-live":
    case "video_published":
      return "video_published";
    case "video-failed":
    case "upload_failed":
      return "upload_failed";
    case "scheduled_reminder":
      return "scheduled_reminder";
    case "weekly_report":
      return "weekly_report";
    default:
      return "test_email";
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const to = typeof body?.to === "string" ? body.to.trim() : "";

    if (!to) {
      return NextResponse.json({ error: "Recipient email is required" }, { status: 400 });
    }

    const template = mapEventToTemplate(body?.type);
    const delivery = await sendYouTubeAutoEmail({
      to,
      template,
      userName: body?.userName,
      videoTitle: body?.videoTitle,
      duration: body?.duration,
      resolution: body?.resolution,
      platform: body?.platform,
      approvedAt: body?.approvedAt,
      publishedAt: body?.publishedAt,
      rejectionReason: body?.rejectionReason,
      errorMessage: body?.errorMessage,
      scheduledDate: body?.scheduledDate,
      scheduledTime: body?.scheduledTime,
      timezone: body?.timezone,
      videosGenerated: body?.videosGenerated,
      videosPublished: body?.videosPublished,
      failedUploads: body?.failedUploads,
      totalViews: body?.totalViews,
      watchTime: body?.watchTime,
      ctaUrl: body?.ctaUrl,
    });

    if (delivery.mode === "disabled") {
      return NextResponse.json({
        success: true,
        logged: true,
        message: "Email logged (RESEND_API_KEY not configured)",
      });
    }

    if (!delivery.sent) {
      return NextResponse.json(
        { success: false, error: delivery.error || "Failed to send email" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Email sent successfully",
      data: { id: delivery.id },
    });
  } catch {
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
  }
}