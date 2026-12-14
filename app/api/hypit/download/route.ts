import { writeFileSync } from "node:fs";
function getYtCookieArgs(): string[] {
  const b64 = process.env.YOUTUBE_COOKIES_B64?.trim();
  if (!b64) return [];
  try {
    const p = "/tmp/yt_cookies.txt";
    const decoded = Buffer.from(b64, "base64").toString("utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n"); writeFileSync(p, decoded, "utf8");
    return ["--cookies", p];
  } catch { return []; }
}
import { NextRequest, NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import { readFile, unlink, stat, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import crypto from "crypto";

const execFileAsync = promisify(execFile);

export async function GET(req: NextRequest) {
  const url = (req.nextUrl.searchParams.get("url") || "").split("#")[0].trim();
  const start = Math.max(0, Math.floor(Number(req.nextUrl.searchParams.get("start") || 0)));
  const end = Math.max(start + 5, Math.ceil(Number(req.nextUrl.searchParams.get("end") || start + 25)));
  const dur = Math.min(600, Math.max(5, end - start));
  const ratio = req.nextUrl.searchParams.get("ratio") || "9:16";
  const title = (req.nextUrl.searchParams.get("title") || "clip").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40) || "clip";
  if (!url) return NextResponse.json({ error: "Missing url" }, { status: 400 });

  if (url.startsWith("/api/hypit/stream")) {
    const u = new URL(url, "http://localhost");
    const file = path.basename(u.searchParams.get("file") || "");
    const localRendered = path.join(process.cwd(), "storage", "videos", file);
    if (file && existsSync(localRendered)) {
      const mp4 = await readFile(localRendered);
      return new NextResponse(mp4, {
        headers: {
          "Content-Type": "video/mp4",
          "Content-Disposition": 'attachment; filename="' + title + '.mp4"',
        },
      });
    }
  }

  const cacheDir = path.join(process.cwd(), "public", "uploads", "yt-cache");
  await mkdir(cacheDir, { recursive: true });
  const hash = crypto.createHash("md5").update(url).digest("hex").slice(0, 12);
  const sourcePath = url.startsWith("/") ? path.join(process.cwd(), "public", url.replace(/^\/+/, "")) : path.join(cacheDir, hash + ".mp4");

  if (!url.startsWith("/")) {
    const existing = await stat(sourcePath).catch(() => null);
    if (!existing || existing.size < 10240) {
      await execFileAsync(
        "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\yt-dlp.yt-dlp_Microsoft.Winget.Source_8wekyb3d8bbwe\\yt-dlp.exe",
        [
          "--no-playlist", ...getYtCookieArgs(),
          "--ffmpeg-location", "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin",
          "--js-runtimes", "node",
          "--extractor-args", "youtube:player_client=tv_embedded,web_safari,mweb",
          "-f", "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720]/bv*+ba/b",
          "--merge-output-format", "mp4",
          "-o", sourcePath,
          url,
        ],
        { timeout: 240000, windowsHide: true }
      );
    }
  }

  const outCut = path.join(cacheDir, `cut_${hash}_${start}_${end}_${Date.now()}.mp4`);
  const vf = ratio === "1:1"
    ? "scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080,setsar=1"
    : "[0:v]split=2[bg][fg];[bg]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=14:2,scale=1080:1920,eq=brightness=-0.06[bgb];[fg]scale=1080:-2:force_original_aspect_ratio=decrease[fgscaled];[bgb][fgscaled]overlay=(W-w)/2:(H-h)/2,setsar=1";

  try {
    await execFileAsync(
      "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin\\ffmpeg.exe",
      [
        "-y", "-ss", String(start), "-t", String(dur), "-i", sourcePath,
        "-filter_complex", vf,
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
        "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23",
        "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
        outCut,
      ],
      { timeout: 180000, windowsHide: true }
    );
    const mp4 = await readFile(outCut);
    return new NextResponse(mp4, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": 'attachment; filename="' + title + '.mp4"',
      },
    });
  } finally {
    await unlink(outCut).catch(() => {});
  }
}