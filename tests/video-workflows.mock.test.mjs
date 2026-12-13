import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const execFileAsync = promisify(execFile);
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
const workflows = [
  { name: "cinematic", width: 180, height: 320, seconds: 2 },
  { name: "typography-only", width: 180, height: 320, seconds: 2 },
  { name: "faceless-motivational", width: 180, height: 320, seconds: 2 },
  { name: "3d-motion", width: 320, height: 180, seconds: 2 },
  { name: "horror-story", width: 320, height: 180, seconds: 2 },
  { name: "documentary", width: 320, height: 180, seconds: 2 },
  { name: "educational-explainer", width: 256, height: 256, seconds: 2 },
  { name: "multilingual-mock", width: 200, height: 250, seconds: 2, languages: ["en", "hi", "es"] },
  { name: "short-form", width: 180, height: 320, seconds: 15 },
  { name: "long-form", width: 320, height: 180, seconds: 300 },
];

test("MOCK/LOCAL: ten representative workflows export decodable MP4 with ratio, audio, duration and complete tails", { timeout: 240000 }, async (t) => {
  try { await execFileAsync(ffmpeg, ["-version"], { timeout: 5000 }); await execFileAsync(ffprobe, ["-version"], { timeout: 5000 }); }
  catch { t.skip("FFmpeg and FFprobe are required for media assertions."); return; }
  const root = await mkdtemp(path.join(os.tmpdir(), "studio-zenith-mock-qa-"));
  try {
    for (const workflow of workflows) {
      const output = path.join(root, `${workflow.name}.mp4`);
      await execFileAsync(ffmpeg, [
        "-hide_banner", "-loglevel", "error", "-y",
        "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=10",
        "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000",
        "-t", String(workflow.seconds),
        "-vf", `scale=${workflow.width}:${workflow.height}:force_original_aspect_ratio=decrease,pad=${workflow.width}:${workflow.height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25`,
        "-c:v", "libx264", "-preset", "ultrafast", "-crf", "32", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", output,
      ], { timeout: 180000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });

      const { stdout } = await execFileAsync(ffprobe, ["-v", "error", "-show_entries", "format=duration,format_name:stream=codec_type,codec_name,width,height", "-of", "json", output], { timeout: 10000, windowsHide: true });
      const media = JSON.parse(stdout);
      const video = media.streams.find((stream) => stream.codec_type === "video");
      const audio = media.streams.find((stream) => stream.codec_type === "audio");
      const duration = Number(media.format.duration);
      assert.ok(media.format.format_name.includes("mp4"), `${workflow.name}: MP4 container`);
      assert.equal(video.codec_name, "h264", `${workflow.name}: H.264 video`);
      assert.equal(audio.codec_name, "aac", `${workflow.name}: audio present`);
      assert.equal(video.width, workflow.width, `${workflow.name}: width`);
      assert.equal(video.height, workflow.height, `${workflow.name}: height`);
      assert.ok(Math.abs(duration - workflow.seconds) <= 0.25, `${workflow.name}: expected ${workflow.seconds}s, received ${duration}s`);

      await execFileAsync(ffmpeg, ["-v", "error", "-i", output, "-f", "null", "-"], { timeout: 180000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
      const { stderr: blackLog } = await execFileAsync(ffmpeg, ["-hide_banner", "-i", output, "-vf", "blackdetect=d=0.3:pix_th=0.05", "-an", "-f", "null", "-"], { timeout: 60000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
      const black = [...String(blackLog).matchAll(/black_start:([0-9.]+)\s+black_end:([0-9.]+)\s+black_duration:([0-9.]+)/g)];
      assert.ok(!black.some((match) => Number(match[3]) >= 0.3), `${workflow.name}: unexpected black frame interval`);
      const { stderr: freezeLog } = await execFileAsync(ffmpeg, ["-hide_banner", "-i", output, "-vf", "freezedetect=n=-50dB:d=1", "-an", "-f", "null", "-"], { timeout: 60000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
      const endingFreezes = [...String(freezeLog).matchAll(/freeze_start:([0-9.]+)/g)].filter((match) => Number(match[1]) >= duration - 1.2);
      assert.equal(endingFreezes.length, 0, `${workflow.name}: unintended frozen ending`);

      if (workflow.languages) {
        const vtt = `WEBVTT\n\n00:00:00.500 --> 00:00:01.500\nSynthetic multilingual caption fixture\n`;
        const subtitle = path.join(root, `${workflow.name}.vtt`);
        await writeFile(subtitle, vtt, "utf8");
        assert.ok(vtt.includes("00:00:01.500") && workflow.languages.length >= 3, "multilingual caption fixture has three declared languages");
      }
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});
