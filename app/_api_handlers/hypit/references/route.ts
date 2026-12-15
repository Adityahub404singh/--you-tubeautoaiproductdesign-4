import { downloadWithYtDlp } from "./ytdl";
import { enqueueYouTubeReference } from "@/lib/hypit-jobs";
import { writeFileSync, existsSync } from "node:fs";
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
void execFileAsync;

function getYtCookieArgs(): string[] {
  const b64 = process.env.YOUTUBE_COOKIES_B64?.trim();
  if (!b64) return [];
  try {
    const p = "/tmp/yt_cookies.txt";
    const decoded = Buffer.from(b64, "base64")
      .toString("utf8")
      .replace(/^\uFEFF/, "")
      .replace(/\r\n/g, "\n");
    writeFileSync(p, decoded, "utf8");
    return ["--cookies", p];
  } catch {
    return [];
  }
}
void getYtCookieArgs;

function resolveYtDlpBin() {
  if (existsSync("/usr/local/bin/yt-dlp")) return "/usr/local/bin/yt-dlp";
  if (existsSync("/usr/bin/yt-dlp")) return "/usr/bin/yt-dlp";
  return "yt-dlp";
}

function resolveFfmpegDir() {
  if (existsSync("/usr/bin/ffmpeg")) return "/usr/bin";
  if (existsSync("/usr/local/bin/ffmpeg")) return "/usr/local/bin";
  return "";
}

const ROOT = process.env.VERCEL ? "/tmp" : process.cwd();
const LIBRARY = path.join(ROOT, "hypit-references");
const MAX_BYTES = 500 * 1024 * 1024;
const MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4v": "video/x-m4v",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".avi": "video/x-msvideo",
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

async function currentUserId(req?: NextRequest) {
  const hdr = req?.headers.get("x-worker-user-id");
  if (hdr && req?.headers.get("x-render-worker-proxy") === "1") return hdr;
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id || null;
}

async function loadRecord(userId: string, id: string) {
  if (!safeId(id)) return null;
  try {
    return JSON.parse(await readFile(path.join(LIBRARY, ownerFolder(userId), id, "reference.json"), "utf8"));
  } catch {
    return null;
  }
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

async function proxyToRenderWorker(
  request: NextRequest,
  method: string,
  verifiedUserId?: string | null,
  rawBody?: ArrayBuffer | null
) {
  const workerUrl = (process.env.RENDER_WORKER_URL || "").replace(/\/+$/, "");
  if (!workerUrl || request.headers.get("x-render-worker-proxy") === "1") return null;
  try {
    const headers: Record<string, string> = {
      "x-render-worker-proxy": "1",
      ...(verifiedUserId ? { "x-worker-user-id": verifiedUserId } : {}),
      cookie: request.headers.get("cookie") || "",
    };
    const ct = request.headers.get("content-type");
    if (ct) headers["content-type"] = ct;
    if (method === "POST") {
      await fetch(`${workerUrl}/api/health`, { method: "GET", signal: AbortSignal.timeout(8000) }).catch(() => {});
    }
    const init: RequestInit = {
      method,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(method === "GET" ? 35000 : 50000),
    };
    if (method !== "GET" && method !== "HEAD" && rawBody) {
      init.body = rawBody.slice(0);
    }
    const upstream = await fetch(`${workerUrl}/api/hypit/references${request.nextUrl.search}`, init);
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: {
        "content-type": upstream.headers.get("content-type") || "application/json",
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    console.warn("[hypit/references] worker proxy fallback:", err instanceof Error ? err.message : String(err));
    return null;
  }
}

export async function GET(request: NextRequest) {
  const uid = await currentUserId(request);
  const proxied = await proxyToRenderWorker(request, "GET", uid);
  if (proxied) return proxied;

  const userId = uid;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const userDir = path.join(LIBRARY, ownerFolder(userId));
    await mkdir(userDir, { recursive: true });
    const dirs = await readdir(userDir, { withFileTypes: true });
    const references: unknown[] = [];
    const seenUrls = new Set<string>();
    for (const dir of dirs) {
      if (!dir.isDirectory() || !safeId(dir.name)) continue;
      const record = await loadRecord(userId, dir.name);
      if (!record || (record.size && record.size < 10240)) continue;
      if (record.status === "failed" && Date.now() - Date.parse(String(record.createdAt || 0)) > 3 * 60 * 1000) continue;
      if (record.sourceUrl && seenUrls.has(record.sourceUrl)) continue;
      if (record.sourceUrl) seenUrls.add(record.sourceUrl);
      references.push(record);
    }
    references.sort((a: unknown, b: unknown) => {
      const da = Date.parse(String((a as { createdAt?: string })?.createdAt || 0));
      const db = Date.parse(String((b as { createdAt?: string })?.createdAt || 0));
      return db - da;
    });
    return NextResponse.json({ references }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ references: [] }, { headers: { "cache-control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  const uid = await currentUserId(request);
  const rawBody = await request.arrayBuffer();
  const proxied = await proxyToRenderWorker(request, "POST", uid, rawBody);
  if (proxied) return proxied;

  // On Vercel the heavy work (yt-dlp, ffmpeg, big files) can never finish inside its 60s limit.
  // If the Render worker did not answer, say so in clean JSON instead of timing out with an HTML error page.
  if (process.env.VERCEL && (process.env.RENDER_WORKER_URL || "").trim()) {
    return NextResponse.json(
      { error: "Video server (Render) abhi jawab nahi de raha. 1 minute baad dobara try karein." },
      { status: 503 }
    );
  }

  const userId = uid;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const startedAt = Date.now();
  const budgetMs = process.env.VERCEL ? 45000 : 240000;
  const remainingMs = () => Math.max(2000, budgetMs - (Date.now() - startedAt));

  let folder = "";
  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const rawText = new TextDecoder().decode(rawBody);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(rawText || "{}") as Record<string, unknown>;
      } catch {
        return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
      }
      const rawUrl = safeText(body.videoUrl);
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        return NextResponse.json({ error: "Valid video link (https://...) daalein." }, { status: 400 });
      }

      const userDir = path.join(LIBRARY, ownerFolder(userId));
      await mkdir(userDir, { recursive: true });
      const existingDirs = await readdir(userDir, { withFileTypes: true }).catch(() => []);
      for (const d of existingDirs) {
        if (!d.isDirectory() || !safeId(d.name)) continue;
        const prev = await loadRecord(userId, d.name);
        if (prev && prev.sourceUrl === rawUrl && Number(prev.size || 0) > 10240) {
          return NextResponse.json({ reference: prev }, { status: 200 });
        }
      }

      const id = randomUUID();
      folder = path.join(userDir, id);
      await mkdir(folder, { recursive: true });
      const videoPath = path.join(folder, "reference.mp4");
      const ytId = extractYouTubeId(rawUrl);

      let resolvedTitle = safeText(body.title);
      if (ytId && !resolvedTitle) {
        try {
          const oembedRes = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`,
            { signal: AbortSignal.timeout(Math.min(6000, remainingMs())) }
          );
          if (oembedRes.ok) {
            const oembed = await oembedRes.json();
            if (oembed?.title) resolvedTitle = String(oembed.title).slice(0, 180);
          }
        } catch {}
      }

      // YouTube links: hand over to the home worker (residential IP) when it is online.
      if (ytId) {
        const queued = await enqueueYouTubeReference({
          userId,
          id,
          folder,
          rawUrl,
          ytId,
          title: resolvedTitle,
          brief: body.brief,
        });
        if (queued) return NextResponse.json(queued.body, { status: queued.status });
      }

      let downloaded = false;
      if (!ytId) {
        try {
          const res = await fetch(rawUrl, { signal: AbortSignal.timeout(Math.min(25000, remainingMs())) });
          const ct = (res.headers.get("content-type") || "").toLowerCase();
          if (
            res.ok &&
            res.body &&
            (ct.startsWith("video/") || ct.includes("octet-stream") || /\.(mp4|mov|webm|mkv)(\?|$)/i.test(rawUrl))
          ) {
            await pipeline(Readable.fromWeb(res.body as never), createWriteStream(videoPath, { flags: "wx" }));
            const st = await stat(videoPath);
            if (st.size > 10240 && st.size <= MAX_BYTES) downloaded = true;
          }
        } catch {}
      }

      let ytErrMsg = "";
      if (!downloaded && ytId && remainingMs() > 8000) {
        const pipedHosts = ["https://pipedapi.kavin.rocks", "https://pipedapi.tokhmi.xyz", "https://api.piped.yt"];
        for (const host of pipedHosts) {
          if (remainingMs() < 6000) break;
          try {
            const pRes = await fetch(`${host}/streams/${encodeURIComponent(ytId)}`, {
              signal: AbortSignal.timeout(Math.min(6000, remainingMs())),
            });
            if (!pRes.ok) continue;
            const pData = await pRes.json();
            const streams = Array.isArray(pData?.videoStreams) ? pData.videoStreams : [];
            const muxed = streams
              .filter(
                (s: { url?: string; videoOnly?: boolean; mimeType?: string }) =>
                  s?.url && !s.videoOnly && String(s.mimeType || "").includes("mp4")
              )
              .sort((a: { height?: number }, b: { height?: number }) => (Number(b.height) || 0) - (Number(a.height) || 0))[0];
            if (muxed?.url && remainingMs() > 5000) {
              const vRes = await fetch(muxed.url, {
                signal: AbortSignal.timeout(Math.min(18000, remainingMs())),
              });
              if (vRes.ok && vRes.body) {
                await pipeline(Readable.fromWeb(vRes.body as never), createWriteStream(videoPath, { flags: "w" }));
                const st = await stat(videoPath).catch(() => null);
                if (st && st.size > 10240 && st.size <= MAX_BYTES) {
                  downloaded = true;
                  break;
                }
              }
            }
          } catch {}
        }
      }

      if (!downloaded && process.env.YT_WORKER_URL && remainingMs() > 10000) {
        try {
          const workerBase = process.env.YT_WORKER_URL.replace(/\/$/, "");
          const workerKey = process.env.YT_WORKER_KEY || "";
          const callRes = await fetch(`${workerBase}/gradio_api/call/download_video`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: [rawUrl, workerKey] }),
            signal: AbortSignal.timeout(Math.min(12000, remainingMs())),
          });
          if (callRes.ok) {
            const callJson = await callRes.json().catch(() => ({}));
            const eventId = typeof callJson?.event_id === "string" ? callJson.event_id : "";
            if (eventId && remainingMs() > 6000) {
              const streamRes = await fetch(
                `${workerBase}/gradio_api/call/download_video/${encodeURIComponent(eventId)}`,
                { signal: AbortSignal.timeout(Math.min(18000, remainingMs())) }
              );
              const streamText = await streamRes.text();
              let fileUrl = "";
              for (const line of streamText.split("\n")) {
                if (!line.startsWith("data:")) continue;
                const rawPayload = line.slice(5).trim();
                if (!rawPayload || rawPayload === "null") continue;
                try {
                  const parsedArr = JSON.parse(rawPayload);
                  const fileObj = Array.isArray(parsedArr) ? parsedArr[0] : null;
                  const candidate =
                    (typeof fileObj?.url === "string" && fileObj.url) ||
                    (typeof fileObj?.path === "string" && fileObj.path) ||
                    "";
                  if (candidate) {
                    fileUrl = candidate.startsWith("http")
                      ? candidate
                      : `${workerBase}/gradio_api/file=${encodeURIComponent(candidate.replace(/^\/+/, ""))}`;
                  }
                } catch {}
              }
              if (fileUrl && remainingMs() > 6000) {
                const mp4Res = await fetch(fileUrl, {
                  signal: AbortSignal.timeout(Math.min(18000, remainingMs())),
                });
                if (mp4Res.ok && mp4Res.body) {
                  await pipeline(Readable.fromWeb(mp4Res.body as never), createWriteStream(videoPath, { flags: "w" }));
                  const st = await stat(videoPath).catch(() => null);
                  if (st && st.size > 10240 && st.size <= MAX_BYTES) {
                    downloaded = true;
                  }
                }
              }
            }
          } else {
            ytErrMsg = `HF Gradio HTTP ${callRes.status}`;
          }
        } catch (wErr) {
          ytErrMsg = wErr instanceof Error ? wErr.message : String(wErr);
        }
      }

      if (!downloaded && remainingMs() > 6000) {
        const r = await downloadWithYtDlp({
          bin: resolveYtDlpBin(),
          ffmpegDir: resolveFfmpegDir(),
          rawUrl,
          videoPath,
        });
        downloaded = r.ok;
        ytErrMsg = r.error;
      }

      if (!downloaded) {
        const isRateLimited = /429|Too Many Requests|Failed to extract any player response|timeout|aborted|ENOENT/i.test(ytErrMsg);
        if (isRateLimited && ytId) {
          let fallbackTranscript = "";
          try {
            const trRes = await fetch(
              `https://youtubetranscript.com/?server_vid2=${encodeURIComponent(ytId)}`,
              { signal: AbortSignal.timeout(Math.min(6000, remainingMs())) }
            );
            if (trRes.ok) {
              const xml = await trRes.text();
              fallbackTranscript = xml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 8000);
            }
          } catch {}
          const finalTitle = resolvedTitle || `YouTube Video (${ytId})`;
          const brief: Brief = typeof body.brief === "object" && body.brief ? (body.brief as Brief) : {};
          const normalizedBrief = {
            goal: safeText(brief.goal, "Create a new video inspired by the linked video."),
            audience: safeText(brief.audience),
            platform: safeText(brief.platform, "YouTube"),
            aspectRatio: safeText(brief.aspectRatio, "9:16"),
            targetDuration: safeText(brief.targetDuration, "60 seconds"),
            keep: safeText(brief.keep),
            change: safeText(brief.change),
            notes: safeText(
              brief.notes,
              `Imported from URL: ${rawUrl}${fallbackTranscript ? ` | Transcript: ${fallbackTranscript.slice(0, 1200)}` : ""}`
            ),
          };
          const record = {
            id,
            title: finalTitle,
            originalName: `youtube_${ytId}.mp4`,
            sourceUrl: rawUrl,
            relativePath: "",
            size: 1048576,
            mimeType: "video/mp4",
            transcript: fallbackTranscript || undefined,
            metadataOnly: true,
            createdAt: new Date().toISOString(),
            brief: normalizedBrief,
          };
          await writeFile(path.join(folder, "reference.json"), JSON.stringify(record, null, 2), "utf8");
          return NextResponse.json(
            {
              reference: record,
              warning: "Direct download slow/rate-limited; imported metadata/transcript reference instead.",
            },
            { status: 201 }
          );
        }
        await rm(folder, { recursive: true, force: true }).catch(() => {});
        return NextResponse.json(
          {
            error: isRateLimited
              ? "YouTube download me timeout/rate-limit aaya. Kripya Render worker check karein ya direct MP4 video file upload karein."
              : "YouTube video download nahi ho paya. Kripya public video link ya direct MP4 file upload karein.",
          },
          { status: 422 }
        );
      }

      const fileStat = await stat(videoPath);
      const finalTitle = resolvedTitle || (ytId ? `YouTube Video (${ytId})` : "Linked Video Reference");
      const brief: Brief = typeof body.brief === "object" && body.brief ? (body.brief as Brief) : {};
      const normalizedBrief = {
        goal: safeText(brief.goal, "Create a new video inspired by the linked video."),
        audience: safeText(brief.audience),
        platform: safeText(brief.platform, "YouTube"),
        aspectRatio: safeText(brief.aspectRatio, "9:16"),
        targetDuration: safeText(brief.targetDuration, "60 seconds"),
        keep: safeText(brief.keep),
        change: safeText(brief.change),
        notes: safeText(brief.notes, `Imported from URL: ${rawUrl}`),
      };
      const relativePath = path.relative(ROOT, videoPath).split(path.sep).join("/");
      const record = {
        id,
        title: finalTitle,
        originalName: ytId
          ? `youtube_${ytId}.mp4`
          : path.basename(new URL(rawUrl).pathname || "linked_video.mp4"),
        sourceUrl: rawUrl,
        relativePath,
        size: fileStat.size,
        mimeType: "video/mp4",
        createdAt: new Date().toISOString(),
        brief: normalizedBrief,
      };
      await writeFile(path.join(folder, "reference.json"), JSON.stringify(record, null, 2), "utf8");
      return NextResponse.json({ reference: record }, { status: 201 });
    }

    const form = await new Response(rawBody, { headers: request.headers }).formData();
    const video = form.get("video");
    if (!(video instanceof File)) {
      return NextResponse.json({ error: "Select a video file first." }, { status: 400 });
    }
    if (video.size <= 0 || video.size > MAX_BYTES) {
      return NextResponse.json({ error: "Video must be between 1 byte and 500 MB." }, { status: 413 });
    }
    const originalName = path.basename(video.name).replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 180);
    const ext = path.extname(originalName).toLowerCase();
    if (!MIME_BY_EXT[ext] || (video.type && !video.type.startsWith("video/"))) {
      return NextResponse.json(
        { error: "Supported video formats: MP4, MOV, M4V, WEBM, MKV, AVI." },
        { status: 415 }
      );
    }
    let brief: Brief = {};
    try {
      brief = JSON.parse(safeText(form.get("brief")) || "{}");
    } catch {
      return NextResponse.json({ error: "Brief data is invalid." }, { status: 400 });
    }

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
      audience: safeText(brief.audience),
      platform: safeText(brief.platform, "YouTube"),
      aspectRatio: safeText(brief.aspectRatio, "9:16"),
      targetDuration: safeText(brief.targetDuration, "60 seconds"),
      keep: safeText(brief.keep),
      change: safeText(brief.change),
      notes: safeText(brief.notes),
    };
    const relativePath = path.relative(ROOT, videoPath).split(path.sep).join("/");
    const record = {
      id,
      title,
      originalName,
      relativePath,
      size: fileStat.size,
      mimeType: MIME_BY_EXT[ext],
      createdAt: new Date().toISOString(),
      brief: normalizedBrief,
    };
    await writeFile(path.join(folder, "reference.json"), JSON.stringify(record, null, 2), "utf8");
    return NextResponse.json({ reference: record }, { status: 201 });
  } catch (error) {
    if (folder) await rm(folder, { recursive: true, force: true }).catch(() => undefined);
    console.error("Hypit reference upload failed:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ error: "Video upload/import failed. Please try again." }, { status: 500 });
  }
}
