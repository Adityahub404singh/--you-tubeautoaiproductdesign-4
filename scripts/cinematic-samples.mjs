import nextEnv from "@next/env";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { copyFile, mkdir, mkdtemp, readFile, rm, statfs, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { renderLocalFlite } from "../lib/local-tts.mjs";
import { createSceneTimeline } from "../lib/video-pipeline.mjs";
import { createTypographyAss } from "../app/api/video/generate/typography-helper.js";
import { renderCinematicVideo } from "../app/api/video/generate/cinematic-helper.js";

nextEnv.loadEnvConfig(process.cwd());
const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";
const outputDir = path.resolve(process.env.E2E_OUTPUT_DIR || "D:\\yta-e2e");
const minFreeBytes = 2 * 1024 * 1024 * 1024;
const targetDuration = 36;
const fps = 30;

const cases = [
  {
    id: "cinematic-storytelling",
    label: "Cinematic storytelling",
    title: "The Last Lantern Keeper",
    script: [
      "At dusk, the old temple keeper lit the first lantern, then walked the courtyard alone as rain began to fall.",
      "For years, he had opened the wooden gate before sunrise and checked every flame along the stone path.",
      "That night, a traveler arrived carrying a letter from the keeper's daughter, who had left the village long ago.",
      "He read her words beneath the lantern glow, smiled at the final line, and left the gate open until morning.",
    ],
    directions: [
      "Kyoto Japan temple gate at dusk, lantern keeper arriving through rain, wide establishing scene",
      "historic Japanese temple courtyard, old wooden gate and stone lanterns, quiet evening routine",
      "warm lantern beside a letter on a wooden temple veranda, intimate emotional close composition",
      "temple approach at first light, open gate and glowing lantern, hopeful resolution",
    ],
  },
  {
    id: "cinematic-documentary-educational",
    label: "Documentary / educational",
    title: "How Kyoto Temples Shape Space",
    script: [
      "A Kyoto temple often reveals its design through the path that leads toward it, long before the main hall appears.",
      "Gates frame the view, while courtyards create pauses between the busy street and the quiet interior grounds.",
      "Wood, stone, water, and garden edges guide attention through changing textures, light, and scale.",
      "Looking at these transitions helps explain how architecture can shape movement and mood without a spoken instruction.",
    ],
    directions: [
      "Kyoto Japan historic temple approach, layered gate and distant roof, documentary establishing composition",
      "Japanese temple gate framing a quiet courtyard, architectural perspective and measured symmetry",
      "Kyoto temple garden water, stone, lantern, and wooden hall, educational detail composition",
      "Japanese temple architecture in soft morning light, courtyard leading toward the main hall",
    ],
  },
  {
    id: "cinematic-motivational",
    label: "Motivational cinematic",
    title: "One Quiet Step at a Time",
    script: [
      "Progress rarely arrives as one dramatic moment; more often, it begins with a small promise kept in private.",
      "The first step may feel ordinary, like walking a familiar stone path before the rest of the world wakes.",
      "When the work becomes difficult, return to the reason you started and choose the next useful action.",
      "A steady effort can carry you farther than waiting for perfect confidence, so begin again with the step in front of you.",
    ],
    directions: [
      "quiet Kyoto temple approach before sunrise, solitary stone path, reflective cinematic opening",
      "Japanese temple steps and lanterns in rain, close detail showing steady forward movement",
      "moonlit temple garden and still water, thoughtful pause before the next choice",
      "temple gate glowing at dawn, open path toward warm light, hopeful motivational ending",
    ],
  },
];

async function freeBytes(directory) {
  const info = await statfs(directory);
  return Number(info.bavail) * Number(info.bsize);
}

async function probe(file) {
  const { stdout } = await execFileAsync(FFPROBE, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { timeout: 20000, windowsHide: true });
  const json = JSON.parse(stdout);
  const video = json.streams?.find((stream) => stream.codec_type === "video");
  const audio = json.streams?.find((stream) => stream.codec_type === "audio");
  return { duration: Number(json.format?.duration || 0), width: video?.width, height: video?.height, fps: video?.avg_frame_rate, hasAudio: Boolean(audio), audioDuration: Number(audio?.duration || 0) };
}

async function validateMp4(file, script, speechEndSeconds, plannedDuration) {
  const info = await probe(file);
  await execFileAsync(FFMPEG, ["-v", "error", "-i", file, "-f", "null", "-"], { timeout: 180000, windowsHide: true, maxBuffer: 1024 * 1024 });
  const blackResult = await execFileAsync(FFMPEG, ["-hide_banner", "-i", file, "-vf", "blackdetect=d=0.22:pix_th=0.08", "-an", "-f", "null", "-"], { timeout: 120000, windowsHide: true, maxBuffer: 1024 * 1024 }).catch((error) => ({ stderr: error.stderr || "" }));
  const blackFrames = /black_start:/u.test(String(blackResult.stderr || ""));
  const ending = /[.!?]$/u.test(script.trim()) && speechEndSeconds <= info.duration - 0.6 && speechEndSeconds >= info.duration - 1.15 && plannedDuration >= 30 && plannedDuration <= 40;
  const valid = info.duration >= 30 && info.duration <= 40 && info.width === 1080 && info.height === 1920 && Number(String(info.fps || "0/1").split("/")[0]) === fps && info.hasAudio && ending && !blackFrames;
  return { info, blackFrames, ending, valid };
}

await mkdir(outputDir, { recursive: true });
const tempRoot = os.tmpdir();
const outputGb = await freeBytes(outputDir) / 1073741824;
const tempGb = await freeBytes(tempRoot) / 1073741824;
console.log(`Output: ${outputDir} (${outputGb.toFixed(2)} GB free)`);
console.log(`OS temp: ${tempRoot} (${tempGb.toFixed(2)} GB free)`);
if (outputGb < 2 || tempGb < 2) throw new Error("Cinematic samples stopped: output and temp volumes must each have at least 2 GB free.");

const results = [];
for (const sample of cases) {
  const outFree = await freeBytes(outputDir);
  const tmpFree = await freeBytes(tempRoot);
  if (outFree < minFreeBytes || tmpFree < minFreeBytes) {
    results.push({ engine: sample.label, status: "FAIL", provider: "not started", failure: "disk_full" });
    break;
  }
  const started = Date.now();
  const workDir = await mkdtemp(path.join(tempRoot, `studio-zenith-${sample.id}-`));
  const videoId = `${sample.id}_${randomUUID().slice(0, 8)}`;
  const subtitlesDir = path.join(workDir, "subtitles");
  const voicePath = path.join(workDir, "voice-source.mp3");
  const adjustedVoicePath = path.join(workDir, "voice-adjusted.mp3");
  const finalVoicePath = path.join(workDir, "voice-mixed.mp3");
  const tempVideoPath = path.join(workDir, `${videoId}.mp4`);
  let result;
  try {
    await mkdir(subtitlesDir, { recursive: true });
    const script = sample.script.join(" ");
    const voice = await renderLocalFlite({ text: script, outputPath: voicePath, language: "en", ffmpeg: FFMPEG });
    if (!voice) throw Object.assign(new Error("Local Flite voice is unavailable."), { code: "local_tts_unavailable" });
    const voiceInfo = await probe(voicePath);
    const speechEndSeconds = targetDuration - 0.85;
    const tempo = voiceInfo.duration / speechEndSeconds;
    console.log(`${sample.label}: source speech ${voiceInfo.duration.toFixed(2)}s; adjustment ${tempo.toFixed(3)}x`);
    if (!Number.isFinite(tempo) || tempo < 0.72 || tempo > 1.28) throw Object.assign(new Error(`Source voice is ${voiceInfo.duration.toFixed(2)}s; target speech length is ${speechEndSeconds.toFixed(2)}s and safe tempo range is 0.72–1.28x.`), { code: "voice_duration_mismatch" });
    await execFileAsync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-i", voicePath, "-af", `atempo=${tempo.toFixed(5)}`, "-c:a", "libmp3lame", "-b:a", "160k", adjustedVoicePath], { timeout: 90000, windowsHide: true });
    await execFileAsync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-i", adjustedVoicePath, "-af", `apad=pad_dur=0.85,afade=t=out:st=${speechEndSeconds.toFixed(3)}:d=0.8`, "-t", String(targetDuration), "-c:a", "libmp3lame", "-b:a", "192k", finalVoicePath], { timeout: 90000, windowsHide: true });
    const scenes = sample.script.map((narration, index) => ({ narration, visualDirection: sample.directions[index], onScreenText: sample.directions[index].split(",")[0], transition: index === 0 ? "cut" : "dissolve" }));
    const timeline = createSceneTimeline(script, scenes, targetDuration);
    const subtitlePath = path.join(subtitlesDir, `${videoId}.ass`);
    await writeFile(subtitlePath, createTypographyAss(script, 1080, 1920, targetDuration, "storytelling", timeline), "utf8");
    const render = await renderCinematicVideo({ title: sample.title, sceneTimeline: timeline, audioPath: finalVoicePath, outputPath: tempVideoPath, workDir, videoId, width: 1080, height: 1920, durationSeconds: targetDuration, frameRate: fps, subtitlePath, accent: "#D6A46C", profile: { transitionProfile: "dissolve" } });
    if (!render.success) throw Object.assign(new Error(render.message || "Cinematic renderer failed."), { code: render.errorCategory || "cinematic_render_failed", detail: render.cause || "" });
    const validation = await validateMp4(tempVideoPath, script, speechEndSeconds, targetDuration);
    if (!validation.valid) throw Object.assign(new Error("Rendered MP4 failed cinematic quality validation."), { code: "cinematic_quality_validation_failed", validation });
    const fileName = `${sample.id}.mp4`;
    const outputPath = path.join(outputDir, fileName);
    await copyFile(tempVideoPath, outputPath);
    result = { engine: sample.label, status: "PASS", provider: render.provider, fallback: false, target: targetDuration, actual: validation.info.duration, audio: validation.info.hasAudio, audioDuration: validation.info.audioDuration, speechEnd: speechEndSeconds, ending: validation.ending, blackFrames: validation.blackFrames, valid: validation.valid, renderSeconds: ((Date.now() - started) / 1000).toFixed(1), failure: "", path: outputPath, provenance: render.assetProvenance };
  } catch (error) {
    const diagnostic = String(error?.stderr || error?.message || "").replace(/[\r\n]+/gu, " ").slice(-260);
    result = { engine: sample.label, status: "FAIL", provider: "cinematic-local-ken-burns", fallback: false, target: targetDuration, actual: "—", audio: false, ending: false, blackFrames: "not validated", valid: false, renderSeconds: ((Date.now() - started) / 1000).toFixed(1), failure: `${error?.code || "cinematic_test_failed"}: ${diagnostic}`, path: "", detail: error?.validation?.failedChecks || diagnostic };
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
  results.push(result);
  console.log(`${result.engine}: ${result.status}${result.failure ? ` (${result.failure})` : ` ${result.actual}s ${result.path}`}`);
}

const reportPath = path.resolve("docs", "E2E_REPORT.md");
const existing = await readFile(reportPath, "utf8").catch(() => "# E2E Report\n");
const reportRows = results.map((row) => `| ${row.engine} | ${row.provider} | ${row.fallback ? "yes" : "no"} | ${row.target || targetDuration}s / ${row.actual || "—"}s | ${row.audio ? "yes" : "no"} | ${row.ending ? `PASS (speech ends ${row.speechEnd.toFixed(2)}s)` : "FAIL"} | ${row.blackFrames === false ? "PASS" : row.blackFrames === true ? "FAIL" : row.blackFrames} | ${row.valid ? "PASS (ffprobe + full decode)" : "FAIL"} | ${row.renderSeconds || "—"}s | ${row.failure || ""} | LOCAL${row.fallback ? "/FALLBACK" : ""} | ${row.path || "—"} |`);
const section = ["", "## Cinematic engine samples", "", "Local-only test path: FFmpeg/ASS, offline Flite voice, bundled local project artwork when scene prompts match; otherwise procedural illustration. No live providers were called. Bundled artwork license metadata is unavailable.", "", "| Engine | Provider used | Fallback? | Target vs actual duration | Audio present | Ending validation | Black frames | MP4 valid | Render time | Failure reason | LIVE/LOCAL/FALLBACK | MP4 path |", "|---|---|---|---|---|---|---|---|---:|---|---|---|", ...reportRows, ""].join("\n");
await writeFile(reportPath, `${existing.trimEnd()}\n${section}`, "utf8");
