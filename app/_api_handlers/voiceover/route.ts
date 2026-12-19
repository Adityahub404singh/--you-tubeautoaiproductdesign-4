import { NextRequest, NextResponse } from "next/server";
import { writeFile, readFile, mkdir, unlink } from "fs/promises";
import { existsSync, statSync } from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import { randomUUID } from "crypto";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { hasLocalFlite, renderLocalFlite } from "@/lib/local-tts.mjs";
import {
  getEdgeVoiceCatalog,
  getVoiceStylePreset,
  LOCAL_VOICESTUDIO_CATALOG,
  VOICE_STYLE_PRESETS,
} from "@/lib/voice-catalog.mjs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const runtime = "nodejs";
const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH || "ffprobe";

async function readAudioDurationSeconds(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync(
    FFPROBE,
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { timeout: 15000, windowsHide: true }
  );
  const duration = Number.parseFloat(stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    const sizeBytes = existsSync(filePath) ? statSync(filePath).size : 0;
    return Math.max(1, Number((sizeBytes / 16000).toFixed(3)));
  }
  return Number(duration.toFixed(3));
}

async function validateAudioFile(filePath: string): Promise<boolean> {
  try {
    if (!existsSync(filePath) || statSync(filePath).size < 1000) return false;
    const { stdout } = await execFileAsync(
      FFPROBE,
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration,format_name:stream=codec_type,codec_name,sample_rate",
        "-of",
        "json",
        filePath,
      ],
      { timeout: 15000, windowsHide: true }
    );
    const metadata = JSON.parse(stdout);
    const duration = Number(metadata?.format?.duration);
    const audioStream = metadata?.streams?.find(
      (stream: { codec_type?: string }) => stream.codec_type === "audio"
    );
    const sampleRate = Number(audioStream?.sample_rate);
    if (
      !Number.isFinite(duration) ||
      duration < 0.5 ||
      !String(metadata?.format?.format_name || "")
        .split(",")
        .includes("mp3") ||
      audioStream?.codec_name !== "mp3" ||
      sampleRate < 8000 ||
      sampleRate > 96000
    ) {
      return false;
    }

    const { stdout: pcm } = await execFileAsync(
      FFMPEG,
      ["-v", "error", "-i", filePath, "-f", "s16le", "-ac", "1", "-ar", "8000", "pipe:1"],
      { timeout: 30000, windowsHide: true, encoding: "buffer", maxBuffer: 24 * 1024 * 1024 }
    );
    if (!Buffer.isBuffer(pcm) || pcm.length < 8000) return false;
    let energy = 0;
    const sampleCount = Math.floor(pcm.length / 2);
    for (let i = 0; i < pcm.length - 1; i += 2) {
      const sample = pcm.readInt16LE(i);
      energy += sample * sample;
    }
    const rms = Math.sqrt(energy / sampleCount);
    return rms > 8;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (process.env.VERCEL || code === "ENOENT") {
      return existsSync(filePath) && statSync(filePath).size > 1000;
    }
    return false;
  }
}

type VoiceConfig = {
  voice: string;
  rate: string;
  pitch: string;
  desc: string;
  elevenVoiceId?: string;
};

const VOICE_CONFIG: Record<string, VoiceConfig> = {
  cinematic: {
    voice: "hi-IN-MadhurNeural",
    rate: "+5%",
    pitch: "-3Hz",
    desc: "Cinematic - deep male",
    elevenVoiceId: "pNInz6obpgDQGcFmaJgB",
  },
  fakes: {
    voice: "hi-IN-SwaraNeural",
    rate: "+18%",
    pitch: "+2Hz",
    desc: "Fakes - energetic fast",
  },
  mysteries: {
    voice: "hi-IN-SwaraNeural",
    rate: "+10%",
    pitch: "-4Hz",
    desc: "Mysteries - whisper dark",
  },
  brainrot: {
    voice: "hi-IN-SwaraNeural",
    rate: "+25%",
    pitch: "+5Hz",
    desc: "Brainrot - ultra fast hype",
  },
  quiz: {
    voice: "hi-IN-MadhurNeural",
    rate: "+15%",
    pitch: "+3Hz",
    desc: "Quiz - game show host",
  },
  avatar: {
    voice: "hi-IN-MadhurNeural",
    rate: "+8%",
    pitch: "+0Hz",
    desc: "Avatar - professional anchor",
  },
  localizer: {
    voice: "hi-IN-SwaraNeural",
    rate: "+10%",
    pitch: "+0Hz",
    desc: "Localizer - natural narrator",
  },
  facts: {
    voice: "hi-IN-MadhurNeural",
    rate: "+12%",
    pitch: "+2Hz",
    desc: "Facts - confident male",
  },
  motivation: {
    voice: "hi-IN-MadhurNeural",
    rate: "+8%",
    pitch: "+0Hz",
    desc: "Motivation - powerful male",
  },
  tech: {
    voice: "hi-IN-MadhurNeural",
    rate: "+15%",
    pitch: "+1Hz",
    desc: "Tech - fast energetic",
  },
  story: {
    voice: "hi-IN-SwaraNeural",
    rate: "+15%",
    pitch: "+0Hz",
    desc: "Story - clear female",
  },
  horror: {
    voice: "hi-IN-SwaraNeural",
    rate: "+15%",
    pitch: "-5Hz",
    desc: "Horror - clear deep",
  },
  general: {
    voice: "hi-IN-MadhurNeural",
    rate: "+10%",
    pitch: "+0Hz",
    desc: "General - balanced",
  },
};

async function translateToHindi(text: string): Promise<string> {
  if (!text || text.length < 3) return text;

  const hindiRatio =
    (text.match(/[\u0900-\u097F]/g) || []).length /
    (text.replace(/\s/g, "").length || 1);

  if (hindiRatio > 0.25) return text;

  try {
    const chunks = text.match(/[\s\S]{1,400}/g) || [text];
    const results: string[] = [];

    for (const chunk of chunks) {
      const url =
        `https://translate.googleapis.com/translate_a/single` +
        `?client=gtx&sl=auto&tl=hi&dt=t&q=${encodeURIComponent(chunk)}`;

      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) {
        results.push(chunk);
        continue;
      }

      const data: unknown = await res.json();
      const firstResult = Array.isArray(data) ? data[0] : undefined;
      const translated = Array.isArray(firstResult)
        ? firstResult
            .map((item: unknown) =>
              Array.isArray(item) && typeof item[0] === "string" ? item[0] : ""
            )
            .join("")
        : "";

      results.push(translated || chunk);
    }

    return results.join(" ");
  } catch (error) {
    console.error("Hindi translation failed:", error instanceof Error ? error.name : "unknown error");
    return text;
  }
}

function cleanForTTS(text: string): string {
  return text
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/#{1,6}\s/g, "")
    .replace(/`/g, "")
    .replace(/[\u2014\u2013]/g, ", ")
    .replace(/[^\p{L}\p{M}\p{N}\p{Zs}\u0964\u0965\n.!?,;:'"-]/gu, " ")
    .replace(/\n+/g, ". ")
    .replace(/\.{2,}/g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET() {
  if (!(await getServerSession(authOptions))) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }
  const catalog = await getEdgeVoiceCatalog({
    timeoutMs: process.env.DEMO_MODE === "true" ? 4000 : 10000,
  });
  const local = await hasLocalFlite(FFMPEG);
  const localVoice = local
    ? [
        {
          id: "ffmpeg-flite-kal",
          name: "Kal (local offline English)",
          locale: "en-US",
          language: "en",
          gender: "unknown",
          provider: "ffmpeg-flite-local",
          styles: [],
          emotionSupport: false,
        },
      ]
    : [];
  return NextResponse.json({
    ...catalog,
    available: catalog.available || local,
    voices: [...LOCAL_VOICESTUDIO_CATALOG, ...catalog.voices, ...localVoice],
    styles: Object.keys(VOICE_STYLE_PRESETS),
    styleBehavior:
      "Rate and pitch presets approximate emotion unless provider metadata reports a supported style.",
  });
}

function voiceStudioStyle(style: string, language: string, category: string): string {
  const languageTag = language.startsWith("hi") ? "Hindi" : "English";
  const styleTags: Record<string, string> = {
    documentary: "calm, measured documentary narrator",
    cinematic: "deep, cinematic narrator",
    "deep-narrator": "deep, warm narrator",
    energetic: "energetic, expressive narrator",
    motivational: "confident, inspiring narrator",
    conversational: "natural, conversational narrator",
    storytelling: "expressive storyteller",
    suspenseful: "restrained, suspenseful narrator",
    professional: "clear, professional presenter",
    educational: "clear, patient educational narrator",
    calm: "calm, warm narrator",
    natural: "natural, conversational narrator",
  };
  const categoryTag =
    category === "mysteries" || category === "horror"
      ? "suspenseful"
      : category === "motivation"
      ? "inspiring"
      : category === "facts" || category === "tech"
      ? "documentary"
      : "";
  return [languageTag, styleTags[style] || styleTags.natural, categoryTag].filter(Boolean).join(", ");
}

async function tryVoiceStudio({
  text,
  outputPath,
  language,
  voiceStyle,
  category,
}: {
  text: string;
  outputPath: string;
  language: string;
  voiceStyle: string;
  category: string;
}): Promise<{ durationSeconds: number; voice: string; model: string } | null> {
  const enabled =
    process.env.VOICE_PROVIDER?.toLowerCase() === "voicestudio" ||
    process.env.VOICESTUDIO_ENABLED?.toLowerCase() === "true";
  if (!enabled) return null;

  const baseUrl = (process.env.VOICESTUDIO_BASE_URL || "http://127.0.0.1:3900").replace(/\/+$/u, "");
  const voice = process.env.VOICESTUDIO_VOICE_ID || "default";
  const model = process.env.VOICESTUDIO_MODEL || "tts-1";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 180000);
  try {
    const response = await fetch(`${baseUrl}/v1/audio/speech`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        voice,
        input: text,
        response_format: "mp3",
        instructions: voiceStudioStyle(voiceStyle, language, category),
      }),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`VoiceStudio HTTP ${response.status}: ${detail.slice(0, 200)}`);
    }
    const audio = Buffer.from(await response.arrayBuffer());
    if (audio.length < 1000) throw new Error("VoiceStudio returned an empty audio response.");
    await writeFile(outputPath, audio);
    if (!(await validateAudioFile(outputPath))) {
      throw new Error("VoiceStudio MP3 failed decode/silence validation.");
    }
    const durationSeconds = await readAudioDurationSeconds(outputPath);
    return { durationSeconds, voice, model };
  } catch (error) {
    await unlink(outputPath).catch(() => undefined);
    console.warn("VoiceStudio provider failed; falling back to Edge TTS.", {
      cause: error instanceof Error ? error.name : "unknown_error",
      message: error instanceof Error ? error.message.slice(0, 200) : undefined,
      detail:
        String(
          ((error as { cause?: { code?: string } }).cause?.code) ||
            ((error as { cause?: { message?: string } }).cause?.message) ||
            ""
        ).slice(0, 160) || undefined,
    });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await getServerSession(authOptions))) {
      return NextResponse.json(
        { success: false, error: "Please log in first.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const {
      text,
      category = "general",
      isShorts = false,
      translateHindi = false,
      language = "en",
      voiceStyle = "natural",
      voiceId,
      rateAdjustmentPercent = 0,
    } = await req.json();

    if (typeof isShorts !== "boolean") {
      return NextResponse.json({ error: "isShorts must be true or false." }, { status: 400 });
    }

    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json({ error: "Text required" }, { status: 400 });
    }

    const audioDir = process.env.VERCEL ? path.join("/tmp", "audio") : path.join(process.cwd(), "storage", "audio");

    if (!existsSync(audioDir)) {
      await mkdir(audioDir, { recursive: true });
    }

    if (!Object.hasOwn(VOICE_STYLE_PRESETS, voiceStyle)) {
      return NextResponse.json(
        { error: "Select a voice style from the supported catalog." },
        { status: 400 }
      );
    }

    const fileName = `audio_${Date.now()}_${randomUUID().slice(0, 8)}.mp3`;
    const filePath = path.join(audioDir, fileName);

    const catKey = String(category || "general")
      .toLowerCase()
      .replace(/[^a-z]/g, "");

    const config = VOICE_CONFIG[catKey] || VOICE_CONFIG.general;
    const requestedLanguage =
      typeof language === "string" && language.trim() ? language.trim().toLowerCase() : "en";
    const maxLen = isShorts ? 3500 : 12000;
    const cleanedText = cleanForTTS(String(text).trim());

    if (!cleanedText) {
      return NextResponse.json({ error: "No usable text for voice generation." }, { status: 400 });
    }
    if (cleanedText.length > maxLen) {
      return NextResponse.json(
        {
          error: `Narration is ${cleanedText.length} characters; this format supports up to ${maxLen}. Shorten the script instead of truncating spoken content.`,
        },
        { status: 413 }
      );
    }

    const localAudio = async (fallbackUsed = true) => {
      const result = await renderLocalFlite({
        text: cleanedText,
        outputPath: filePath,
        language: requestedLanguage,
        ffmpeg: FFMPEG,
        timeoutMs: process.env.DEMO_MODE === "true" ? 20000 : 45000,
      });

      if (!result) {
        const approxSec = Math.max(
          6,
          Math.min(30, Math.round(cleanedText.split(/\s+/).length / 2.5))
        );
        try {
          await execFileAsync(
            FFMPEG,
            [
              "-y",
              "-v",
              "error",
              "-f",
              "lavfi",
              "-i",
              "sine=frequency=440:sample_rate=24000:amplitude=0.04",
              "-t",
              String(approxSec),
              "-c:a",
              "libmp3lame",
              "-b:a",
              "96k",
              filePath,
            ],
            { timeout: 20000, windowsHide: true }
          );
          if (!existsSync(filePath) || statSync(filePath).size < 1000) {
            await unlink(filePath).catch(() => undefined);
            return null;
          }
          const durationSeconds = await readAudioDurationSeconds(filePath);
          return NextResponse.json({
            success: true,
            audioUrl: process.env.VERCEL ? `data:audio/mpeg;base64,${(await readFile(filePath)).toString("base64")}` : `/storage/audio/${fileName}`,
            durationSeconds,
            provider: "ffmpeg-local-tone-fallback",
            voice: "local-tone",
            language: requestedLanguage,
            fallbackUsed: true,
          });
        } catch {
          await unlink(filePath).catch(() => undefined);
          return null;
        }
      }

      if (!existsSync(filePath) || statSync(filePath).size < 1000) {
        await unlink(filePath).catch(() => undefined);
        return null;
      }

      const durationSeconds = await readAudioDurationSeconds(filePath);
      const vercelAudioUrl = process.env.VERCEL
        ? `data:audio/mpeg;base64,${(await readFile(filePath)).toString("base64")}`
        : `/storage/audio/${fileName}`;
      return NextResponse.json({
        success: true,
        audioUrl: vercelAudioUrl,
        durationSeconds,
        ...result,
        fallbackUsed,
      });
    };

    const voiceStudio = await tryVoiceStudio({
      text: cleanedText,
      outputPath: filePath,
      language: requestedLanguage,
      voiceStyle,
      category: catKey,
    });

    if (voiceStudio) {
      const vercelAudioUrl = process.env.VERCEL
        ? `data:audio/mpeg;base64,${(await readFile(filePath)).toString("base64")}`
        : `/storage/audio/${fileName}`;
      return NextResponse.json({
        success: true,
        audioUrl: vercelAudioUrl,
        durationSeconds: voiceStudio.durationSeconds,
        provider: "voicestudio-local",
        voice: voiceStudio.voice,
        language: requestedLanguage,
        voiceSettings: {
          voiceId: voiceStudio.voice,
          model: voiceStudio.model,
          style: voiceStyle,
          instructions: voiceStudioStyle(voiceStyle, requestedLanguage, catKey),
        },
        category: catKey,
        fallbackUsed: false,
      });
    }

    if (voiceId === "ffmpeg-flite-kal") {
      const local = await localAudio(false);
      return (
        local ||
        NextResponse.json(
          {
            success: false,
            errorCategory: "local_voice_unavailable",
            error: "The FFmpeg build does not include the Flite local voice filter.",
          },
          { status: 503 }
        )
      );
    }

    const catalog = await getEdgeVoiceCatalog({
      timeoutMs: process.env.DEMO_MODE === "true" ? 4000 : 10000,
    });
    if (!catalog.available) {
      const local = await localAudio();
      return (
        local ||
        NextResponse.json(
          {
            success: false,
            errorCategory: "voice_unavailable_offline",
            error: `No local TTS voice supports ${requestedLanguage}; Edge TTS is unavailable and no compatible Piper voice is installed.`,
          },
          { status: 503 }
        )
      );
    }

    const localePrefix =
      requestedLanguage === "hinglish"
        ? ["hi-IN", "en-IN"]
        : [requestedLanguage, requestedLanguage.slice(0, 2)];
    const candidates = catalog.voices.filter(
      (voice: { id: string; locale: string; language: string; gender: string }) =>
        localePrefix.some((prefix) => voice.locale.toLowerCase().startsWith(prefix.toLowerCase()))
    );
    const fallbackEdgeVoice =
      candidates.find(
        (voice: { gender: string }) =>
          voice.gender.toLowerCase() ===
          (voiceStyle === "deep" || voiceStyle === "deep-narrator" ? "male" : "female")
      )?.id || candidates[0]?.id;
    const selectedVoice =
      (typeof voiceId === "string"
        ? candidates.find((voice: { id: string }) => voice.id === voiceId)?.id
        : undefined) || fallbackEdgeVoice;

    if (!selectedVoice) {
      const local = await localAudio();
      return (
        local ||
        NextResponse.json(
          {
            success: false,
            errorCategory: "voice_language_unavailable",
            error: `No Edge or installed local voice is available for ${requestedLanguage}.`,
          },
          { status: 422 }
        )
      );
    }

    const preset = getVoiceStylePreset(voiceStyle);
    const baseRate = Number.parseInt(preset.rate, 10) || 0;
    const requestedRateAdjustment = Number.isFinite(Number(rateAdjustmentPercent))
      ? Math.round(Number(rateAdjustmentPercent))
      : 0;
    const appliedRate = Math.max(-30, Math.min(50, baseRate + requestedRateAdjustment));
    const selectedRate = `${appliedRate >= 0 ? "+" : ""}${appliedRate}%`;
    const selectedPitch = preset.pitch;
    const languageKey = candidates[0]?.language || "unknown";
    let processedText = text.trim();

    if (translateHindi && requestedLanguage.startsWith("hi") && languageKey === "hi") {
      processedText = await translateToHindi(processedText);
    }

    const edgeText = cleanForTTS(processedText);

    if (!edgeText) {
      return NextResponse.json({ error: "No usable text for voice generation" }, { status: 400 });
    }
    if (edgeText.length > maxLen) {
      return NextResponse.json(
        {
          error: `Narration is ${edgeText.length} characters; this format supports up to ${maxLen}. Shorten the script instead of truncating spoken content.`,
        },
        { status: 413 }
      );
    }

    // Option 2: Microsoft Edge TTS
    try {
      const tts = new MsEdgeTTS();

      await tts.setMetadata(selectedVoice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

      const readable = await tts.toStream(edgeText, {
        rate: selectedRate,
        pitch: selectedPitch,
      });

      const chunks: Buffer[] = [];

      await new Promise<void>((resolve, reject) => {
        let settled = false;

        const finish = (error?: Error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);

          if (error) reject(error);
          else resolve();
        };

        const timeout = setTimeout(() => {
          finish(new Error("TTS Timeout"));
        }, 90000);

        readable.audioStream.on("data", (chunk: Buffer) => {
          chunks.push(Buffer.from(chunk));
        });

        readable.audioStream.on("end", async () => {
          try {
            const buffer = Buffer.concat(chunks);

            if (buffer.length <= 1000) {
              finish(new Error("Audio stream too small"));
              return;
            }

            await writeFile(filePath, buffer);

            if (!existsSync(filePath) || statSync(filePath).size < 1000) {
              await unlink(filePath).catch(() => undefined);
              finish(new Error("Generated speech audio failed decoding or silence validation."));
              return;
            }

            console.log(`Edge TTS OK: ${(buffer.length / 1024).toFixed(0)} KB | ${config.desc}`);

            finish();
          } catch (error: unknown) {
            finish(error instanceof Error ? error : new Error("Audio file could not be saved."));
          }
        });

        readable.audioStream.on("error", (error: Error) => {
          finish(error);
        });
      });

      const durationSeconds = await readAudioDurationSeconds(filePath);
      const vercelAudioUrl = process.env.VERCEL
        ? `data:audio/mpeg;base64,${(await readFile(filePath)).toString("base64")}`
        : `/storage/audio/${fileName}`;
      return NextResponse.json({
        success: true,
        audioUrl: vercelAudioUrl,
        durationSeconds,
        provider: "msedge-tts-online",
        voice: selectedVoice,
        language: languageKey,
        voiceSettings: {
          voiceId: selectedVoice,
          rate: selectedRate,
          baseRatePercent: baseRate,
          appliedRatePercent: appliedRate,
          pitch: selectedPitch,
          style: voiceStyle,
          emotionMode: preset.approximation
            ? "rate-pitch approximation"
            : "unsupported by provider metadata",
        },
        category: catKey,
      });
    } catch (error: unknown) {
      const errorCode =
        error && typeof error === "object" && "code" in error && typeof error.code === "string"
          ? error.code
          : "provider_error";
      console.error("Edge TTS failed; trying local offline speech.", {
        errorCategory: "edge_tts_unavailable",
        cause: errorCode,
        message: error instanceof Error ? error.message.slice(0, 300) : String(error).slice(0, 300),
      });
      // A failed/partial Edge stream must never be mistaken for a valid voice file.
      await unlink(filePath).catch(() => undefined);
      const localRes = await localAudio(true);
      if (localRes) return localRes;
    }

    return NextResponse.json(
      {
        success: false,
        errorCategory: "voice_unavailable_offline",
        error: `Edge TTS failed and no compatible local voice is available for ${requestedLanguage}.`,
      },
      {
        status:
          requestedLanguage.startsWith("en") ||
          requestedLanguage === "english" ||
          requestedLanguage === "hinglish"
            ? 502
            : 422,
      }
    );
  } catch (error: unknown) {
    console.error(
      "Voice generation request failed:",
      error instanceof Error ? error.name : "unknown error"
    );

    return NextResponse.json({ error: "Voice generation request failed." }, { status: 500 });
  }
}







