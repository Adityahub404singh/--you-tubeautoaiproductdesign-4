import { NextRequest, NextResponse } from "next/server";
import { mkdir, open, readdir, readFile, writeFile, stat, rm } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 300;

const execFileAsync = promisify(execFile);
const ROOT = process.env.VERCEL === "1" ? "/tmp" : process.cwd();
const LIBRARY = path.join(ROOT, "hypit-references");
const MAX_BYTES = 500 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4", ".m4v": "video/x-m4v", ".mov": "video/quicktime",
  ".webm": "video/webm", ".mkv": "video/x-matroska", ".avi": "video/x-msvideo",
};

type Brief = Record<string, unknown>;

function safeText(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, 4000) : fallback;
}
function safeId(value: string) {
  return /^[a-f0-9-]{36}$/i.test(value);
}
function ownerFolder(userId: string) {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "_");
}
async function currentUserId() {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id || null;
}
async function loadRecord(userId: string, id: string) {
  if (!safeId(id)) return null;
  try { return JSON.parse(await readFile(path.join(LIBRARY, ownerFolder(userId), id, "reference.json"), "utf8")); }
  catch { return null; }
}

function looksLikeVideo(head: Buffer, ext: string) {
  if ([".mp4", ".m4v", ".mov"].includes(ext)) return head.subarray(4, 8).toString("ascii") === "ftyp";
  if ([".webm", ".mkv"].includes(ext)) return head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (ext === ".avi") return head.subarray(0, 4).toString("ascii") === "RIFF" && head.subarray(8, 11).toString("ascii") === "AVI";
  return false;
}

function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\/+/, "").split("/")[0];
      return id && id.length >= 6 ? id : null;
    }
    if (u.hostname.includes("youtube.com")) {
      if (u.pathname.startsWith("/shorts/")) {
        const id = u.pathname.replace("/shorts/", "").split("/")[0];
        return id && id.length >= 6 ? id : null;
      }
      const v = u.searchParams.get("v");
      return v && v.length >= 6 ? v : null;
    }
  } catch {}
  return null;
}

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const userDir = path.join(LIBRARY, ownerFolder(userId));
    await mkdir(userDir, { recursive: true });
    const dirs = await readdir(userDir, { withFileTypes: true });
    const references: any[] = [];
    for (const dir of dirs) {
      if (!dir.isDirectory() || !safeId(dir.name)) continue;
      const record = await loadRecord(userId, dir.name);
      if (record) references.push(record);
    }
    references.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return NextResponse.json({ references }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Hypit references GET warning:", err);
    return NextResponse.json({ references: [] }, { headers: { "cache-control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let folder = "";
  try {
    const contentType = request.headers.get("content-type") || "";

    // MODE A: Video Link Import (YouTube URL or Direct MP4/Video URL)
    if (contentType.includes("application/json")) {
      const body = await request.json();
      const rawUrl = safeText(body.videoUrl);
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        return NextResponse.json({ error: "Valid video link (https://...) daalein." }, { status: 400 });
      }

      const id = randomUUID();
      folder = path.join(LIBRARY, ownerFolder(userId), id);
      await mkdir(folder, { recursive: true });
      const videoPath = path.join(folder, "reference.mp4");
      const ytId = extractYouTubeId(rawUrl);

      let resolvedTitle = safeText(body.title);
      if (ytId && !resolvedTitle) {
        try {
          const oembedRes = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`,
            { signal: AbortSignal.timeout(8000) }
          );
          if (oembedRes.ok) {
            const oembed = await oembedRes.json();
            if (oembed?.title) resolvedTitle = String(oembed.title).slice(0, 180);
          }
        } catch {}
      }

      let downloaded = false;
      // 1. Try direct HTTP video stream download (MP4/MOV/WEBM links)
      if (!ytId) {
        const res = await fetch(rawUrl, { signal: AbortSignal.timeout(45000) });
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (res.ok && res.body && (ct.startsWith("video/") || ct.includes("octet-stream") || /\.(mp4|mov|webm|mkv)(\?|$)/i.test(rawUrl))) {
          await pipeline(Readable.fromWeb(res.body as never), createWriteStream(videoPath, { flags: "wx" }));
          const st = await stat(videoPath);
          if (st.size > 1024 && st.size <= MAX_BYTES) downloaded = true;
        }
      }

      // 2. Try yt-dlp if available on server (works locally & on custom Node hosts for YouTube/Instagram links)
      if (!downloaded) {
        try {
          await execFileAsync(
            "yt-dlp",
            ["-f", "best[ext=mp4][height<=720]/best[ext=mp4]/best", "--max-filesize", "200M", "-o", videoPath, rawUrl],
            { timeout: 90000, windowsHide: true }
          );
          const st = await stat(videoPath).catch(() => null);
          if (st && st.size > 1024) downloaded = true;
        } catch {}
      }

      if (!downloaded) {
        await rm(folder, { recursive: true, force: true }).catch(() => undefined);
        return NextResponse.json(
          {
            error: ytId
              ? "Server par YouTube direct stream blocked hai - is link ka MP4 download karke upload karein ya direct .mp4 video link paste karein."
              : "Is URL se playable MP4 video download nahi ho paya. Kripya direct .mp4 video link dein ya file upload karein.",
          },
          { status: 422 }
        );
      }

      const fileStat = await stat(videoPath);
      const finalTitle = resolvedTitle || (ytId ? `YouTube Video (${ytId})` : "Linked Video Reference");
      const brief: Brief = typeof body.brief === "object" && body.brief ? body.brief : {};
      const normalizedBrief = {
        goal: safeText(brief.goal, "Create a new video inspired by the linked video."),
        audience: safeText(brief.audience),
        platform: safeText(brief.platform, "YouTube"),
        aspectRatio: safeText(brief.aspectRatio, "9:16"),
        targetDuration: safeText(brief.targetDuration, "25 seconds"),
        keep: safeText(brief.keep),
        change: safeText(brief.change),
        notes: safeText(brief.notes, `Imported from URL: ${rawUrl}`),
      };
      const relativePath = path.relative(ROOT, videoPath).split(path.sep).join("/");
      const createdAt = new Date().toISOString();
      const record = {
        id,
        title: finalTitle,
        originalName: ytId ? `youtube_${ytId}.mp4` : path.basename(new URL(rawUrl).pathname || "linked_video.mp4"),
        sourceUrl: rawUrl,
        relativePath,
        size: fileStat.size,
        mimeType: "video/mp4",
        createdAt,
        brief: normalizedBrief,
      };
      await writeFile(path.join(folder, "reference.json"), JSON.stringify(record, null, 2), "utf8");
      return NextResponse.json({ reference: record }, { status: 201 });
    }

    // MODE B: Multipart File Upload
    const form = await request.formData();
    const video = form.get("video");
    if (!(video instanceof File)) return NextResponse.json({ error: "Select a video file first." }, { status: 400 });
    if (video.size <= 0 || video.size > MAX_BYTES) return NextResponse.json({ error: "Video must be between 1 byte and 500 MB." }, { status: 413 });
    const originalName = path.basename(video.name).replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 180);
    const ext = path.extname(originalName).toLowerCase();
    if (!MIME_BY_EXT[ext] || (video.type && !video.type.startsWith("video/"))) {
      return NextResponse.json({ error: "Supported video formats: MP4, MOV, M4V, WEBM, MKV, AVI." }, { status: 415 });
    }
    let brief: Brief = {};
    try { brief = JSON.parse(safeText(form.get("brief")) || "{}"); }
    catch { return NextResponse.json({ error: "Brief data is invalid." }, { status: 400 }); }

    const id = randomUUID();
    folder = path.join(LIBRARY, ownerFolder(userId), id);
    await mkdir(folder, { recursive: true });
    const videoPath = path.join(folder, `reference${ext}`);
    await pipeline(Readable.fromWeb(video.stream() as never), createWriteStream(videoPath, { flags: "wx" }));

    const handle = await open(videoPath, "r");
    const head = Buffer.alloc(16);
    await handle.read(head, 0, 16, 0);
    await handle.close();
    if (!looksLikeVideo(head, ext)) {
      await rm(folder, { recursive: true, force: true });
      return NextResponse.json({ error: "The file content is not a valid video container." }, { status: 415 });
    }

    const fileStat = await stat(videoPath);
    const title = safeText(form.get("title"), originalName.replace(/\.[^.]+$/, "")) || "Untitled reference";
    const normalizedBrief = {
      goal: safeText(brief.goal, "Create a new video inspired by the reference structure."),
      audience: safeText(brief.audience), platform: safeText(brief.platform, "YouTube"),
      aspectRatio: safeText(brief.aspectRatio, "16:9"), targetDuration: safeText(brief.targetDuration, "60-90 seconds"),
      keep: safeText(brief.keep), change: safeText(brief.change), notes: safeText(brief.notes),
    };
    const relativePath = path.relative(ROOT, videoPath).split(path.sep).join("/");
    const createdAt = new Date().toISOString();
    const record = { id, title, originalName, relativePath, size: fileStat.size, mimeType: MIME_BY_EXT[ext], createdAt, brief: normalizedBrief };

    await writeFile(path.join(folder, "reference.json"), JSON.stringify(record, null, 2), "utf8");
    return NextResponse.json({ reference: record }, { status: 201 });
  } catch (error) {
    if (folder) await rm(folder, { recursive: true, force: true }).catch(() => undefined);
    console.error("Hypit reference upload failed:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Video upload/import failed. Please try again." }, { status: 500 });
  }
}