import nextEnv from "@next/env";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, mkdtemp, rmdir, statfs, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import catalog from "../data/studio-catalog.json" with { type: "json" };
import { makeLocalScriptData } from "../lib/local-script-template.mjs";
import { estimateSpeechDuration } from "../lib/duration-estimator.mjs";
import { renderLocalFlite } from "../lib/local-tts.mjs";
import { renderTypographyVideo } from "../app/api/video/generate/typography-helper.js";

nextEnv.loadEnvConfig(process.cwd());
const execFileAsync = promisify(execFile);
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
const targetDuration = 35;
const outputDir = path.resolve(process.env.E2E_OUTPUT_DIR || "e2e-output");
const tempRoot = os.tmpdir();
const tempDir = await mkdtemp(path.join(tempRoot, "studio-zenith-e2e-"));
const subtitleDir = path.join(tempDir, "subtitles");

function pickSubcategory(category) {
  return catalog.subcategories.find((item) => item.id === category.subcategoryIds?.[0]);
}

const firstThree = [
  { categoryId: "typography", engine: "typography" },
  { categoryId: "cinematic", engine: "cinematic" },
  { categoryId: "ai-generated", engine: "genai" },
];
const cases = firstThree.map((entry) => ({ ...entry, category: catalog.categories.find((item) => item.id === entry.categoryId) }));
for (const item of cases) item.subcategory ||= pickSubcategory(item.category);

async function availableBytes(targetPath) {
  const disk = await statfs(targetPath);
  return Number(disk.bavail) * Number(disk.bsize);
}

async function probe(file) {
  const { stdout } = await execFileAsync(ffprobe, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { timeout: 20000, windowsHide: true });
  const data = JSON.parse(stdout);
  return { duration: Number(data.format?.duration || 0), streams: data.streams || [], width: data.streams?.find((stream) => stream.codec_type === "video")?.width, height: data.streams?.find((stream) => stream.codec_type === "video")?.height, fps: data.streams?.find((stream) => stream.codec_type === "video")?.r_frame_rate, audioDuration: Number(data.streams?.find((stream) => stream.codec_type === "audio")?.duration || 0) };
}

async function validate(file, script) {
  const info = await probe(file);
  await execFileAsync(ffmpeg, ["-v", "error", "-i", file, "-f", "null", "-"], { timeout: 120000, windowsHide: true, maxBuffer: 1024 * 1024 });
  const black = await execFileAsync(ffmpeg, ["-hide_banner", "-i", file, "-vf", "blackdetect=d=0.25:pix_th=0.08", "-an", "-f", "null", "-"], { timeout: 120000, windowsHide: true, maxBuffer: 1024 * 1024 }).catch((error) => ({ stderr: error.stderr || "" }));
  const blackFrames = /black_start:/u.test(String(black.stderr || ""));
  const hasAudio = info.streams.some((stream) => stream.codec_type === "audio");
  const endingPass = /[.!?।]$/u.test(script.trim()) && info.audioDuration > 0 && info.audioDuration <= info.duration - 0.6;
  const durationPass = info.duration >= 30 && info.duration <= 40;
  return { info, hasAudio, blackFrames, endingPass, valid: hasAudio && !blackFrames && endingPass && durationPass && info.width === 1080 && info.height === 1920 && Number(info.fps?.split("/")[0]) === 30 };
}

const rows = [];
await mkdir(outputDir, { recursive: true });
await mkdir(subtitleDir, { recursive: true });
const startOutputGB = await availableBytes(outputDir) / 1073741824;
const startTempGB = await availableBytes(tempDir) / 1073741824;
console.log(`E2E_OUTPUT_DIR=${outputDir} free=${startOutputGB.toFixed(2)} GB`);
console.log(`OS temp dir=${tempDir} (os.tmpdir=${tempRoot}) free=${startTempGB.toFixed(2)} GB`);
let diskStopped = false;
let stoppedAtIndex = -1;
for (let caseIndex = 0; caseIndex < cases.length; caseIndex += 1) {
  const item = cases[caseIndex];
  const outputGB = await availableBytes(outputDir) / 1073741824;
  const tempGB = await availableBytes(tempDir) / 1073741824;
  console.log(`Before ${item.engine}: output=${outputGB.toFixed(2)} GB temp=${tempGB.toFixed(2)} GB`);
  if (outputGB < 2 || tempGB < 2) {
    diskStopped = true;
    stoppedAtIndex = caseIndex;
    rows.push({ item, status: "STOPPED", reason: `Disk guard: output ${outputGB.toFixed(2)} GB, temp ${tempGB.toFixed(2)} GB; minimum is 2 GB on both volumes.` });
    break;
  }
  const subcategory = item.subcategory;
  const requestedEngine = item.engine;
  const topic = subcategory?.name || item.category.name;
  const scriptData = makeLocalScriptData(topic, subcategory?.id, "en", targetDuration, 4, { engine: requestedEngine, visualDirection: subcategory?.visualStyleGuide || topic });
  const scriptEstimate = estimateSpeechDuration(scriptData.script, { sceneCount: 4 });
  const runId = `e2e_${item.categoryId}_${Date.now()}_${randomUUID().slice(0, 6)}`;
  const audioPath = path.join(tempDir, `${runId}_voice.mp3`);
  const outputPath = path.join(outputDir, `${runId}.mp4`);
  const started = Date.now();
  let audio = null;
  let row;
  try {
    audio = await renderLocalFlite({ text: scriptData.script, outputPath: audioPath, language: "en", ffmpeg });
    if (!audio) throw Object.assign(new Error("Local Flite voice is unavailable."), { code: "local_tts_unavailable" });
    const rendered = await renderTypographyVideo(scriptData.script, scriptData.title, item.categoryId, 1080, 1920, targetDuration, audioPath, outputPath, {}, tempDir, runId, { frameRate: 30, profile: { label: topic, typographyProfile: subcategory?.id } });
    if (!rendered) throw Object.assign(new Error("Local FFmpeg/ASS renderer failed."), { code: "typography_render_failed" });
    const validation = await validate(outputPath, scriptData.script);
    const actualProvider = "ffmpeg-flite-local + ffmpeg-ass";
    const fallback = requestedEngine !== "typography";
    row = { item, status: validation.valid ? "PASS" : "FAIL", requestedEngine, actualProvider, fallback, target: targetDuration, actual: validation.info.duration, width: validation.info.width, height: validation.info.height, fps: validation.info.fps, hasAudio: validation.hasAudio, ending: validation.endingPass ? "PASS" : "FAIL", blackFrames: validation.blackFrames ? "FAIL" : "PASS", valid: validation.valid ? "PASS" : "FAIL", elapsed: ((Date.now() - started) / 1000).toFixed(1), failure: validation.valid ? "" : "render validation failed", path: outputPath, type: fallback ? "FALLBACK" : "LOCAL" };
    if (!validation.valid) await unlink(outputPath).catch(() => undefined);
  } catch (error) {
    row = { item, status: "FAIL", requestedEngine, actualProvider: audio?.provider || "unavailable", fallback: requestedEngine !== "typography", target: targetDuration, actual: "—", width: "—", height: "—", fps: "—", hasAudio: false, ending: "FAIL", blackFrames: "unknown", valid: "FAIL", elapsed: ((Date.now() - started) / 1000).toFixed(1), failure: error?.code || "render_failed", path: outputPath, type: requestedEngine === "typography" ? "LOCAL" : "FALLBACK" };
    await unlink(outputPath).catch(() => undefined);
  } finally {
    await unlink(audioPath).catch(() => undefined);
    await unlink(path.join(subtitleDir, `${runId}.ass`)).catch(() => undefined);
  }
  rows.push(row);
  console.log(`${item.categoryId}/${subcategory?.id}: ${row.status} ${row.failure || `${row.actual}s`}`);
}
if (diskStopped) {
  for (const item of cases.slice(stoppedAtIndex + 1)) rows.push({ item, status: "SKIPPED", requestedEngine: item.engine, target: targetDuration, reason: "Skipped because free disk space was below 2 GB before the matrix began.", type: "LOCAL" });
}

const lines = [
  "# Local E2E Render Matrix",
  "",
  `Run time: ${new Date().toISOString()} | Mode: LOCAL with explicit FALLBACK for non-typography engines | Target: ${targetDuration}s, 1080x1920, 30 FPS.`,
  "",
  "No external provider calls are made by this matrix. Pollinations and paid providers are not invoked. Each successful row is a local FFmpeg/ASS render; non-typography requests are labeled fallback-only.",
  "",
  "| Engine | Provider used | Fallback? | Target vs actual duration | Audio present | Ending validation | Black frames | MP4 valid (ffprobe full decode) | Render time | Failure reason | LIVE/LOCAL/FALLBACK | MP4 path | Result |",
  "|---|---|---|---|---|---|---|---|---:|---|---|---|---|",
];
for (const row of rows) {
  const engine = row.requestedEngine || row.item.engine || "—";
  lines.push(`| ${engine} | ${row.actualProvider || "—"} | ${row.fallback ? "yes" : "no"} | ${row.target ?? targetDuration}s / ${row.actual ?? "—"}s | ${row.hasAudio ? "yes" : "no"} | ${row.ending || "not run"} | ${row.blackFrames || "not run"} | ${row.valid || "not run"} | ${row.elapsed || "—"}s | ${row.reason || row.failure || ""} | ${row.type || "LOCAL"} | ${row.path || "—"} | ${row.status || "SKIPPED"} |`);
}
if (diskStopped) lines.push("", "Matrix stopped before the next run because less than 2 GB disk space remained. No partial MP4 was retained.");
await writeFile(path.resolve("docs", "E2E_REPORT.md"), `${lines.join("\n")}\n`, "utf8");
await rmdir(subtitleDir).catch(() => undefined);
await rmdir(tempDir).catch(() => undefined);
if (diskStopped) process.exitCode = 2;
