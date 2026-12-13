import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { SUBCATEGORIES } from "./category-registry.mjs";

const execFileAsync = promisify(execFile);
const DEFAULT_MODEL = "gemini-3.8-flash";
const MAX_VIDEO_BYTES = Number(process.env.GEMINI_MAX_VIDEO_BYTES) || 500 * 1024 * 1024;

const CATEGORY_GUIDANCE = {
  psychology: "Check behavioral explanations against the narration; flag unsupported mental-health or diagnostic claims and avoid treating illustrative actors as real case evidence.",
  motivation: "Check for a specific relatable situation, believable emotional progression, practical lesson, and non-generic ending; flag invented success stories or quotations.",
  businesslessons: "Check problem, strategy, execution, outcome, and actionable lesson; flag unsupported company results, revenue, or causal claims.",
  storytelling: "Check scene order, setup, escalation, payoff, and whether the visuals support the story without inventing documentary evidence.",
  history: "Check chronological clarity, period-appropriate visuals, and whether the narration distinguishes evidence from interpretation; recommend source verification for factual claims.",
  horror: "Check suspense progression, visual tone, and whether fictional horror is clearly presented as fiction; flag fabricated claims framed as real events.",
  ainews: "Check date-sensitive claims, product names, and whether confirmed announcements are separated from speculation; recommend source verification and never treat this review as verification.",
  startupstories: "Check founder journey, problem, decision, execution, and outcome; flag unsupported funding, valuation, user, revenue, or success claims and recommend source verification.",
  luxury: "Check that premium subjects match the narration; flag unsupported prices, rarity, ownership, and celebrity wealth claims for source verification.",
  quotes: "Check that quoted words are visibly and audibly attributed only when the video provides a source; flag unattributed or possibly fabricated quotations.",
  stoicism: "Check that philosophical ideas are represented coherently; flag quotations or historical attributions that require source verification.",
  pov: "Evaluate immersive point-of-view continuity and whether fictional future scenarios are clearly framed as imagined rather than factual.",
  general: "Evaluate clear topic alignment, coherent progression, audience fit, and whether visual metaphors could mislead viewers.",
};

const DIMENSIONS = [
  "visualRelevance", "sceneContinuity", "hookStrength", "storytellingQuality",
  "categoryConsistency", "visualRepetition", "unrelatedFootage", "captionRelevance",
  "misleadingVisuals", "audienceExperience",
];

export function normalizeCategory(category) {
  const normalized = String(category || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const aliases = { business: "businesslessons", ai_news: "ainews", startup_stories: "startupstories" };
  return aliases[normalized] || normalized;
}

export function categoryGuidance(category, subcategory) {
  const key = normalizeCategory(category);
  const entry = SUBCATEGORIES[key];
  if (!entry) throw new Error("Video category is not present in the category registry.");
  const sub = String(subcategory || "").trim();
  if (!sub || !entry.sub.includes(sub)) throw new Error("Video subcategory does not belong to the selected category.");
  return { category: key, subcategory: sub, guidance: CATEGORY_GUIDANCE[key] || CATEGORY_GUIDANCE.general };
}

export function buildVideoEvaluationPrompt({ category, subcategory, guidance, script, captions }) {
  return `Evaluate this final rendered YouTube video by watching its actual video and audio. Do not infer unseen details from the script. Treat the supplied narration and subtitle text as comparison references, not proof that the rendered video contains them.\n\n` +
    `Category: ${category}; subcategory: ${subcategory}. Category requirements: ${guidance}\n` +
    `Narration/script reference:\n${String(script || "").slice(0, 30000)}\n\n` +
    `Subtitle reference (may be empty):\n${String(captions || "").slice(0, 16000)}\n\n` +
    `Return ONLY valid JSON, with no markdown. Do not produce numeric scores, grades, or claims of objective measurement. Shape: {"overallAssessment":"...","dimensions":{"visualRelevance":{"assessment":"...","evidence":[{"timestamp":"00:00:00.000","observation":"..."}],"issues":[{"timestamp":"00:00:00.000","severity":"low|medium|high","description":"...","evidence":"observable video/audio evidence"}],"suggestions":["..."]}},"timestampedIssues":[{"timestamp":"00:00:00.000","dimension":"...","severity":"low|medium|high","description":"...","evidence":"observable video/audio evidence"}],"suggestedImprovements":["..."],"scenesRecommendedForRegeneration":[{"sceneIndex":0,"timestamp":"00:00:00.000","reason":"...","replacementDirection":"..."}],"factualReview":{"required":${["history", "ainews", "startupstories", "luxury", "stoicism", "quotes", "businesslessons", "psychology"].includes(category)},"claimsToVerify":[{"claim":"...","timestamp":"00:00:00.000","reason":"Gemini cannot verify this claim; check reliable sources."}]}}.\n` +
    `Include every dimension key: ${DIMENSIONS.join(", ")}. Every identified issue and regeneration recommendation must use a timestamp actually visible/audible in the video. Do not invent timestamps, sources, events, viewer analytics, or factual verification. If a dimension has no issue, say so and explain briefly. Factual claim review is a verification recommendation, not proof. Scene indices are zero-based and must be approximate only when clear from scene order; otherwise use -1.`;
}

function parseJsonObject(text) {
  const raw = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw Object.assign(new Error("Gemini returned malformed JSON."), { code: "malformed_response" });
  let parsed;
  try { parsed = JSON.parse(raw.slice(start, end + 1)); }
  catch { throw Object.assign(new Error("Gemini returned malformed JSON."), { code: "malformed_response" }); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || typeof parsed.overallAssessment !== "string" || !parsed.dimensions || typeof parsed.dimensions !== "object") {
    throw Object.assign(new Error("Gemini JSON did not match the required video evaluation structure."), { code: "malformed_response" });
  }
  for (const key of DIMENSIONS) {
    if (!parsed.dimensions[key] || typeof parsed.dimensions[key].assessment !== "string") {
      throw Object.assign(new Error(`Gemini evaluation is missing the ${key} dimension.`), { code: "malformed_response" });
    }
  }
  const timestampPattern = /^\d{2,}:\d{2}:\d{2}(?:\.\d{1,3})?$/;
  for (const issue of parsed.timestampedIssues || []) {
    if (!timestampPattern.test(issue.timestamp || "") || typeof issue.evidence !== "string" || !issue.evidence.trim()) {
      throw Object.assign(new Error("Gemini returned an issue without a valid timestamp and observable evidence."), { code: "malformed_response" });
    }
  }
  for (const scene of parsed.scenesRecommendedForRegeneration || []) {
    if (!timestampPattern.test(scene.timestamp || "") || typeof scene.reason !== "string" || !Number.isInteger(scene.sceneIndex) || scene.sceneIndex < -1) {
      throw Object.assign(new Error("Gemini returned a regeneration recommendation without a valid timestamp and reason."), { code: "malformed_response" });
    }
  }
  const withoutScores = (value) => {
    if (Array.isArray(value)) return value.map(withoutScores);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(Object.entries(value).filter(([key]) => !/score|grade/i.test(key)).map(([key, item]) => [key, withoutScores(item)]));
  };
  return withoutScores({
    overallAssessment: parsed.overallAssessment.slice(0, 4000),
    dimensions: Object.fromEntries(DIMENSIONS.map((key) => [key, parsed.dimensions[key]])),
    timestampedIssues: Array.isArray(parsed.timestampedIssues) ? parsed.timestampedIssues : [],
    suggestedImprovements: Array.isArray(parsed.suggestedImprovements) ? parsed.suggestedImprovements : [],
    scenesRecommendedForRegeneration: Array.isArray(parsed.scenesRecommendedForRegeneration) ? parsed.scenesRecommendedForRegeneration : [],
    factualReview: parsed.factualReview && typeof parsed.factualReview === "object" ? parsed.factualReview : { required: false, claimsToVerify: [] },
  });
}

function sleepAbortable(ms, signal, timeoutCode) {
  return new Promise((resolve, reject) => {
    const timeoutError = () => Object.assign(new Error("Gemini analysis timed out."), { code: timeoutCode });
    let timer;
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (error) reject(error);
      else resolve();
    };
    const onAbort = () => finish(timeoutError());
    if (signal?.aborted) return finish(timeoutError());
    timer = setTimeout(() => finish(), ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function analyzeRenderedVideo({ filePath, category, subcategory, script, captions, apiKey = process.env.GEMINI_API_KEY, model = process.env.GEMINI_VIDEO_MODEL || DEFAULT_MODEL, clientFactory = (key, timeoutMs) => new GoogleGenAI({ apiKey: key, httpOptions: { timeout: timeoutMs } }), timeoutMs = Number(process.env.GEMINI_ANALYSIS_TIMEOUT_MS) || 12 * 60 * 1000, pollIntervalMs = 3000, maxVideoBytes = MAX_VIDEO_BYTES }) {
  if (!apiKey) throw Object.assign(new Error("Gemini analysis is not configured. Set GEMINI_API_KEY on the server."), { code: "missing_api_key" });
  const categoryInfo = categoryGuidance(category, subcategory);
  if (!existsSync(filePath)) throw Object.assign(new Error("Final video file was not found."), { code: "invalid_video" });
  const fileStat = statSync(filePath);
  if (!fileStat.isFile() || fileStat.size < 50000 || fileStat.size > maxVideoBytes) throw Object.assign(new Error("Video file is empty or exceeds the analysis upload limit."), { code: "invalid_video" });

  const client = clientFactory(apiKey, Math.min(timeoutMs, 120000));
  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), timeoutMs);
  let uploadedFile;
  try {
    uploadedFile = await client.files.upload({ file: filePath, config: { mimeType: "video/mp4", displayName: path.basename(filePath), abortSignal: abortController.signal } });
    if (!uploadedFile?.name || !uploadedFile?.uri) throw new Error("Gemini Files API did not return a usable file reference.");

    const fileDeadline = Date.now() + Math.min(timeoutMs, 5 * 60 * 1000);
    let currentFile = uploadedFile;
    while (String(currentFile.state || "").toUpperCase() === "PROCESSING") {
      if (Date.now() >= fileDeadline || abortController.signal.aborted) throw Object.assign(new Error("Gemini video file processing timed out."), { code: "processing_timeout" });
      await sleepAbortable(pollIntervalMs, abortController.signal, "processing_timeout");
      currentFile = await client.files.get({ name: uploadedFile.name });
    }
    const fileState = String(currentFile.state || "ACTIVE").toUpperCase();
    if (["FAILED", "CANCELLED", "ERROR"].includes(fileState)) throw Object.assign(new Error("Gemini could not process the uploaded video."), { code: "file_processing_failed" });
    if (fileState !== "ACTIVE") throw Object.assign(new Error("Gemini returned an unknown video file state."), { code: "file_state_invalid" });

    const prompt = buildVideoEvaluationPrompt({ ...categoryInfo, script, captions });
    let interaction = await client.interactions.create({
      model,
      input: [
        { type: "video", uri: currentFile.uri, mime_type: currentFile.mimeType || "video/mp4", processing: { type: "static", fps: 1 } },
        { type: "text", text: prompt },
      ],
      background: true,
      response_format: { type: "text", mime_type: "application/json" },
    }, { fetch_options: { signal: abortController.signal }, timeout_ms: 120000, retries: 0 });
    const interactionDeadline = Date.now() + timeoutMs;
    while (["in_progress", "queued", "running"].includes(String(interaction.status || "").toLowerCase())) {
      if (!interaction.id) throw new Error("Gemini returned an interaction without an ID.");
      if (Date.now() >= interactionDeadline || abortController.signal.aborted) throw Object.assign(new Error("Gemini video analysis timed out."), { code: "analysis_timeout" });
      await sleepAbortable(pollIntervalMs, abortController.signal, "analysis_timeout");
      interaction = await client.interactions.get(interaction.id, {}, { fetch_options: { signal: abortController.signal }, timeout_ms: 120000, retries: 0 });
    }
    if (["failed", "cancelled", "incomplete"].includes(String(interaction.status || "").toLowerCase())) throw Object.assign(new Error("Gemini video analysis did not complete."), { code: "gemini_analysis_failed" });
    const outputText = interaction.output_text || interaction.outputs?.map((output) => output.text || output.content?.map((item) => item.text || "").join("") || "").join("\n") || "";
    return { model, analysis: parseJsonObject(outputText), uploadedFileName: uploadedFile.name };
  } catch (error) {
    if (error?.code) throw error;
    const wrapped = new Error("Gemini video analysis failed. Check model access and server configuration.");
    wrapped.code = "gemini_api_error";
    wrapped.status = Number(error?.status || error?.statusCode || 0);
    throw wrapped;
  } finally {
    clearTimeout(timer);
    if (uploadedFile?.name) {
      try { await client.files.delete({ name: uploadedFile.name }); }
      catch { /* Cleanup failures are reported by Google separately; do not log file metadata or credentials. */ }
    }
  }
}

async function runTool(command, args, timeout = 300000) {
  return execFileAsync(command, args, { timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true });
}

export async function inspectVideoTechnically({ filePath, videoId, videoType = "long", storageRoot = path.resolve(process.cwd(), "storage"), ffprobe = process.env.FFPROBE_PATH || "ffprobe", ffmpeg = process.env.FFMPEG_PATH || "ffmpeg", runCommand = runTool, maxBytes = MAX_VIDEO_BYTES }) {
  const checks = [];
  const add = (name, passed, actual, expected, mandatory = true) => checks.push({ name, passed: Boolean(passed), mandatory, actual, expected });
  if (!existsSync(filePath)) return { ready: false, checks: [{ name: "file_exists", passed: false, mandatory: true, actual: false, expected: true }] };
  const size = statSync(filePath).size;
  add("file_size", size >= 50000 && size <= maxBytes, size, `50000-${maxBytes} bytes`);
  let probe;
  try {
    const { stdout } = await runCommand(ffprobe, ["-v", "error", "-show_streams", "-show_format", "-of", "json", filePath]);
    probe = JSON.parse(stdout);
  } catch {
    add("ffprobe_decode", false, "unreadable", "valid MP4 streams");
    return { ready: false, checks };
  }
  const video = probe.streams?.find((stream) => stream.codec_type === "video");
  const audio = probe.streams?.find((stream) => stream.codec_type === "audio");
  const duration = Number(probe.format?.duration || video?.duration || 0);
  const audioDuration = Number(audio?.duration || probe.format?.duration || 0);
  const videoDuration = Number(video?.duration || probe.format?.duration || 0);
  const fpsParts = String(video?.avg_frame_rate || "0/1").split("/").map(Number);
  const fps = fpsParts[1] ? fpsParts[0] / fpsParts[1] : fpsParts[0];
  add("video_stream", Boolean(video), Boolean(video), true);
  add("h264_codec", video?.codec_name === "h264", video?.codec_name || null, "h264");
  add("audio_stream", Boolean(audio), Boolean(audio), true);
  add("duration", Number.isFinite(duration) && duration > 0 && duration <= 3 * 60 * 60, Number.isFinite(duration) ? duration : null, "0-10800 seconds");
  add("dimensions", Boolean(video?.width >= 320 && video?.height >= 320), `${video?.width || 0}x${video?.height || 0}`, "at least 320x320");
  const ratio = video?.height ? video.width / video.height : 0;
  const expectedRatio = videoType === "shorts" ? 9 / 16 : 16 / 9;
  add("selected_format", Number.isFinite(ratio) && Math.abs(ratio - expectedRatio) <= 0.025, Number(ratio.toFixed(4)), `${videoType === "shorts" ? "9:16" : "16:9"} aspect ratio`);
  add("frame_rate", Number.isFinite(fps) && fps >= 24 && fps <= 60, Number.isFinite(fps) ? Number(fps.toFixed(3)) : null, "24-60 fps");
  add("audio_video_duration_sync", Boolean(audio && video && Number.isFinite(audioDuration) && Number.isFinite(videoDuration) && Math.abs(audioDuration - videoDuration) <= 0.5), { audioSeconds: audioDuration || null, videoSeconds: videoDuration || null }, "audio/video stream duration difference <= 0.5 sec");

  let blackSegments = [];
  let meanVolume = null;
  try {
    const { stderr } = await runCommand(ffmpeg, ["-hide_banner", "-i", filePath, "-vf", "blackdetect=d=0.8:pix_th=0.10", "-af", "volumedetect", "-f", "null", "-"], 5 * 60 * 1000);
    for (const match of stderr.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)) {
      blackSegments.push({ startSeconds: Number(match[1]), endSeconds: Number(match[2]), durationSeconds: Number(match[3]) });
    }
    meanVolume = stderr.match(/mean_volume:\s*(-inf|[-\d.]+) dB/i)?.[1] || null;
    add("black_frame_scan", true, blackSegments, "scan completes; no segment >= 0.8s");
    const hasLongBlack = blackSegments.some((segment) => segment.durationSeconds >= 0.8);
    checks.at(-1).passed = !hasLongBlack;
    add("audio_non_silent", Boolean(audio && meanVolume && meanVolume !== "-inf"), meanVolume, "decoded audio above silence");
  } catch {
    add("black_frame_scan", false, "scan failed", "completed scan");
    add("audio_non_silent", false, "decode/volume scan failed", "decoded non-silent audio");
  }

  const subtitlePath = path.join(storageRoot, "subtitles", `${videoId}.ass`);
  if (existsSync(subtitlePath)) {
    const subtitleText = await import("node:fs/promises").then((fs) => fs.readFile(subtitlePath, "utf8"));
    const dialogue = subtitleText.split(/\r?\n/).filter((line) => line.startsWith("Dialogue:"));
    let invalidCues = 0;
    const parseTime = (value) => {
      const match = /^(\d+):(\d{2}):(\d{2})[.](\d{2})$/.exec(value);
      return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 100 : NaN;
    };
    for (const line of dialogue) {
      const values = line.split(",");
      const start = parseTime(values[1]);
      const end = parseTime(values[2]);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end > duration + 0.25) invalidCues++;
    }
    add("subtitle_timing", dialogue.length > 0 && invalidCues === 0, { cueCount: dialogue.length, invalidCues }, "all cues within video duration");
  } else {
    add("subtitle_timing", true, "no subtitle sidecar available", "not verifiable; model reviews visible captions");
    checks.at(-1).mandatory = false;
  }
  return { ready: checks.filter((check) => check.mandatory).every((check) => check.passed), durationSeconds: duration, width: video?.width || null, height: video?.height || null, fps: Number.isFinite(fps) ? fps : null, audioMeanVolumeDb: meanVolume, blackSegments, checks };
}
