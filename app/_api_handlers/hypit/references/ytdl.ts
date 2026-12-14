import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { stat, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const execFileAsync = promisify(execFile);

type Opts = { bin: string; ffmpegDir: string; rawUrl: string; videoPath: string };

async function getCookieArgs(): Promise<string[]> {
  const src = (process.env.YT_COOKIES_FILE || "").trim();
  if (!src || !existsSync(src)) return [];
  // Render secret files are read-only; yt-dlp wants to write cookies back, so copy to /tmp
  const dst = path.join(tmpdir(), "yt-cookies.txt");
  try {
    await copyFile(src, dst);
    return ["--cookies", dst];
  } catch {
    return [];
  }
}

export async function downloadWithYtDlp(o: Opts): Promise<{ ok: boolean; error: string }> {
  const proxy = (process.env.YT_PROXY_URL || process.env.HTTPS_PROXY || "").trim();
  const cookieArgs = await getCookieArgs();
  const common = [
    "--no-playlist", "--retries", "2", "--fragment-retries", "2",
    "--ffmpeg-location", o.ffmpegDir, "--js-runtimes", "node",
    "--merge-output-format", "mp4", "--max-filesize", "450M",
    "-f", "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720]/bv*+ba/b",
    "-o", o.videoPath,
  ];
  const web = ["--extractor-args", "youtube:player_client=web_safari,mweb"];
  const app = ["--extractor-args", "youtube:player_client=android_vr,ios"];

  const attempts: string[][] = [];
  if (proxy) {
    attempts.push([...common, "--proxy", proxy, ...cookieArgs, ...web, o.rawUrl]);
    attempts.push([...common, "--proxy", proxy, ...app, o.rawUrl]);
  }
  if (cookieArgs.length) attempts.push([...common, ...cookieArgs, ...web, o.rawUrl]);
  attempts.push([...common, ...app, o.rawUrl]);

  let lastErr = "";
  for (const args of attempts) {
    try {
      await execFileAsync(o.bin, args, { timeout: 120000, windowsHide: true });
      const st = await stat(o.videoPath).catch(() => null);
      if (st && st.size > 10240) return { ok: true, error: "" };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
      console.error("yt-dlp attempt failed:", lastErr.slice(0, 300));
    }
  }
  return { ok: false, error: lastErr };
}
