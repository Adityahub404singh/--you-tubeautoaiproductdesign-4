import { prisma } from "@/lib/prisma";
import { sendYouTubeAutoEmail } from "@/lib/email/review-notify";

export type IgPublishResult =
  | { ok: true; publishId: string; igMediaId?: string; permalink?: string }
  | { ok: false; status: number; error: string };

function safeParseMeta(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function resolveProjectVideoUrl(project: unknown): string {
  const rawSettings = (project as { settingsJson?: string | null } | null)?.settingsJson;
  if (!rawSettings) return "";
  try {
    const parsed = JSON.parse(rawSettings) as Record<string, unknown>;
    return String(parsed.videoUrl || parsed.outputUrl || "").trim();
  } catch {
    return "";
  }
}

async function waitForIgContainerReady(
  creationId: string,
  accessToken: string,
  maxAttempts = 12
): Promise<{ ready: boolean; error?: string }> {
  for (let i = 0; i < maxAttempts; i++) {
    const statusRes = await fetch(
      `https://graph.facebook.com/v21.0/${creationId}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(15000) }
    );
    const statusJson = (await statusRes.json().catch(() => ({}))) as {
      status_code?: string;
      status?: string;
      error?: { message?: string };
    };
    if (!statusRes.ok) {
      return { ready: false, error: statusJson.error?.message || `IG status failed (${statusRes.status})` };
    }
    if (statusJson.status_code === "FINISHED") return { ready: true };
    if (statusJson.status_code === "ERROR") {
      return { ready: false, error: statusJson.status || "Instagram container processing failed." };
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  return { ready: false, error: "Instagram container timed out while processing video." };
}

export async function publishRecordToInstagram(params: {
  publishRecordId: string;
  userId?: string;
}): Promise<IgPublishResult> {
  const { publishRecordId, userId } = params;

  const existing = await prisma.publishRecord.findFirst({
    where: { id: publishRecordId, ...(userId ? { userId } : {}) },
    include: { project: true, user: { select: { email: true, name: true } } },
  });

  if (!existing) {
    return { ok: false, status: 404, error: "Publish record not found." };
  }

  const prevMeta = safeParseMeta(existing.metadataJson);
  const videoUrl = String(prevMeta.videoUrl || resolveProjectVideoUrl(existing.project) || "").trim();
  const title = String(prevMeta.title || existing.project?.title || existing.project?.topic || "Reel").trim();
  const caption = String(
    prevMeta.caption ||
      `${title}\n\n${String(prevMeta.hashtags || "#reels #shorts #viral")}`.trim()
  ).slice(0, 2200);

  if (!/^https?:\/\//i.test(videoUrl)) {
    const errMsg = "Instagram Reels requires a public HTTPS video URL (such as Cloudinary).";
    await prisma.publishRecord.update({
      where: { id: existing.id },
      data: {
        errorCode: "IG_NEEDS_CLOUD_URL",
        metadataJson: JSON.stringify({ ...prevMeta, lastError: errMsg }),
      },
    });
    return { ok: false, status: 400, error: errMsg };
  }

  const account = await prisma.socialAccount.findFirst({
    where: {
      userId: existing.userId,
      provider: { in: ["instagram", "instagram-reels", "meta"] },
      isConnected: true,
    },
  });

  const accAny = account as {
    accessToken?: string | null;
    providerAccountId?: string | null;
    metadataJson?: string | null;
  } | null;
  const accMeta = safeParseMeta(accAny?.metadataJson);
  const igUserId = String(accAny?.providerAccountId || accMeta.igUserId || accMeta.instagramBusinessId || "").trim();
  const accessToken = String(accAny?.accessToken || "").trim();

  if (!account || !accessToken || !igUserId) {
    const errMsg = "Instagram account is not connected or missing IG Business ID / access token.";
    await prisma.publishRecord.update({
      where: { id: existing.id },
      data: {
        state: "failed",
        errorCode: "IG_AUTH_MISSING",
        metadataJson: JSON.stringify({ ...prevMeta, lastError: errMsg, failedAt: new Date().toISOString() }),
      },
    });
    if (existing.user?.email) {
      void sendYouTubeAutoEmail({
        to: existing.user.email,
        template: "upload_failed",
        userName: existing.user.name || "Creator",
        videoTitle: title,
        platform: "Instagram Reels",
        errorMessage: errMsg,
      }).catch(() => undefined);
    }
    return { ok: false, status: 400, error: errMsg };
  }

  const createParams = new URLSearchParams({
    media_type: "REELS",
    video_url: videoUrl,
    caption,
    share_to_feed: "true",
    access_token: accessToken,
  });

  const createRes = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media`, {
    method: "POST",
    body: createParams,
    signal: AbortSignal.timeout(45000),
  });
  const createJson = (await createRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };

  if (!createRes.ok || !createJson.id) {
    const errMsg = `IG container failed (${createRes.status}): ${createJson.error?.message || "Unknown error"}`;
    await prisma.publishRecord.update({
      where: { id: existing.id },
      data: { state: "failed", errorCode: "IG_CONTAINER_FAILED", metadataJson: JSON.stringify({ ...prevMeta, lastError: errMsg }) },
    });
    return { ok: false, status: 502, error: errMsg };
  }

  const ready = await waitForIgContainerReady(createJson.id, accessToken);
  if (!ready.ready) {
    const errMsg = ready.error || "IG media not ready";
    await prisma.publishRecord.update({
      where: { id: existing.id },
      data: { state: "failed", errorCode: "IG_PROCESSING_FAILED", metadataJson: JSON.stringify({ ...prevMeta, lastError: errMsg }) },
    });
    return { ok: false, status: 502, error: errMsg };
  }

  const publishRes = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media_publish`, {
    method: "POST",
    body: new URLSearchParams({ creation_id: createJson.id, access_token: accessToken }),
    signal: AbortSignal.timeout(45000),
  });
  const publishJson = (await publishRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };

  if (!publishRes.ok || !publishJson.id) {
    const errMsg = `IG publish failed (${publishRes.status}): ${publishJson.error?.message || "Unknown error"}`;
    await prisma.publishRecord.update({
      where: { id: existing.id },
      data: { state: "failed", errorCode: "IG_PUBLISH_FAILED", metadataJson: JSON.stringify({ ...prevMeta, lastError: errMsg }) },
    });
    return { ok: false, status: 502, error: errMsg };
  }

  const mediaRes = await fetch(
    `https://graph.facebook.com/v21.0/${publishJson.id}?fields=permalink&access_token=${encodeURIComponent(accessToken)}`,
    { signal: AbortSignal.timeout(15000) }
  ).catch(() => null);
  const mediaJson = mediaRes
    ? ((await mediaRes.json().catch(() => ({}))) as { permalink?: string })
    : {};
  const permalink = mediaJson.permalink || undefined;

  await prisma.publishRecord.update({
    where: { id: existing.id },
    data: {
      state: "published",
      userApproved: true,
      publishedAt: new Date(),
      externalId: publishJson.id,
      errorCode: null,
      metadataJson: JSON.stringify({
        ...prevMeta,
        igMediaId: publishJson.id,
        ...(permalink ? { instagramUrl: permalink } : {}),
        publishedVia: "shared-instagram-publish",
      }),
    },
  });

  if (existing.user?.email) {
    void sendYouTubeAutoEmail({
      to: existing.user.email,
      template: "video_published",
      userName: existing.user.name || "Creator",
      videoTitle: title,
      platform: "Instagram Reels",
      publishedAt: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      ctaUrl: permalink,
    }).catch(() => undefined);
  }

  return { ok: true, publishId: existing.id, igMediaId: publishJson.id, permalink };
}