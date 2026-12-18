import { NextRequest, NextResponse } from "next/server";
import { sendYouTubeAutoEmail, type EmailTemplateKey } from "@/lib/email/review-notify";

const ALLOWED_TEMPLATES = new Set<EmailTemplateKey>([
  "welcome",
  "video_generated",
  "admin_approved",
  "admin_rejected",
  "video_published",
  "upload_failed",
  "scheduled_reminder",
  "weekly_report",
  "test_email",
]);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const to = typeof body?.to === "string" ? body.to.trim() : "";
    const requestedTemplate = typeof body?.template === "string" ? body.template.trim() : "test_email";
    const template: EmailTemplateKey = ALLOWED_TEMPLATES.has(requestedTemplate as EmailTemplateKey)
      ? (requestedTemplate as EmailTemplateKey)
      : "test_email";

    if (!to) {
      return NextResponse.json({ error: "Recipient email is required" }, { status: 400 });
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({
        success: false,
        mode: "no-key",
        message: "RESEND_API_KEY is not configured. Emails will be logged only.",
        logged: true,
      });
    }

    const delivery = await sendYouTubeAutoEmail({
      to,
      template,
      userName: typeof body?.userName === "string" ? body.userName : "Creator",
      videoTitle: typeof body?.videoTitle === "string" ? body.videoTitle : "Sample Short #1",
      duration: "45s",
      resolution: "1080x1920 (9:16)",
      platform: "YouTube Shorts",
      approvedAt: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      publishedAt: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      sentAt: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      rejectionReason: "Tighten the first 3-second hook and confirm caption contrast.",
      errorMessage: "OAuth token expired for connected channel.",
      scheduledDate: "2026-12-19",
      scheduledTime: "18:30",
      timezone: "Asia/Kolkata (IST)",
      videosGenerated: 3,
      videosPublished: 1,
      failedUploads: 0,
      totalViews: 0,
      watchTime: "0m",
    });

    if (!delivery.sent) {
      return NextResponse.json(
        {
          success: false,
          mode: delivery.mode,
          error: delivery.error || "Failed to send test email",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      mode: delivery.mode,
      message: `Email (${template}) sent to ${to}.`,
      data: { id: delivery.id },
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Failed to send test email";
    return NextResponse.json(
      { success: false, mode: "error", error: errorMessage },
      { status: 500 }
    );
  }
}