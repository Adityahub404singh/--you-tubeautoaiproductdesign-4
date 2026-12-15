import fs from "fs";
import path from "path";
import os from "os";

export function getYoutubeCookiesPath(): string | null {
  const localPath = path.join(process.cwd(), "youtube_cookies.txt");
  if (fs.existsSync(localPath)) {
    return localPath;
  }

  const base64 = process.env.YOUTUBE_COOKIES_BASE64;
  if (base64) {
    const tmpPath = path.join(os.tmpdir(), "youtube_cookies.txt");
    if (!fs.existsSync(tmpPath)) {
      fs.writeFileSync(tmpPath, Buffer.from(base64, "base64"));
    }
    return tmpPath;
  }

  return null;
}

export async function getYtDlpBinary(): Promise<string> {
  if (process.platform === "win32") {
    return "yt-dlp";
  }

  const binPath = path.join(os.tmpdir(), "yt-dlp");
  if (!fs.existsSync(binPath)) {
    const res = await fetch(
      "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux"
    );
    if (!res.ok) throw new Error("Failed to download yt-dlp binary");
    const buffer = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(binPath, buffer, { mode: 0o755 });
  }
  return binPath;
}
