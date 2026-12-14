import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, writeFile, unlink, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";

const execFileAsync = promisify(execFile);

export const FFMPEG_BIN = "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin\\ffmpeg.exe";
export const FFPROBE_BIN = "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin\\ffprobe.exe";
export const YTDLP_BIN = "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\yt-dlp.yt-dlp_Microsoft.Winget.Source_8wekyb3d8bbwe\\yt-dlp.exe";
export const FFMPEG_DIR = "C:\\Users\\alc\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.1-full_build\\bin";

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface TranscriptWord {
  start: number;
  end: number;
  word: string;
}

export interface ClipCandidate {
  startSec: number;
  endSec: number;
  hookTitle: string;
  seoTitle: string;
  storySummary: string;
  hashtags: string;
  score: number;
  hookScore: number;
  retentionScore: number;
  emotionScore: number;
  chapterLabel: string;
  brollScenes: { atSec: number; prompt: string }[];
}

export interface MediaProbeResult {
  duration: number;
  hasAudio: boolean;
  width: number;
  height: number;
  fps: number;
}

export function escapeDrawtext(text: string, maxLen = 52): string {
  return String(text || "")
    .replace(/[^\x20-\x7E\u0900-\u097F]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "")
    .replace(/"/g, "")
    .replace(/%/g, "\\%")
    .replace(/\[/g, "(")
    .replace(/\]/g, ")")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function formatAssTime(sec: number): string {
  const clamped = Math.max(0, sec);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  const cs = Math.min(99, Math.round((clamped - Math.floor(clamped)) * 100));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${h}:${pad(m)}:${pad(s)}.${pad(cs)}`;
}

export function parseTimeToSeconds(input: unknown): number | null {
  if (typeof input === "number" && Number.isFinite(input) && input >= 0) return input;
  const str = String(input || "").trim();
  if (!str) return null;
  if (/^\d+(\.\d+)?$/.test(str)) return Number.parseFloat(str);
  const parts = str.split(":").map((p) => Number.parseFloat(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export async function probeMediaDetailed(filePath: string): Promise<MediaProbeResult> {
  const { stdout } = await execFileAsync(
    FFPROBE_BIN,
    [
      "-v", "error",
      "-show_entries", "format=duration:stream=codec_type,width,height,r_frame_rate",
      "-of", "json",
      filePath,
    ],
    { timeout: 30000, windowsHide: true }
  );
  const parsed = JSON.parse(stdout || "{}");
  const dur = Number.parseFloat(parsed?.format?.duration || "0");
  const streams = Array.isArray(parsed?.streams) ? parsed.streams : [];
  const hasAudio = streams.some((s: { codec_type?: string }) => s.codec_type === "audio");
  const vStream = streams.find((s: { codec_type?: string }) => s.codec_type === "video") || {};
  let fps = 30;
  if (typeof vStream.r_frame_rate === "string" && vStream.r_frame_rate.includes("/")) {
    const [num, den] = vStream.r_frame_rate.split("/").map(Number);
    if (num > 0 && den > 0) fps = Math.round(num / den);
  }
  if (!Number.isFinite(dur) || dur <= 0) {
    throw new Error("Invalid media duration probed");
  }
  return {
    duration: dur,
    hasAudio,
    width: Number(vStream.width) || 1920,
    height: Number(vStream.height) || 1080,
    fps,
  };
}

function parseVttTimestamp(ts: string): number {
  const clean = ts.trim().split(" ")[0];
  const parts = clean.split(":");
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number.parseFloat(parts[2]);
  }
  if (parts.length === 2) {
    return Number(parts[0]) * 60 + Number.parseFloat(parts[1]);
  }
  return 0;
}

export async function parseLocalVttTranscript(refFolder: string): Promise<{
  segments: TranscriptSegment[];
  words: TranscriptWord[];
}> {
  try {
    const files = await readdir(refFolder);
    const vttFile =
      files.find((f) => f.endsWith(".hi.vtt")) ||
      files.find((f) => f.endsWith(".en.vtt")) ||
      files.find((f) => f.endsWith(".vtt"));
    if (!vttFile) return { segments: [], words: [] };

    const raw = await readFile(path.join(refFolder, vttFile), "utf8");
    const blocks = raw.split(/\r?\n\r?\n/);
    const segments: TranscriptSegment[] = [];
    const words: TranscriptWord[] = [];

    for (const block of blocks) {
      const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
      if (timeLineIdx === -1) continue;
      const [startStr, endStr] = lines[timeLineIdx].split("-->");
      const start = parseVttTimestamp(startStr);
      const end = Math.max(start + 0.4, parseVttTimestamp(endStr));
      const text = lines
        .slice(timeLineIdx + 1)
        .join(" ")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
      if (!text) continue;
      if (segments.length > 0 && segments[segments.length - 1].text === text) continue;
      segments.push({ start, end, text });

      const tokens = text.split(/\s+/).filter(Boolean);
      const step = (end - start) / Math.max(1, tokens.length);
      tokens.forEach((tok, idx) => {
        words.push({
          start: Number((start + idx * step).toFixed(2)),
          end: Number((start + (idx + 1) * step).toFixed(2)),
          word: tok,
        });
      });
    }
    return { segments, words };
  } catch {
    return { segments: [], words: [] };
  }
}

export async function transcribeWithWhisperOrVtt(
  filePath: string,
  refFolder: string,
  hasAudio: boolean,
  totalSec: number
): Promise<{ segments: TranscriptSegment[]; words: TranscriptWord[]; source: string }> {
  const vtt = await parseLocalVttTranscript(refFolder);
  if (vtt.segments.length >= 4) {
    return { segments: vtt.segments, words: vtt.words, source: "youtube-vtt" };
  }
  if (!hasAudio) return { segments: [], words: [], source: "none" };
  const groqKey = process.env.GROQ_API_KEY || "";
  if (!groqKey) return { segments: [], words: [], source: "none" };

  const tempAudio = path.join(path.dirname(filePath), "whisper_" + randomUUID().slice(0, 8) + ".mp3");
  try {
    await execFileAsync(
      FFMPEG_BIN,
      ["-y", "-i", filePath, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "32k", "-t", String(Math.min(3600, Math.ceil(totalSec))), tempAudio],
      { timeout: 90000, windowsHide: true }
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
    if (!res.ok) return { segments: [], words: [], source: "none" };
    const data = await res.json();
    const segments: TranscriptSegment[] = (Array.isArray(data?.segments) ? data.segments : []).map((s: any) => ({
      start: Number(s.start || 0),
      end: Number(s.end || 0),
      text: String(s.text || "").trim(),
    }));
    const words: TranscriptWord[] = (Array.isArray(data?.words) ? data.words : []).map((w: any) => ({
      start: Number(w.start || 0),
      end: Number(w.end || 0),
      word: String(w.word || "").trim(),
    }));
    return { segments, words, source: "groq-whisper" };
  } catch {
    return { segments: [], words: [], source: "none" };
  } finally {
    if (existsSync(tempAudio)) await unlink(tempAudio).catch(() => {});
  }
}

export async function detectSilencePauses(filePath: string): Promise<number[]> {
  try {
    const { stderr } = await execFileAsync(
      FFMPEG_BIN,
      ["-hide_banner", "-i", filePath, "-af", "silencedetect=noise=-30dB:d=0.4", "-f", "null", "-"],
      { timeout: 90000, windowsHide: true, maxBuffer: 12 * 1024 * 1024 }
    );
    const pauses = [0];
    const regex = /silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/g;
    let m = regex.exec(stderr);
    while (m !== null) {
      const end = Number.parseFloat(m[1]);
      const dur = Number.parseFloat(m[2]);
      if (Number.isFinite(end) && Number.isFinite(dur)) {
        pauses.push(Number(Math.max(0, end - dur / 2).toFixed(2)));
      }
      m = regex.exec(stderr);
    }
    return pauses;
  } catch {
    return [0];
  }
}

export async function detectAudioEnergyMap(filePath: string, totalSec: number): Promise<Record<number, number>> {
  const map: Record<number, number> = {};
  try {
    const { stdout: pcm } = await execFileAsync(
      FFMPEG_BIN,
      ["-v", "error", "-i", filePath, "-f", "s16le", "-ac", "1", "-ar", "2000", "pipe:1"],
      { timeout: 90000, windowsHide: true, encoding: "buffer", maxBuffer: 64 * 1024 * 1024 }
    );
    if (!Buffer.isBuffer(pcm) || pcm.length < 4000) return map;
    const bytesPerSec = 2000 * 2;
    const maxSec = Math.min(Math.floor(totalSec), Math.floor(pcm.length / bytesPerSec));
    for (let sec = 0; sec < maxSec; sec++) {
      let sumSq = 0;
      const offset = sec * bytesPerSec;
      for (let b = 0; b < bytesPerSec - 1; b += 2) {
        const s = pcm.readInt16LE(offset + b);
        sumSq += s * s;
      }
      map[sec] = Math.sqrt(sumSq / 2000);
    }
  } catch {}
  return map;
}

export function snapToNearestPause(targetSec: number, pauses: number[], maxDelta = 3.0): number {
  let best = targetSec;
  let bestDiff = maxDelta;
  for (const p of pauses) {
    const d = Math.abs(p - targetSec);
    if (d < bestDiff) {
      bestDiff = d;
      best = p;
    }
  }
  return Number(best.toFixed(2));
}

function sampleTranscriptAcrossFullTimeline(segments: TranscriptSegment[], totalSec: number, maxChars = 24000): string {
  if (segments.length === 0) return "";
  const full = segments.map((s) => `[${s.start.toFixed(1)}s-${s.end.toFixed(1)}s] ${s.text}`).join("\n");
  if (full.length <= maxChars) return full;

  const bucketCount = 12;
  const bucketDur = totalSec / bucketCount;
  const perBucketBudget = Math.floor(maxChars / bucketCount);
  const sampled: string[] = [];

  for (let b = 0; b < bucketCount; b++) {
    const bStart = b * bucketDur;
    const bEnd = (b + 1) * bucketDur;
    const inBucket = segments.filter((s) => s.start >= bStart && s.start < bEnd);
    let chunk = `--- CHAPTER WINDOW ${Math.floor(bStart)}s to ${Math.floor(bEnd)}s ---\n`;
    for (const s of inBucket) {
      const line = `[${s.start.toFixed(1)}s-${s.end.toFixed(1)}s] ${s.text}\n`;
      if (chunk.length + line.length > perBucketBudget) break;
      chunk += line;
    }
    sampled.push(chunk);
  }
  return sampled.join("\n");
}

export async function analyzeFullTimelineStories(opts: {
  filePath: string;
  refFolder: string;
  totalSec: number;
  hasAudio: boolean;
  clipCount: number;
  targetDur: number;
  baseTitle: string;
  customHook: string;
  storyGoal: string;
  targetLanguage: string;
}): Promise<{
  clips: ClipCandidate[];
  segments: TranscriptSegment[];
  words: TranscriptWord[];
  aiPowered: boolean;
}> {
  const speech = await transcribeWithWhisperOrVtt(opts.filePath, opts.refFolder, opts.hasAudio, opts.totalSec); const pauses = speech.segments.length >= 4 ? speech.segments.map((s) => s.start) : await detectSilencePauses(opts.filePath); const energyMap = speech.segments.length >= 4 ? {} : await detectAudioEnergyMap(opts.filePath, opts.totalSec);

  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  const groqKey = process.env.GROQ_API_KEY || "";
  const effectiveTargetDur = Math.min(opts.targetDur, Math.max(10, Math.floor(opts.totalSec * 0.85)));

  if ((geminiKey || groqKey) && speech.segments.length > 0) {
    const sampledTranscript = sampleTranscriptAcrossFullTimeline(speech.segments, opts.totalSec, 24000);
    const prompt = [
      "You are an expert Long-Form Video Story Editor (OpusClip / Vizard Pro Engine).",
      `Total Video Duration: ${opts.totalSec.toFixed(1)} seconds (${(opts.totalSec / 60).toFixed(1)} minutes).`,
      `Task: Extract ${opts.clipCount} distinct, NON-OVERLAPPING, complete story chapters spread across the ENTIRE ${opts.totalSec.toFixed(0)}s timeline.`,
      `Each clip MUST be approximately ${effectiveTargetDur} seconds long (minimum 12s, maximum ${Math.min(600, Math.floor(opts.totalSec))}s).`,
      `Language for hookTitle & storySummary: ${opts.targetLanguage || "Hinglish"}.`,
      `Creator Focus / Story Goal: ${opts.storyGoal || "Most dramatic, high-retention, self-contained moments"}.`,
      `Video Title: ${opts.baseTitle}`,
      "CRITICAL RULES:",
      "1. Spread clips across different parts of the video (early, middle, climax) — NEVER repeat the same timestamp range.",
      "2. storySummary MUST describe what actually happens in that specific timestamp's dialogue (no generic filler).",
      "3. Provide realistic hookScore, retentionScore, emotionScore (82-99) and 2 B-roll visual cues.",
      "",
      "Timestamped Transcript Across Full Timeline:",
      sampledTranscript,
      "",
      "Return ONLY valid JSON:",
      '{"clips":[{"startSec":120.0,"endSec":240.0,"chapterLabel":"Chapter 1: Opening Twist","hookTitle":"3-6 WORD VIRAL HOOK","seoTitle":"Engaging Clip Title","storySummary":"Specific summary of dialogues in this segment","hashtags":"#shorts #viral #story","hookScore":94,"retentionScore":91,"emotionScore":95,"brollScenes":[{"atSec":4,"prompt":"Close-up reaction shot"},{"atSec":18,"prompt":"Context cutaway"}]}]}',
    ].join("\n");

    try {
      let rawJson = "";
      if (geminiKey) {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
            }),
          }
        );
        if (resp.ok) {
          const d = await resp.json();
          rawJson = d?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      } else if (groqKey) {
        const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: prompt }],
            temperature: 0.4,
          }),
        });
        if (resp.ok) {
          const d = await resp.json();
          rawJson = d?.choices?.[0]?.message?.content || "";
        }
      }

      if (rawJson) {
        const cleaned = rawJson.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed?.clips) && parsed.clips.length > 0) {
          const clips: ClipCandidate[] = parsed.clips.slice(0, opts.clipCount).map((c: any, idx: number) => {
            const rawS = Math.max(0, Math.min(opts.totalSec - 8, Number(c.startSec) || 0));
            const rawE = Math.min(opts.totalSec, Math.max(rawS + 8, Number(c.endSec) || rawS + effectiveTargetDur));
            const s = snapToNearestPause(rawS, pauses, 2.5);
            const e = Math.min(opts.totalSec, Math.max(s + 8, snapToNearestPause(rawE, pauses, 2.5)));
            const hScore = Math.min(99, Math.max(82, Number(c.hookScore) || 92));
            const rScore = Math.min(99, Math.max(82, Number(c.retentionScore) || 90));
            const eScore = Math.min(99, Math.max(82, Number(c.emotionScore) || 93));
            return {
              startSec: s,
              endSec: e,
              hookTitle: (opts.customHook.trim() || String(c.hookTitle || `KEY MOMENT #${idx + 1}`)).slice(0, 48),
              seoTitle: String(c.seoTitle || `${opts.baseTitle} - Chapter ${idx + 1}`),
              storySummary: String(c.storySummary || "AI extracted complete story arc."),
              hashtags: String(c.hashtags || "#shorts #viral #trending"),
              score: Math.round((hScore + rScore + eScore) / 3),
              hookScore: hScore,
              retentionScore: rScore,
              emotionScore: eScore,
              chapterLabel: String(c.chapterLabel || `Chapter ${idx + 1}`),
              brollScenes: Array.isArray(c.brollScenes) ? c.brollScenes.slice(0, 3) : [],
            };
          });
          clips.sort((a, b) => a.startSec - b.startSec);
          return { clips, segments: speech.segments, words: speech.words, aiPowered: true };
        }
      }
    } catch {}
  }

  // Deterministic Full-Timeline Chapter Partitioning + Peak Audio Energy Selection
  const count = Math.max(1, opts.clipCount);
  const zoneDur = opts.totalSec / count;
  const hookPool = [
    "THE TURNING POINT",
    "SHOCKING REVEAL",
    "DON'T MISS THIS",
    "BIGGEST TWIST",
    "RAW TRUTH",
    "CLIMAX MOMENT",
    "GAME CHANGER",
    "MUST WATCH SCENE",
  ];

  const clips: ClipCandidate[] = [];
  for (let i = 0; i < count; i++) {
    const zoneStart = i * zoneDur;
    const zoneEnd = Math.min(opts.totalSec, (i + 1) * zoneDur);
    const clipLen = Math.min(effectiveTargetDur, Math.max(8, zoneEnd - zoneStart));
    const searchMaxStart = Math.max(zoneStart, zoneEnd - clipLen);

    let bestStart = zoneStart;
    let bestScore = -1;
    const step = Math.max(2, Math.floor((searchMaxStart - zoneStart) / 12) || 2);
    for (let candStart = zoneStart; candStart <= searchMaxStart; candStart += step) {
      let energySum = 0;
      const endCheck = Math.min(opts.totalSec, Math.floor(candStart + clipLen));
      for (let t = Math.floor(candStart); t < endCheck; t++) {
        energySum += energyMap[t] || 100;
      }
      if (energySum > bestScore) {
        bestScore = energySum;
        bestStart = candStart;
      }
    }

    const s = snapToNearestPause(bestStart, pauses, 3.0);
    const e = Math.min(opts.totalSec, Math.max(s + 8, snapToNearestPause(Math.min(opts.totalSec, s + clipLen), pauses, 3.0)));

    const spokenLines = speech.segments
      .filter((seg) => seg.end >= s && seg.start <= e)
      .map((seg) => seg.text)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    const startMin = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    const endMin = `${Math.floor(e / 60)}:${String(Math.floor(e % 60)).padStart(2, "0")}`;

    clips.push({
      startSec: s,
      endSec: e,
      hookTitle: (opts.customHook.trim() || `${hookPool[i % hookPool.length]} (${startMin})`).slice(0, 48),
      seoTitle: `${opts.baseTitle} — Chapter ${i + 1} (${startMin} - ${endMin})`,
      storySummary: spokenLines
        ? spokenLines.slice(0, 220) + (spokenLines.length > 220 ? "..." : "")
        : `Chapter ${i + 1} high-energy highlight from ${startMin} to ${endMin} (${Math.round(e - s)}s full arc).`,
      hashtags: "#shorts #viral #trending #storytelling #highlights",
      score: Math.min(97, 89 + ((i * 2) % 8)),
      hookScore: 92,
      retentionScore: 90,
      emotionScore: 93,
      chapterLabel: `Chapter ${i + 1} (${startMin} - ${endMin})`,
      brollScenes: [
        { atSec: 3, prompt: "Dynamic opening hook zoom-in" },
        { atSec: Math.max(6, Math.round((e - s) / 2)), prompt: "Mid-chapter emphasis cutaway" },
      ],
    });
  }

  return { clips, segments: speech.segments, words: speech.words, aiPowered: false };
}

export function buildKaraokeAss(
  startSec: number,
  endSec: number,
  words: TranscriptWord[],
  segments: TranscriptSegment[],
  framingMode: string
): string {
  const isLandscape = framingMode === "original";
  const playX = isLandscape ? 1920 : 1080;
  const playY = isLandscape ? 1080 : framingMode === "square" ? 1080 : 1920;
  const fontSize = isLandscape ? 54 : 62;
  const marginV = isLandscape ? 95 : framingMode === "square" ? 140 : 285;

  const header = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${playX}`,
    `PlayResY: ${playY}`,
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Karaoke,Arial,${fontSize},&H0000FFFF,&H00FFFFFF,&H00000000,&H95000000,-1,0,0,0,100,100,0,0,1,4,2,2,60,60,${marginV},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const clipWords = words.filter((w) => w.end > startSec && w.start < endSec && w.word);
  if (clipWords.length >= 3) {
    const events: string[] = [];
    for (let i = 0; i < clipWords.length; i += 4) {
      const chunk = clipWords.slice(i, i + 4);
      const lStart = Math.max(0, chunk[0].start - startSec);
      const lEnd = Math.max(lStart + 0.35, chunk[chunk.length - 1].end - startSec);
      const kText = chunk
        .map((w) => {
          const durCs = Math.max(10, Math.round((w.end - w.start) * 100));
          const clean = w.word.replace(/[{}]/g, "").toUpperCase();
          return `{\\k${durCs}}${clean}`;
        })
        .join(" ");
      events.push(`Dialogue: 0,${formatAssTime(lStart)},${formatAssTime(lEnd)},Karaoke,,0,0,0,,${kText}`);
    }
    if (events.length > 0) return header.concat(events).join("\n");
  }

  const clipSegs = segments.filter((s) => s.end > startSec && s.start < endSec && s.text);
  if (clipSegs.length === 0) return "";
  const events = clipSegs.map((s) => {
    const rStart = Math.max(0, s.start - startSec);
    const rEnd = Math.max(rStart + 0.5, s.end - startSec);
    return `Dialogue: 0,${formatAssTime(rStart)},${formatAssTime(rEnd)},Karaoke,,0,0,0,,${s.text.replace(/[{}]/g, "").toUpperCase()}`;
  });
  return header.concat(events).join("\n");
}

export async function renderStudioClip(opts: {
  sourceVideoPath: string;
  outFullPath: string;
  thumbFullPath: string;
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
  words: TranscriptWord[];
  segments: TranscriptSegment[];
}): Promise<void> {
  const rawSegDur = Math.max(4, opts.endSec - opts.startSec);
  await mkdir(path.dirname(opts.outFullPath), { recursive: true });

  let filterChain = "";
  if (opts.framingMode === "square") {
    filterChain = "[0:v]scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080,setsar=1";
  } else if (opts.framingMode === "crop-fill") {
    filterChain = "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1";
  } else if (opts.framingMode === "original") {
    filterChain = "[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:black,setsar=1";
  } else {
    filterChain =
      "[0:v]split=2[bg][fg];[bg]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=8:1,scale=1080:1920,eq=brightness=-0.07[bgb];[fg]scale=1080:-2:force_original_aspect_ratio=decrease[fgscaled];[bgb][fgscaled]overlay=(W-w)/2:(H-h)/2,setsar=1";
  }

  if (opts.colorEnhance) {
    filterChain += ",eq=contrast=1.07:saturation=1.14:brightness=0.015";
  }

  let tempAssPath = "";
  if (opts.burnSubtitles) {
    const assText = buildKaraokeAss(opts.startSec, opts.endSec, opts.words, opts.segments, opts.framingMode);
    if (assText) {
      tempAssPath = path.join(path.dirname(opts.outFullPath), `sub_${randomUUID().slice(0, 8)}.ass`);
      await writeFile(tempAssPath, assText, "utf8");
      const escapedAss = tempAssPath.replace(/\\/g, "/").replace(/:/g, "\\:");
      filterChain += `,ass='${escapedAss}'`;
    }
  }

  if (opts.playbackSpeed > 1.0) {
    filterChain += `,setpts=${(1 / opts.playbackSpeed).toFixed(4)}*PTS`;
  }

  const topText = escapeDrawtext(opts.hookTitle, 44);
  const bottomText = escapeDrawtext(opts.partLabel, 48);

  if (opts.bannerStyle === "yellow-viral") {
    filterChain += `,drawbox=x=36:y=78:w=iw-72:h=94:color=yellow@0.95:t=fill,drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='${topText}':fontcolor=black:fontsize=36:x=(w-text_w)/2:y=108,drawbox=x=0:y=h-164:w=iw:h=62:color=black@0.76:t=fill,drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='${bottomText}':fontcolor=white:fontsize=25:x=(w-text_w)/2:y=h-144`;
  } else if (opts.bannerStyle === "red-breaking") {
    filterChain += `,drawbox=x=36:y=78:w=iw-72:h=94:color=red@0.92:t=fill,drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='${topText}':fontcolor=white:fontsize=36:x=(w-text_w)/2:y=108,drawbox=x=0:y=h-164:w=iw:h=62:color=black@0.78:t=fill,drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='${bottomText}':fontcolor=yellow:fontsize=25:x=(w-text_w)/2:y=h-144`;
  } else if (opts.bannerStyle === "minimal-glass") {
    filterChain += `,drawbox=x=54:y=82:w=iw-108:h=82:color=black@0.55:t=fill,drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='${topText}':fontcolor=white:fontsize=34:x=(w-text_w)/2:y=108`;
  } else if (opts.bannerStyle !== "none") {
    filterChain += `,drawbox=x=0:y=80:w=iw:h=94:color=black@0.78:t=fill,drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='${topText}':fontcolor=white:fontsize=36:x=(w-text_w)/2:y=110,drawbox=x=0:y=h-164:w=iw:h=62:color=black@0.68:t=fill,drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='${bottomText}':fontcolor=yellow:fontsize=25:x=(w-text_w)/2:y=h-144`;
  }

  filterChain += "[vout]";

  const args = [
    "-y",
    "-ss", String(opts.startSec),
    "-t", String(rawSegDur),
    "-i", opts.sourceVideoPath,
    "-filter_complex", filterChain,
    "-map", "[vout]",
  ];

  if (opts.hasAudio) {
    const aFilters = ["dynaudnorm=f=150:g=15"];
    if (opts.playbackSpeed > 1.0) {
      aFilters.unshift(`atempo=${opts.playbackSpeed.toFixed(2)}`);
    }
    args.push("-map", "0:a", "-af", aFilters.join(","));
  }

  args.push(
    "-c:v", "libx264",
    "-preset", "ultrafast", "-threads", "0",
    "-crf", "24",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "160k",
    "-ar", "48000",
    "-movflags", "+faststart",
    opts.outFullPath
  );

  try {
    try { await execFileAsync(FFMPEG_BIN, args, { timeout: 300000, windowsHide: true }); } catch { const noSubFilter = filterChain.replace(/,ass='[^']*'/g, ''); const fallbackArgs = args.map((v, idx) => (idx > 0 && args[idx - 1] === '-filter_complex' ? noSubFilter : v)); await execFileAsync(FFMPEG_BIN, fallbackArgs, { timeout: 300000, windowsHide: true }); }
    await execFileAsync(
      FFMPEG_BIN,
      ["-y", "-ss", "1.5", "-i", opts.outFullPath, "-vframes", "1", "-q:v", "3", opts.thumbFullPath],
      { timeout: 20000, windowsHide: true }
    ).catch(() => {});
  } finally {
    if (tempAssPath && existsSync(tempAssPath)) {
      await unlink(tempAssPath).catch(() => {});
    }
  }
}

export async function sha256OfFile(filePath: string): Promise<string> {
  const buf = await readFile(filePath);
  return createHash("sha256").update(buf).digest("hex");
}