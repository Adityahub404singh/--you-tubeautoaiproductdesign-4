import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFile, unlink, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";

const execFileAsync = promisify(execFile);
const capabilityCache = new Map();
const PYTHON_BIN = "C:\\Users\\alc\\AppData\\Local\\Programs\\Python\\Python313\\python.exe";
const VOICESTUDIO_BASE = process.env.VOICE_STUDIO_URL || "http://127.0.0.1:3900";

async function hasNonEmptyFile(filePath, minBytes = 500) {
  try {
    if (!existsSync(filePath)) return false;
    const info = await stat(filePath);
    if (info.size < minBytes) {
      await unlink(filePath).catch(() => undefined);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function hasLocalFlite(ffmpeg = process.env.FFMPEG_PATH || "ffmpeg") {
  if (!capabilityCache.has(ffmpeg)) {
    capabilityCache.set(
      ffmpeg,
      execFileAsync(ffmpeg, ["-hide_banner", "-filters"], {
        timeout: 10000,
        windowsHide: true,
        maxBuffer: 4 * 1024 * 1024,
      })
        .then(({ stdout, stderr }) => /\bflite\b/.test(`${stdout}\n${stderr}`))
        .catch(() => false)
    );
  }
  return capabilityCache.get(ffmpeg);
}

export async function renderVoiceStudioLocal({ text, outputPath, voiceId = "demo0001" }) {
  const cleanId = String(voiceId || "demo0001").replace(/^vs-/, "");
  const endpoints = [
    `${VOICESTUDIO_BASE}/api/tts`,
    `${VOICESTUDIO_BASE}/api/generate`,
    `${VOICESTUDIO_BASE}/api/voice/synthesize`,
    `${VOICESTUDIO_BASE}/tts`,
  ];

  for (const url of endpoints) {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: String(text || ""),
          voice_id: cleanId,
          profile_id: cleanId,
          voice: cleanId,
        }),
        signal: controller.signal,
      });
      if (!res.ok) continue;

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const j = await res.json().catch(() => null);
        const audioUrl = j?.audio_url || j?.url || j?.output_path;
        if (typeof audioUrl === "string" && audioUrl.startsWith("http")) {
          const aRes = await fetch(audioUrl);
          if (aRes.ok) {
            const buf = Buffer.from(await aRes.arrayBuffer());
            if (buf.length > 500) {
              await writeFile(outputPath, buf);
              return { provider: "voicestudio-3900", voice: cleanId };
            }
          }
        }
      } else {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 500) {
          await writeFile(outputPath, buf);
          return { provider: "voicestudio-3900", voice: cleanId };
        }
      }
    } catch {
      // Try next local endpoint
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}

export async function renderLocalFlite({
  text,
  outputPath,
  language,
  voice,
  ffmpeg = process.env.FFMPEG_PATH || "ffmpeg",
  timeoutMs = 45000,
}) {
  const vsResult = await renderVoiceStudioLocal({ text, outputPath, voiceId: voice || "demo0001" });
  if (vsResult && (await hasNonEmptyFile(outputPath))) return vsResult;

  const pyCmd = existsSync(PYTHON_BIN) ? PYTHON_BIN : "python";
  const langLower = String(language || "").toLowerCase();
  const isHindi = langLower === "hi" || langLower === "hindi" || langLower.startsWith("hi-");
  const edgeVoice = isHindi ? "hi-IN-MadhurNeural" : "en-US-AndrewMultilingualNeural";

  try {
    await execFileAsync(
      pyCmd,
      ["-m", "edge_tts", "--voice", edgeVoice, "--text", String(text || ""), "--write-media", outputPath],
      { timeout: Math.min(timeoutMs, 25000), windowsHide: true }
    );
    if (await hasNonEmptyFile(outputPath)) {
      return { provider: "edge-tts", voice: edgeVoice, language: isHindi ? "hi" : "en" };
    }
  } catch {
    await unlink(outputPath).catch(() => undefined);
  }

  const isEnglish = langLower === "en" || langLower === "english" || langLower.startsWith("en-");
  const isHinglish = langLower === "hinglish";
  if (!isEnglish && !isHinglish) return null;
  if (!(await hasLocalFlite(ffmpeg))) return null;

  const textPath = path.join(os.tmpdir(), `studio-zenith-flite-${randomUUID()}.txt`);
  try {
    await writeFile(textPath, String(text || ""), "utf8");
    const filterPath = path.resolve(textPath).replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
    await execFileAsync(
      ffmpeg,
      [
        "-hide_banner",
        "-y",
        "-f",
        "lavfi",
        "-i",
        `flite=textfile='${filterPath}':voice=kal`,
        "-c:a",
        "libmp3lame",
        "-b:a",
        "96k",
        outputPath,
      ],
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 2 * 1024 * 1024 }
    );
    if (await hasNonEmptyFile(outputPath)) {
      return {
        provider: "ffmpeg-flite-local",
        voice: "kal",
        language: isHinglish ? "hinglish-roman-script" : "en",
      };
    }
    return null;
  } catch {
    await unlink(outputPath).catch(() => undefined);
    return null;
  } finally {
    await unlink(textPath).catch(() => undefined);
  }
}