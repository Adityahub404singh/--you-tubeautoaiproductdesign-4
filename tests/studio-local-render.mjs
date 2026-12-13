import { mkdtemp, mkdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { renderTypographyVideo } from "../app/api/video/generate/typography-helper.js";
import { mixVoiceWithMusic } from "../app/api/video/generate/music-helper.js";
import { analyzePcm, buildStockSceneRenderArgs, createSceneTimeline } from "../lib/video-pipeline.mjs";

const run = promisify(execFile);
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
const root = await mkdtemp(path.join(tmpdir(), "studio-zenith-local-"));
const dirs = Object.fromEntries(["audio", "clips", "images", "outputs", "subtitles", "temp"].map((name) => [name, path.join(root, name)]));
for (const dir of Object.values(dirs)) await mkdir(dir, { recursive: true });

async function validate(file, width, height, expectedDuration = 6) {
  const metadata = JSON.parse((await run(ffprobe, ["-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate", "-of", "json", file])).stdout);
  const video = metadata.streams.find((stream) => stream.codec_type === "video");
  const audio = metadata.streams.find((stream) => stream.codec_type === "audio");
  if (!video || video.codec_name !== "h264" || video.width !== width || video.height !== height || !audio) throw new Error(`Invalid video/audio streams: ${file}`);
  const duration = Number(metadata.format.duration);
  if (Math.abs(duration - expectedDuration) > 0.4) throw new Error(`Duration mismatch (${duration}s): ${file}`);
  const { stdout } = await run(ffmpeg, ["-v", "error", "-i", file, "-vn", "-f", "s16le", "-ac", "1", "-ar", "8000", "pipe:1"], { encoding: "buffer", maxBuffer: 16 * 1024 * 1024 });
  const audioCheck = analyzePcm(stdout);
  if (!audioCheck.valid) throw new Error(`Audio is silent or undecodable: ${file}`);
  const { stderr } = await run(ffmpeg, ["-hide_banner", "-i", file, "-vf", "blackdetect=d=0.8:pix_th=0.05", "-an", "-f", "null", "-"], { maxBuffer: 4 * 1024 * 1024 });
  const longBlackSegments = [...stderr.matchAll(/black_duration:([0-9.]+)/g)].map((match) => Number(match[1])).filter((segment) => segment >= 0.8);
  if (longBlackSegments.length) throw new Error(`Long black frames detected: ${file}`);
  const size = (await stat(file)).size;
  if (size < 50000) throw new Error(`Output is too small: ${file}`);
  return { file, bytes: size, duration, resolution: `${video.width}x${video.height}`, fps: video.avg_frame_rate, audioRms: Math.round(audioCheck.rms), longBlackSegments: 0 };
}

try {
  const voiceFixture = path.join(dirs.audio, "synthetic-audible-tone-not-speech.mp3");
  const musicFixture = path.join(dirs.audio, "procedural-tone-test-track.mp3");
  await run(ffmpeg, ["-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=6", "-q:a", "4", voiceFixture]);
  await run(ffmpeg, ["-y", "-f", "lavfi", "-i", "sine=frequency=220:duration=6", "-q:a", "4", musicFixture]);
  const mixed = path.join(dirs.audio, "mixed-test-audio.mp3");
  if (!await mixVoiceWithMusic(voiceFixture, musicFixture, mixed, 6, { volume: 0.16 })) throw new Error("Local audio mix failed.");

  const typography = path.join(dirs.outputs, "typography-motivation.mp4");
  const sceneTimeline = createSceneTimeline(
    "A startup begins with a bold idea. The team builds a prototype and finds its first customers.",
    [
      { narration: "A startup begins with a bold idea.", visualDirection: "A founder sketches a product idea at sunrise." },
      { narration: "The team builds a prototype and finds its first customers.", visualDirection: "A small team tests a working prototype with customers.", transition: "dissolve" },
    ], 6,
  );
  if (!await renderTypographyVideo("Keep moving forward, one focused step at a time.", "Motivation local render", "motivation", 720, 1280, 6, mixed, typography, {}, root, "typography-fixture", { frameRate: 24, sceneTimeline })) throw new Error("Typography render returned failure.");
  const typographyResult = await validate(typography, 720, 1280);

  const clipPaths = [];
  for (let index = 0; index < 2; index++) {
    const clip = path.join(dirs.clips, `synthetic-cinematic-${index}.mp4`);
    await run(ffmpeg, ["-y", "-f", "lavfi", "-i", `testsrc2=size=640x360:rate=24:duration=3`, "-vf", `hue=h=${index * 35}`, "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", clip]);
    clipPaths.push({ sceneIndex: index, path: clip });
  }
  const cinematic = path.join(dirs.outputs, "cinematic-startups.mp4");
  const stockArgs = buildStockSceneRenderArgs({ clips: clipPaths, sceneTimeline, audioPath: mixed, width: 720, height: 1280, subtitlePath: "", durationSeconds: 6, accent: "FFAA33", frameRate: 24, profile: { transitionProfile: "restrained dissolve" } });
  if (!stockArgs) throw new Error("Cinematic scene render arguments were not produced.");
  await run(ffmpeg, [...stockArgs, cinematic], { timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
  const cinematicResult = await validate(cinematic, 720, 1280);

  // Local assembly smoke test only. These test images are generated by FFmpeg; no image model is called.
  const stillClips = [];
  for (let index = 0; index < 2; index++) {
    const still = path.join(dirs.images, `synthetic-horror-${index}.png`);
    await run(ffmpeg, ["-y", "-f", "lavfi", "-i", `color=c=${index ? "0x351014" : "0x101820"}:s=640x360:d=0.1`, "-frames:v", "1", still]);
    const clip = path.join(dirs.clips, `synthetic-ai-motion-${index}.mp4`);
    await run(ffmpeg, ["-y", "-loop", "1", "-i", still, "-t", "3", "-vf", `scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,zoompan=z='min(zoom+0.0008,1.08)':d=72:s=720x1280:fps=24`, "-r", "24", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", clip], { timeout: 120000, maxBuffer: 4 * 1024 * 1024 });
    stillClips.push({ sceneIndex: index, path: clip });
  }
  const genaiLocalAssembly = path.join(dirs.outputs, "genai-horror-local-assembly-only.mp4");
  const genaiArgs = buildStockSceneRenderArgs({ clips: stillClips, sceneTimeline, audioPath: mixed, width: 720, height: 1280, subtitlePath: "", durationSeconds: 6, accent: "AA2233", frameRate: 24 });
  if (!genaiArgs) throw new Error("Local still-image motion assembly arguments were not produced.");
  await run(ffmpeg, [...genaiArgs, genaiLocalAssembly], { timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
  const genaiLocalResult = await validate(genaiLocalAssembly, 720, 1280);

  console.log(JSON.stringify({
    note: "All renders use temporary synthetic imagery and audible sine test tones. The tone is not speech and the generated tone track is not asserted to be a licensed production music asset.",
    typographyMotivation: typographyResult,
    cinematicStartups: cinematicResult,
    genaiHorrorLocalMotionAssemblyOnly: genaiLocalResult,
    voiceProviderEndToEnd: "BLOCKED: no local speech engine detected; external TTS was not called.",
    genaiProviderEndToEnd: "BLOCKED: no paid or external image provider was called; synthetic local stills only validate assembly.",
    commercialMusicTrack: "BLOCKED: no verified licensed local track manifest was available; the procedural test tone is not treated as commercially licensed music.",
  }, null, 2));
} finally {
  await rm(root, { recursive: true, force: true });
}
