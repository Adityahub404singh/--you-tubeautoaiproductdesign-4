import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { sendYouTubeAutoEmail } from "@/lib/email/review-notify";
import { getValidYouTubeAccessToken } from "@/lib/yt-access-token";
import { publishRecordToInstagram } from "@/lib/instagram-publish";

/**
 * Shared YouTube publisher used by the cron / orchestrator.
 * - Uses getValidYouTubeAccessToken() (auto refresh), same as the manual Post route.
 * - NEVER marks a record "published" unless YouTube returned a video id.
 * - Only handles youtube / youtube-shorts records (Instagram is not implemented here).
 */

export const YOUTUBE_PLATFORMS = ["youtube", "youtube-shorts"];
export const INSTAGRAM_PLATFORMS = ["instagram", "instagram-reels"];
const AUTO_PUBLISH_STATES = ["approved", "scheduled"];
const MAX_ATTEMPTS = 3;
const CLAIM_TTL_MS = 10 * 60_000;
const DOWNLOAD_TIMEOUT_MS = 45_000;

type Meta = Record<string, unknown>;

export type PublishResult =
  | { ok: true; publishId: string; youtubeVideoId: string; youtubeUrl: string; sha256: string }
  | { ok: false; status: number; error: string; code: string; retryable: boolean };

function parseMeta(raw: string | null | undefined): Meta {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Meta) : {};
  } catch {
    return {};
  }
}

function metaStr(meta: Meta, key: string): string {
  const v = meta[key];
  return typeof v === "string" ? v.trim() : "";
}

function projectVideoUrl(project: unknown): string {
  const raw = (project as { settingsJson?: string | null } | null)?.settingsJson;
  if (!raw) return "";
  const s = parseMeta(raw);
  return metaStr(s, "videoUrl") || metaStr(s, "outputUrl");
}

export function resolveVideoUrl(meta: Meta, project: unknown): string {
  return metaStr(meta, "videoUrl") || projectVideoUrl(project);
}

function localPathFor(videoUrl: string, meta: Meta): string {
  const explicit = metaStr(meta, "localFilePath");
  if (explicit && existsSync(explicit)) return explicit;
  if (videoUrl.startsWith("/")) {
    const candidate = path.join(process.cwd(), "public", videoUrl);
    if (existsSync(candidate)) return candidate;
  }
  return "";
}

async function loadVideoBytes(videoUrl: string, meta: Meta): Promise<Buffer | null> {
  const local = localPathFor(videoUrl, meta);
  if (local) return readFile(local);
  if (/^https?:\/\//i.test(videoUrl)) {
    const res = await fetch(videoUrl, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  }
  return null;
}

function hashtagsFor(meta: Meta): string {
  const raw = metaStr(meta, "hashtags");
  return raw || "#shorts #viral";
}

function tagsFor(meta: Meta, hashtags: string): string[] {
  if (Array.isArray(meta.tags)) {
    const t = meta.tags.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
    if (t.length) return t.map((x) => x.replace(/^#/, "").trim()).slice(0, 15);
  }
  return hashtags
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#/, "").trim())
    .filter(Boolean)
    .slice(0, 15);
}

type LoadedRecord = NonNullable<Awaited<ReturnType<typeof loadRecord>>>;

function loadRecord(id: string, userId?: string) {
  return prisma.publishRecord.findFirst({
    where: { id, ...(userId ? { userId } : {}) },
    include: { project: true, user: { select: { email: true, name: true } } },
  });
}

async function failRecord(
  rec: LoadedRecord,
  prevMeta: Meta,
  title: string,
  code: string,
  message: string,
  status: number,
  retryable: boolean
): Promise<PublishResult> {
  const attempts = (rec.retryCount || 0) + 1;
  const giveUp = !retryable || attempts >= MAX_ATTEMPTS;

  await prisma.publishRecord.update({
    where: { id: rec.id },
    data: {
      ...(giveUp ? { state: "failed" } : {}),
      errorCode: code,
      retryCount: { increment: 1 },
      metadataJson: JSON.stringify({
        ...prevMeta,
        lastError: message,
        lastErrorCode: code,
        publishClaimedAt: undefined,
        ...(giveUp ? { failedAt: new Date().toISOString() } : {}),
      }),
    },
  });

  if (giveUp && rec.user?.email) {
    void sendYouTubeAutoEmail({
      to: rec.user.email,
      template: "upload_failed",
      userName: rec.user.name || "Creator",
      videoTitle: title,
      platform: "YouTube Shorts",
      errorMessage: message,
    }).catch(() => undefined);
  }
  return { ok: false, status, error: message, code, retryable: retryable && !giveUp };
}

export async function publishRecordToYouTube(params: {
  publishRecordId: string;
  userId?: string;
  forcePost?: boolean;
}): Promise<PublishResult> {
  const { publishRecordId, userId, forcePost = false } = params;

  const rec = await loadRecord(publishRecordId, userId);
  if (!rec) {
    return { ok: false, status: 404, error: "Publish record not found.", code: "NOT_FOUND", retryable: false };
  }
  if (!YOUTUBE_PLATFORMS.includes(String(rec.platform))) {
    return {
      ok: false,
      status: 400,
      error: `Platform "${rec.platform}" is not supported by the YouTube publisher.`,
      code: "UNSUPPORTED_PLATFORM",
      retryable: false,
    };
  }

  const prevMeta = parseMeta(rec.metadataJson);
  const project = rec.project as { title?: string | null; topic?: string | null } | null;
  const title = (metaStr(prevMeta, "title") || project?.title || project?.topic || "YouTube Short").trim();
  const hashtags = hashtagsFor(prevMeta);
  const description = (
    metaStr(prevMeta, "description") || `${title}\n\n${hashtags}${/#shorts/i.test(hashtags) ? "" : " #Shorts"}`
  ).slice(0, 4900);
  const tags = tagsFor(prevMeta, hashtags);

  try {
    const videoUrl = resolveVideoUrl(prevMeta, rec.project);
    if (!videoUrl) {
      return failRecord(rec, prevMeta, title, "NO_VIDEO_URL", "Render finished nahi hua ya video URL missing hai.", 409, true);
    }

    const bytes = await loadVideoBytes(videoUrl, prevMeta);
    if (!bytes || bytes.length === 0) {
      return failRecord(
        rec,
        prevMeta,
        title,
        "NO_VIDEO_FILE",
        "Video file load nahi ho saki (local file ya cloud URL download fail).",
        404,
        true
      );
    }

    const sha256 = createHash("sha256").update(bytes).digest("hex");

    if (!forcePost) {
      const published = await prisma.publishRecord.findMany({
        where: { userId: rec.userId, platform: { in: YOUTUBE_PLATFORMS }, state: "published" },
        select: { id: true, metadataJson: true },
      });
      const dup = published.some((r: { id: string; metadataJson: string }) => {
        if (r.id === rec.id) return false;
        const m = parseMeta(r.metadataJson);
        return metaStr(m, "fileSha256") === sha256 || (videoUrl !== "" && metaStr(m, "videoUrl") === videoUrl);
      });
      if (dup) {
        return failRecord(rec, prevMeta, title, "DUPLICATE_SHA256", "Ye video pehle se YouTube par published hai (duplicate blocked).", 409, false);
      }
    }

    const token = await getValidYouTubeAccessToken(rec.userId);
    if (!token) {
      return failRecord(rec, prevMeta, title, "YT_NOT_CONNECTED", "YouTube account connected nahi hai ya token expire hai. Dobara connect karein.", 400, false);
    }

    const init = (accessToken: string) =>
      fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": "video/mp4",
          "X-Upload-Content-Length": String(bytes.byteLength),
        },
        body: JSON.stringify({
          snippet: { title: title.slice(0, 95), description, tags, categoryId: "22" },
          status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
        }),
      });

    let activeToken = token;
    let initRes = await init(activeToken);
    if (initRes.status === 401) {
      const refreshed = await getValidYouTubeAccessToken(rec.userId, true);
      if (refreshed) {
        activeToken = refreshed;
        initRes = await init(activeToken);
      }
    }

    const uploadUrl = initRes.headers.get("location");
    if (!initRes.ok || !uploadUrl) {
      const errText = await initRes.text().catch(() => "");
      const retryable = initRes.status >= 500 || initRes.status === 429;
      return failRecord(
        rec,
        prevMeta,
        title,
        `YT_INIT_${initRes.status}`,
        `YouTube upload init failed (${initRes.status}): ${errText.slice(0, 200)}`,
        initRes.status === 401 ? 401 : 502,
        retryable
      );
    }

    const putRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${activeToken}`,
        "Content-Type": "video/mp4",
        "Content-Length": String(bytes.byteLength),
      },
      body: bytes as unknown as BodyInit,
    });
    const putJson = (await putRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };

    if (!putRes.ok || !putJson.id) {
      const retryable = putRes.status >= 500 || putRes.status === 429;
      return failRecord(
        rec,
        prevMeta,
        title,
        `YT_PUT_${putRes.status}`,
        `YouTube video upload failed (${putRes.status}): ${putJson.error?.message || "Unknown error"}`,
        502,
        retryable
      );
    }

    const youtubeVideoId = putJson.id;
    const youtubeUrl = `https://www.youtube.com/shorts/${youtubeVideoId}`;

    await prisma.publishRecord.update({
      where: { id: rec.id },
      data: {
        state: "published",
        userApproved: true,
        publishedAt: new Date(),
        externalId: youtubeVideoId,
        errorCode: null,
        metadataJson: JSON.stringify({
          ...prevMeta,
          videoUrl,
          fileSha256: sha256,
          youtubeVideoId,
          youtubeUrl,
          publishedVia: "shared-youtube-publish",
          publishClaimedAt: undefined,
          lastError: undefined,
          lastErrorCode: undefined,
        }),
      },
    });

    if (rec.user?.email) {
      void sendYouTubeAutoEmail({
        to: rec.user.email,
        template: "video_published",
        userName: rec.user.name || "Creator",
        videoTitle: title,
        platform: "YouTube Shorts",
        publishedAt: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
        ctaUrl: youtubeUrl,
      }).catch(() => undefined);
    }

    return { ok: true, publishId: rec.id, youtubeVideoId, youtubeUrl, sha256 };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected publish error";
    return failRecord(rec, prevMeta, title, "PUBLISH_EXCEPTION", message.slice(0, 240), 500, true);
  }
}

export interface PublishDueOptions {
  userId?: string;
  /** max uploads per call (serverless time limits) */
  limit?: number;
  /** do not START a new upload after this epoch ms */
  deadlineMs?: number;
  now?: Date;
}

export interface PublishDueResult {
  checked: number;
  published: Array<{ publishRecordId: string; youtubeUrl: string }>;
  failed: Array<{ publishRecordId: string; error: string; retryable: boolean }>;
  skipped: Array<{ publishRecordId: string; reason: string }>;
}

/**
 * Publishes records that are user-approved, rendered (videoUrl present) and whose
 * scheduledAt has passed. Records still waiting for user approval ("preview") are never touched.
 */
export async function publishDueRecords(options: PublishDueOptions = {}): Promise<PublishDueResult> {
  const { userId, limit = 2, deadlineMs, now = new Date() } = options;
  const result: PublishDueResult = { checked: 0, published: [], failed: [], skipped: [] };

  const candidates = await prisma.publishRecord.findMany({
    where: {
      platform: { in: [...YOUTUBE_PLATFORMS, ...INSTAGRAM_PLATFORMS] },
      state: { in: AUTO_PUBLISH_STATES },
      userApproved: true,
      scheduledAt: { lte: now },
      retryCount: { lt: MAX_ATTEMPTS },
      ...(userId ? { userId } : {}),
    },
    include: { project: true },
    orderBy: { scheduledAt: "asc" },
    take: 25,
  });
  result.checked = candidates.length;

  const blockedUsers = new Map<string, boolean>();
  let attempted = 0;

  for (const rec of candidates) {
    if (attempted >= limit || (deadlineMs && Date.now() > deadlineMs)) {
      result.skipped.push({ publishRecordId: rec.id, reason: "over-capacity" });
      continue;
    }

    if (!blockedUsers.has(rec.userId)) {
      const incident = await prisma.incident
        .findFirst({ where: { userId: rec.userId, status: "open", severity: "critical" }, select: { id: true } })
        .catch(() => null);
      blockedUsers.set(rec.userId, Boolean(incident));
    }
    if (blockedUsers.get(rec.userId)) {
      result.skipped.push({ publishRecordId: rec.id, reason: "critical-incident-open" });
      continue;
    }

    const meta = parseMeta(rec.metadataJson);
    const candidateUrl = resolveVideoUrl(meta, rec.project);
    if (!candidateUrl) {
      result.skipped.push({ publishRecordId: rec.id, reason: "waiting-for-render" });
      continue;
    }
    // Local-disk-only clips (e.g. /api/hypit/stream?file=...) cannot be uploaded by the server cron.
    // Skip them untouched: no retries, no failed state, no failure email.
    if (!/^https?:\/\//i.test(candidateUrl) && !localPathFor(candidateUrl, meta)) {
      result.skipped.push({ publishRecordId: rec.id, reason: "local-video-not-on-server" });
      continue;
    }

    const claimedAt = Date.parse(metaStr(meta, "publishClaimedAt"));
    if (Number.isFinite(claimedAt) && Date.now() - claimedAt < CLAIM_TTL_MS) {
      result.skipped.push({ publishRecordId: rec.id, reason: "claimed-by-another-run" });
      continue;
    }

    // compare-and-swap claim so two overlapping cron ticks never upload the same record twice
    const claim = await prisma.publishRecord.updateMany({
      where: { id: rec.id, state: { in: AUTO_PUBLISH_STATES }, metadataJson: rec.metadataJson },
      data: { metadataJson: JSON.stringify({ ...meta, publishClaimedAt: new Date().toISOString() }) },
    });
    if (claim.count === 0) {
      result.skipped.push({ publishRecordId: rec.id, reason: "claim-lost" });
      continue;
    }

    attempted += 1;
    const isIg = INSTAGRAM_PLATFORMS.includes(String(rec.platform));
    const res = isIg
      ? await publishRecordToInstagram({ publishRecordId: rec.id, userId: rec.userId })
      : await publishRecordToYouTube({ publishRecordId: rec.id, userId: rec.userId });
    if (res.ok) {
      const pubUrl = "youtubeUrl" in res ? res.youtubeUrl : (res.permalink ?? "");
      result.published.push({ publishRecordId: rec.id, youtubeUrl: pubUrl });
    } else {
      const canRetry = "retryable" in res ? Boolean(res.retryable) : res.status >= 500 || res.status === 429;
      result.failed.push({ publishRecordId: rec.id, error: res.error, retryable: canRetry });
    }
  }

  return result;
}
