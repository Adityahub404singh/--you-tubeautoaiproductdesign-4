export type EmailTemplateKey =
  | "welcome"
  | "video_generated"
  | "admin_approved"
  | "admin_rejected"
  | "video_published"
  | "upload_failed"
  | "scheduled_reminder"
  | "weekly_report"
  | "test_email";

export type EmailDetailRow = {
  label: string;
  value: string;
};

export type EmailDeliveryResult = {
  sent: boolean;
  mode: "live" | "disabled" | "failed";
  id?: string;
  error: string | null;
};

export type BuiltEmailPayload = {
  template: EmailTemplateKey;
  subject: string;
  html: string;
  text: string;
};

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getBaseUrl(): string {
  const candidate = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "https://v0-you-tube-auto-ai-product-design.vercel.app"
  ).trim();
  if (!candidate || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(candidate)) {
    return "https://v0-you-tube-auto-ai-product-design.vercel.app";
  }
  return candidate.replace(/\/+$/, "");
}

function getSupportEmail(): string {
  return process.env.SUPPORT_EMAIL || "support@youtubeauto.ai";
}

function getFromAddress(): string {
  const configured = (process.env.EMAIL_FROM || "").trim();
  if (!configured || /@youtubeauto\.ai>?$/i.test(configured)) {
    return "YouTubeAuto.ai <onboarding@resend.dev>";
  }
  return configured;
}

function renderEmailShell(params: {
  preheader: string;
  eyebrow: string;
  heading: string;
  userName: string;
  paragraphs: string[];
  bulletsTitle?: string;
  bullets?: string[];
  detailsTitle?: string;
  details?: EmailDetailRow[];
  calloutTitle?: string;
  calloutBody?: string;
  ctaLabel: string;
  ctaHref: string;
  closingLines?: string[];
  footerNote?: string;
}): { html: string; text: string } {
  const baseUrl = getBaseUrl();
  const supportEmail = getSupportEmail();
  const safeName = escapeHtml(params.userName.trim() || "Creator");

  const paragraphsHtml = params.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(p)}</p>`
    )
    .join("");

  const bulletsHtml =
    params.bullets && params.bullets.length > 0
      ? `<div style="margin:18px 0;padding:16px 18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
          ${params.bulletsTitle ? `<p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#4c1d95;text-transform:uppercase;letter-spacing:0.04em;">${escapeHtml(params.bulletsTitle)}</p>` : ""}
          <ul style="margin:0;padding-left:18px;color:#334155;font-size:14px;line-height:1.65;">
            ${params.bullets.map((b) => `<li style="margin:4px 0;">${escapeHtml(b)}</li>`).join("")}
          </ul>
        </div>`
      : "";

  const detailsHtml =
    params.details && params.details.length > 0
      ? `<div style="margin:18px 0;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
          ${params.detailsTitle ? `<div style="padding:10px 14px;background:#f5f3ff;border-bottom:1px solid #e2e8f0;font-size:12px;font-weight:700;color:#5b21b6;text-transform:uppercase;letter-spacing:0.05em;">${escapeHtml(params.detailsTitle)}</div>` : ""}
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background:#ffffff;">
            ${params.details
              .map(
                (row) => `<tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:13px;color:#64748b;width:38%;">${escapeHtml(row.label)}</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(row.value)}</td>
                </tr>`
              )
              .join("")}
          </table>
        </div>`
      : "";

  const calloutHtml =
    params.calloutBody
      ? `<div style="margin:18px 0;padding:14px 16px;background:#faf5ff;border-left:4px solid #7c3aed;border-radius:6px;">
          ${params.calloutTitle ? `<p style="margin:0 0 4px;font-size:13px;font-weight:700;color:#4c1d95;">${escapeHtml(params.calloutTitle)}</p>` : ""}
          <p style="margin:0;font-size:14px;line-height:1.55;color:#334155;">${escapeHtml(params.calloutBody)}</p>
        </div>`
      : "";

  const closingHtml = (
    params.closingLines || ["Happy creating,", "Team YouTubeAuto.ai"]
  )
    .map(
      (line, idx) =>
        `<p style="margin:${idx === 0 ? "18px 0 2px" : "0 0 2px"};font-size:14px;font-weight:${idx === 1 ? "700" : "500"};color:#0f172a;">${escapeHtml(line)}</p>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>${escapeHtml(params.heading)}</title>
  </head>
  <body style="margin:0;padding:24px 12px;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,Arial,sans-serif;">
    <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.preheader)}</span>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;">
      <tr>
        <td style="padding:20px 28px;background:linear-gradient(135deg,#5b21b6 0%,#7c3aed 100%);color:#ffffff;">
          <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">YouTubeAuto.ai</div>
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;opacity:0.9;margin-top:4px;">${escapeHtml(params.eyebrow)}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#0f172a;">${escapeHtml(params.heading)}</h1>
          <p style="margin:0 0 14px;font-size:15px;color:#0f172a;">Hi ${safeName},</p>
          ${paragraphsHtml}
          ${bulletsHtml}
          ${detailsHtml}
          ${calloutHtml}
          <div style="margin:24px 0 8px;">
            <a href="${escapeHtml(params.ctaHref)}" style="display:inline-block;padding:12px 22px;background:#6d28d9;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">${escapeHtml(params.ctaLabel)}</a>
          </div>
          ${closingHtml}
          ${params.footerNote ? `<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#64748b;">${escapeHtml(params.footerNote)}</p>` : ""}
        </td>
      </tr>
      <tr>
        <td style="padding:18px 28px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.6;color:#6b7280;">
          <div>AI-Powered Video Automation &middot; <a href="${escapeHtml(baseUrl)}" style="color:#6d28d9;text-decoration:none;">Dashboard</a> &middot; <a href="${escapeHtml(`${baseUrl}/dashboard/settings`)}" style="color:#6d28d9;text-decoration:none;">Notification Preferences</a></div>
          <div>Support: <a href="mailto:${escapeHtml(supportEmail)}" style="color:#6d28d9;text-decoration:none;">${escapeHtml(supportEmail)}</a></div>
          <div style="margin-top:4px;">&copy; 2026 YouTubeAuto.ai. All rights reserved.</div>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textParts = [
    `YouTubeAuto.ai - ${params.heading}`,
    `Hi ${params.userName.trim() || "Creator"},`,
    ...params.paragraphs,
    ...(params.bullets ? [params.bulletsTitle || "Highlights", ...params.bullets.map((b) => `- ${b}`)] : []),
    ...(params.details ? [params.detailsTitle || "Details", ...params.details.map((d) => `${d.label}: ${d.value}`)] : []),
    ...(params.calloutBody ? [params.calloutTitle || "Note", params.calloutBody] : []),
    `${params.ctaLabel}: ${params.ctaHref}`,
    ...(params.closingLines || ["Happy creating,", "Team YouTubeAuto.ai"]),
    ...(params.footerNote ? [params.footerNote] : []),
    `Support: ${supportEmail}`,
  ];

  return { html, text: textParts.join("\n") };
}

export function buildYouTubeAutoEmail(params: {
  template: EmailTemplateKey;
  userName?: string;
  videoTitle?: string;
  duration?: string;
  resolution?: string;
  platform?: string;
  approvedAt?: string;
  publishedAt?: string;
  rejectionReason?: string;
  errorMessage?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  timezone?: string;
  videosGenerated?: number;
  videosPublished?: number;
  failedUploads?: number;
  totalViews?: string | number;
  watchTime?: string;
  sentAt?: string;
  ctaUrl?: string;
}): BuiltEmailPayload {
  const baseUrl = getBaseUrl();
  const userName = params.userName || "Creator";
  const videoTitle = params.videoTitle || "Untitled Project";
  const platform = params.platform || "YouTube Shorts & Instagram Reels";

  switch (params.template) {
    case "welcome": {
      const rendered = renderEmailShell({
        preheader: "Your AI-powered video creation journey starts here.",
        eyebrow: "Welcome",
        heading: "Welcome to YouTubeAuto.ai!",
        userName,
        paragraphs: [
          "We're excited to have you on board.",
          "Your AI-powered video creation journey starts here. Create engaging videos, customize your content, schedule posts, and manage your publishing workflow - all from one place.",
        ],
        bulletsTitle: "Here's what you can do",
        bullets: [
          "Generate AI-powered video scripts.",
          "Create and customize videos.",
          "Schedule YouTube Shorts and Instagram Reels.",
          "Track your content and publishing status.",
        ],
        calloutTitle: "Ready to create your first video?",
        calloutBody: "Open your dashboard to start your first script or connect your publishing channels.",
        ctaLabel: "Open Your Dashboard",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard`,
        closingLines: ["Happy Creating!", "Team YouTubeAuto.ai"],
      });
      return { template: "welcome", subject: "Welcome to YouTubeAuto.ai! Let's Create Something Amazing", ...rendered };
    }

    case "video_generated": {
      const rendered = renderEmailShell({
        preheader: `Your video "${videoTitle}" is ready for review.`,
        eyebrow: "Render Complete",
        heading: "Your Video Is Ready!",
        userName,
        paragraphs: ["Great news! Your video has been successfully generated."],
        detailsTitle: "Video Details",
        details: [
          { label: "Project", value: videoTitle },
          { label: "Duration", value: params.duration || "60s" },
          { label: "Resolution", value: params.resolution || "1080x1920 (9:16)" },
          { label: "Status", value: "Ready for Review" },
        ],
        bullets: [
          "Your video is now available in My Videos.",
          "You can preview it, make changes, or submit it for admin approval.",
        ],
        ctaLabel: "Preview Your Video",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard/videos`,
        closingLines: ["Thank you for creating with YouTubeAuto.ai!", "Team YouTubeAuto.ai"],
      });
      return { template: "video_generated", subject: "Your Video Is Ready!", ...rendered };
    }

    case "admin_approved": {
      const rendered = renderEmailShell({
        preheader: `"${videoTitle}" passed admin review and is approved.`,
        eyebrow: "Approval Confirmed",
        heading: "Your Video Has Been Approved!",
        userName,
        paragraphs: [
          "Congratulations!",
          "Your video has successfully passed the admin review and has been approved.",
        ],
        detailsTitle: "Video Details",
        details: [
          { label: "Video", value: videoTitle },
          { label: "Platform", value: platform },
          { label: "Status", value: "Approved" },
          { label: "Approved At", value: params.approvedAt || new Date().toISOString() },
        ],
        calloutTitle: "Publishing Workflow",
        calloutBody:
          "Your video is now eligible for the next publishing step. If you have scheduled publishing enabled, your video will follow its configured schedule.",
        ctaLabel: "View Your Project",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard/videos`,
        closingLines: ["Keep creating amazing content!", "Team YouTubeAuto.ai"],
      });
      return { template: "admin_approved", subject: "Your Video Has Been Approved!", ...rendered };
    }

    case "admin_rejected": {
      const rendered = renderEmailShell({
        preheader: `Changes requested for "${videoTitle}".`,
        eyebrow: "Review Feedback",
        heading: "Your Video Needs Some Changes",
        userName,
        paragraphs: [
          "Your video has been reviewed by our admin team. Some changes are required before it can be approved.",
        ],
        detailsTitle: "Video Details",
        details: [{ label: "Video", value: videoTitle }],
        calloutTitle: "Review Feedback",
        calloutBody: params.rejectionReason || "Please review the script, pacing, or visuals and resubmit.",
        ctaLabel: "Edit Your Video",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard/videos`,
        closingLines: [
          "Don't worry - you can make the necessary changes and resubmit your project.",
          "Team YouTubeAuto.ai",
        ],
      });
      return { template: "admin_rejected", subject: "Your Video Needs Some Changes", ...rendered };
    }

    case "video_published": {
      const rendered = renderEmailShell({
        preheader: `"${videoTitle}" is now live on ${platform}.`,
        eyebrow: "Published Live",
        heading: "Congratulations! Your Video Is Live!",
        userName,
        paragraphs: [
          "Your video has been successfully published!",
          `Your content is now live on ${platform}.`,
        ],
        detailsTitle: "Publishing Details",
        details: [
          { label: "Video", value: videoTitle },
          { label: "Platform", value: platform },
          { label: "Published At", value: params.publishedAt || new Date().toISOString() },
          { label: "Status", value: "Successfully Published" },
        ],
        calloutTitle: "Next Step",
        calloutBody:
          "Your audience can now watch your content. You can track available performance metrics from your dashboard.",
        ctaLabel: "Watch Your Published Video",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard/videos`,
        closingLines: ["Keep creating. Keep growing!", "Team YouTubeAuto.ai"],
      });
      return { template: "video_published", subject: "Congratulations! Your Video Is Live!", ...rendered };
    }

    case "upload_failed": {
      const rendered = renderEmailShell({
        preheader: `Upload failed for "${videoTitle}" on ${platform}.`,
        eyebrow: "Action Required",
        heading: "Video Upload Failed - Action Required",
        userName,
        paragraphs: ["Unfortunately, we couldn't publish your video."],
        detailsTitle: "Video Details",
        details: [
          { label: "Video", value: videoTitle },
          { label: "Platform", value: platform },
          { label: "Status", value: "Upload Failed" },
        ],
        calloutTitle: "What happened?",
        calloutBody: params.errorMessage || "Provider upload failed. Reconnect your channel or retry from the dashboard.",
        ctaLabel: "Retry Upload",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard/videos`,
        closingLines: [
          "Your project and generated video have been preserved, where available. If the problem continues, contact our support team.",
          "Team YouTubeAuto.ai",
        ],
      });
      return { template: "upload_failed", subject: "Video Upload Failed - Action Required", ...rendered };
    }

    case "scheduled_reminder": {
      const rendered = renderEmailShell({
        preheader: `"${videoTitle}" is scheduled for ${platform}.`,
        eyebrow: "Schedule Confirmed",
        heading: "Your Video Is Scheduled!",
        userName,
        paragraphs: ["Your video has been successfully scheduled."],
        detailsTitle: "Schedule Details",
        details: [
          { label: "Video", value: videoTitle },
          { label: "Platform", value: platform },
          { label: "Date", value: params.scheduledDate || "Upcoming" },
          { label: "Time", value: params.scheduledTime || "Configured slot" },
          { label: "Timezone", value: params.timezone || "Asia/Kolkata (IST)" },
        ],
        calloutTitle: "Workflow",
        calloutBody:
          "We'll process your video according to your selected workflow. You can review or update your schedule anytime.",
        ctaLabel: "Manage Schedule",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard/schedule`,
        closingLines: ["Team YouTubeAuto.ai"],
      });
      return { template: "scheduled_reminder", subject: "Your Video Is Scheduled!", ...rendered };
    }

    case "weekly_report": {
      const rendered = renderEmailShell({
        preheader: "Your weekly YouTubeAuto.ai content performance report.",
        eyebrow: "Weekly Digest",
        heading: "Your Weekly Creator Report Is Here!",
        userName,
        paragraphs: ["Here's your YouTubeAuto.ai weekly content report."],
        detailsTitle: "Your Weekly Performance",
        details: [
          { label: "Videos Generated", value: String(params.videosGenerated ?? 0) },
          { label: "Videos Published", value: String(params.videosPublished ?? 0) },
          { label: "Failed Uploads", value: String(params.failedUploads ?? 0) },
          { label: "Total Views", value: String(params.totalViews ?? 0) },
          { label: "Watch Time", value: params.watchTime || "0m" },
        ],
        calloutTitle: "Data Source",
        calloutBody: "These figures are based on the available connected platform analytics.",
        ctaLabel: "View Full Analytics",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard/analytics`,
        closingLines: ["Keep up the great work!", "Team YouTubeAuto.ai"],
      });
      return { template: "weekly_report", subject: "Your Weekly Creator Report Is Here!", ...rendered };
    }

    case "test_email":
    default: {
      const rendered = renderEmailShell({
        preheader: "Test notification confirming Resend email delivery.",
        eyebrow: "System Verification",
        heading: "Email Notification System Test",
        userName,
        paragraphs: [
          "Your YouTubeAuto.ai email notification system has been successfully tested.",
          "This confirms that the email service accepted your test notification.",
        ],
        bulletsTitle: "Notification Events Supported",
        bullets: [
          "Admin approval notifications.",
          "Video publishing confirmations.",
          "Upload failure alerts.",
          "Video generation updates.",
          "Scheduling notifications.",
        ],
        detailsTitle: "Test Details",
        details: [
          { label: "Service", value: "Resend" },
          { label: "Status", value: "Test Email Sent" },
          { label: "Date", value: params.sentAt || new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) },
        ],
        ctaLabel: "Go to Your Dashboard",
        ctaHref: params.ctaUrl || `${baseUrl}/dashboard`,
        closingLines: ["Thank you for using YouTubeAuto.ai!", "Team YouTubeAuto.ai"],
        footerNote:
          "Please note: This is a test notification. Actual event notifications are triggered separately when the corresponding workflow events occur.",
      });
      return { template: "test_email", subject: "YouTubeAuto.ai Email System Test", ...rendered };
    }
  }
}

export async function sendYouTubeAutoEmail(params: {
  to: string;
  template: EmailTemplateKey;
  userName?: string;
  videoTitle?: string;
  duration?: string;
  resolution?: string;
  platform?: string;
  approvedAt?: string;
  publishedAt?: string;
  rejectionReason?: string;
  errorMessage?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  timezone?: string;
  videosGenerated?: number;
  videosPublished?: number;
  failedUploads?: number;
  totalViews?: string | number;
  watchTime?: string;
  sentAt?: string;
  ctaUrl?: string;
}): Promise<EmailDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, mode: "disabled", error: "RESEND_API_KEY missing" };
  }

  const built = buildYouTubeAutoEmail(params);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: [params.to],
        subject: built.subject,
        html: built.html,
        text: built.text,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      return { sent: false, mode: "failed", error: `Resend ${res.status}: ${detail}` };
    }

    const json = (await res.json().catch(() => ({}))) as { id?: string };
    return { sent: true, mode: "live", id: json.id, error: null };
  } catch (err) {
    return {
      sent: false,
      mode: "failed",
      error: err instanceof Error ? err.message : "Email transport error",
    };
  }
}

// Backward-compatible wrapper for existing callers
export async function sendReviewNotificationEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ sent: boolean; error: string | null }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, error: "RESEND_API_KEY missing; saved in dashboard only" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      return { sent: false, error: `Resend ${res.status}: ${detail}` };
    }

    return { sent: true, error: null };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Email transport error",
    };
  }
}