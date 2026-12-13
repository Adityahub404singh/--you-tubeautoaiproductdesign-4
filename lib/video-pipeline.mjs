import { assFilterArg } from "./caption-ass.mjs";
const words = (text) => String(text || "").toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

export function resolveFormatPreset(aspectRatio = "9:16", resolution = 1080) {
  const dimensions = {
    "9:16": { 720: [720, 1280], 1080: [1080, 1920] },
    "16:9": { 720: [1280, 720], 1080: [1920, 1080] },
    "1:1": { 720: [720, 720], 1080: [1080, 1080] },
    "4:5": { 720: [720, 900], 1080: [1080, 1350] },
  };
  const selected = dimensions[aspectRatio]?.[Number(resolution)];
  if (!selected) throw new Error("Unsupported aspect ratio or resolution preset.");
  return { aspectRatio, resolution: Number(resolution), width: selected[0], height: selected[1] };
}

export function smartReframeFilter({ width, height, mode = "cover", focalX = 0.5, focalY = 0.5 } = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) throw new Error("Valid target dimensions are required.");
  if (mode === "pad") return `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`;
  const x = Math.max(0, Math.min(1, Number(focalX) || 0.5));
  const y = Math.max(0, Math.min(1, Number(focalY) || 0.5));
  return `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}:(iw-${width})*${x}:(ih-${height})*${y},setsar=1`;
}

export function validateEndingQuality(input) {
  const lastNarration = String(input.lastNarration || "").trim();
  const audioDuration = Number(input.audioDurationSeconds);
  const videoDuration = Number(input.videoDurationSeconds);
  const target = Number(input.targetDurationSeconds);
  const plannedTail = Number(input.plannedFinalSceneDurationSeconds);
  const actualTail = Number(input.actualFinalSceneDurationSeconds);
  const captionEnd = Number(input.lastCaptionEndSeconds);
  const checks = [
    { name: "script_complete", passed: input.scriptComplete === true && /[.!?।]["'”’)}\]]*$/u.test(String(input.script || "").trim()) },
    { name: "last_narration_complete", passed: Boolean(lastNarration) && /[.!?।]["'”’)}\]]*$/u.test(lastNarration) },
    { name: "audio_duration", passed: Number.isFinite(audioDuration) && audioDuration > 0 && Math.abs(audioDuration - target) <= Math.max(1.5, target * 0.02) },
    { name: "final_scene_complete", passed: Number.isFinite(plannedTail) && plannedTail > 0 && Number.isFinite(actualTail) && Math.abs(plannedTail - actualTail) <= 0.1 },
    { name: "final_frame_not_black_or_frozen", passed: input.finalFrameBlack !== true && input.finalFreezeDetected !== true },
    { name: "caption_completion", passed: Number.isFinite(captionEnd) && captionEnd <= audioDuration && captionEnd <= videoDuration },
    { name: "voice_tail_padding", passed: Number.isFinite(Number(input.voiceDurationSeconds)) && videoDuration - Number(input.voiceDurationSeconds) >= 0.6 },
    { name: "outro_complete", passed: input.outroComplete === true },
    { name: "audio_video_sync_under_100ms", passed: Number.isFinite(audioDuration) && Number.isFinite(videoDuration) && Math.abs(audioDuration - videoDuration) < 0.1 },
    { name: "target_duration", passed: Number.isFinite(videoDuration) && Math.abs(videoDuration - target) <= Math.max(1.5, target * 0.02) },
    { name: "export_integrity", passed: input.exportIntegrity === true },
  ].map((check) => ({ ...check, ...endingCheckDetails(check.name, { input, lastNarration, audioDuration, videoDuration, target, plannedTail, actualTail, captionEnd, passed: check.passed }), mandatory: true }));
  const failedChecks = checks.filter((check) => !check.passed).map((check) => check.name);
  return { ready: failedChecks.length === 0, checks, failedChecks };
}

import { existsSync, statSync } from "node:fs";
import sharp from "sharp";

export async function validateThumbnailImage(filePath, expectedWidth, expectedHeight, minimumBytes = 5000) {
  try {
    if (!existsSync(filePath) || statSync(filePath).size < minimumBytes) return { valid: false, reason: "thumbnail_missing_or_too_small" };
    const image = sharp(filePath, { failOn: "error" });
    const metadata = await image.metadata();
    await image.stats();
    const valid = metadata.format === "jpeg" && metadata.width === expectedWidth && metadata.height === expectedHeight;
    return {
      valid,
      reason: valid ? null : "thumbnail_metadata_mismatch",
      format: metadata.format || null,
      width: metadata.width || null,
      height: metadata.height || null,
      bytes: statSync(filePath).size,
    };
  } catch {
    return { valid: false, reason: "thumbnail_decode_failed" };
  }
}

export function createSceneTimeline(script, scenes, durationSeconds) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error("A positive audio duration is required for scene planning.");
  }
  if (!Array.isArray(scenes) || scenes.length < 2 || scenes.length > 24) {
    throw new Error("Scene plan must contain between 2 and 24 scenes.");
  }

  const narrationWords = words(script);
  const normalized = scenes.map((scene, index) => {
    if (!scene || typeof scene.narration !== "string" || !scene.narration.trim() ||
        typeof scene.visualDirection !== "string" || !scene.visualDirection.trim()) {
      throw new Error(`Scene ${index + 1} is missing narration or visual direction.`);
    }
    return {
      sceneIndex: index,
      narration: scene.narration.trim(),
      visualPrompt: scene.visualDirection.trim().slice(0, 1200),
      onScreenText: typeof scene.onScreenText === "string" ? scene.onScreenText.trim().slice(0, 100) : "",
      transitionBefore: index === 0 ? "none" : (["cut", "dissolve", "fade", "wipe"].includes(String(scene.transition || "").toLowerCase()) ? String(scene.transition).toLowerCase() : "cut"),
      wordCount: words(scene.narration).length,
    };
  });

  const plannedWords = normalized.flatMap((scene) => words(scene.narration));
  if (!plannedWords.length || !narrationWords.length) {
    throw new Error("Script or planned narration is empty.");
  }
  const scriptWordCounts = new Map();
  for (const word of narrationWords) scriptWordCounts.set(word, (scriptWordCounts.get(word) || 0) + 1);
  let matchedWords = 0;
  for (const word of plannedWords) {
    const count = scriptWordCounts.get(word) || 0;
    if (count > 0) {
      matchedWords++;
      scriptWordCounts.set(word, count - 1);
    }
  }
  const scriptCoverage = matchedWords / narrationWords.length;
  const narrationCoverage = matchedWords / plannedWords.length;
  if (scriptCoverage < 0.65 || narrationCoverage < 0.65) {
    throw new Error("Planned scene narration does not match the rendered script closely enough.");
  }

  const totalWords = normalized.reduce((sum, scene) => sum + scene.wordCount, 0);
  let cursor = 0;
  return normalized.map((scene, index) => {
    const startSeconds = cursor;
    const duration = index === normalized.length - 1
      ? durationSeconds - cursor
      : durationSeconds * scene.wordCount / totalWords;
    cursor += duration;
    return {
      ...scene,
      startSeconds: Number(startSeconds.toFixed(3)),
      durationSeconds: Number(duration.toFixed(3)),
      endSeconds: Number(cursor.toFixed(3)),
    };
  });
}

export function analyzePcm(pcm, minimumRms = 8) {
  if (!Buffer.isBuffer(pcm) || pcm.length < 8000 || pcm.length % 2 !== 0) {
    return { valid: false, reason: "decoded_audio_too_short", rms: 0 };
  }
  let energy = 0;
  const samples = pcm.length / 2;
  for (let index = 0; index < pcm.length; index += 2) {
    const sample = pcm.readInt16LE(index);
    energy += sample * sample;
  }
  const rms = Math.sqrt(energy / samples);
  return { valid: rms > minimumRms, reason: rms > minimumRms ? null : "audio_is_silent", rms };
}

export function classifyProviderError(error, statusCode) {
  const status = Number(statusCode || error?.status || error?.statusCode || 0);
  const code = String(error?.code || error?.error_code || "").toLowerCase();
  const message = String(error?.message || error?.detail || error?.error?.message || error?.error_description || error || "").toLowerCase();
  if (/insufficient.{0,30}(balance|funds|credit)|(?:balance|funds|credit).{0,30}(insufficient|not enough)|credits?[_ ]?(exhausted|insufficient)/.test(`${code} ${message}`)) {
    return { category: "insufficient_balance", retryable: false, userMessage: "The video provider account has insufficient balance. Add provider credits or select a configured fallback." };
  }
  if ([401, 403].includes(status)) return { category: "authentication", retryable: false, userMessage: "The video provider rejected its credentials or account permissions." };
  if ([408, 425, 429, 500, 502, 503, 504].includes(status)) return { category: "transient", retryable: true, userMessage: "The video provider is temporarily unavailable. Try again later or use a configured fallback." };
  return { category: "permanent", retryable: false, userMessage: "The video provider could not complete this scene." };
}

export function isUsableMusicManifest(manifest) {
  return Boolean(manifest && manifest.commercialUse === true &&
    typeof manifest.source === "string" && manifest.source.trim() &&
    typeof manifest.license === "string" && manifest.license.trim() &&
    typeof manifest.licenseUrl === "string" && manifest.licenseUrl.trim() &&
    typeof manifest.downloadedAt === "string" && manifest.downloadedAt.trim() &&
    (typeof manifest.assetId === "string" || typeof manifest.sourceUrl === "string"));
}

export function buildCrossSceneTransitionFilters({ labels, durations, transitions, frameRate = 30, outputLabel = "vtransition" }) {
  if (!Array.isArray(labels) || labels.length < 2 || labels.length !== durations?.length || labels.length !== transitions?.length || ![24, 25, 30, 60].includes(Number(frameRate))) return null;
  const hasActiveTransition = transitions.slice(1).some((t) => t && t !== "cut" && t !== "none");
  if (!hasActiveTransition) return null;
  let currentLabel = labels[0];
  let accumulatedDuration = Number(durations[0]);
  let totalOverlap = 0;
  const filters = [];
  for (let index = 1; index < labels.length; index++) {
    const requested = String(transitions[index] || "cut").toLowerCase();
    if (requested === "cut" || requested === "none") return null;
    const duration = 0.35;
    if (!Number.isFinite(Number(durations[index])) || Number(durations[index]) <= duration || accumulatedDuration <= duration) return null;
    const transition = requested === "dissolve" ? "dissolve" : requested === "wipe" ? "wipeleft" : "fade";
    const nextLabel = `vtransition${index}`;
    const offset = accumulatedDuration - duration;
    filters.push(`${currentLabel}${labels[index]}xfade=transition=${transition}:duration=${duration.toFixed(4)}:offset=${offset.toFixed(4)}[${nextLabel}]`);
    accumulatedDuration += Number(durations[index]) - duration;
    totalOverlap += duration;
    currentLabel = `[${nextLabel}]`;
  }
  filters.push(`${currentLabel}tpad=stop_mode=clone:stop_duration=${totalOverlap.toFixed(4)}[${outputLabel}]`);
  return { filters, outputLabel: `[${outputLabel}]`, overlapSeconds: totalOverlap };
}

export function buildStockSceneRenderArgs({ clips, sceneTimeline, audioPath, width, height, subtitlePath, durationSeconds, accent, frameRate = 30, profile }) {
  if (!Array.isArray(sceneTimeline) || sceneTimeline.length < 2 || !Array.isArray(clips)) return null;
  const ordered = sceneTimeline.map((scene) => clips.find((clip) => clip.sceneIndex === scene.sceneIndex));
  if (ordered.some((clip) => !clip?.path)) return null;
  const args = ["-y"];
  for (let index = 0; index < ordered.length; index++) {
    args.push("-stream_loop", "-1", "-t", String(sceneTimeline[index].durationSeconds), "-i", ordered[index].path);
  }
  const audioIndex = ordered.length;
  args.push("-i", audioPath);
  const grade = profile?.cinematicGrade && typeof profile.cinematicGrade === "object"
    ? profile.cinematicGrade
    : null;
  const gradeFilter = grade
    ? `,eq=contrast=${Number(grade.contrast) || 1.08}:saturation=${Number(grade.saturation) || 1.08}:gamma=${Number(grade.gamma) || 1}:brightness=${Number(grade.brightness) || 0},unsharp=5:5:0.35:3:3:0.12,vignette=PI/${Math.max(4, Math.min(12, Math.round(1 / Math.max(0.08, Number(grade.vignette) || 0.16))))}`
    : "";
  const filters = sceneTimeline.map((scene, index) =>
    `[${index}:v]trim=duration=${scene.durationSeconds},setpts=PTS-STARTPTS,scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1,fps=${frameRate},settb=AVTB${gradeFilter},format=yuv420p[v${index}]`
  );
  const configuredTransition = profile && profile.transitionProfile
    ? (/dissolv/i.test(profile.transitionProfile) ? "dissolve" : "cut")
    : "dissolve";
  const transitions = sceneTimeline.map((scene, index) => index === 0 ? "none" : (["cut", "dissolve", "fade", "wipe"].includes(scene.transitionBefore) ? scene.transitionBefore : configuredTransition));
  const transitionFilters = buildCrossSceneTransitionFilters({
    labels: sceneTimeline.map((_, index) => `[v${index}]`),
    durations: sceneTimeline.map((scene) => scene.durationSeconds),
    transitions,
    frameRate,
  });
  const safeSubtitlePath = String(subtitlePath || "").replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
  const postFilters = [
    `drawbox=x=0:y=0:w=iw:h=4:color=${accent}@1:t=fill`,
    `drawbox=x=0:y=h-5:w=iw*t/${durationSeconds}:h=5:color=${accent}@1:t=fill`,
  ];
  if (subtitlePath) postFilters.push(assFilterArg(subtitlePath));

  if (transitionFilters) {
    filters.push(...transitionFilters.filters);
    filters.push(`${transitionFilters.outputLabel}${postFilters.join(",")}[vout]`);
  } else {
    const concatInputs = sceneTimeline.map((_, index) => `[v${index}]`).join("");
    filters.push(`${concatInputs}concat=n=${sceneTimeline.length}:v=1:a=0,${postFilters.join(",")}[vout]`);
  }

  args.push(
    "-filter_complex", filters.join(";"), "-map", "[vout]", "-map", `${audioIndex}:a:0`,
    "-t", String(durationSeconds), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-pix_fmt", "yuv420p", "-r", String(frameRate),
    "-movflags", "+faststart"
  );
  return args;
}

export function createQualityReport(input) {
  const checks = [];
  const add = (name, passed, actual, expected, mandatory = true) => checks.push({ name, passed: Boolean(passed), mandatory, actual, expected });
  const duration = Number(input.durationSeconds);
  const targetDuration = Number(input.targetDurationSeconds);
  const durationTolerance = Math.max(1.5, targetDuration * 0.02);
  const blackFrames = Array.isArray(input.blackSegments) ? input.blackSegments : [];
  const longBlack = blackFrames.filter((segment) => Number(segment.durationSeconds) >= 0.8);
  const blackScanFailed = blackFrames.some((segment) => segment.scanFailed === true);

  add("file_exists", input.fileExists === true, input.fileExists === true, true);
  add("file_size", Number(input.fileSizeBytes) >= 50000, Number(input.fileSizeBytes) || 0, ">= 50000 bytes");
  add("mp4_container", /^(mov,)?mp4/.test(String(input.formatName || "")), input.formatName || null, "MP4 container");
  add("video_codec", input.videoCodec === "h264", input.videoCodec || null, "h264");
  add("audio_stream", input.hasAudio === true, input.hasAudio === true, true);
  add("decoded_audible_audio", input.audioDecoded === true && Number(input.audioRms) > 8, input.audioDecoded === true ? Number(input.audioRms) : "decode failed", "decoded PCM with RMS > 8");
  add("dimensions", Number(input.width) === Number(input.expectedWidth) && Number(input.height) === Number(input.expectedHeight), `${input.width}x${input.height}`, `${input.expectedWidth}x${input.expectedHeight}`);
  add("frame_rate", Number(input.frameRate) >= 24 && Number(input.frameRate) <= 60, Number(input.frameRate) || null, "24-60 fps");
  if (Number.isFinite(Number(input.expectedFrameRate))) add("selected_frame_rate", Math.abs(Number(input.frameRate) - Number(input.expectedFrameRate)) < 0.1, Number(input.frameRate) || null, input.expectedFrameRate);
  add("duration", Number.isFinite(duration) && Math.abs(duration - targetDuration) <= durationTolerance, duration || null, `${targetDuration} sec ± ${Number(durationTolerance.toFixed(2))} sec`);
  const audioDuration = Number(input.audioDurationSeconds);
  add("audio_video_sync", Number.isFinite(audioDuration) && Math.abs(duration - audioDuration) <= Math.max(0.5, duration * 0.02), Number.isFinite(audioDuration) ? Number((duration - audioDuration).toFixed(3)) : null, "audio/video duration delta <= 2% or 0.5 sec");
  add("scene_completeness", Number(input.completedScenes) === Number(input.expectedScenes) && Number(input.expectedScenes) >= 2, `${input.completedScenes}/${input.expectedScenes}`, "all planned scenes");
  add("black_frame_scan", !blackScanFailed && longBlack.length === 0, blackScanFailed ? "scan failed" : longBlack.map((segment) => segment.durationSeconds), "scan completed; no black segment >= 0.8 sec");

  const failures = checks.filter((check) => check.mandatory && !check.passed);
  return { ready: failures.length === 0, checks, failedChecks: failures.map((check) => check.name) };
}

// Measured value and threshold for each ending check, so a failed check says what was found and what was required.
function endingCheckDetails(name, { input, lastNarration, audioDuration, videoDuration, target, plannedTail, actualTail, captionEnd, passed }) {
  const details = {
    script_complete: { actual: passed ? "complete" : "incomplete", expected: "complete" },
    last_narration_complete: { actual: lastNarration || null, expected: "narration ending with sentence punctuation" },
    audio_duration: { actual: audioDuration, expected: target },
    final_scene_complete: { actual: actualTail, expected: plannedTail },
    final_frame_not_black_or_frozen: { actual: { black: input.finalFrameBlack === true, frozen: input.finalFreezeDetected === true }, expected: "neither black nor frozen" },
    caption_completion: { actual: captionEnd, expected: "no later than audio and video end" },
    voice_tail_padding: { actual: videoDuration - Number(input.voiceDurationSeconds), expected: ">= 0.6 seconds" },
    outro_complete: { actual: input.outroComplete === true, expected: true },
    audio_video_sync_under_100ms: { actual: Math.abs(audioDuration - videoDuration), expected: "< 0.1 seconds" },
    target_duration: { actual: videoDuration, expected: target },
    export_integrity: { actual: input.exportIntegrity === true, expected: true },
  };
  return details[name] ?? { actual: null, expected: null };
}