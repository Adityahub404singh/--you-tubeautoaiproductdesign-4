import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { stat, copyFile, writeFile } from "node:fs/promises";
import { existsSync, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { tmpdir } from "node:os";
import path from "node:path";
import { writeRuntimeCookiesFile } from "@/lib/youtube-cookies";

const execFileAsync = promisify(execFile);
const MAX_BYTES = 450 * 1024 * 1024;

type Opts = { bin: string; ffmpegDir: string; rawUrl: string; videoPath: string };

async function getCookieArgs(): Promise<string[]> {
  const fromLib = writeRuntimeCookiesFile();
  if (fromLib && existsSync(fromLib)) {
    return ["--cookies", fromLib];
  }

  const dst = path.join(tmpdir(), "yt-hypit-cookies.txt");
  const base64 = (
    process.env.YOUTUBE_COOKIES_BASE64 ||
    process.env.YOUTUBE_COOKIES_B64 ||
    process.env.YT_COOKIES_B64 ||
    ""
  ).trim();

  if (base64) {
    try {
      const text = Buffer.from(base64, "base64")
        .toString("utf8")
        .replace(/^\uFEFF/, "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n");
      await writeFile(dst, text, "utf8");
      return ["--cookies", dst];
    } catch {}
  }

  const candidates = [
    (process.env.YT_COOKIES_FILE || "").trim(),
    path.join(process.cwd(), "youtube_cookies.txt"),
  ].filter(Boolean);

  for (const src of candidates) {
    if (existsSync(src)) {
      try {
        await copyFile(src, dst);
        return ["--cookies", dst];
      } catch {}
    }
  }

  return [];
}

async function resolveBinary(bin: string): Promise<string> {
  if (process.platform === "win32") {
    return bin || "yt-dlp";
  }

  const tmpBin = path.join(tmpdir(), "yt-dlp-latest");
  if (!existsSync(tmpBin)) {
    try {
      const res = await fetch(
        "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux",
        { signal: AbortSignal.timeout(25000) }
      );
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 1024 * 1024) {
          await writeFile(tmpBin, buf, { mode: 0o755 });
          return tmpBin;
        }
      }
    } catch {}
  } else {
    return tmpBin;
  }

  if (bin && existsSync(bin)) {
    return bin;
  }

  return "yt-dlp";
}

async function viaWorker(rawUrl: string, videoPath: string): Promise<boolean> {
  const base = (process.env.YT_WORKER_URL || "").trim().replace(/\/$/, "");
  const key = (process.env.YT_WORKER_KEY || "").trim();
  if (!base) return false;

  try {
    const callRes = await fetch(`${base}/gradio_api/call/download_video`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [rawUrl, key] }),
      signal: AbortSignal.timeout(10000),
    });
    if (callRes.ok) {
      const callJson = await callRes.json().catch(() => ({}));
      const eventId = typeof callJson?.event_id === "string" ? callJson.event_id : "";
      if (eventId) {
        const streamRes = await fetch(
          `${base}/gradio_api/call/download_video/${encodeURIComponent(eventId)}`,
          { signal: AbortSignal.timeout(15000) }
        );
        const streamText = await streamRes.text();
        let fileUrl = "";
        for (const line of streamText.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "null") continue;
          try {
            const arr = JSON.parse(payload);
            const obj = Array.isArray(arr) ? arr[0] : null;
            const cand = obj?.url || obj?.path || "";
            if (cand) {
              fileUrl = cand.startsWith("http")
                ? cand
                : `${base}/gradio_api/file=${encodeURIComponent(cand.replace(/^\/+/, ""))}`;
            }
          } catch {}
        }
        if (fileUrl) {
          const mp4Res = await fetch(fileUrl, { signal: AbortSignal.timeout(20000) });
          if (mp4Res.ok && mp4Res.body) {
            await pipeline(Readable.fromWeb(mp4Res.body as never), createWriteStream(videoPath));
            const st = await stat(videoPath).catch(() => null);
            if (st && st.size > 10240 && st.size <= MAX_BYTES) return true;
          }
        }
      }
    }
  } catch (e) {
    console.error("yt gradio worker failed:", e instanceof Error ? e.message : e);
  }

  if (key) {
    try {
      const r = await fetch(`${base}/download?url=${encodeURIComponent(rawUrl)}`, {
        headers: { "x-worker-key": key },
        signal: AbortSignal.timeout(15000),
      });
      if (r.ok && r.body && !(r.headers.get("content-type") || "").includes("text/html")) {
        await pipeline(Readable.fromWeb(r.body as never), createWriteStream(videoPath));
        const st = await stat(videoPath).catch(() => null);
        if (st && st.size > 10240 && st.size <= MAX_BYTES) return true;
      }
    } catch {}
  }
  return false;
}

export async function downloadWithYtDlp(o: Opts): Promise<{ ok: boolean; error: string }> {
  const proxy = (process.env.YT_PROXY_URL || process.env.HTTPS_PROXY || "").trim();
  const cookieArgs = await getCookieArgs();
  const activeBin = await resolveBinary(o.bin);
  const isServerless = process.platform !== "win32";

  console.log(
    "[yt] bin:", activeBin,
    "worker:", !!process.env.YT_WORKER_URL,
    "proxy:", !!proxy,
    "cookies:", cookieArgs.length > 0,
    "out:", o.videoPath
  );

  const formatSelector = isServerless
    ? "best[height<=720][ext=mp4]/best[ext=mp4]/b[ext=mp4]/b"
    : "b[ext=mp4]/bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720]/b";

  const common = [
    "--no-playlist",
    "--no-cache-dir",
    "--js-runtimes", `node:${process.execPath}`,
    "--retries", "1",
    "--fragment-retries", "1",
    ...(o.ffmpegDir ? ["--ffmpeg-location", o.ffmpegDir] : []),
    ...(isServerless ? [] : ["--merge-output-format", "mp4"]),
    "--max-filesize", "450M",
    "-f", formatSelector,
    "-o", o.videoPath,
  ];

  const clientVariants = [
    [],
    ["--extractor-args", "youtube:player_client=android,web"],
    ["--extractor-args", "youtube:player_client=mweb,tv_embedded"],
  ];

  const attempts: string[][] = [];
  for (const extraArgs of clientVariants) {
    if (proxy && cookieArgs.length) {
      attempts.push([...common, "--proxy", proxy, ...cookieArgs, ...extraArgs, o.rawUrl]);
    }
    if (cookieArgs.length) {
      attempts.push([...common, ...cookieArgs, ...extraArgs, o.rawUrl]);
    }
    attempts.push([...common, ...extraArgs, o.rawUrl]);
  }

  let lastErr = "";
  for (const args of attempts) {
    try {
      await execFileAsync(activeBin, args, {
        timeout: isServerless ? 35000 : 90000,
        windowsHide: true,
        maxBuffer: 1024 * 1024 * 20,
        env: {
          ...process.env,
          HOME: tmpdir(),
          XDG_CACHE_HOME: tmpdir(),
        },
      });
      const st = await stat(o.videoPath).catch(() => null);
      if (st && st.size > 10240) return { ok: true, error: "" };
    } catch (e: unknown) {
      const errObj = e as { stderr?: string; message?: string };
      lastErr = (errObj?.stderr || errObj?.message || String(e)).trim();
      console.error("yt-dlp stderr:", lastErr.slice(-400));
    }
  }

  if (await viaWorker(o.rawUrl, o.videoPath)) {
    return { ok: true, error: "" };
  }

  return { ok: false, error: lastErr || "YouTube download blocked (403/429)" };
}
