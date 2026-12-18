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
        from: process.env.EMAIL_FROM || "YouTubeAuto.ai <noreply@youtubeauto.ai>",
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
    return { sent: false, error: err instanceof Error ? err.message : "Email transport error" };
  }
}
