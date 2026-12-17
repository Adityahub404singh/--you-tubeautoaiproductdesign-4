import { NextRequest, NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const runtime = "nodejs";
const VS_BASE = process.env.VOICE_STUDIO_URL || "http://127.0.0.1:3900";

function isHindiText(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

async function synthesizeEdge(text: string, voice: string, ratePercent: number): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const clamped = Math.max(-30, Math.min(30, Math.round(ratePercent)));
  const rateStr = `${clamped >= 0 ? "+" : ""}${clamped}%`;
  const { audioStream } = tts.toStream(text, { rate: rateStr });
  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    audioStream.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    audioStream.on("end", () => resolve());
    audioStream.on("error", reject);
  });
  tts.close();
  return Buffer.concat(chunks);
}

export async function GET() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${VS_BASE}/profiles`, {
      cache: "no-store",
      signal: controller.signal,
    });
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
    return NextResponse.json({
      ok: true,
      voiceStudioConnected: false,
      endpoint: VS_BASE,
      clonedVoices: [],
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const requestedVoice = String(body.voiceId || "").trim();
    const text = String(body.text || "Namaste! Aapki realistic AI voice ab bilkul ready hai.").slice(0, 1000);
    const speedNum = Math.max(-4, Math.min(5, Number(body.rate ?? 0)));
    const ratePercent = speedNum * 6;
    const hindi = isHindiText(text) || String(body.language || "").toLowerCase().startsWith("hi");

    // Only use local VoiceStudio when a vs-* clone is explicitly chosen for non-Hindi text
    if (requestedVoice.startsWith("vs-") && !hindi) {
      try {
        const rawVoice = requestedVoice.replace(/^vs-/, "") || "demo0001";
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30000);
        const res = await fetch(`${VS_BASE}/v1/audio/speech`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: text,
            voice: rawVoice,
            response_format: "mp3",
            speed: 1.0,
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (res.ok) {
          const audioBuf = Buffer.from(await res.arrayBuffer());
          return new NextResponse(audioBuf, {
            status: 200,
            headers: {
              "Content-Type": "audio/mpeg",
              "Cache-Control": "no-store",
            },
          });
        }
      } catch (e) {
        console.warn("[voice-preview] VoiceStudio fallback to MsEdgeTTS:", e);
      }
    }

    // Realistic Neural voice via MsEdgeTTS (works locally + on Vercel)
    const edgeVoice =
      requestedVoice && !requestedVoice.startsWith("vs-") && requestedVoice.includes("Neural")
        ? requestedVoice
        : hindi
        ? "hi-IN-MadhurNeural"
        : "en-US-AndrewMultilingualNeural";

    const audioBuf = await synthesizeEdge(text, edgeVoice, ratePercent);
    return new NextResponse(audioBuf, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[voice-preview] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Voice preview failed" },
      { status: 500 }
    );
  }
}
