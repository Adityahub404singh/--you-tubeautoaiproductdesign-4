process.env.WS_NO_BUFFER_UTIL = "1";
process.env.WS_NO_UTF_8_VALIDATE = "1";
import { NextRequest, NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const runtime = "nodejs";
const VS_BASE = process.env.VOICE_STUDIO_URL || "http://127.0.0.1:3900";

function isHindiText(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function resolveEdgeVoice(requested: string, hindi: boolean): string {
  const v = requested.trim();
  const low = v.toLowerCase();

  if (v.includes("Neural") && !v.startsWith("vs-")) {
    return v;
  }

  if (low.includes("aarav") || low.includes("madhur")) return "hi-IN-MadhurNeural";
  if (low.includes("ananya") || low.includes("swara")) return "hi-IN-SwaraNeural";
  if (low.includes("kabir") || low.includes("prabhat")) return "en-IN-PrabhatNeural";
  if (low.includes("ryan") || low.includes("christopher")) return "en-US-ChristopherNeural";
  if (low.includes("neerja")) return "en-IN-NeerjaNeural";
  if (low.includes("ava")) return "en-US-AvaMultilingualNeural";
  if (low.includes("andrew")) return "en-US-BrianMultilingualNeural";
  if (low.includes("brian")) return "en-US-BrianMultilingualNeural";
  if (low.includes("emma")) return "en-US-EmmaMultilingualNeural";
  if (low.includes("guy")) return "en-US-GuyNeural";
  if (low.includes("jenny")) return "en-US-JennyNeural";
  if (low.includes("aria")) return "en-US-AriaNeural";

  if (low.includes("female") || low.includes("woman") || low.includes("girl")) {
    return hindi ? "hi-IN-SwaraNeural" : "en-US-AvaMultilingualNeural";
  }

  return hindi ? "hi-IN-MadhurNeural" : "en-US-ChristopherNeural";
}

function getFallbackVoices(primary: string, hindi: boolean): string[] {
  const isFemale = /Swara|Ava|Neerja|Emma|Jenny|Aria/i.test(primary);
  const candidates = isFemale
    ? ["hi-IN-SwaraNeural", "en-US-AvaMultilingualNeural", "en-IN-NeerjaNeural"]
    : hindi
      ? ["hi-IN-MadhurNeural", "en-US-ChristopherNeural", "en-IN-PrabhatNeural"]
      : ["en-US-ChristopherNeural", "en-IN-PrabhatNeural", "hi-IN-MadhurNeural"];
  return [primary, ...candidates.filter((v) => v !== primary)];
}

async function synthesizeEdgeOnce(
  text: string,
  voice: string,
  ratePercent: number,
  pitchHz: number
): Promise<Uint8Array> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

  const clampedRate = Math.max(-25, Math.min(25, Math.round(ratePercent)));
  // Fix: ignore absolute Hz values (145-175) sent from UI; only allow relative offsets -20..+20Hz
  const clampedPitch = Math.abs(pitchHz) > 25 ? 0 : Math.max(-20, Math.min(20, Math.round(pitchHz)));
  const rateStr = `${clampedRate >= 0 ? "+" : ""}${clampedRate}%`;
  const pitchStr = `${clampedPitch >= 0 ? "+" : ""}${clampedPitch}Hz`;

  const { audioStream } = tts.toStream(text, { rate: rateStr, pitch: pitchStr });
  const chunks: Buffer[] = [];

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("TTS synthesis timeout")), 15000);
      audioStream.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      audioStream.on("end", () => {
        clearTimeout(timer);
        resolve();
      });
      audioStream.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }

  const audio = Buffer.concat(chunks);
  if (audio.length < 512) {
    throw new Error("Synthesized audio too short or empty");
  }
  return new Uint8Array(audio);
}

async function synthesizeEdgeWithRetry(
  text: string,
  primaryVoice: string,
  ratePercent: number,
  pitchHz: number,
  hindi: boolean
): Promise<{ audio: Uint8Array; usedVoice: string }> {
  const voices = getFallbackVoices(primaryVoice, hindi);
  let lastError: unknown = null;

  for (const voice of voices) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const audio = await synthesizeEdgeOnce(text, voice, ratePercent, pitchHz);
        return { audio, usedVoice: voice };
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, 250 * attempt));
      }
    }
  }

  throw lastError || new Error("All Edge TTS voices failed");
}

export async function GET() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${VS_BASE}/profiles`, { cache: "no-store", signal: controller.signal });
    clearTimeout(timer);
    const data = await res.json().catch(() => null);
    const list = Array.isArray(data?.value) ? data.value : Array.isArray(data) ? data : [];
    return NextResponse.json({
      ok: true,
      voiceStudioConnected: res.ok,
      endpoint: VS_BASE,
      clonedVoices: list.map((p: Record<string, unknown>) => ({
        id: `vs-${String(p.id || "demo0001")}`,
        rawId: String(p.id || "demo0001"),
        name: `${String(p.name || "VoiceStudio Voice")} (Local :3900)`,
        language: String(p.language || "English"),
      })),
    });
  } catch {
    return NextResponse.json({ ok: true, voiceStudioConnected: false, endpoint: VS_BASE, clonedVoices: [] });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const requestedVoice = String(body.voiceId || body.voice || "").trim();
    const text = String(body.text || "Namaste! Aapki realistic AI voice ab bilkul ready hai.").slice(0, 1000);
    const speedNum = Math.max(-4, Math.min(5, Number(body.rate ?? 0)));
    const ratePercent = speedNum * 5;
    const pitchHz = Number(body.pitchHz ?? 0) || 0;
    const hindi = isHindiText(text) || String(body.language || "").toLowerCase().startsWith("hi");

    if (requestedVoice.startsWith("vs-") && !hindi) {
      try {
        const rawVoice = requestedVoice.replace(/^vs-/, "") || "demo0001";
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30000);
        const res = await fetch(`${VS_BASE}/v1/audio/speech`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: text, voice: rawVoice, response_format: "mp3", speed: 1.0 }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (res.ok) {
          const audioBytes = new Uint8Array(await res.arrayBuffer());
          return new NextResponse(audioBytes as unknown as BodyInit, {
            status: 200,
            headers: {
              "Content-Type": "audio/mpeg",
              "Cache-Control": "no-store",
              "X-Voice-Engine": `voicestudio:${rawVoice}`,
            },
          });
        }
      } catch {
        // fall through to Edge TTS
      }
    }

    const edgeVoice = resolveEdgeVoice(requestedVoice, hindi);
    console.log("[voice-preview] synthesizing:", {
      requestedVoice,
      edgeVoice,
      hindi,
      ratePercent,
      pitchHz: Math.abs(pitchHz) > 25 ? 0 : pitchHz,
    });

    const { audio, usedVoice } = await synthesizeEdgeWithRetry(text, edgeVoice, ratePercent, pitchHz, hindi);

    return new NextResponse(audio as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
        "X-Voice-Engine": `edge:${usedVoice}`,
      },
    });
  } catch (err: unknown) {
    console.error("[voice-preview] error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Voice synthesis failed" },
      { status: 500 }
    );
  }
}
