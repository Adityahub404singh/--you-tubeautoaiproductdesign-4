// app/api/video/generate/route.js
// YouTubeAuto.ai - Kling AI + video rendering fallbacks

import { NextResponse } from "next/server";
import { exec, execFile } from "child_process";
import { promisify } from "util";
import {
  writeFile,
  mkdir,
  copyFile,
  unlink,
  mkdtemp,
  rm,
  statfs,
} from "fs/promises";
import { existsSync, statSync } from "fs";
import path from "path";
import os from "os";
import { randomUUID } from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { analyzePcm, buildStockSceneRenderArgs, createQualityReport, createSceneTimeline, resolveFormatPreset, validateEndingQuality } from "@/lib/video-pipeline.mjs";
import { resolveStudioSelection } from "@/lib/category-registry.mjs";
import { transcribeWordTimings } from "@/lib/caption-timings.mjs";
import { buildStyleBible, planVisualScenes } from "@/lib/scene-planner.mjs";
import { getStudioSubcategory } from "@/lib/studio-catalog";

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

import ffmpegStatic from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";
const FFMPEG = process.env.FFMPEG_PATH || (process.env.VERCEL ? ffmpegStatic : "ffmpeg") || "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH || (process.env.VERCEL ? ffprobeStatic.path : "ffprobe") || "ffprobe";
const MIN_RENDER_FREE_BYTES = 2 * 1024 * 1024 * 1024;
const ENV = { ...process.env };

async function ensureFaststartMp4(filePath) {
  if (!filePath || !existsSync(filePath)) return false;
  const tmpFaststart = filePath + ".faststart.mp4";
  try {
    await execFileAsync(FFMPEG, [
      "-y", "-v", "error", "-i", filePath,
      "-c", "copy", "-movflags", "+faststart", tmpFaststart
    ], { timeout: 60000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
    if (existsSync(tmpFaststart)) {
      await unlink(filePath).catch(() => {});
      await copyFile(tmpFaststart, filePath);
      await unlink(tmpFaststart).catch(() => {});
    }
    return true;
  } catch {
    await unlink(tmpFaststart).catch(() => {});
    return false;
  }
}

const PAID_VIDEO_PROVIDER_ENABLED = false;

const CAT = {
  cinematic: {
    queries: [
      "dark rain luxury suit man",
      "greek statue fire cinematic",
      "luxury car steering night",
    ],
    accent: "FF0000",
    mode: "cinematic",
  },
  fakes: {
    queries: [
      "minecraft parkour gameplay",
      "gta v ramp jump",
      "subway surfers satisfying",
    ],
    accent: "FFD700",
    mode: "typography",
  },
  mysteries: {
    queries: [
      "scary forest red eyes",
      "pyramid night glowing",
      "space black hole 4k",
    ],
    accent: "CC44FF",
    mode: "cinematic",
  },
  brainrot: {
    queries: [
      "kinetic sand cutting asmr",
      "hydraulic press satisfying",
      "subway surfers gameplay",
    ],
    accent: "00FF88",
    mode: "split",
  },
  quiz: {
    queries: [
      "countdown timer clock",
      "trivia gameshow neon",
      "world map flag quiz",
    ],
    accent: "00E5FF",
    mode: "quiz",
  },
  avatar: {
    queries: [
      "news anchor studio holographic",
      "tech review studio futuristic",
    ],
    accent: "00E676",
    mode: "cinematic",
  },
  facts: {
    queries: [
      "space galaxy nebula cinematic",
      "science lab neon blue",
    ],
    accent: "00E5FF",
    mode: "cinematic",
  },
  motivation: {
    queries: [
      "athlete sunrise mountain epic",
      "champion victory slow motion",
    ],
    accent: "FF6D00",
    mode: "cinematic",
  },
  tech: {
    queries: [
      "holographic AI robot neon blue",
      "cyberpunk city rain neon",
    ],
    accent: "00FF88",
    mode: "cinematic",
  },
  story: {
    queries: [
      "dark forest fog cinematic",
      "abandoned house mystery",
    ],
    accent: "CC44FF",
    mode: "typography",
  },
  horror: {
    queries: [
      "haunted house dark fog",
      "horror corridor shadow",
    ],
    accent: "FF0000",
    mode: "typography",
  },
  finance: {
    queries: [
      "stock market charts gold",
      "gold coins wealth luxury",
    ],
    accent: "FFD700",
    mode: "cinematic",
  },
  general: {
    queries: [
      "cinematic aerial drone sunset",
      "epic mountains golden",
    ],
    accent: "FF4081",
    mode: "cinematic",
  },
};

async function downloadFile(url, destination) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || !(parsedUrl.hostname === "pexels.com" || parsedUrl.hostname.endsWith(".pexels.com") || parsedUrl.hostname === "pixabay.com" || parsedUrl.hostname.endsWith(".pixabay.com"))) return false;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
      console.error("Download failed:", response.status);
      return false;
    }

    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > 100 * 1024 * 1024) return false;
    const buffer = Buffer.from(await response.arrayBuffer());

    if (buffer.length < 10000 || buffer.length > 100 * 1024 * 1024 || buffer.toString("ascii", 4, 8) !== "ftyp") {
      return false;
    }

    await writeFile(destination, buffer);
    return true;
  } catch (error) {
    console.error("Download error:", error.message);
    return false;
  }
}

async function translateToHindi(text) {
  if (!text || !text.trim()) return text;

  try {
    const chunks = text.match(/[\s\S]{1,400}/g) || [text];
    const translated = [];

    for (const chunk of chunks) {
      const url =
        "https://translate.googleapis.com/translate_a/single" +
        "?client=gtx&sl=auto&tl=hi&dt=t&q=" +
        encodeURIComponent(chunk);

      const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        translated.push(chunk);
        continue;
      }

      const data = await response.json();

      translated.push(
        (data[0] || [])
          .map((part) => part?.[0] || "")
          .join("") || chunk
      );
    }

    return translated.join(" ");
  } catch (error) {
    console.warn("Hindi translation failed:", error.message);
    return text;
  }
}

function generateASS(
  script,
  duration,
  isShorts,
  category = "general",
  sceneTimeline = [],
  speechTimings = null
) {
  if (!script || script.length < 5) return null;

  const clean = (value) => String(value || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\*{1,3}/g, "")
    .replace(/#+\s/g, "")
    .replace(/[{}]/g, "")
    .replace(/\\/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const sourceWords = clean(script).split(" ").filter(Boolean);
  if (!sourceWords.length) return null;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
  const time = (seconds) => {
    const safe = clamp(seconds, 0, duration);
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const secs = Math.floor(safe % 60);
    const cs = Math.min(99, Math.floor((safe % 1) * 100));
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  };
  const color = (hex) => {
    const value = String(hex).replace("#", "");
    return `&H00${value.slice(4, 6)}${value.slice(2, 4)}${value.slice(0, 2)}`;
  };
  const palettes = {
    business: { accent: "55D6BE", highlight: "F5C96A" }, startupstories: { accent: "55D6BE", highlight: "F5C96A" },
    psychology: { accent: "A99BFF", highlight: "F4D77A" }, motivation: { accent: "F3A95F", highlight: "FFE08A" },
    history: { accent: "C7A77A", highlight: "F0D6A4" }, storytelling: { accent: "D88D9A", highlight: "F5C9A5" },
    general: { accent: "79B8FF", highlight: "F5D16B" },
  };
  const key = String(category || "general").toLowerCase().replace(/[^a-z]/g, "");
  const palette = palettes[key] || (key.includes("business") || key.includes("startup") ? palettes.business : palettes.general);
  const portrait = Boolean(isShorts);
  const width = portrait ? 1080 : 1920;
  const height = portrait ? 1920 : 1080;
  const font = "Arial";
  const fontSize = portrait ? 66 : 48;
  const marginX = portrait ? 92 : 150;
  const marginBottom = portrait ? 330 : 118;
  const primary = color("F8F7F2");
  const accent = color(palette.accent);
  const highlight = color(palette.highlight);

  // Prefer real word timestamps. If unavailable, estimate timing across scene narration.
  let timedWords = [];
  if (Array.isArray(speechTimings?.segments) && speechTimings.segments.length) {
    timedWords = speechTimings.segments.map((segment) => ({
      word: clean(segment.word || segment.text),
      start: clamp(segment.start, 0, duration),
      end: clamp(segment.end, 0, duration),
    })).filter((item) => item.word && item.end > item.start);
  }
  if (!timedWords.length && sceneTimeline.length) {
    for (const scene of sceneTimeline) {
      const words = clean(scene.narration).split(" ").filter(Boolean);
      const sceneStart = clamp(scene.startSeconds, 0, duration);
      const sceneEnd = clamp(Number(scene.endSeconds) || sceneStart + Number(scene.durationSeconds || 0), sceneStart, duration);
      const span = (sceneEnd - sceneStart) / Math.max(1, words.length);
      words.forEach((word, index) => timedWords.push({ word, start: sceneStart + index * span, end: sceneStart + (index + 1) * span }));
    }
  }
  if (!timedWords.length) {
    const span = duration / sourceWords.length;
    timedWords = sourceWords.map((word, index) => ({ word, start: index * span, end: (index + 1) * span }));
  }

  // Build readable phrase cards: punctuation-aware, bounded line length, and paced to speech.
  const maxWords = portrait ? 4 : 6;
  const maxChars = portrait ? 25 : 42;
  const phrases = [];
  let current = [];
  let currentChars = 0;
  const flush = () => {
    if (!current.length) return;
    phrases.push({ words: current });
    current = [];
    currentChars = 0;
  };
  for (const item of timedWords) {
    const nextLength = currentChars + item.word.length + (current.length ? 1 : 0);
    if (current.length && (current.length >= maxWords || nextLength > maxChars || /[.!?;:]$/u.test(current[current.length - 1].word))) flush();
    current.push(item);
    currentChars += item.word.length + 1;
    if (/[.!?;:]$/u.test(item.word)) flush();
  }
  flush();

  const emphasisTerms = /^(ai|artificial|intelligence|million|billion|percent|\d+(?:\.\d+)?%?|profit|revenue|growth|risk|founder|startup|breakthrough|secret|first|only|never|always|because|however|but|why|how)$/iu;
  const events = [];
  for (const phrase of phrases) {
    const words = phrase.words;
    if (!words.length) continue;
    const start = clamp(words[0].start, 0, duration);
    const end = clamp(Math.max(start + 0.12, words[words.length - 1].end), 0, duration);
    if (end <= start) continue;
    const karaoke = words.map((item, index) => {
      const cs = Math.max(1, Math.round((item.end - item.start) * 100));
      const raw = item.word.replace(/[,;:]$/u, "");
      const strong = emphasisTerms.test(raw) || /\d/u.test(raw) || (index === words.length - 1 && raw.length >= 8);
      const tint = strong ? highlight : primary;
      return `{\\kf${cs}\\c${tint}\\b1}${item.word}`;
    }).join(" ");
    const enter = `\\fscx96\\fscy96\\t(0,140,\\fscx100\\fscy100)`;
    const anim = `{\\an2\\pos(${Math.round(width / 2)},${height - marginBottom})${enter}\\fad(90,90)\\bord3.2\\shad1.4\\blur0.15}`;
    events.push(`Dialogue: 0,${time(start)},${time(end)},Caption,,${marginX},${marginX},${marginBottom},,${anim}${karaoke}`);
  }

  // Scene title is restrained and contextual; only show meaningful non-duplicate labels.
  const seenTitles = new Set();
  for (const scene of sceneTimeline) {
    const title = clean(scene.onScreenText || scene.title || "").slice(0, 54);
    if (!title || title.length < 3 || seenTitles.has(title.toLowerCase())) continue;
    seenTitles.add(title.toLowerCase());
    const start = clamp(scene.startSeconds, 0, duration);
    const end = clamp(start + Math.min(1.65, Math.max(0.9, Number(scene.durationSeconds) * 0.42 || 1.2)), start, duration);
    if (end <= start) continue;
    const titleSize = portrait ? 40 : 32;
    const titleAnim = `{\\an8\\pos(${Math.round(width / 2)},${Math.round(height * 0.145)})\\fad(180,240)\\fscx96\\fscy96\\t(0,220,\\fscx100\\fscy100)\\bord1.8\\shad1\\c${highlight}}`;
    events.push(`Dialogue: 1,${time(start)},${time(end)},Title,,${marginX},${marginX},0,,${titleAnim}${title}`);
  }

  return [
    "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${width}`, `PlayResY: ${height}`,
    "WrapStyle: 2", "ScaledBorderAndShadow: yes", "YCbCr Matrix: TV.709", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Caption,${font},${fontSize},${primary},${highlight},&HCC080B10,&H96080B10,1,0,0,0,100,100,0.2,0,1,3.2,1.4,2,${marginX},${marginX},${marginBottom},1`,
    `Style: Title,${font},${portrait ? 40 : 32},${highlight},${highlight},&H99080B10,&H66080B10,1,0,0,0,100,100,1.2,0,1,1.8,1,8,${marginX},${marginX},0,1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", ...events, "",
  ].join("\n");
}

export async function POST(request) {
  return generateVideo(request);
}

/** @param {Request} request @param {(event: unknown) => void} report @param {string|null} trustedUserId @param {AbortSignal|null} signal */
export async function generateVideo(request, report = () => {}, trustedUserId = null, signal = null) {
  const progressReporter = report;
  report = (event) => {
    if (signal?.aborted) throw Object.assign(new Error("Render cancellation requested."), { code: "cancelled" });
    progressReporter(event);
  };
  const clips = [];
  const fallbackTried = [];
  let requestedEngine = "unknown";
  let renderTempDir = null;

  try {
    if (!trustedUserId && !(await getServerSession(authOptions))) return NextResponse.json({ success: false, error: "Please log in first.", code: "UNAUTHORIZED" }, { status: 401 });
    const body = await request.json();

    const {
      audioUrl,
      title = "Untitled Video",
      script = "",
      hook = "",
      videoType = "long",
      category = "general",
      subcategory,
      engine: requestedEngineInput,
      scenes: plannedScenes,
      aspectRatio = videoType === "shorts" ? "9:16" : "16:9",
      resolution = 1080,
      frameRate: requestedFrameRate = 30,
      targetDurationSeconds,
      sceneCount: requestedSceneCount,
      musicEnabled = true,
      musicVolume = 0.2,
      allowStockFallback = false,
      allowHumanFaces = false,
    } = body;

    if (typeof body.videoType !== "string" || !["shorts", "long"].includes(body.videoType)) {
      return NextResponse.json({ success: false, error: "videoType must be shorts or long." }, { status: 400 });
    }
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > 2 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: "Video generation request is too large." }, { status: 413 });
    }

    if (videoType !== "shorts" && videoType !== "long") {
      return NextResponse.json({ success: false, error: "videoType must be shorts or long." }, { status: 400 });
    }
    if (typeof audioUrl !== "string" || !audioUrl.trim()) {
      return NextResponse.json({ success: false, error: "A generated voiceover audioUrl is required." }, { status: 400 });
    }
    if (typeof musicEnabled !== "boolean" || typeof allowStockFallback !== "boolean") {
      return NextResponse.json({ success: false, error: "Music and fallback options must be true or false." }, { status: 400 });
    }

    const storageDir = path.join(process.cwd(), "storage");
    try {
      const disk = await statfs(process.cwd());
      if (Number(disk.bavail) * Number(disk.bsize) < MIN_RENDER_FREE_BYTES) {
        return NextResponse.json({ success: false, errorCategory: "disk_full", message: "At least 2 GB of free disk space is required before starting a render.", fallbackTried }, { status: 507 });
      }
    } catch (error) {
      console.warn("Unable to check render disk space", { cause: error && typeof error === "object" && "code" in error ? String(error.code) : "statfs_unavailable" });
    }

    const folders = ["videos", "thumbnails", "music", "audio"];

    for (const folder of folders) {
      await mkdir(path.join(storageDir, folder), {
        recursive: true,
      });
    }

    const selection = resolveStudioSelection(String(category || "general"), typeof subcategory === "string" ? subcategory : undefined, typeof requestedEngineInput === "string" ? requestedEngineInput : undefined);
    if (!selection.ok) return NextResponse.json({ success: false, errorCategory: "unsupported_category_selection", message: selection.error }, { status: 400 });
    const { categoryKey: catKey, profileCategoryId, engine, profile } = selection;
    const catalogCategory = getStudioSubcategory(profileCategoryId);
    const baseConf = CAT[catKey] || CAT.general;
    const conf = { ...baseConf, queries: [profile.visualPromptTemplate], profile };

    const isShorts = videoType === "shorts";
    if (![24, 25, 30, 60].includes(Number(requestedFrameRate))) {
      return NextResponse.json({ success: false, error: "Unsupported render format. Frame rate must be 24, 25, 30 or 60 FPS." }, { status: 400 });
    }
    let formatPreset;
    try { formatPreset = resolveFormatPreset(aspectRatio, Number(resolution)); }
    catch { return NextResponse.json({ success: false, error: "Unsupported format. Choose 9:16, 16:9, 1:1 or 4:5 and 720p or 1080p." }, { status: 400 }); }
    const W = formatPreset.width;
    const H = formatPreset.height;
    const mode = engine === "typography" ? "typography" : engine === "cinematic" ? "cinematic" : "ai_scene";
    requestedEngine = engine;
    const videoId = `video_${Date.now()}_${randomUUID().slice(0, 8)}`;
    renderTempDir = await mkdtemp(path.join(os.tmpdir(), "studio-zenith-render-"));
    for (const folder of ["temp", "clips", "subtitles", "ai_bg"]) await mkdir(path.join(renderTempDir, folder), { recursive: true });

    let hindiScript = String(script || hook || title || "");

    if (body.language === "hi" && hindiScript.length > 5) {
      hindiScript = await translateToHindi(hindiScript);
    }

    // Prepare voice/audio.
    const audioPath = path.join(
      renderTempDir,
      "temp",
      `${videoId}_audio.mp3`
    );

    if (audioUrl && String(audioUrl).startsWith("data:audio/")) {
      const base64Part = String(audioUrl).split(",")[1] || "";
      if (base64Part) {
        await writeFile(audioPath, Buffer.from(base64Part, "base64"));
      }
    } else if (audioUrl) {
      const audioName = path.basename(
        String(audioUrl).split("?")[0]
      );

      const tmpAudio = path.join("/tmp", "audio", audioName);
      const localAudio = (process.env.VERCEL && existsSync(tmpAudio))
        ? tmpAudio
        : path.join(storageDir, "audio", audioName);

      if (existsSync(localAudio)) {
        await copyFile(localAudio, audioPath);
      }
    }

    if (!existsSync(audioPath) || statSync(audioPath).size < 1000) {
      return NextResponse.json({ success: false, error: "Voiceover audio is missing or invalid. Generate speech before rendering." }, { status: 400 });
    }

    let audioDuration = 0;

    try {
      const probe = await execFileAsync(FFPROBE, [
        "-v", "error", "-print_format", "json", "-show_streams", "-show_format", audioPath,
      ], { timeout: 15000, windowsHide: true, maxBuffer: 2 * 1024 * 1024 });

      const probeData = JSON.parse(probe.stdout);
      const streams = probeData.streams || [];
      const audioStream = streams.find((stream) => stream.codec_type === "audio");
      // Some MP3/VBR files omit stream.duration but still expose format.duration.
      const parsedDuration = Number(audioStream?.duration ?? probeData.format?.duration);

      if (
        Number.isFinite(parsedDuration) &&
        parsedDuration > 0
      ) {
        audioDuration = parsedDuration;
      }
    } catch (error) {
      console.warn(
        "Could not detect audio duration:",
        error.message
      );
    }

    if (!Number.isFinite(audioDuration) || audioDuration <= 0) {
      return NextResponse.json({ success: false, error: "Could not determine voiceover duration." }, { status: 422 });
    }
    try {
      const { stdout: decodedAudio } = await execFileAsync(FFMPEG, [
        "-v", "error", "-i", audioPath, "-f", "s16le", "-ac", "1", "-ar", "8000", "pipe:1",
      ], { timeout: 30000, windowsHide: true, encoding: "buffer", maxBuffer: 24 * 1024 * 1024 });
      const audioCheck = analyzePcm(decodedAudio);
      if (!audioCheck.valid) {
        return NextResponse.json({ success: false, error: "Voiceover failed decoded-audio validation or is silent.", audioCheck }, { status: 422 });
      }
    } catch (decodeErr) {
      console.error("[FFMPEG DECODE FAILED]", { FFMPEG, error: decodeErr?.message || decodeErr });
      return NextResponse.json({ success: false, error: "Voiceover could not be decoded. Generate valid audio before rendering." }, { status: 422 });
    }
    if (isShorts && audioDuration > 90) {
      return NextResponse.json({ success: false, error: "Shorts narration exceeds 90 seconds. Shorten the script and regenerate the voiceover before rendering." }, { status: 422 });
    }
    const hasExplicitTarget = targetDurationSeconds !== undefined && targetDurationSeconds !== null && String(targetDurationSeconds).trim() !== "" && Number.isFinite(Number(targetDurationSeconds)) && Number(targetDurationSeconds) > 0;
    const expectedDuration = hasExplicitTarget ? Number(targetDurationSeconds) : audioDuration + 0.8;
    if (hasExplicitTarget) {
      const bounds = isShorts ? [15, 90] : [60, 900];
      if (expectedDuration < bounds[0] || expectedDuration > bounds[1] || Math.abs(audioDuration - expectedDuration) > Math.max(3, expectedDuration * 0.15)) {
        return NextResponse.json({ success: false, error: `Narration duration (${audioDuration.toFixed(1)}s) does not match the ${expectedDuration}s target. Adjust the script or duration and regenerate narration.` }, { status: 422 });
      }
    }
    const tailPaddingSeconds = expectedDuration - audioDuration;
    if (tailPaddingSeconds < 0.6 || tailPaddingSeconds > Math.min(3, expectedDuration * 0.05)) {
      return NextResponse.json({ success: false, error: "Voiceover must finish 0.6â€“3 seconds before the selected video duration. Regenerate or condense the complete script; narration is never cut to fit." }, { status: 422 });
    }
    const paddedAudioPath = path.join(renderTempDir, "temp", `${videoId}_tail.mp3`);
    try {
      await execFileAsync(FFMPEG, ["-y", "-i", audioPath, "-af", `apad=pad_dur=${tailPaddingSeconds.toFixed(3)}`, "-t", String(expectedDuration), "-c:a", "libmp3lame", "-q:a", "3", paddedAudioPath], { timeout: 60000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
    } catch {
      return NextResponse.json({ success: false, error: "Could not add the required narration tail padding without cutting speech." }, { status: 422 });
    }
    if (Number.isInteger(Number(requestedSceneCount)) && Array.isArray(plannedScenes) && plannedScenes.length !== Number(requestedSceneCount)) {
      return NextResponse.json({ success: false, error: `Scene plan contains ${plannedScenes.length} scenes; ${requestedSceneCount} were requested.` }, { status: 422 });
    }
    const effectiveDuration = expectedDuration;
    const faceless = Boolean(catalogCategory?.faceless && allowHumanFaces !== true);
    const styleBible = buildStyleBible({ projectId: body.projectId, topic: title, categoryId: profileCategoryId, palette: catalogCategory?.thumbnailTheme?.palette, faceless, variationSeed: String(body.variationSeed || videoId) });
    let styledScenes;
    try {
      styledScenes = planVisualScenes(plannedScenes, styleBible).map((scene) => ({ ...scene, visualDirection: scene.imagePrompt }));
    } catch (error) {
      return NextResponse.json({ success: false, error: error.message || "Scene visual planning failed." }, { status: 422 });
    }
    let sceneTimeline;
    try {
      sceneTimeline = createSceneTimeline(hindiScript, styledScenes, effectiveDuration);
    } catch (error) {
      return NextResponse.json({ success: false, error: error.message || "Scene plan validation failed." }, { status: 422 });
    }
    report({ type: "progress", stage: "scene_planning", status: "complete", detail: `${sceneTimeline.length} scenes aligned to narration; consistent style seed ${styleBible.seed}; faceless=${faceless}.` });

    const assPath = path.join(renderTempDir, "subtitles", `${videoId}.ass`);
    const speechTimings = await transcribeWordTimings({ audioPath, text: hindiScript, durationSeconds: audioDuration });
    report({ type: "progress", stage: "captions", status: "complete", detail: speechTimings.warning || "Captions aligned to recognized speech timestamps." });
    const assContent = generateASS(hindiScript, effectiveDuration, isShorts, catKey, sceneTimeline, speechTimings);
    const hasSubs = Boolean(assContent);
    if (assContent) await writeFile(assPath, assContent, "utf8");

    // Mix voice and background music.
    const mixedPath = path.join(
      renderTempDir,
      "temp",
      `${videoId}_mix.mp3`
    );
    let musicApplied = false;
    let musicProvenance = null;
    let musicSkippedReason = musicEnabled ? "No configured local track with a commercial-use license manifest was available; narration is used without music." : "Music was disabled for this render; narration is used without music.";
    report({ type: "progress", stage: "music", status: "running", detail: "Checking local music and license manifest." });

    try {
      if (musicEnabled) {
      const {
        getBgMusic,
        mixVoiceWithMusic,
      } = await import("../app/api/video/generate/music-helper.js");

      const musicPath = await getBgMusic(
        catKey,
        effectiveDuration,
        storageDir
      );

      if (musicPath) {
        const mixed = await mixVoiceWithMusic(
          paddedAudioPath,
          musicPath,
          mixedPath,
          effectiveDuration,
          { volume: musicVolume, shortForm: isShorts }
        );

        if (!mixed) {
          await copyFile(paddedAudioPath, mixedPath);
          musicSkippedReason = "The licensed track was found, but mixing failed validation; narration is used without music.";
        } else {
          musicApplied = true;
          musicProvenance = musicPath.provenance || null;
          musicSkippedReason = null;
        }
      } else {
        await copyFile(paddedAudioPath, mixedPath);
      }
      } else {
        await copyFile(paddedAudioPath, mixedPath);
      }
    } catch (error) {
      const code = error && typeof error === "object" && typeof error.code === "string" ? error.code : "music_processing_failed";
      console.warn("Background music failed; using narration only.", { code });
      musicSkippedReason = "Licensed background music could not be processed; narration is used without music.";
      await copyFile(paddedAudioPath, mixedPath);
    }
    report({ type: "progress", stage: "music", status: "complete", detail: musicApplied ? "Licensed local music mixed with narration." : musicSkippedReason });

    const outputPath = path.join(
      storageDir,
      "videos",
      `${videoId}.mp4`
    );

    let success = false;
    let renderProvider = null;
    let completedSceneCount = 0;
    let rendererAssetProvenance = [];
    let providerFailure = null;
    report({ type: "progress", stage: "visuals", status: "running", detail: `Preparing ${profile.label} visuals.` });

    if (mode === "cinematic") {
      try {
        report({ type: "progress", stage: "visuals", status: "running", detail: "Searching for real, scene-matched licensed video footage and assembling cinematic edits." });
        const { renderCinematicVideo } = await import("../app/api/video/generate/cinematic-helper.js");
        const cinematic = await renderCinematicVideo({
          title, sceneTimeline, audioPath: mixedPath, outputPath, workDir: renderTempDir, videoId,
          width: W, height: H, durationSeconds: effectiveDuration, frameRate: requestedFrameRate,
          subtitlePath: assPath, accent: profile.visualStyle?.accent || "#D6A46C", profile, faceless,
        });
        success = cinematic.success === true && existsSync(outputPath) && statSync(outputPath).size > 50000;
        if (success) {
          renderProvider = cinematic.provider;
          completedSceneCount = cinematic.sceneCount;
          if (cinematic.fallback) fallbackTried.push(`Cinematic procedural fallback: ${cinematic.fallbackReason || "stock footage unavailable"}`);
          rendererAssetProvenance = cinematic.assetProvenance || [];
          report({ type: "progress", stage: "visuals", status: "complete", detail: cinematic.fallback ? `${completedSceneCount} procedural cinematic fallback scenes rendered. Configure PEXELS_API_KEY for unique licensed footage per scene.` : `${completedSceneCount} unique licensed stock-video scenes matched to narration and rendered with cinematic grading.` });
        } else {
          providerFailure = { category: cinematic.errorCategory || "cinematic_render_failed", retryable: false, message: cinematic.message || "Local cinematic rendering failed." };
        }
      } catch (error) {
        const cause = error && typeof error === "object" && typeof error.code === "string" ? error.code : "local_cinematic_failed";
        console.error("Local cinematic renderer failed.", { errorCategory: "cinematic_render_failed", cause });
        providerFailure = { category: cause, retryable: false, message: "Local cinematic rendering failed." };
        success = false;
      }
    }

    // OPTION A: Kling AI generation.
    if (mode === "cinematic" || mode === "ai_scene") {
      try {
        if (!PAID_VIDEO_PROVIDER_ENABLED || process.env.ENABLE_OPTIONAL_PAID_PROVIDERS !== "true" || !process.env.KLING_API_KEY || !process.env.KLING_MODEL || process.env.KLING_OUTPUT_USE_APPROVED !== "true") {
          // Optional paid providers are intentionally ignored in free mode.
        } else {
          const {
            renderKlingVideo,
          } = await import("../app/api/video/generate/kling-video-helper.js");

          const klingSceneCount = await renderKlingVideo(
            hindiScript,
            title,
            catKey,
            W,
            H,
            effectiveDuration,
            mixedPath,
            outputPath,
            conf,
            renderTempDir,
            videoId,
            sceneTimeline,
            { frameRate: requestedFrameRate },
          );
          success = Number.isInteger(klingSceneCount) && klingSceneCount > 0;
          completedSceneCount = success ? klingSceneCount : 0;

          if (success) {
            success =
              existsSync(outputPath) &&
              statSync(outputPath).size > 50000;
          }

          if (success) {
            console.log("Kling AI render completed:", outputPath);
            renderProvider = "kling";
            report({ type: "progress", stage: "visuals", status: "complete", detail: `${klingSceneCount} Kling clips were generated.` });
            report({ type: "progress", stage: "render", status: "complete", detail: "Kling assembled the scene clips and narration." });
            rendererAssetProvenance = [{
              provider: "Kling AI video generation",
              model: process.env.KLING_MODEL,
              sceneCount: klingSceneCount,
              rightsReview: "KLING_OUTPUT_USE_APPROVED was explicitly enabled by the operator; retain provider account terms with this asset.",
            }];
          }
        }
      } catch (error) {
        const code = error && typeof error === "object" && typeof error.code === "string" ? error.code : "provider_failure";
        console.error("Kling AI render failed.", { code });
        providerFailure = { category: code, retryable: false, message: "Kling could not complete this scene sequence." };
        success = false;
      }
    }

    // Typography mode now combines narration-matched footage with restrained editorial type.
    if (!success && mode === "typography") {
      try {
        report({ type: "progress", stage: "visuals", status: "running", detail: "Matching real footage to each narration scene before adding editorial typography." });
        report({ type: "progress", stage: "render", status: "running", detail: "Compositing readable, narration-timed typography over cinematic footage." });
        const { renderTypographyVideo } = await import("../app/api/video/generate/typography-helper.js");
        const typography = await renderTypographyVideo(hindiScript, title, profileCategoryId, W, H, effectiveDuration, mixedPath, outputPath, conf, renderTempDir, videoId, { frameRate: requestedFrameRate, profile, sceneTimeline, variationSeed: String(body.variationSeed || videoId), faceless });
        success = typography?.success === true && existsSync(outputPath) && statSync(outputPath).size > 50000;
        if (success) {
          renderProvider = typography.provider || "cinematic-typography";
          completedSceneCount = typography.sceneCount || sceneTimeline.length;
          rendererAssetProvenance = typography.assetProvenance || [];
          if (typography.fallback) fallbackTried.push(`Typography footage fallback: ${typography.fallbackReason || "stock footage unavailable; project artwork/procedural scenes used"}`);
          report({ type: "progress", stage: "visuals", status: "complete", detail: typography.fallback ? "Editorial typography rendered over locally assembled scene artwork; stock footage was unavailable." : "Narration-matched licensed footage rendered with editorial typography overlays." });
          report({ type: "progress", stage: "render", status: "complete", detail: "Footage-first typography composition rendered." });
        } else {
          providerFailure = { category: typography?.errorCategory || "typography_hybrid_failed", retryable: false, message: typography?.message || "Footage-first typography composition could not be rendered." };
        }
      } catch (error) {
        const code = error && typeof error === "object" && typeof error.code === "string" ? error.code : "typography_hybrid_failed";
        console.error("Footage-first typography renderer failed.", { code });
        providerFailure = { category: code, retryable: false, message: "Footage-first typography composition failed." };
        success = false;
      }
    }

    // Gen-AI uses provider-generated still images with local motion, never mislabeled as generated video clips.
    if (!success && mode === "ai_scene") {
      fallbackTried.push("Pollinations generated stills with local Ken Burns motion");
      try {
        const { renderAISceneVideo } = await import("../app/api/video/generate/ai-scene-helper.js");
        const aiResult = await renderAISceneVideo(hindiScript, title, catKey, W, H, effectiveDuration, mixedPath, outputPath, conf, renderTempDir, videoId, sceneTimeline, report, { frameRate: requestedFrameRate, faceless });
        success = aiResult?.success === true;
        if (aiResult && !success) providerFailure = aiResult.error || providerFailure;
        if (success) {
          success = existsSync(outputPath) && statSync(outputPath).size > 10000;
          if (success) {
            renderProvider = aiResult.provider;
            completedSceneCount = aiResult.sceneCount;
            rendererAssetProvenance = aiResult.assetProvenance || [];
          }
        }
      } catch (error) {
        const code = error && typeof error === "object" && typeof error.code === "string" ? error.code : "provider_failure";
        console.error("Gen-AI image renderer failed.", { code });
        providerFailure = { category: code, retryable: false, message: "Gen-AI could not render all planned scenes." };
        success = false;
      }
    }

    // Free-provider stock fallback is allowed for the Gen-AI still-image engine.
    const stockFallbackAllowed = mode === "cinematic" || mode === "ai_scene";
    if (!success && stockFallbackAllowed) {
      const pexelsKey = process.env.PEXELS_API_KEY;
      fallbackTried.push(faceless ? "Pexels skipped (faceless footage filter unavailable)" : pexelsKey ? "Pexels licensed footage" : "Pexels skipped (PEXELS_API_KEY unavailable)");

      if (pexelsKey && !faceless) {
        const queries = sceneTimeline.map((scene) => scene.visualPrompt);
        let clipIndex = 0;
        const usedAssetIds = new Set();

        for (
          let sceneIndex = 0;
          sceneIndex < queries.length;
          sceneIndex++
        ) {
          try {
            const query = `${queries[sceneIndex]}${faceless ? ", empty environment, no people, no faces, no humans" : ""}`;
            const orientation = isShorts
              ? "portrait"
              : "landscape";

            const params = new URLSearchParams({ query: query.slice(0, 160), per_page: "8", orientation, size: "medium" });
            const response = await fetch(
              `https://api.pexels.com/videos/search?${params.toString()}`,
              {
                headers: { Authorization: pexelsKey },
                signal: AbortSignal.timeout(12000),
              }
            );

            if (!response.ok) continue;

            const data = await response.json();

            for (const video of data.videos || []) {
              if (usedAssetIds.has(`pexels:${video.id}`)) continue;
              const file = video.video_files?.find(
                  (item) =>
                    item.quality === "hd" && item.width <= 1920 &&
                    (isShorts ? item.height >= item.width : item.width >= item.height)
                );

              if (!file?.link) continue;

              const clipPath = path.join(
                renderTempDir,
                "clips",
                `clip_${videoId}_${clipIndex}.mp4`
              );

              if (await downloadFile(file.link, clipPath)) {
                clips.push({
                  path: clipPath,
                  duration: video.duration || 0,
                  sceneIndex,
                  provider: "pexels",
                  assetId: String(video.id),
                  sourceUrl: video.url || file.link,
                  photographer: video.user?.name || null,
                  photographerUrl: video.user?.url || null,
                  license: "Pexels License",
                  licenseUrl: "https://www.pexels.com/license/",
                  commercialUse: true,
                  attributionRequired: false,
                  downloadedAt: new Date().toISOString(),
                });
                usedAssetIds.add(`pexels:${video.id}`);
                clipIndex++;
                report({ type: "progress", stage: "visuals", status: "running", completed: clips.length, total: queries.length, detail: `Licensed Pexels scene ${clips.length} of ${queries.length} downloaded.` });
                break;
              }
            }
          } catch (error) {
            console.warn("Pexels search failed:", error.message);
          }
        }
      }

      const pixabayKey = process.env.PIXABAY_API_KEY;
      if (clips.length < sceneTimeline.length) {
        fallbackTried.push(faceless ? "Pixabay skipped (faceless footage filter unavailable)" : pixabayKey ? "Pixabay licensed footage" : "Pixabay skipped (PIXABAY_API_KEY unavailable)");
        if (pixabayKey && !faceless) {
          for (let sceneIndex = 0; sceneIndex < sceneTimeline.length; sceneIndex++) {
            if (clips.some((clip) => clip.sceneIndex === sceneIndex)) continue;
            try {
              const terms = `${sceneTimeline[sceneIndex].visualPrompt}${faceless ? " empty scene no people no faces" : ""}`.slice(0, 100);
              const params = new URLSearchParams({ key: pixabayKey, q: terms, per_page: "6", safesearch: "true" });
              const response = await fetch(`https://pixabay.com/api/videos/?${params}`, { signal: AbortSignal.timeout(process.env.DEMO_MODE === "true" ? 7000 : 12000) });
              if (!response.ok) continue;
              const data = await response.json();
              for (const hit of data.hits || []) {
                if (usedAssetIds.has(`pixabay:${hit.id}`)) continue;
                const file = hit.videos?.medium || hit.videos?.small;
                if (!file?.url) continue;
                const clipPath = path.join(renderTempDir, "clips", `clip_${videoId}_${clips.length}.mp4`);
                if (!await downloadFile(file.url, clipPath)) continue;
                clips.push({ path: clipPath, duration: Number(hit.duration) || 0, sceneIndex, provider: "pixabay", assetId: String(hit.id), sourceUrl: hit.pageURL || file.url, license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/", commercialUse: true, attributionRequired: false, downloadedAt: new Date().toISOString() });
                usedAssetIds.add(`pixabay:${hit.id}`);
                break;
              }
            } catch { /* continue to the local typography fallback */ }
          }
        }
      }

      const stockArgs = buildStockSceneRenderArgs({
        clips, sceneTimeline, audioPath: mixedPath, width: W, height: H,
        subtitlePath: hasSubs ? assPath : "", durationSeconds: effectiveDuration,
        accent: conf.accent, frameRate: requestedFrameRate, profile,
      });
      if (stockArgs) {
        try {
          report({ type: "progress", stage: "visuals", status: "complete", detail: `All ${clips.length} scene assets are present and carry licensed stock provenance.` });
          report({ type: "progress", stage: "render", status: "running", detail: "Rendering and mixing the complete scene timeline." });
          await execFileAsync(FFMPEG, [...stockArgs, outputPath], { timeout: 300000, windowsHide: true, env: ENV, maxBuffer: 8 * 1024 * 1024 });

          success =
            existsSync(outputPath) &&
            statSync(outputPath).size > 50000;
          if (success) {
            const stockProviders = [...new Set(clips.map((clip) => clip.provider))];
            renderProvider = stockProviders.length === 1 ? `${stockProviders[0]}-stock` : "mixed-licensed-stock";
            completedSceneCount = clips.length;
          }
        } catch (error) {
          const code = error && typeof error === "object" && typeof error.code === "string" ? error.code : "ffmpeg_failed";
          console.error("Licensed stock render failed.", { code });
        }
      }
    }

    // Reliable no-key fallback: locally rendered motion typography, honestly labeled.
    if (!success && mode !== "typography" && mode !== "cinematic") {
      fallbackTried.push("local FFmpeg/ASS typography");
      try {
        report({ type: "progress", stage: "render", status: "running", detail: "Free visual providers were unavailable; rendering the labeled typography fallback." });
        const { renderTypographyVideo } = await import("../app/api/video/generate/typography-helper.js");
        success = await renderTypographyVideo(hindiScript, title, profileCategoryId, W, H, effectiveDuration, mixedPath, outputPath, conf, renderTempDir, videoId, { frameRate: requestedFrameRate, profile, sceneTimeline, variationSeed: String(body.variationSeed || videoId) });
        if (success && existsSync(outputPath) && statSync(outputPath).size > 10000) {
          renderProvider = "local-kinetic-typography-fallback";
          completedSceneCount = sceneTimeline.length;
          rendererAssetProvenance = [{ provider: "local-ffmpeg-ass", model: null, kind: "procedural", license: "locally generated", createdAt: new Date().toISOString(), fallbackFor: mode }];
        } else success = false;
      } catch (error) {
        const code = error && typeof error === "object" && typeof error.code === "string" ? error.code : "typography_render_failed";
        console.error("Typography fallback failed.", { errorCategory: "local_render_failed", cause: code });
        success = false;
      }
    }

    // Clean up downloaded clips.
    for (const clip of clips) {
      try {
        await unlink(clip.path);
      } catch {}
    }

    if (!success || !existsSync(outputPath)) {
      const cause = providerFailure?.category || "no_visual_renderer_succeeded";
      console.error("Video render pipeline exhausted free fallbacks.", { errorCategory: "render_pipeline_exhausted", cause });
      return NextResponse.json({ success: false, errorCategory: "render_pipeline_exhausted", message: "Real licensed footage could not be obtained for every cinematic scene. Check PEXELS_API_KEY and PIXABAY_API_KEY, then retry. No illustration or typography substitute was used.", fallbackTried }, { status: 503 });
    }

    const videoSize = statSync(outputPath).size;
    if (!renderProvider) throw new Error("Renderer did not report which provider created the video.");

    let probe;
    try {
      const { stdout } = await execFileAsync(FFPROBE, [
        "-v", "error", "-show_entries",
        "format=duration,format_name:stream=codec_type,codec_name,width,height,avg_frame_rate,duration",
        "-of", "json", outputPath,
      ], { timeout: 15000, windowsHide: true, env: ENV });
      probe = JSON.parse(stdout);
    } catch {
      throw new Error("Rendered output could not be decoded by ffprobe.");
    }
    const streams = Array.isArray(probe?.streams) ? probe.streams : [];
    const videoStream = streams.find((stream) => stream.codec_type === "video");
    const audioStream = streams.find((stream) => stream.codec_type === "audio");
    const renderedDuration = Number(videoStream?.duration || probe?.format?.duration);
    const audioDurationSeconds = Number(audioStream?.duration || 0);
    const [fpsNumerator, fpsDenominator] = String(videoStream?.avg_frame_rate || "0/1").split("/").map(Number);
    const frameRate = fpsDenominator > 0 ? fpsNumerator / fpsDenominator : 0;
    let blackSegments = [];
    try {
      const { stderr } = await execFileAsync(FFMPEG, [
        "-hide_banner", "-i", outputPath, "-vf", "blackdetect=d=0.8:pix_th=0.05", "-an", "-f", "null", "-",
      ], { timeout: 60000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
      blackSegments = [...String(stderr).matchAll(/black_start:([0-9.]+)\s+black_end:([0-9.]+)\s+black_duration:([0-9.]+)/g)]
        .map((match) => ({ startSeconds: Number(match[1]), endSeconds: Number(match[2]), durationSeconds: Number(match[3]) }));
    } catch {
      blackSegments = [{ durationSeconds: Number.POSITIVE_INFINITY, scanFailed: true }];
    }
    let finalFreezeDetected = false;
    try {
      const { stderr } = await execFileAsync(FFMPEG, ["-hide_banner", "-i", outputPath, "-vf", "freezedetect=n=-50dB:d=2", "-an", "-f", "null", "-"], { timeout: 60000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
      finalFreezeDetected = [...String(stderr).matchAll(/freeze_start:([0-9.]+)/g)].some((match) => Number(match[1]) >= Math.max(0, renderedDuration - 2.5));
    } catch { finalFreezeDetected = true; }
    await ensureFaststartMp4(outputPath);
    let exportIntegrity = false;
    try {
      await execFileAsync(FFMPEG, ["-v", "error", "-i", outputPath, "-f", "null", "-"], { timeout: 300000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
      exportIntegrity = true;
    } catch { exportIntegrity = false; }
    let finalAudioCheck = { valid: false, rms: 0 };
    try {
      const { stdout: decodedFinalAudio } = await execFileAsync(FFMPEG, [
        "-v", "error", "-i", outputPath, "-vn", "-f", "s16le", "-ac", "1", "-ar", "8000", "pipe:1",
      ], { timeout: 30000, windowsHide: true, encoding: "buffer", maxBuffer: 32 * 1024 * 1024 });
      finalAudioCheck = analyzePcm(decodedFinalAudio);
    } catch {
      finalAudioCheck = { valid: false, rms: 0 };
    }
    report({ type: "progress", stage: "validation", status: "running", detail: "Checking MP4 streams, duration, frame rate, black frames, and audible audio." });
    const qualityReport = createQualityReport({
      fileExists: existsSync(outputPath), fileSizeBytes: videoSize,
      formatName: probe?.format?.format_name,
      videoCodec: videoStream?.codec_name, hasAudio: Boolean(audioStream),
      width: videoStream?.width, height: videoStream?.height,
      expectedWidth: W, expectedHeight: H, frameRate,
      expectedFrameRate: requestedFrameRate, audioDurationSeconds,
      audioDecoded: finalAudioCheck.valid, audioRms: finalAudioCheck.rms,
      durationSeconds: renderedDuration, targetDurationSeconds: expectedDuration,
      completedScenes: completedSceneCount, expectedScenes: sceneTimeline.length,
      blackSegments,
    });
    const endingValidation = validateEndingQuality({
      script: hindiScript,
      scriptComplete: /[.!?à¥¤]["'â€â€™)}\]]*$/u.test(String(hindiScript).trim()),
      lastNarration: sceneTimeline.at(-1)?.narration,
      audioDurationSeconds,
      voiceDurationSeconds: audioDuration,
      videoDurationSeconds: renderedDuration,
      targetDurationSeconds: expectedDuration,
      plannedFinalSceneDurationSeconds: sceneTimeline.at(-1)?.durationSeconds,
      actualFinalSceneDurationSeconds: renderedDuration - sceneTimeline.at(-1)?.startSeconds,
      finalFrameBlack: blackSegments.some((segment) => Number(segment.endSeconds) >= renderedDuration - 0.15),
      finalFreezeDetected,
      lastCaptionEndSeconds: speechTimings.segments.at(-1)?.end,
      outroComplete: /[.!?à¥¤]["'â€â€™)}\]]*$/u.test(String(sceneTimeline.at(-1)?.narration || "").trim()),
      exportIntegrity,
    });
    qualityReport.checks.push(...endingValidation.checks);
    qualityReport.failedChecks.push(...endingValidation.failedChecks);
    qualityReport.ready = qualityReport.ready && endingValidation.ready;
    if (!qualityReport.ready) {
      report({ type: "progress", stage: "validation", status: "failed", detail: `MP4 failed checks: ${qualityReport.failedChecks.join(", ")}.` });
      return NextResponse.json({ success: false, error: "Video failed mandatory quality and ending checks.", qualityReport, endingValidation, renderProvider }, { status: 422 });
    }
    report({ type: "progress", stage: "validation", status: "complete", detail: "MP4 passed stream, audio, format, duration, scene, and black-frame checks." });

    return NextResponse.json({
      success: true,
      videoId,
      videoUrl: `/storage/videos/${videoId}.mp4`,
      videoType: isShorts ? "shorts" : "long",
      videoMode: mode,
      renderProvider,
      requestedEngine: engine,
      fallbackUsed: (mode === "cinematic" || mode === "typography") ? !(String(renderProvider || "").includes("stock") || renderProvider === "kling") : (renderProvider === "local-kinetic-typography-fallback" || (mode === "ai_scene" && renderProvider !== "pollinations-images-ken-burns")),
      fallbackTried,
      fallbackLabel: (mode === "cinematic" || mode === "typography") ? (String(renderProvider || "").includes("stock") || renderProvider === "kling" ? null : `Real stock footage unavailable; used ${renderProvider || "local scene artwork"}`) : (renderProvider === "local-kinetic-typography-fallback" ? "Fallback used: local FFmpeg/ASS typography" : renderProvider === "pixabay-stock" ? "Fallback used: Pixabay licensed stock" : renderProvider === "mixed-licensed-stock" ? "Fallback used: mixed licensed stock" : mode === "ai_scene" && renderProvider !== "pollinations-images-ken-burns" ? `Fallback used: ${renderProvider}` : null),
      duration: renderedDuration,
      hasCaptions: hasSubs,
      captionTiming: { mode: speechTimings.timing, warning: speechTimings.warning },
      qualityChecks: {
        fileExists: true,
        fileSizeBytes: videoSize,
        h264Video: true,
        audioStream: true,
        dimensionsMatch: true,
        durationSeconds: renderedDuration,
        frameRate,
        musicApplied,
      },
      qualityReport,
      endingValidation,
      music: musicApplied
        ? { applied: true, provenance: musicProvenance }
        : { applied: false, reason: musicSkippedReason },
      assetProvenance: rendererAssetProvenance.length ? rendererAssetProvenance : (renderProvider?.includes("stock") || renderProvider === "mixed-licensed-stock"
        ? clips.map(({ sceneIndex, provider, assetId, sourceUrl, photographer, photographerUrl, license, licenseUrl, commercialUse, attributionRequired, downloadedAt }) => ({ sceneIndex, provider, kind: "stock", assetId, sourceUrl, photographer, photographerUrl, license, licenseUrl, commercialUse, attributionRequired, createdAt: downloadedAt }))
        : rendererAssetProvenance),
      message:
        `Rendered ${(videoSize / 1024 / 1024).toFixed(1)} MB | ${catKey}`,
    });
  } catch (error) {
    const errorCode = error && typeof error === "object" && typeof error.code === "string" ? error.code : "video_generation_failed";
    const errorCategory = errorCode === "ENOENT" ? "media_tool_missing" : errorCode === "ETIMEDOUT" || errorCode === "timeout" ? "render_timeout" : errorCode === "cancelled" ? "cancelled" : "render_pipeline_failed";
    const cause = /^[A-Z0-9_]{2,64}$/i.test(errorCode) ? errorCode : "unclassified_render_error";
    console.error("Video Generator Error:", { errorCategory, cause });

    for (const clip of clips) {
      try {
        await unlink(clip.path);
      } catch {}
    }

    return NextResponse.json(
      {
        success: false,
        errorCategory,
        cause,
        message: errorCategory === "media_tool_missing" ? "FFmpeg or FFprobe is unavailable on the server." : errorCategory === "render_timeout" ? "Video rendering timed out. Try a shorter video or retry." : "Video rendering failed. Review the cause and retry.",
        fallbackTried,
      },
      { status: 500 }
    );
  } finally {
    if (renderTempDir) await rm(renderTempDir, { recursive: true, force: true }).catch(() => undefined);
  }
}




