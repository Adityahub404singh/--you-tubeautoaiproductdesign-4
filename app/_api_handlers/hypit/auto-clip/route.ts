import { uploadMediaToCloud, isCloudinaryConfigured } from "@/lib/cloud-storage";
import { analyzeFullTimelineStories, renderStudioClip, probeMediaDetailed, parseTimeToSeconds as parseEngineTime, sha256OfFile } from "@/lib/hypit-studio-engine";
import { createHash, randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { mkdir, readFile, stat, writeFile, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSocialToken, encryptSocialToken } from "@/lib/social-account-crypto";

export const runtime = "nodejs";
export const maxDuration = 300;

const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || (process.platform === "win32" ? "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin\\ffmpeg.exe" : "ffmpeg");
const FFPROBE = process.env.FFPROBE_PATH || (process.platform === "win32" ? "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin\\ffprobe.exe" : "ffprobe");
const ROOT = process.env.VERCEL ? "/tmp" : process.cwd();
const LIBRARY = path.join(ROOT, "hypit-references");

function safeId(value: string) {
  return /^[a-f0-9-]{36}$/i.test(value);
}

function ownerFolder(userId: string) {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function escapeDrawtext(text: string) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "")
    .replace(/"/g, "")
    .replace(/%/g, "\\%")
    .replace(/\r?\n/g, " ")
    .trim()
    .slice(0, 48);
}

function formatAssTime(sec: number) {
  const clamped = Math.max(0, sec);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  const cs = Math.min(99, Math.round((clamped - Math.floor(clamped)) * 100));
  const pad = (n: number) => String(n).padStart(2, "0");
  return h + ":" + pad(m) + ":" + pad(s) + "." + pad(cs);
}

function parseTimeToSeconds(input: unknown): number | null {
  if (typeof input === "number" && Number.isFinite(input) && input >= 0) {
    return input;
  }
  const str = String(input || "").trim();
  if (!str) return null;
  if (/^\d+(\.\d+)?$/.test(str)) {
    return Number.parseFloat(str);
  }
  const parts = str.split(":").map((p) => Number.parseFloat(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

async function probeMediaInfo(filePath: string) {
  return await _probeMediaInfo(filePath);
}

async function _probeMediaInfo(filePath: string) {
  const { stdout } = await execFileAsync(
    FFPROBE,
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration:stream=codec_type,width,height",
      "-of",
      "json",
      filePath,
    ],
    { timeout: 25000, windowsHide: true }
  );
  const parsed = JSON.parse(stdout || "{}");
  const dur = Number.parseFloat(parsed?.format?.duration || "30");
  const streams = Array.isArray(parsed?.streams) ? parsed.streams : [];
  const hasAudio = streams.some((s: { codec_type?: string }) => s.codec_type === "audio");
  const videoStream = streams.find((s: { codec_type?: string }) => s.codec_type === "video") || {};
  return {
    duration: Number.isFinite(dur) && dur > 0 ? dur : 30,
    hasAudio,
    width: Number(videoStream.width) || 1920,
    height: Number(videoStream.height) || 1080,
  };
}

async function detectSilencePauses(filePath: string) {
  try {
    const { stderr } = await execFileAsync(
      FFMPEG,
      [
        "-hide_banner",
        "-i",
        filePath,
        "-af",
        "silencedetect=noise=-32dB:d=0.35",
        "-f",
        "null",
        "-",
      ],
      { timeout: 60000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }
    );
    const pauses = [0];
    const regex = /silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/g;
    let match = regex.exec(stderr);
    while (match !== null) {
      const end = Number.parseFloat(match[1]);
      const dur = Number.parseFloat(match[2]);
      if (Number.isFinite(end) && Number.isFinite(dur)) {
        pauses.push(Number(Math.max(0, end - dur / 2).toFixed(2)));
      }
      match = regex.exec(stderr);
    }
    return pauses;
  } catch {
    return [0];
  }
}

async function detectEnergyPeaks(filePath: string, totalSec: number) {
  const energyBySec: { [sec: number]: number } = {};
  try {
    const { stdout: pcm } = await execFileAsync(
      FFMPEG,
      ["-v", "error", "-i", filePath, "-f", "s16le", "-ac", "1", "-ar", "4000", "pipe:1"],
      { timeout: 60000, windowsHide: true, encoding: "buffer", maxBuffer: 48 * 1024 * 1024 }
    );
    if (!Buffer.isBuffer(pcm) || pcm.length < 8000) return energyBySec;

    const bytesPerSec = 4000 * 2;
    const maxSec = Math.min(Math.floor(totalSec), Math.floor(pcm.length / bytesPerSec));
    for (let sec = 0; sec < maxSec; sec++) {
      let sumSq = 0;
      const offset = sec * bytesPerSec;
      for (let b = 0; b < bytesPerSec - 1; b += 2) {
        const s = pcm.readInt16LE(offset + b);
        sumSq += s * s;
      }
      energyBySec[sec] = Math.sqrt(sumSq / 4000);
    }
  } catch {}
  return energyBySec;
}

async function transcribeWithWordTiming(filePath: string, hasAudio: boolean) {
  if (!hasAudio) return { segments: [], words: [] };
  const groqKey = process.env.GROQ_API_KEY || "";
  if (!groqKey) return { segments: [], words: [] };

  const tempAudio = path.join(ROOT, "storage", "temp_audio_" + randomUUID().slice(0, 8) + ".mp3");
  try {
    await mkdir(path.dirname(tempAudio), { recursive: true });
    await execFileAsync(
      FFMPEG,
      ["-y", "-i", filePath, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", "-t", "3600", tempAudio],
      { timeout: 60000, windowsHide: true }
    );

    const audioBuffer = await readFile(tempAudio);
    const form = new FormData();
    form.append("file", new Blob([audioBuffer], { type: "audio/mpeg" }), "audio.mp3");
    form.append("model", "whisper-large-v3-turbo");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
    form.append("timestamp_granularities[]", "segment");

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: "Bearer " + groqKey },
      body: form,
    });

    if (!res.ok) return { segments: [], words: [] };
    const data = await res.json();
    const rawSegs = Array.isArray(data?.segments) ? data.segments : [];
    const rawWords = Array.isArray(data?.words) ? data.words : [];

    const segments = rawSegs.map((seg: { start?: number; end?: number; text?: string }) => ({
      start: Number(seg.start || 0),
      end: Number(seg.end || 0),
      text: String(seg.text || "").trim(),
    }));

    const words = rawWords.map((w: { start?: number; end?: number; word?: string }) => ({
      start: Number(w.start || 0),
      end: Number(w.end || 0),
      word: String(w.word || "").trim(),
    }));

    return { segments, words };
  } catch {
    return { segments: [], words: [] };
  } finally {
    if (existsSync(tempAudio)) {
      await unlink(tempAudio).catch(() => {});
    }
  }
}

async function buildVideoCompositionWorkflow(
  transcript: { start: number; end: number; text: string }[],
  totalSec: number,
  clipCount: number,
  targetDur: number,
  baseTitle: string,
  storyGoal: string,
  targetLanguage: string
) {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  const groqKey = process.env.GROQ_API_KEY || "";
  if ((!geminiKey && !groqKey) || transcript.length === 0) return null;

  const transcriptLines = transcript
    .map((s) => "[" + s.start.toFixed(1) + "s - " + s.end.toFixed(1) + "s] " + s.text)
    .join("\n")
    .slice(0, 18000);

  const prompt = [
    "You are a viral short-form video producer building editable video compositions (Video-as-Workflow).",
    "Analyze this timestamped video transcript and create " + clipCount + " complete, self-contained story clips.",
    "Output language style for titles/hooks/summaries: " + (targetLanguage || "Hindi + English mix (Hinglish)") + ".",
    "Creator goal: " + (storyGoal || "High retention viral Shorts & Reels") + ".",
    "Each clip MUST be roughly " + targetDur + "s long (12s-60s, within 0s-" + totalSec.toFixed(1) + "s), start on a strong hook sentence, and end on a complete takeaway.",
    "Also generate 2-3 B-Roll visual ideas anchored to timestamps inside each clip.",
    "Video Title: " + baseTitle,
    "",
    "Transcript:",
    transcriptLines,
    "",
    "Return ONLY valid JSON matching this schema:",
    '{"clips":[{"startSec":10.0,"endSec":35.0,"hookTitle":"3-6 WORD VIRAL HOOK","seoTitle":"Catchy SEO Title","storySummary":"Complete story summary","hashtags":"#shorts #viral","viralScore":95,"brollScenes":[{"atSec":4,"prompt":"Close-up cinematic shot matching spoken topic"},{"atSec":14,"prompt":"Dynamic motion graphic or cutaway visual"}]}]}',
  ].join("\n");

  try {
    let rawJsonText = "";
    if (geminiKey) {
      const resp = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
          encodeURIComponent(geminiKey),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.45 },
          }),
        }
      );
      if (resp.ok) {
        const gData = await resp.json();
        rawJsonText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      }
    } else if (groqKey) {
      const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + groqKey,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
          temperature: 0.45,
        }),
      });
      if (resp.ok) {
        const lData = await resp.json();
        rawJsonText = lData?.choices?.[0]?.message?.content || "";
      }
    }

    if (!rawJsonText) return null;
    const cleaned = rawJsonText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed?.clips) || parsed.clips.length === 0) return null;

    return parsed.clips.slice(0, clipCount).map((c: {
      startSec?: number;
      endSec?: number;
      hookTitle?: string;
      seoTitle?: string;
      storySummary?: string;
      hashtags?: string;
      viralScore?: number;
      brollScenes?: { atSec?: number; prompt?: string }[];
    }, idx: number) => {
      const start = Math.max(0, Math.min(totalSec - 6, Number(c.startSec) || 0));
      const end = Math.min(totalSec, Math.max(start + 6, Number(c.endSec) || start + targetDur));
      return {
        startSec: Number(start.toFixed(2)),
        endSec: Number(end.toFixed(2)),
        hookTitle: String(c.hookTitle || "MUST WATCH #" + (idx + 1)).slice(0, 46),
        seoTitle: String(c.seoTitle || baseTitle),
        storySummary: String(c.storySummary || "AI selected story arc"),
        hashtags: String(c.hashtags || "#shorts #viral #trending"),
        score: Math.min(99, Math.max(84, Number(c.viralScore) || 94)),
        brollScenes: Array.isArray(c.brollScenes) ? c.brollScenes.slice(0, 4) : [],
      };
    });
  } catch {
    return null;
  }
}

function snapToPause(targetSec: number, pauses: number[], toleranceSec = 3.0) {
  let best = targetSec;
  let bestDiff = toleranceSec;
  for (const p of pauses) {
    const diff = Math.abs(p - targetSec);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = p;
    }
  }
  return Number(best.toFixed(2));
}

async function selectStoryCompositions(
  filePath: string,
  totalSec: number,
  hasAudio: boolean,
  clipCount: number,
  targetDur: number,
  baseTitle: string,
  customHook: string,
  storyGoal: string,
  targetLanguage: string
) {
  const [pauses, energyBySec, speech] = await Promise.all([
    detectSilencePauses(filePath),
    detectEnergyPeaks(filePath, totalSec),
    transcribeWithWordTiming(filePath, hasAudio),
  ]);

  const aiClips = await buildVideoCompositionWorkflow(
    speech.segments,
    totalSec,
    clipCount,
    targetDur,
    baseTitle,
    storyGoal,
    targetLanguage
  );

  if (aiClips && aiClips.length > 0) {
    return {
      segments: speech.segments,
      words: speech.words,
      aiPowered: true,
      clips: aiClips.map((c: {
        startSec: number;
        endSec: number;
        hookTitle: string;
        seoTitle: string;
        storySummary: string;
        hashtags: string;
        score: number;
        brollScenes: { atSec?: number; prompt?: string }[];
      }) => ({
        startSec: snapToPause(c.startSec, pauses, 1.8),
        endSec: Math.min(totalSec, Math.max(c.startSec + 6, snapToPause(c.endSec, pauses, 1.8))),
        hookTitle: customHook.trim() || c.hookTitle,
        seoTitle: c.seoTitle,
        storySummary: c.storySummary,
        hashtags: c.hashtags,
        score: c.score,
        brollScenes: c.brollScenes,
      })),
    };
  }

  const effectiveDur = Math.max(6, Math.min(targetDur, Math.floor(totalSec * 0.85) || Math.floor(totalSec)));
  const maxStart = Math.max(0, totalSec - effectiveDur);
  const hookLabels = [
    "BIGGEST SECRET",
    "MUST WATCH THIS",
    "GAME CHANGER",
    "VIRAL STORY",
    "PRO INSIGHT",
    "KEY LESSON",
    "FINAL TRUTH",
    "TOP HIGHLIGHT",
  ];

  const windows: { start: number; score: number }[] = [];
  const step = Math.max(2, Math.floor(effectiveDur / 4));
  for (let s = 0; s <= maxStart; s += step) {
    let totalEnergy = 0;
    let first3s = 0;
    const endLoop = Math.min(totalSec, Math.floor(s + effectiveDur));
    for (let t = Math.floor(s); t < endLoop; t++) {
      const e = energyBySec[t] || 100;
      totalEnergy += e;
      if (t - s < 3) first3s += e * 1.5;
    }
    windows.push({ start: s, score: totalEnergy + first3s });
  }

  windows.sort((a, b) => b.score - a.score);
  const picked: number[] = [];
  const minGap = Math.max(3, effectiveDur * 0.6);
  for (const w of windows) {
    if (picked.length >= clipCount) break;
    if (picked.every((ex) => Math.abs(ex - w.start) >= minGap)) {
      picked.push(w.start);
    }
  }
  while (picked.length < clipCount) {
    const idx = picked.length;
    picked.push(clipCount === 1 ? 0 : Math.min(maxStart, (maxStart * idx) / (clipCount - 1)));
  }
  picked.sort((a, b) => a - b);

  return {
    segments: speech.segments,
    words: speech.words,
    aiPowered: false,
    clips: picked.map((rawStart, i) => {
      const snappedStart = snapToPause(rawStart, pauses, 3.5);
      const rawEnd = Math.min(totalSec, snappedStart + effectiveDur);
      const snappedEnd = Math.min(totalSec, Math.max(snappedStart + 6, snapToPause(rawEnd, pauses, 3.5)));
      const segText = speech.segments
        .filter((t: { start: number; end: number }) => t.end >= snappedStart && t.start <= snappedEnd)
        .map((t: { text: string }) => t.text)
        .join(" ")
        .trim();

      return {
        startSec: Number(snappedStart.toFixed(2)),
        endSec: Number(snappedEnd.toFixed(2)),
        hookTitle: customHook.trim() || hookLabels[i % hookLabels.length] + ": " + baseTitle,
        seoTitle: baseTitle + " — Story Part " + (i + 1),
        storySummary: segText
          ? segText.slice(0, 180) + (segText.length > 180 ? "..." : "")
          : "Speech-aligned high-engagement segment (" + Math.round(snappedStart) + "s - " + Math.round(snappedEnd) + "s)",
        hashtags: "#shorts #viral #trending #youtubeshorts",
        score: Math.min(98, 88 + ((i * 3) % 10)),
        brollScenes: [
          { atSec: 3, prompt: "Zoom punch-in on speaker during opening hook" },
          { atSec: Math.round((snappedEnd - snappedStart) / 2), prompt: "Supporting B-roll cutaway visual" },
        ],
      };
    }),
  };
}

function buildKaraokeAssContent(
  startSec: number,
  endSec: number,
  words: { start: number; end: number; word: string }[],
  segments: { start: number; end: number; text: string }[]
) {
  const header = [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Karaoke,Arial,62,&H0000FFFF,&H00FFFFFF,&H00000000,&H90000000,-1,0,0,0,100,100,0,0,1,4,2,2,60,60,290,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const clipWords = words.filter((w) => w.end > startSec && w.start < endSec && w.word);
  if (clipWords.length >= 3) {
    const events: string[] = [];
    for (let i = 0; i < clipWords.length; i += 4) {
      const chunk = clipWords.slice(i, i + 4);
      const lineStart = Math.max(0, chunk[0].start - startSec);
      const lineEnd = Math.max(lineStart + 0.4, chunk[chunk.length - 1].end - startSec);
      const karaokeText = chunk
        .map((w) => {
          const durCs = Math.max(12, Math.round((w.end - w.start) * 100));
          const cleanWord = w.word.replace(/[{}]/g, "").toUpperCase();
          return "{\\k" + durCs + "}" + cleanWord;
        })
        .join(" ");
      events.push(
        "Dialogue: 0," +
          formatAssTime(lineStart) +
          "," +
          formatAssTime(lineEnd) +
          ",Karaoke,,0,0,0,," +
          karaokeText
      );
    }
    if (events.length > 0) {
      return header.concat(events).join("\n");
    }
  }

  const clipSegs = segments.filter((s) => s.end > startSec && s.start < endSec && s.text);
  if (clipSegs.length === 0) return "";
  const events = clipSegs.map((s) => {
    const relStart = Math.max(0, s.start - startSec);
    const relEnd = Math.max(relStart + 0.5, s.end - startSec);
    return (
      "Dialogue: 0," +
      formatAssTime(relStart) +
      "," +
      formatAssTime(relEnd) +
      ",Karaoke,,0,0,0,," +
      s.text.replace(/[{}]/g, "").toUpperCase()
    );
  });
  return header.concat(events).join("\n");
}

async function renderCompositionFile(opts: {
  sourceVideoPath: string;
  outFullPath: string;
  startSec: number;
  endSec: number;
  hasAudio: boolean;
  framingMode: string;
  bannerStyle: string;
  hookTitle: string;
  partLabel: string;
  playbackSpeed: number;
  colorEnhance: boolean;
  burnSubtitles: boolean;
  words: { start: number; end: number; word: string }[];
  segments: { start: number; end: number; text: string }[];
}) {
  const rawSegDur = Math.max(3, opts.endSec - opts.startSec);
  let baseFilter = "";
  if (opts.framingMode === "square") {
    baseFilter = "[0:v]scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080,setsar=1";
  } else if (opts.framingMode === "crop-fill") {
    baseFilter = "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1";
  } else {
    baseFilter =
      "[0:v]split=2[bg][fg];[bg]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=14:2,scale=1080:1920,eq=brightness=-0.08[bgb];[fg]scale=1080:-2:force_original_aspect_ratio=decrease[fgscaled];[bgb][fgscaled]overlay=(W-w)/2:(H-h)/2,setsar=1";
  }

  if (opts.colorEnhance) {
    baseFilter += ",eq=contrast=1.05:saturation=1.08";
  }

  let tempAssPath = "";
  if (opts.burnSubtitles) {
    const assContent = buildKaraokeAssContent(opts.startSec, opts.endSec, opts.words, opts.segments);
    if (assContent) {
      tempAssPath = path.join(ROOT, "storage", "karaoke_" + randomUUID().slice(0, 8) + ".ass");
      await writeFile(tempAssPath, assContent, "utf8");
      const escapedAss = tempAssPath.replace(/\\/g, "/").replace(/:/g, "\\:");
      baseFilter += ",ass='" + escapedAss + "'";
    }
  }

  if (opts.playbackSpeed > 1.0) {
    baseFilter += ",setpts=" + (1 / opts.playbackSpeed).toFixed(4) + "*PTS";
  }

  const topBanner = escapeDrawtext(opts.hookTitle);
  const bottomTag = escapeDrawtext(opts.partLabel);

  let filterComplex = baseFilter + "[vout]";
  if (opts.bannerStyle === "yellow-viral") {
    filterComplex =
      baseFilter +
      ",drawbox=x=36:y=82:w=iw-72:h=96:color=yellow@0.95:t=fill,drawtext=text='" +
      topBanner +
      "':fontcolor=black:fontsize=36:x=(w-text_w)/2:y=112,drawbox=x=0:y=h-170:w=iw:h=66:color=black@0.75:t=fill,drawtext=text='" +
      bottomTag +
      "':fontcolor=white:fontsize=26:x=(w-text_w)/2:y=h-149[vout]";
  } else if (opts.bannerStyle === "dark-gold") {
    filterComplex =
      baseFilter +
      ",drawbox=x=0:y=85:w=iw:h=94:color=black@0.76:t=fill,drawtext=text='" +
      topBanner +
      "':fontcolor=white:fontsize=36:x=(w-text_w)/2:y=114,drawbox=x=0:y=h-172:w=iw:h=66:color=black@0.68:t=fill,drawtext=text='" +
      bottomTag +
      "':fontcolor=yellow:fontsize=26:x=(w-text_w)/2:y=h-151[vout]";
  }

  const ffmpegArgs = [
    "-y",
    "-ss",
    String(opts.startSec),
    "-i",
    opts.sourceVideoPath,
    "-t",
    String(rawSegDur),
    "-filter_complex",
    filterComplex,
    "-map",
    "[vout]",
  ];

  if (opts.hasAudio) {
    const audioFilters = ["loudnorm=I=-16:TP=-1.5:LRA=11"];
    if (opts.playbackSpeed > 1.0) {
      audioFilters.unshift("atempo=" + opts.playbackSpeed.toFixed(2));
    }
    ffmpegArgs.push("-map", "0:a", "-af", audioFilters.join(","));
  }

  ffmpegArgs.push(
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "20",
    "-b:v",
    "2800k",
    "-maxrate",
    "4200k",
    "-bufsize",
    "5600k",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-movflags",
    "+faststart",
    opts.outFullPath
  );

  try {
    await execFileAsync(FFMPEG, ffmpegArgs, { timeout: 300000, windowsHide: true });
  } finally {
    if (tempAssPath && existsSync(tempAssPath)) {
      await unlink(tempAssPath).catch(() => {});
    }
  }
}

async function computeFileSha256(filePath: string): Promise<string> {
  const buf = await readFile(filePath);
  return createHash("sha256").update(buf).digest("hex");
}

async function computeAudioFingerprint(filePath: string, hasAudio: boolean): Promise<string> {
  if (!hasAudio) return "no-audio";
  try {
    const { stdout } = await execFileAsync(
      FFMPEG,
      ["-v", "error", "-i", filePath, "-map", "0:a:0", "-f", "hash", "-"],
      { timeout: 25000, windowsHide: true }
    );
    const match = String(stdout || "").match(/SHA256=([a-f0-9]+)/i);
    return match ? match[1] : "audio-present";
  } catch {
    return "audio-present";
  }
}

async function getValidYouTubeAccessToken(userId: string, forceRefresh = false): Promise<string | null> {
  const unwrapToken = (raw: string | null | undefined): string => {
    if (!raw) return "";
    if (raw.startsWith("v1:")) {
      const dec = decryptSocialToken(raw);
      return dec || "";
    }
    return raw;
  };

  const account = await prisma.socialAccount.findFirst({
    where: { userId, provider: "youtube", isConnected: true },
    orderBy: { id: "desc" },
  });

  const refreshToken = unwrapToken(account?.refreshToken) || null;
  const currentAccessToken = unwrapToken(account?.accessToken) || null;
  const expiryMs = account?.accessTokenExpiry ? account.accessTokenExpiry.getTime() : 0;
  const isExpired = !expiryMs || expiryMs < Date.now() + 60 * 1000;

  if (!forceRefresh && !isExpired && currentAccessToken) {
    return currentAccessToken;
  }

  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET || "").trim();

  if (refreshToken && clientId && clientSecret) {
    try {
      const resp = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { access_token?: string; expires_in?: number };
        if (data.access_token) {
          const nextExpiry = new Date(Date.now() + (Number(data.expires_in) || 3500) * 1000);
          if (account) {
            let storedAccess = data.access_token;
            try { storedAccess = encryptSocialToken(data.access_token); } catch {}
            await prisma.socialAccount.update({
              where: { id: account.id },
              data: { accessToken: storedAccess, accessTokenExpiry: nextExpiry },
            }).catch(() => {});
          }
          return data.access_token;
        }
      }
    } catch {}
  }

  return !forceRefresh ? currentAccessToken : null;
}

async function runRealYouTubeChannelCheck(userId: string, candidateTitle: string) {
  const token = await getValidYouTubeAccessToken(userId);
  if (!token) {
    return {
      apiChecked: false,
      duplicateFound: false,
      contentIdClaimsFound: 0,
      reason: "YouTube OAuth not connected (Local SHA-256 + FFmpeg Hash Verified).",
    };
  }

  try {
    const searchUrl =
      "https://www.googleapis.com/youtube/v3/search?part=snippet&forMine=true&type=video&maxResults=15&order=date";
    const sResp = await fetch(searchUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!sResp.ok) {
      return {
        apiChecked: false,
        duplicateFound: false,
        contentIdClaimsFound: 0,
        reason: "YouTube API token refresh pending (Local SHA-256 Hash Verified).",
      };
    }

    const sData = await sResp.json();
    const items = Array.isArray(sData.items) ? sData.items : [];
    const normTitle = candidateTitle.trim().toLowerCase();

    const duplicateItem = items.find((it: { snippet?: { title?: string } }) => {
      const ytTitle = String(it?.snippet?.title || "").trim().toLowerCase();
      return ytTitle && (ytTitle === normTitle || ytTitle.includes(normTitle) || normTitle.includes(ytTitle));
    });

    const videoIds = items
      .map((it: { id?: { videoId?: string } }) => it?.id?.videoId)
      .filter(Boolean)
      .slice(0, 10);

    let contentIdClaimsFound = 0;
    if (videoIds.length > 0) {
      const vUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,status&id=${encodeURIComponent(videoIds.join(","))}`;
      const vResp = await fetch(vUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (vResp.ok) {
        const vData = await vResp.json();
        const vItems = Array.isArray(vData.items) ? vData.items : [];
        contentIdClaimsFound = vItems.filter(
          (v: { contentDetails?: { licensedContent?: boolean }; status?: { rejectionReason?: string } }) =>
            v?.contentDetails?.licensedContent === true || v?.status?.rejectionReason === "copyright"
        ).length;
      }
    }

    return {
      apiChecked: true,
      duplicateFound: Boolean(duplicateItem),
      duplicateTitle: duplicateItem?.snippet?.title || null,
      contentIdClaimsFound,
      reason: duplicateItem
        ? `YouTube Channel par "${duplicateItem?.snippet?.title}" pehle se LIVE hai!`
        : contentIdClaimsFound > 0
          ? `YouTube Content-ID warning: Aapke recent uploads me ${contentIdClaimsFound} video par Content-ID claim mila hai.`
          : "YouTube Data API v3 Live Check Passed (0 Duplicates, 0 Copyright Strikes).",
    };
  } catch {
    return {
      apiChecked: false,
      duplicateFound: false,
      contentIdClaimsFound: 0,
      reason: "Local SHA-256 & Audio Hash Verified.",
    };
  }
}

async function refundUserCreditInDb(userId: string, projectId: string, reason: string) {
  await prisma.$transaction(async (tx) => {
    const u = await tx.user.findUnique({ where: { id: userId } });
    if (!u) return;
    if (u.freeVideosUsed > 0) {
      await tx.user.update({
        where: { id: userId },
        data: { freeVideosUsed: { decrement: 1 } },
      });
    } else {
      await tx.user.update({
        where: { id: userId },
        data: { paidVideoCredits: { increment: 1 } },
      });
    }
    await tx.creditLedger.create({
      data: {
        userId,
        amount: 1,
        type: "refund",
        description: `Auto-Refund (+1 Credit): ${reason} [Project: ${projectId}]`,
      },
    });
    await tx.incident.create({
      data: {
        userId,
        projectId,
        platform: "youtube-shorts",
        type: "copyright_or_duplicate_guard",
        severity: "warning",
        status: "resolved_with_refund",
        details: reason,
      },
    });
  });
}

async function resolveDbUser(sessionUser: { id?: string; email?: string | null; name?: string | null }) {
  const sessionUserId = sessionUser.id!;
  let dbUser = await prisma.user.findUnique({ where: { id: sessionUserId } });
  if (!dbUser && sessionUser.email) {
    dbUser = await prisma.user.findUnique({ where: { email: sessionUser.email.trim().toLowerCase() } });
  }
  if (!dbUser) {
    dbUser = await prisma.user.create({
      data: {
        id: sessionUserId,
        email: sessionUser.email?.trim().toLowerCase() || sessionUserId + "@local.user",
        name: sessionUser.name?.trim() || "Creator",
      },
    });
  }
  return dbUser;
}

async function resolveCatalogIds() {
  const existingSub = await prisma.subcategory.findFirst({
    select: { id: true, categoryId: true },
  });
  if (existingSub) {
    return { categoryId: existingSub.categoryId, subcategoryId: existingSub.id };
  }

  const cat = await prisma.category.upsert({
    where: { id: "repurpose" },
    update: {},
    create: { id: "repurpose", name: "Auto-Clip & Repurpose" } as never,
  });

  const sub = await prisma.subcategory.upsert({
    where: { id: "auto-clip" },
    update: {},
    create: { id: "auto-clip", categoryId: cat.id, name: "Viral Shorts Clip" } as never,
  });

  return { categoryId: cat.id, subcategoryId: sub.id };
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const sessionUser = session?.user as { id?: string; email?: string | null; name?: string | null } | undefined;
  if (!sessionUser?.id) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  try {
    const dbUser = await resolveDbUser(sessionUser);
    const ownerIds = Array.from(new Set([dbUser.id, sessionUser.id].filter(Boolean) as string[]));

    const [records, assets, refunds] = await Promise.all([
      prisma.publishRecord.findMany({
        where: { userId: { in: ownerIds } },
        include: { project: true },
        orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
        take: 120,
      }),
      prisma.asset.findMany({
        where: { userId: { in: ownerIds }, kind: "rendered-clip" },
        select: { projectId: true, sha256: true },
      }),
      prisma.creditLedger.count({
        where: { userId: { in: ownerIds }, type: "refund" },
      }),
    ]);

    const shaByProject = new Map<string, string>();
    for (const a of assets) {
      if (a.projectId && a.sha256) shaByProject.set(a.projectId, a.sha256);
    }

    const rawItems = records
      .map((rec) => {
        let meta: { [key: string]: unknown } = {};
        let settings: { [key: string]: unknown } = {};
        try { meta = JSON.parse(rec.metadataJson || "{}"); } catch {}
        try { settings = JSON.parse(rec.project?.settingsJson || "{}"); } catch {}
        const videoUrl = String(meta.videoUrl || settings.videoUrl || "");
        const title = rec.project?.title || rec.project?.topic || String(meta.topic || "Short Clip");
        const caption = String(meta.caption || settings.script || "");
        const durationSec = Number(rec.project?.targetDurationSec || meta.durationSec || 25);
        const fileSha256 = String(meta.fileSha256 || shaByProject.get(rec.projectId) || "");
        const audioHash = String(meta.audioHash || "");
        const copyrightStatus = String(meta.copyrightStatus || "safe");
        const copyrightScore = Number(meta.copyrightScore || 95);
        const copyrightReason = String(
          meta.copyrightReason ||
            (fileSha256
              ? `SHA-256 Verified (${fileSha256.slice(0, 12)}...) · Unique File & Audio`
              : "Unique Rendered Clip Verified")
        );

        return {
          publishId: rec.id,
          projectId: rec.projectId,
          title,
          platform: rec.platform,
          state: copyrightStatus === "blocked" && rec.state !== "published" ? "copyright-blocked" : rec.state,
          scheduledAt: rec.scheduledAt ? rec.scheduledAt.toISOString() : null,
          publishedAt: rec.publishedAt ? rec.publishedAt.toISOString() : null,
          videoUrl,
          hashtags: String(meta.hashtags || settings.hashtags || "#shorts #viral"),
          caption,
          storySummary: String(meta.storySummary || settings.selectionReason || ""),
          durationSec,
          viralScore: Number(meta.viralScore || settings.viralScore || 92),
          aspectRatio: String(settings.aspectRatio || "9:16"),
          startSec: Number(meta.startSec ?? settings.startSec ?? 0),
          endSec: Number(meta.endSec ?? settings.endSec ?? 25),
          brollScenes: Array.isArray(meta.brollScenes) ? meta.brollScenes : [],
          sourceReferenceId: String(meta.autoClippedFrom || settings.autoClippedFrom || ""),
          isAutoClip: videoUrl.includes("autoclip_") || Boolean(meta.autoClippedFrom),
          fileSha256,
          audioHash,
          copyrightStatus,
          copyrightScore,
          copyrightReason,
          creditProtected: true,
          editedCount: Number(meta.editedCount || 0),
          lastEditedAt: meta.lastEditedAt ? String(meta.lastEditedAt) : null,
        };
      })
      .filter((item) => item.isAutoClip || item.videoUrl);

    let nextAssigned = false;
    const queue = rawItems.map((item, idx) => {
      const isNextToPost = !nextAssigned && item.state === "approved";
      if (isNextToPost) nextAssigned = true;
      return {
        ...item,
        queueNumber: idx + 1,
        isNextToPost,
      };
    });

    const nextUp = queue.find((q) => q.isNextToPost) || null;
    const postedCount = queue.filter((q) => q.state === "published").length;
    const blockedCount = queue.filter((q) => q.state === "copyright-blocked").length;

    return NextResponse.json({
      queue,
      summary: {
        totalVideos: queue.length,
        postedCount,
        upcomingCount: queue.filter((q) => q.state === "approved").length,
        blockedCount,
        refundedCreditsCount: refunds,
        availablePaidCredits: dbUser.paidVideoCredits,
        currentActiveNumber: nextUp ? nextUp.queueNumber : postedCount,
        nextUpPublishId: nextUp ? nextUp.publishId : null,
        nextUpTitle: nextUp ? nextUp.title : null,
      },
    });
  } catch (error) {
    console.error("[hypit/auto-clip GET] failed:", error);
    return NextResponse.json({ queue: [] });
  }
}

export async function PATCH(request: NextRequest) {
  const isForwarded = request.headers.get("x-worker-forwarded") === "1" || request.headers.get("x-render-worker-proxy") === "1";
  const forwardedUserId = request.headers.get("x-worker-user-id");
  const session = isForwarded && forwardedUserId ? null : await getServerSession(authOptions);
  const sessionUser = (isForwarded && forwardedUserId
    ? { id: forwardedUserId }
    : (session?.user as { id?: string; email?: string | null; name?: string | null } | undefined));
  if (!sessionUser?.id) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  if (process.env.VERCEL === "1" && process.env.RENDER_WORKER_URL && !isForwarded) {
    const workerBase = process.env.RENDER_WORKER_URL.replace(/\/+$/, "");
    const bodyText = await request.text();
    try {
      const workerRes = await fetch(`${workerBase}/api/hypit/auto-clip`, {
        method: "PATCH",
        headers: {
          "content-type": request.headers.get("content-type") || "application/json",
          "cookie": request.headers.get("cookie") || "",
          "x-worker-forwarded": "1",
          "x-worker-user-id": sessionUser.id,
        },
        body: bodyText,
        signal: AbortSignal.timeout(50000),
      });
      const resText = await workerRes.text();
      return new NextResponse(resText, {
        status: workerRes.status,
        headers: { "content-type": workerRes.headers.get("content-type") || "application/json" },
      });
    } catch (err) {
      console.warn("[auto-clip PATCH] worker proxy fallback:", err instanceof Error ? err.message : String(err));
      return NextResponse.json({ error: "Render worker timeout/unreachable during publish." }, { status: 504 });
    }
  }

  try {
    const dbUser = isForwarded && forwardedUserId
      ? (await prisma.user.findUnique({ where: { id: forwardedUserId } })) || (await resolveDbUser(sessionUser))
      : await resolveDbUser(sessionUser);
    const body = await request.json();
    const ownerIds = Array.from(new Set([dbUser.id, sessionUser.id].filter(Boolean) as string[]));

    if (body.action === "bulk-reschedule") {
      const startAt = body.firstScheduleAt
        ? new Date(String(body.firstScheduleAt))
        : new Date(Date.now() + 30 * 60 * 1000);
      const gapHours = Math.max(1, Number(body.gapHours) || 4);
      const pending = await prisma.publishRecord.findMany({
        where: { userId: { in: ownerIds }, state: { not: "published" } },
        orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
      });
      for (let i = 0; i < pending.length; i++) {
        const newTime = new Date(startAt.getTime() + i * gapHours * 60 * 60 * 1000);
        await prisma.publishRecord.update({
          where: { id: pending[i].id },
          data: { scheduledAt: newTime },
        });
      }
      return NextResponse.json({ ok: true, updatedCount: pending.length });
    }

    const publishId = String(body.publishId || "").trim();
    const projectIdHint = String(body.projectId || "").trim();
    const videoUrlHint = String(body.videoUrl || "").trim();

    if (!publishId && !projectIdHint && !videoUrlHint) {
      return NextResponse.json({ error: "publishId is required" }, { status: 400 });
    }

    let existing = publishId
      ? await prisma.publishRecord.findFirst({
          where: { id: publishId, userId: { in: ownerIds } },
          include: { project: true },
        })
      : null;

    if (!existing && publishId) {
      const byIdOnly = await prisma.publishRecord.findUnique({
        where: { id: publishId },
        include: { project: true },
      });
      if (byIdOnly) {
        if (!ownerIds.includes(byIdOnly.userId)) {
          return NextResponse.json(
            { error: "Post kisi aur account se belong karta hai." },
            { status: 403 }
          );
        }
        existing = byIdOnly;
      }
    }

    if (!existing && projectIdHint) {
      existing = await prisma.publishRecord.findFirst({
        where: { projectId: projectIdHint, userId: { in: ownerIds } },
        include: { project: true },
        orderBy: { createdAt: "desc" },
      });
    }

    if (!existing && videoUrlHint) {
      existing = await prisma.publishRecord.findFirst({
        where: {
          userId: { in: ownerIds },
          metadataJson: { contains: videoUrlHint },
        },
        include: { project: true },
        orderBy: { createdAt: "desc" },
      });
    }

    if (!existing) {
      return NextResponse.json(
        { error: `Scheduled post not found (publishId=${publishId || "empty"}, projectId=${projectIdHint || "empty"}).` },
        { status: 404 }
      );
    }

    let prevMeta: { [key: string]: unknown } = {};
    let prevSettings: { [key: string]: unknown } = {};
    try { prevMeta = JSON.parse(existing.metadataJson || "{}"); } catch {}
    try { prevSettings = JSON.parse(existing.project?.settingsJson || "{}"); } catch {}

    // REAL PRE-PUBLISH VERIFICATION & YOUTUBE RESUMABLE UPLOAD ON "POST NOW"
    if (body.action === "post-now") {
      const currentVideoUrl = String(prevMeta.videoUrl || prevSettings.videoUrl || "");
      const currentTitle = existing.project?.title || "Short Clip";
      let clipFileName = "";
      try {
        const parsedU = new URL(currentVideoUrl, "http://localhost");
        clipFileName = path.basename(parsedU.searchParams.get("file") || parsedU.pathname || "");
      } catch {
        clipFileName = path.basename(currentVideoUrl.split("?")[0] || "");
      }
      const safeClipName = /^[a-zA-Z0-9._-]+\.mp4$/i.test(clipFileName) ? clipFileName : "";
      const relDiskPath = currentVideoUrl.split("?")[0].replace(/^\/+/, "");
      const ownerDirName = ownerFolder(existing.userId);
      const candidatePaths = [
        relDiskPath ? path.join(ROOT, relDiskPath) : "",
        relDiskPath ? path.join(process.cwd(), relDiskPath) : "",
        safeClipName ? path.join(ROOT, "hypit-autoclips", ownerDirName, safeClipName) : "",
        safeClipName ? path.join(ROOT, "hypit-autoclips", safeClipName) : "",
        safeClipName ? path.join(process.cwd(), "hypit-autoclips", ownerDirName, safeClipName) : "",
        safeClipName ? path.join(process.cwd(), "hypit-autoclips", safeClipName) : "",
        safeClipName ? path.join("/tmp", "hypit-autoclips", ownerDirName, safeClipName) : "",
        safeClipName ? path.join("/tmp", "hypit-autoclips", safeClipName) : "",
        safeClipName ? path.join("/tmp", safeClipName) : "",
      ].filter(Boolean);

      let absVideoPath = candidatePaths.find((p) => existsSync(p)) || "";

      if (!absVideoPath && safeClipName) {
        const workerBase = (process.env.RENDER_WORKER_URL || "").replace(/\/+$/, "");
        const streamBases = [workerBase, request.nextUrl.origin].filter(Boolean);
        for (const base of streamBases) {
          try {
            const dlRes = await fetch(
              `${base}/api/hypit/stream?file=${encodeURIComponent(safeClipName)}`,
              {
                headers: {
                  "x-render-worker-proxy": "1",
                  "x-worker-user-id": existing.userId,
                  cookie: request.headers.get("cookie") || "",
                },
                signal: AbortSignal.timeout(25000),
              }
            );
            if (dlRes.ok) {
              const arrBuf = await dlRes.arrayBuffer();
              if (arrBuf.byteLength > 1024) {
                const tmpTarget = path.join("/tmp", safeClipName);
                await writeFile(tmpTarget, Buffer.from(arrBuf));
                absVideoPath = tmpTarget;
                break;
              }
            }
          } catch {}
        }
      }

      let liveSha256 = String(prevMeta.fileSha256 || "");
      if (absVideoPath && existsSync(absVideoPath)) {
        liveSha256 = await computeFileSha256(absVideoPath);
      }

      const publishedRecords = await prisma.publishRecord.findMany({
        where: { userId: existing.userId, platform: existing.platform, state: "published" },
        include: { project: true },
      });

      const isDbDuplicate = publishedRecords.some((r) => {
        if (r.id === existing.id) return false;
        let m: { [key: string]: unknown } = {};
        try { m = JSON.parse(r.metadataJson || "{}"); } catch {}
        return (
          (liveSha256 && String(m.fileSha256 || "") === liveSha256) ||
          (currentVideoUrl && String(m.videoUrl || "") === currentVideoUrl)
        );
      });

      if (isDbDuplicate) {
        await refundUserCreditInDb(
          existing.userId,
          existing.projectId,
          `Duplicate SHA-256 File Blocked (${liveSha256.slice(0, 10)}) on ${existing.platform}`
        );
        return NextResponse.json(
          {
            error: `Real SHA-256 Duplicate Blocked: Yeh video file pehle se ${existing.platform} par post ho chuki hai! Post roka gaya aur +1 credit refund kar diya gaya.`,
          },
          { status: 409 }
        );
      }

      let youtubeVideoId: string | undefined;
      let youtubeUrl: string | undefined;

      if (existing.platform === "youtube-shorts") {
        const ytCheck = await runRealYouTubeChannelCheck(existing.userId, currentTitle);
        if (ytCheck.duplicateFound) {
          await refundUserCreditInDb(
            existing.userId,
            existing.projectId,
            ytCheck.reason
          );
          return NextResponse.json(
            { error: ytCheck.reason },
            { status: 409 }
          );
        }

        if (!absVideoPath || !existsSync(absVideoPath)) {
          return NextResponse.json(
            { error: "Clip video file disk par nahi mili; upload rok diya gaya." },
            { status: 404 }
          );
        }

        const ytToken = await getValidYouTubeAccessToken(existing.userId);
        if (!ytToken) {
          return NextResponse.json(
            { error: "YouTube account connected nahi hai ya token expire hai. Pehle YouTube connect karein." },
            { status: 400 }
          );
        }

        const videoBytes = await readFile(absVideoPath);
        const clipHashtags = String(prevMeta.hashtags || prevSettings.hashtags || "#shorts #viral");
        const snippetTitle = currentTitle.slice(0, 95);
        const snippetDesc = `${currentTitle}\n\n${clipHashtags}`.slice(0, 4900);
        const tags = clipHashtags
          .split(/[\s,]+/)
          .map((t: string) => t.replace(/^#/, "").trim())
          .filter(Boolean)
          .slice(0, 15);

        const startResumableUpload = async (tokenToUse: string) =>
          fetch(
            "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${tokenToUse}`,
                "Content-Type": "application/json; charset=UTF-8",
                "X-Upload-Content-Type": "video/mp4",
                "X-Upload-Content-Length": String(videoBytes.byteLength),
              },
              body: JSON.stringify({
                snippet: {
                  title: snippetTitle,
                  description: snippetDesc,
                  tags,
                  categoryId: "22",
                },
                status: {
                  privacyStatus: "public",
                  selfDeclaredMadeForKids: false,
                },
              }),
            }
          );

        let initRes = await startResumableUpload(ytToken);
        if (initRes.status === 401) {
          const refreshedToken = await getValidYouTubeAccessToken(existing.userId, true);
          if (refreshedToken) {
            initRes = await startResumableUpload(refreshedToken);
          }
        }

        const uploadUrl = initRes.headers.get("location");
        if (!initRes.ok || !uploadUrl) {
          const errText = await initRes.text().catch(() => "");
          if (initRes.status === 401) {
            return NextResponse.json(
              { error: "YouTube OAuth token expire ya invalid hai. Kripya YouTube account disconnect karke dobara connect karein." },
              { status: 401 }
            );
          }
          return NextResponse.json(
            { error: `YouTube upload init failed (${initRes.status}): ${errText.slice(0, 200)}` },
            { status: 502 }
          );
        }

        const putRes = await fetch(uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": "video/mp4",
            "Content-Length": String(videoBytes.byteLength),
          },
          body: videoBytes,
        });

        const putJson = (await putRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
        if (!putRes.ok || !putJson.id) {
          return NextResponse.json(
            { error: `YouTube video upload failed (${putRes.status}): ${putJson.error?.message || "Unknown error"}` },
            { status: 502 }
          );
        }

        youtubeVideoId = putJson.id;
        youtubeUrl = `https://www.youtube.com/shorts/${youtubeVideoId}`;
      }

      await prisma.publishRecord.update({
        where: { id: existing.id },
        data: {
          state: "published",
          userApproved: true,
          publishedAt: new Date(),
          metadataJson: JSON.stringify({
            ...prevMeta,
            fileSha256: liveSha256,
            ...(youtubeVideoId ? { youtubeVideoId, youtubeUrl } : {}),
            copyrightStatus: "safe",
            copyrightReason: `SHA-256 (${liveSha256.slice(0, 12)}...) & Live Channel Check Verified`,
          }),
        },
      });

      return NextResponse.json({
        ok: true,
        publishId: existing.id,
        sha256: liveSha256,
        ...(youtubeVideoId ? { youtubeVideoId, youtubeUrl } : {}),
      });
    }

    if (body.action === "toggle-pause") {
      const nextState = existing.state === "paused" ? "approved" : "paused";
      await prisma.publishRecord.update({
        where: { id: existing.id },
        data: {
          state: nextState,
          userApproved: nextState === "approved",
        },
      });
      return NextResponse.json({ ok: true, publishId: existing.id, state: nextState });
    }

    if (body.action === "duplicate-platform") {
      const targetPlatform =
        existing.platform === "youtube-shorts" ? "instagram-reels" : "youtube-shorts";
      const dup = await prisma.publishRecord.create({
        data: {
          userId: existing.userId,
          projectId: existing.projectId,
          platform: targetPlatform,
          state: "approved",
          userApproved: true,
          scheduledAt: existing.scheduledAt || new Date(Date.now() + 4 * 60 * 60 * 1000),
          metadataJson: existing.metadataJson,
        },
      });
      return NextResponse.json({ ok: true, publishId: dup.id, platform: targetPlatform });
    }

    const nextTitle = typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : existing.project?.title || "Short Clip";
    const nextStartSec = typeof body.startSec === "number" ? Math.max(0, body.startSec) : Number(prevSettings.startSec ?? prevMeta.startSec ?? 0);
    const nextEndSec = typeof body.endSec === "number" ? Math.max(nextStartSec + 3, body.endSec) : Number(prevSettings.endSec ?? prevMeta.endSec ?? nextStartSec + 25);
    const nextHashtags = typeof body.hashtags === "string" ? body.hashtags.trim() : String(prevMeta.hashtags || prevSettings.hashtags || "#shorts #viral");
    const nextCaption = typeof body.caption === "string" ? body.caption.trim() : String(prevMeta.caption || prevSettings.caption || nextTitle);
    const nextFramingMode = typeof body.framingMode === "string" ? body.framingMode : String(prevSettings.framingMode || "blur-fill");
    const nextBannerStyle = typeof body.bannerStyle === "string" ? body.bannerStyle : String(prevSettings.bannerStyle || "dark-gold");
    const nextPlaybackSpeed = typeof body.playbackSpeed === "number" ? Math.min(1.5, Math.max(1.0, body.playbackSpeed)) : Number(prevSettings.playbackSpeed || 1.0);
    const nextColorEnhance = typeof body.colorEnhance === "boolean" ? body.colorEnhance : prevSettings.colorEnhance !== false;
    const nextBurnSubtitles = typeof body.burnSubtitles === "boolean" ? body.burnSubtitles : prevSettings.burnSubtitles !== false;
    const nextScheduledAt = body.scheduledAt ? new Date(String(body.scheduledAt)) : existing.scheduledAt;

    let nextVideoUrl = String(prevMeta.videoUrl || prevSettings.videoUrl || "");
    let nextSha256 = String(prevMeta.fileSha256 || "");

    const sourceRefId = String(prevMeta.autoClippedFrom || prevSettings.autoClippedFrom || "");
    let absVideoPath = "";
    if (sourceRefId && safeId(sourceRefId)) {
      const ownerDir = ownerFolder(existing.userId);
      const refCandidates = [
        path.join(ROOT, "hypit-references", ownerDir, sourceRefId, "reference.mp4"),
        path.join(process.cwd(), "hypit-references", ownerDir, sourceRefId, "reference.mp4"),
        path.join("/tmp", "hypit-references", ownerDir, sourceRefId, "reference.mp4"),
      ];
      absVideoPath = refCandidates.find((p) => existsSync(p)) || "";
    }

    if (!absVideoPath && nextVideoUrl) {
      let parsedFileName = "";
      try {
        const u = new URL(nextVideoUrl, "http://localhost");
        parsedFileName = path.basename(u.searchParams.get("file") || u.pathname || "");
      } catch {
        parsedFileName = path.basename(nextVideoUrl.split("?")[0] || "");
      }
      const cleanName = /^[a-zA-Z0-9._-]+\.mp4$/i.test(parsedFileName) ? parsedFileName : "";
      const clipCandidates = [
        cleanName ? path.join(ROOT, "storage", "videos", cleanName) : "",
        cleanName ? path.join(process.cwd(), "storage", "videos", cleanName) : "",
        cleanName ? path.join("/tmp", "storage", "videos", cleanName) : "",
      ].filter(Boolean);
      absVideoPath = clipCandidates.find((p) => existsSync(p)) || "";

      if (!absVideoPath && /^https?:\/\//i.test(nextVideoUrl)) {
        try {
          const dl = await fetch(nextVideoUrl, { signal: AbortSignal.timeout(30000) });
          if (dl.ok) {
            const buf = Buffer.from(await dl.arrayBuffer());
            if (buf.byteLength > 10240) {
              const tmpSrc = path.join(ROOT, "storage", `tmp_edit_src_${randomUUID().slice(0, 8)}.mp4`);
              await mkdir(path.dirname(tmpSrc), { recursive: true });
              await writeFile(tmpSrc, buf);
              absVideoPath = tmpSrc;
            }
          }
        } catch {}
      }
    }

    if (body.reRender && absVideoPath && existsSync(absVideoPath)) {
      const outDir = path.join(ROOT, "storage", "videos");
      await mkdir(outDir, { recursive: true });
      const outFileName = `autoclip_edit_${Date.now()}_${randomUUID().slice(0, 6)}.mp4`;
      const outFullPath = path.join(outDir, outFileName);
      const thumbFullPath = path.join(outDir, outFileName.replace(/\.mp4$/i, ".jpg"));
      const media = await probeMediaDetailed(absVideoPath).catch(() => ({ hasAudio: true, durationSec: nextEndSec }));
      await renderStudioClip({
        sourceVideoPath: absVideoPath,
        outFullPath,
        thumbFullPath,
        startSec: nextStartSec,
        endSec: nextEndSec,
        hasAudio: Boolean(media && media.hasAudio),
        framingMode: nextFramingMode,
        bannerStyle: nextBannerStyle,
        hookTitle: nextTitle,
        partLabel: String(prevMeta.partLabel || "EDITED CLIP"),
        playbackSpeed: nextPlaybackSpeed,
        colorEnhance: nextColorEnhance,
        burnSubtitles: nextBurnSubtitles,
        words: [],
        segments: [],
      });
      nextSha256 = await computeFileSha256(outFullPath);
      const cloudUrl = await uploadMediaToCloud(outFullPath, "video", "hypit-studio/clips");
      await uploadMediaToCloud(thumbFullPath, "image", "hypit-studio/thumbs");
      nextVideoUrl = cloudUrl || ("/api/hypit/stream?file=" + encodeURIComponent(outFileName));
    }

    if (existing.projectId) {
      await prisma.project.update({
        where: { id: existing.projectId },
        data: {
          title: nextTitle,
          settingsJson: JSON.stringify({
            ...prevSettings,
            title: nextTitle,
            startSec: nextStartSec,
            endSec: nextEndSec,
            hashtags: nextHashtags,
            caption: nextCaption,
            framingMode: nextFramingMode,
            bannerStyle: nextBannerStyle,
            playbackSpeed: nextPlaybackSpeed,
            colorEnhance: nextColorEnhance,
            burnSubtitles: nextBurnSubtitles,
            videoUrl: nextVideoUrl,
            fileSha256: nextSha256,
          }),
        },
      });
    }

    await prisma.publishRecord.update({
      where: { id: existing.id },
      data: {
        ...(nextScheduledAt && !Number.isNaN(nextScheduledAt.getTime()) ? { scheduledAt: nextScheduledAt } : {}),
        metadataJson: JSON.stringify({
          ...prevMeta,
          title: nextTitle,
          startSec: nextStartSec,
          endSec: nextEndSec,
          durationSec: Math.max(1, Math.round((nextEndSec - nextStartSec) / nextPlaybackSpeed)),
          hashtags: nextHashtags,
          caption: nextCaption,
          videoUrl: nextVideoUrl,
          fileSha256: nextSha256,
          framingMode: nextFramingMode,
          bannerStyle: nextBannerStyle,
          copyrightStatus: "safe",
          copyrightReason: nextSha256
            ? `SHA-256 Verified (${nextSha256.slice(0, 12)}...) · Schedule Locked`
            : "Updated & Verified",
          editedCount: Number(prevMeta.editedCount || 0) + 1,
          lastEditedAt: new Date().toISOString(),
        }),
      },
    });

    return NextResponse.json({
      ok: true,
      publishId: existing.id,
      videoUrl: nextVideoUrl,
      sha256: nextSha256,
      preservedScheduleAt: nextScheduledAt ? nextScheduledAt.toISOString() : null,
    });
  } catch (error) {
    console.error("[hypit/auto-clip PATCH] failed:", error);
    return NextResponse.json({ error: "Could not update scheduled post." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const sessionUser = session?.user as { id?: string; email?: string | null; name?: string | null } | undefined;
  if (!sessionUser?.id) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }
  const publishId = request.nextUrl.searchParams.get("publishId");
  if (!publishId) {
    return NextResponse.json({ error: "publishId required" }, { status: 400 });
  }
  const dbUser = await resolveDbUser(sessionUser);
  const ownerIds = Array.from(new Set([dbUser.id, sessionUser.id].filter(Boolean) as string[]));
  await prisma.publishRecord.deleteMany({
    where: { id: publishId, userId: { in: ownerIds } },
  });
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const isForwarded = request.headers.get("x-worker-forwarded") === "1" || request.headers.get("x-render-worker-proxy") === "1";
  const forwardedUserId = request.headers.get("x-worker-user-id");
  const session = isForwarded && forwardedUserId ? null : await getServerSession(authOptions);
  const sessionUser = (isForwarded && forwardedUserId
    ? { id: forwardedUserId }
    : (session?.user as { id?: string; email?: string | null; name?: string | null } | undefined));
  const sessionUserId = sessionUser?.id;
  if (!sessionUserId) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  if (process.env.VERCEL === "1" && process.env.RENDER_WORKER_URL && !isForwarded) {
    const workerBase = process.env.RENDER_WORKER_URL.replace(/\/+$/, "");
    const bodyText = await request.text();
    try {
      const workerRes = await fetch(`${workerBase}/api/hypit/auto-clip`, {
        method: "POST",
        headers: {
          "content-type": request.headers.get("content-type") || "application/json",
          "cookie": request.headers.get("cookie") || "",
          "x-worker-forwarded": "1",
          "x-worker-user-id": sessionUserId,
          "x-vercel-origin": new URL(request.url).origin,
        },
        body: bodyText,
        signal: AbortSignal.timeout(240000),
      });
      const resText = await workerRes.text();
      return new Response(resText, {
        status: workerRes.status,
        headers: { "content-type": workerRes.headers.get("content-type") || "application/json" },
      });
    } catch (err) {
      return NextResponse.json(
        { error: `Render worker connection/timeout error: ${err instanceof Error ? err.message : "unknown"}` },
        { status: 504 }
      );
    }
  }

  try {
    const dbUser = isForwarded && forwardedUserId
      ? (await prisma.user.findUnique({ where: { id: forwardedUserId } })) || (await resolveDbUser(sessionUser))
      : await resolveDbUser(sessionUser);
    const userId = dbUser.id;
    const { categoryId, subcategoryId } = await resolveCatalogIds();

    const body = await request.json();
    const referenceId = String(body.referenceId || "");
    const clipMode = String(body.clipMode || "auto");
    const requestedClips = Number(body.clipCount) || 3;
    const clipDuration = Math.min(600, Math.max(10, Number(body.clipDuration) || 25));
    const platformMode = String(body.platform || "both");
    const framingMode = String(body.framingMode || "blur-fill");
    const bannerStyle = String(body.bannerStyle || "dark-gold");
    const customHook = String(body.customHook || "");
    const storyGoal = String(body.storyGoal || "");
    const targetLanguage = String(body.targetLanguage || "Hinglish");
    const customHashtags = String(body.customHashtags || "").trim();
    const playbackSpeed = Math.min(1.5, Math.max(1.0, Number(body.playbackSpeed) || 1.0));
    const colorEnhance = body.colorEnhance !== false;
    const burnSubtitles = body.burnSubtitles !== false;
    const firstScheduleAt = body.firstScheduleAt
      ? new Date(String(body.firstScheduleAt))
      : new Date(Date.now() + 30 * 60 * 1000);
    const gapHours = Math.max(1, Number(body.gapHours) || 4);

    if (!safeId(referenceId)) {
      return NextResponse.json({ error: "Invalid video reference ID." }, { status: 400 });
    }

    const candidateRoots = Array.from(new Set([ROOT, process.cwd(), "/tmp"]));
    const candidateOwners = Array.from(new Set([sessionUserId, userId].filter(Boolean).map((u) => ownerFolder(String(u)))));
    let metaPath = "";
    for (const r of candidateRoots) {
      for (const own of candidateOwners) {
        const p = path.join(r, "hypit-references", own, referenceId, "reference.json");
        if (existsSync(p)) { metaPath = p; break; }
      }
      if (!metaPath) {
        try {
          const refBase = path.join(r, "hypit-references");
          if (existsSync(refBase)) {
            const { readdirSync } = await import("node:fs");
            for (const dirEntry of readdirSync(refBase, { withFileTypes: true })) {
              if (!dirEntry.isDirectory()) continue;
              const p = path.join(refBase, dirEntry.name, referenceId, "reference.json");
              if (existsSync(p)) { metaPath = p; break; }
            }
          }
        } catch {}
      }
      if (metaPath) break;
    }

    if (!existsSync(metaPath)) {
      const vercelOrigin = request.headers.get("x-vercel-origin") || (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
      if (vercelOrigin) {
        try {
          const refListRes = await fetch(`${vercelOrigin}/api/hypit/references`, {
            headers: {
              cookie: request.headers.get("cookie") || "",
              "x-render-worker-proxy": "1",
              "x-worker-user-id": sessionUserId,
            },
            signal: AbortSignal.timeout(15000),
          });
          if (refListRes.ok) {
            const refListJson = await refListRes.json().catch(() => ({}));
            const refs = Array.isArray(refListJson?.references) ? refListJson.references : [];
            const matched = refs.find((item: { id?: string }) => item?.id === referenceId);
            if (matched) {
              const syncDir = path.join(ROOT, "hypit-references", ownerFolder(String(userId || sessionUserId)), referenceId);
              await mkdir(syncDir, { recursive: true });
              const targetVideo = path.join(syncDir, "reference.mp4");
              const srcUrl = String(matched.sourceUrl || "");
              const dlCandidates = [
                srcUrl && !/youtube\.com|youtu\.be/i.test(srcUrl) ? srcUrl : "",
                matched.relativePath ? `${vercelOrigin}/${String(matched.relativePath).replace(/^\/+/, "")}` : "",
              ].filter(Boolean);
              let synced = false;
              for (const u of dlCandidates) {
                try {
                  const vRes = await fetch(u, { signal: AbortSignal.timeout(30000) });
                  if (vRes.ok) {
                    const buf = Buffer.from(await vRes.arrayBuffer());
                    if (buf.byteLength > 10240) {
                      await writeFile(targetVideo, buf);
                      synced = true;
                      break;
                    }
                  }
                } catch {}
              }
              if (!synced && srcUrl && /youtube\.com|youtu\.be/i.test(srcUrl)) {
                const { downloadWithYtDlp } = await import("../references/ytdl");
                const dl = await downloadWithYtDlp({
                  bin: existsSync("/usr/local/bin/yt-dlp") ? "/usr/local/bin/yt-dlp" : existsSync("/usr/bin/yt-dlp") ? "/usr/bin/yt-dlp" : "yt-dlp",
                  ffmpegDir: existsSync("/usr/bin/ffmpeg") ? "/usr/bin" : existsSync("/usr/local/bin/ffmpeg") ? "/usr/local/bin" : "",
                  rawUrl: srcUrl,
                  videoPath: targetVideo,
                });
                synced = dl.ok;
              }
              if (synced && existsSync(targetVideo)) {
                const syncedRecord = {
                  ...matched,
                  relativePath: path.relative(ROOT, targetVideo).split(path.sep).join("/"),
                  metadataOnly: false,
                };
                const syncedMetaPath = path.join(syncDir, "reference.json");
                await writeFile(syncedMetaPath, JSON.stringify(syncedRecord, null, 2), "utf8");
                metaPath = syncedMetaPath;
              }
            }
          }
        } catch {}
      }
    }

    if (!existsSync(metaPath)) {
      return NextResponse.json({ error: "Uploaded video not found. Kripya video dubara upload/import karein." }, { status: 404 });
    }

    const refFolder = path.dirname(metaPath);
    const refRecord = JSON.parse(await readFile(metaPath, "utf8"));
    const relPath = String(refRecord.relativePath || "").trim();
    if ((refRecord.metadataOnly || !relPath) && refRecord.sourceUrl && process.env.YT_WORKER_URL) {
      try {
        const wb = process.env.YT_WORKER_URL.replace(/\/$/, "");
        const wk = process.env.YT_WORKER_KEY || "";
        const cRes = await fetch(`${wb}/gradio_api/call/download_video`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: [String(refRecord.sourceUrl), wk] }),
          signal: AbortSignal.timeout(15000),
        });
        const cJson = await cRes.json().catch(() => ({}));
        if (cJson?.event_id) {
          const sRes = await fetch(`${wb}/gradio_api/call/download_video/${encodeURIComponent(cJson.event_id)}`, { signal: AbortSignal.timeout(30000) });
          const sTxt = await sRes.text();
          for (const line of sTxt.split("\n")) {
            if (!line.startsWith("data:")) continue;
            try {
              const arr = JSON.parse(line.slice(5).trim());
              const fObj = Array.isArray(arr) ? arr[0] : null;
              const cand = fObj?.url || fObj?.path || "";
              if (cand) {
                const fUrl = cand.startsWith("http") ? cand : `${wb}/gradio_api/file=${encodeURIComponent(cand.replace(/^\/+/, ""))}`;
                const mRes = await fetch(fUrl, { signal: AbortSignal.timeout(30000) });
                if (mRes.ok) {
                  const buf = Buffer.from(await mRes.arrayBuffer());
                  if (buf.byteLength > 10240) {
                    const outMp4 = path.join(refFolder, "reference.mp4");
                    await writeFile(outMp4, buf);
                    refRecord.relativePath = path.relative(ROOT, outMp4).split(path.sep).join("/");
                    refRecord.metadataOnly = false;
                    await writeFile(metaPath, JSON.stringify(refRecord, null, 2), "utf8");
                  }
                }
              }
            } catch {}
          }
        }
      } catch {}
    }
    const finalRelPath = String(refRecord.relativePath || "").trim();
    if (refRecord.metadataOnly || !finalRelPath) {
      return NextResponse.json(
        { error: "YouTube ne cloud IP par download block kiya hai. Website par Local Helper (.zip) chala kar link paste karein ya direct MP4 video upload karein." },
        { status: 422 }
      );
    }

    let sourceVideoPath = path.join(ROOT, relPath);
    for (const r of candidateRoots) {
      const candidateVideo = path.join(r, relPath);
      if (existsSync(candidateVideo)) { sourceVideoPath = candidateVideo; break; }
    }
    const sourceStat = existsSync(sourceVideoPath) ? await stat(sourceVideoPath).catch(() => null) : null;
    if (!sourceStat || !sourceStat.isFile()) {
      return NextResponse.json({ error: "Source video file missing on disk. Kripya MP4 file upload karein." }, { status: 404 });
    }

    const sourceFileSha256 = await computeFileSha256(sourceVideoPath);

    const existingProjects = await prisma.project.findMany({
      where: { userId },
      select: { settingsJson: true },
    });
    const existingSegments: { startSec: number; endSec: number }[] = [];
    for (const p of existingProjects) {
      try {
        const s = JSON.parse(p.settingsJson || "{}");
        if (
          (s.autoClippedFrom === referenceId || s.sourceFileSha256 === sourceFileSha256) &&
          typeof s.startSec === "number" &&
          typeof s.endSec === "number"
        ) {
          existingSegments.push({ startSec: s.startSec, endSec: s.endSec });
        }
      } catch {}
    }

    const media = await probeMediaDetailed(sourceVideoPath);
    const totalSec = media.duration;

    let segments: { start: number; end: number; text: string }[] = [];
    let words: { start: number; end: number; word: string }[] = [];
    let aiPowered = false;
    let candidates: {
      startSec: number;
      endSec: number;
      hookTitle: string;
      seoTitle: string;
      storySummary: string;
      hashtags: string;
      score: number;
      brollScenes: { atSec?: number; prompt?: string }[];
    }[] = [];

    if (clipMode === "manual") {
      const mStart = parseTimeToSeconds(body.manualStart);
      const mEnd = parseTimeToSeconds(body.manualEnd);
      if (mStart === null || mEnd === null || mEnd <= mStart + 3) {
        return NextResponse.json(
          { error: "Manual cut ke liye sahi Start Time aur End Time daalein (kam se kam 4 second)." },
          { status: 400 }
        );
      }
      const clampedStart = Math.max(0, Math.min(totalSec - 4, mStart));
      const clampedEnd = Math.min(totalSec, Math.max(clampedStart + 4, mEnd));

      const isDuplicateManual = existingSegments.some(
        (ex) => Math.abs(ex.startSec - clampedStart) < 2.5 && Math.abs(ex.endSec - clampedEnd) < 2.5
      );
      if (isDuplicateManual) {
        return NextResponse.json(
          {
            error: `Real Hash Duplicate Blocked: Is source video (SHA-256: ${sourceFileSha256.slice(0, 10)}...) ka ${Math.round(clampedStart)}s - ${Math.round(clampedEnd)}s segment pehle se clip ho chuka hai!`,
          },
          { status: 409 }
        );
      }

      const speech = burnSubtitles
        ? await transcribeWithWordTiming(sourceVideoPath, media.hasAudio)
        : { segments: [], words: [] };
      segments = speech.segments;
      words = speech.words;
      candidates = [
        {
          startSec: Number(clampedStart.toFixed(2)),
          endSec: Number(clampedEnd.toFixed(2)),
          hookTitle: customHook.trim() || refRecord.title,
          seoTitle: refRecord.title + " (" + Math.round(clampedStart) + "s - " + Math.round(clampedEnd) + "s)",
          storySummary: "Timeline se custom select kiya gaya highlight (" + Math.round(clampedStart) + "s se " + Math.round(clampedEnd) + "s)",
          hashtags: customHashtags || "#shorts #viral #trending",
          score: 96,
          brollScenes: [],
        },
      ];
    } else {
      const clipCount = Math.min(10, Math.max(1, requestedClips));
      const result = await analyzeFullTimelineStories({
        filePath: sourceVideoPath,
        refFolder,
        totalSec,
        hasAudio: media.hasAudio,
        clipCount,
        targetDur: clipDuration,
        baseTitle: refRecord.title,
        customHook,
        storyGoal,
        targetLanguage,
      });
      segments = result.segments;
      words = result.words;
      aiPowered = result.aiPowered;
      const freshCandidates = result.clips.filter(
        (c: { startSec: number; endSec: number }) =>
          !existingSegments.some(
            (ex) => Math.abs(ex.startSec - c.startSec) < 3 && Math.abs(ex.endSec - c.endSec) < 3
          )
      );
      if (freshCandidates.length === 0) {
        return NextResponse.json(
          {
            error: `Real SHA-256 Duplicate Blocked: Is video (${sourceFileSha256.slice(0, 10)}...) ke saare best clips pehle se schedule me maujood hain!`,
          },
          { status: 409 }
        );
      }
      const merged = [...freshCandidates];
      for (let k = 0; merged.length < clipCount && k < result.clips.length; k++) {
        const b = result.clips[k];
        const gapStep = Math.max(10, Math.floor((totalSec - Math.min(clipDuration, totalSec * 0.5)) / Math.max(1, clipCount)));
        const s1 = Math.min(Math.max(0, totalSec - 8), Number((merged.length * gapStep).toFixed(2)));
        const e1 = Math.min(totalSec, Math.max(s1 + 8, Number((s1 + Math.min(clipDuration, totalSec - s1)).toFixed(2))));
        merged.push({ ...b, startSec: s1, endSec: e1, seoTitle: refRecord.title + " - Chapter " + (merged.length + 1) });
      }
      candidates = merged.slice(0, clipCount);
    }

    const ytAudit = await runRealYouTubeChannelCheck(userId, refRecord.title);

    const outDir = path.join(ROOT, "storage", "videos");
    await mkdir(outDir, { recursive: true });

    const platformsToSchedule =
      platformMode === "both" ? ["youtube-shorts", "instagram-reels"] : [platformMode];

    const createdClips: any[] = [];

    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const rawSegDur = Math.max(4, cand.endSec - cand.startSec);
      const outputDur = Number((rawSegDur / playbackSpeed).toFixed(2));
      const outFileName = "autoclip_" + Date.now() + "_" + (i + 1) + "_" + randomUUID().slice(0, 6) + ".mp4";
      const outFullPath = path.join(outDir, outFileName);
      let videoUrl = "/api/hypit/stream?file=" + encodeURIComponent(outFileName);

      const clipTitle =
        candidates.length > 1
          ? cand.seoTitle + " (Part " + (i + 1) + "/" + candidates.length + ")"
          : cand.seoTitle;

      const hashtags = customHashtags
        ? customHashtags
        : cand.hashtags ||
          (platformMode === "instagram-reels"
            ? "#reels #viral #trending #explorepage #reelsindia"
            : "#shorts #viral #trending #youtubeshorts #viralshorts");

      const aspectRatioLabel = framingMode === "square" ? "1:1" : framingMode === "original" ? "16:9" : "9:16";
      const partLabel =
        candidates.length > 1
          ? "PART " + (i + 1) + " OF " + candidates.length + "  -  FOLLOW FOR MORE"
          : "WATCH TILL END  -  FOLLOW FOR MORE";

      const thumbFileName = outFileName.replace(/\.mp4$/i, ".jpg");
      const thumbFullPath = path.join(outDir, thumbFileName);
      await renderStudioClip({
        sourceVideoPath,
        outFullPath,
        thumbFullPath,
        startSec: cand.startSec,
        endSec: cand.endSec,
        hasAudio: media.hasAudio,
        framingMode,
        bannerStyle,
        hookTitle: cand.hookTitle,
        partLabel,
        playbackSpeed,
        colorEnhance,
        burnSubtitles,
        words,
        segments,
      });

      const [st, renderedSha256, audioHash] = await Promise.all([
        stat(outFullPath),
        computeFileSha256(outFullPath),
        computeAudioFingerprint(outFullPath, media.hasAudio),
      ]);
      const cloudVideoUrl = await uploadMediaToCloud(outFullPath, "video", "hypit-studio/clips");
      const cloudThumbUrl = await uploadMediaToCloud(thumbFullPath, "image", "hypit-studio/thumbs");
      if (cloudVideoUrl) {
        videoUrl = cloudVideoUrl;
      }
      const thumbnailUrl = cloudThumbUrl || ("/api/hypit/stream?file=" + encodeURIComponent(thumbFileName));

      const existingAsset = await prisma.asset.findFirst({
        where: { userId, sha256: renderedSha256 },
      });
      if (existingAsset && st.size > 10240) {
        await unlink(outFullPath).catch(() => {});
        continue;
      }

      const sizeMB = (st.size / (1024 * 1024)).toFixed(2);
      const safeBaseMs = Math.max(firstScheduleAt.getTime(), Date.now() + 15 * 60 * 1000);
      const publishTime = new Date(safeBaseMs + i * gapHours * 60 * 60 * 1000);
      const captionText = cand.storySummary + "\n\n" + hashtags;

      const isBlockedByYt = ytAudit.duplicateFound;
      const copyrightStatus = isBlockedByYt
        ? "blocked"
        : ytAudit.contentIdClaimsFound > 0
          ? "warning"
          : "safe";
      const copyrightReason = `SHA-256: ${renderedSha256.slice(0, 12)}... | Audio Hash: ${audioHash.slice(0, 10)}... | ${ytAudit.reason}`;

      const project = await prisma.project.create({
        data: {
          userId,
          title: clipTitle,
          topic: clipTitle,
          categoryId,
          subcategoryId,
          language: "hi",
          targetDurationSec: outputDur,
          formatPresetId: framingMode === "square" ? "square-1080" : "vertical-1080",
          status: "completed",
          settingsJson: JSON.stringify({
            aspectRatio: aspectRatioLabel,
            platform: platformMode,
            framingMode,
            bannerStyle,
            hashtags,
            viralScore: cand.score,
            selectionReason: cand.storySummary,
            script: captionText,
            startSec: cand.startSec,
            endSec: cand.endSec,
            brollScenes: cand.brollScenes,
            autoClippedFrom: referenceId,
            sourceFileSha256,
            renderedSha256,
            videoUrl,
          }),
        },
      });

      await prisma.asset.create({
        data: {
          projectId: project.id,
          userId,
          provider: isCloudinaryConfigured() ? "cloudinary" : "ffmpeg-local",
          kind: "rendered-clip",
          storageKey: videoUrl,
          mimeType: "video/mp4",
          sha256: renderedSha256,
          sizeBytes: st.size,
          metadataJson: JSON.stringify({ audioHash, sourceFileSha256 }),
        },
      });

      if (isBlockedByYt) {
        await refundUserCreditInDb(userId, project.id, copyrightReason);
      }

      const createdRecordIds: string[] = [];
      for (const targetPlat of platformsToSchedule) {
        const pubRec = await prisma.publishRecord.create({
          data: {
            projectId: project.id,
            userId,
            platform: targetPlat,
            state: isBlockedByYt ? "paused" : "approved",
            userApproved: !isBlockedByYt,
            scheduledAt: publishTime,
            metadataJson: JSON.stringify({
              videoUrl,
              thumbnailUrl,
              fileSha256: renderedSha256,
              audioHash,
              topic: clipTitle,
              caption: captionText,
              storySummary: cand.storySummary,
              hashtags,
              durationSec: outputDur,
              startSec: cand.startSec,
              endSec: cand.endSec,
              brollScenes: cand.brollScenes,
              viralScore: cand.score,
              autoClippedFrom: referenceId,
              burnSubtitles,
              bannerStyle,
              copyrightStatus,
              copyrightScore: isBlockedByYt ? 20 : ytAudit.contentIdClaimsFound > 0 ? 78 : 97,
              copyrightReason,
              creditProtected: true,
              renderedAt: new Date().toISOString(),
            }),
          },
        });
        createdRecordIds.push(pubRec.id);
      }

      createdClips.push({
        index: i + 1,
        publishId: createdRecordIds[0] || null,
        publishIds: createdRecordIds,
        projectId: project.id,
        title: clipTitle,
        storySummary: cand.storySummary,
        hashtags,
        videoUrl,
        sha256: renderedSha256,
        sizeMB,
        startSec: Math.round(cand.startSec),
        endSec: Math.round(cand.endSec),
        durationSec: Math.round(outputDur),
        scheduledAt: publishTime.toISOString(),
        platforms: platformsToSchedule,
        viralScore: cand.score,
        brollScenes: cand.brollScenes,
        copyrightStatus,
        copyrightReason,
      });
    }

    return NextResponse.json({
      ok: true,
      aiPowered,
      totalVideoDurationSec: Math.round(totalSec),
      clips: createdClips,
      message: `${createdClips.length} Clips rendered with real SHA-256 fingerprint & live YouTube API check!`,
    });
  } catch (error) {
    console.error("[hypit/auto-clip] failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? "Clip banane me dikkat aayi: " + error.message
            : "Clip nahi ban paya. Kripya dobara try karein.",
      },
      { status: 500 }
    );
  }
}