import { existsSync } from "fs";
import { readFile } from "fs/promises";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import { isUsableMusicManifest } from "../../../../lib/video-pipeline.mjs";

const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
export async function getBgMusic(catKey, duration, storageDir) {
  const cached = path.join(storageDir, "music", `bg_${catKey}.mp3`);
  const manifestPath = `${cached}.license.json`;
  if (!existsSync(cached) || !existsSync(manifestPath)) return null;
  try {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    if (!isUsableMusicManifest(manifest)) return null;
    return { path: cached, provenance: manifest };
  } catch {
    return null;
  }
}

export async function mixVoiceWithMusic(voicePath, musicAsset, outputPath, duration, options = {}) {
  try {
    const musicPath = typeof musicAsset?.path === "string" ? musicAsset.path : musicAsset;
    const musicVolume = Math.max(0.05, Math.min(0.4, Number(options.volume) || 0.2));
    const targetLoudness = options.shortForm === true ? -14 : -16;
    if (!Number.isFinite(Number(duration)) || Number(duration) <= 0) throw new Error("Invalid music mix duration.");
    const endFade = Math.max(0, duration - 3);
    await execFileAsync(FFMPEG, [
      "-y", "-i", voicePath, "-stream_loop", "-1", "-i", musicPath,
      "-filter_complex",
      `[0:a]loudnorm=I=${targetLoudness}:TP=-1.5:LRA=9,asplit=2[voice][sidechain];[1:a]atrim=duration=${duration},volume=${musicVolume},afade=t=in:st=0:d=2,afade=t=out:st=${endFade}:d=3[music];[music][sidechain]sidechaincompress=threshold=0.025:ratio=8:attack=15:release=350[ducked];[voice][ducked]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=${targetLoudness}:TP=-1.0:LRA=10[out]`,
      "-map", "[out]", "-t", String(duration), "-acodec", "libmp3lame", "-q:a", "3", outputPath,
    ], { timeout: 90000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
    return existsSync(outputPath);
  } catch (error) {
    const code = error && typeof error === "object" && typeof error.code === "string" ? error.code : "mix_failed";
    console.warn("Licensed background music could not be mixed.", { code });
    return false;
  }
}
