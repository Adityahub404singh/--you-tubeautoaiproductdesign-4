import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
const VS_BASE = process.env.VOICE_STUDIO_URL || "http://127.0.0.1:3900";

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
      ok: res.ok,
      voiceStudioConnected: res.ok,
      endpoint: VS_BASE,
      clonedVoices: list.map((p: Record<string, unknown>) => ({
        id: `vs-${String(p.id || "expr-voice-2-f")}`,
        rawId: String(p.id || "demo0001"),
        name: `${String(p.name || "VoiceStudio Voice")} (Local :3900)`,
        language: String(p.language || "English"),
      })),
    });
  } catch (e) {
    return NextResponse.json({
      ok: false,
      voiceStudioConnected: false,
      endpoint: VS_BASE,
      error: e instanceof Error ? e.message : "VoiceStudio offline on :3900",
      clonedVoices: [],
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawVoice = String(body.voiceId || "demo0001").replace(/^vs-/, "") || "demo0001";
    const text = String(body.text || "Hello from local VoiceStudio.").slice(0, 1000);
    const speedNum = Math.max(-4, Math.min(5, Number(body.rate ?? 0)));
    const speed = Math.max(0.5, Math.min(2.0, Number((1 + speedNum * 0.06).toFixed(2))));

    const res = await fetch(`${VS_BASE}/v1/audio/speech`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: text,
        voice: rawVoice,
        response_format: "mp3",
        speed,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "VoiceStudio generation failed");
      return NextResponse.json({ error: errText }, { status: res.status });
    }

    const audioBuf = Buffer.from(await res.arrayBuffer());
    return new NextResponse(audioBuf, {
      status: 200,
      headers: {
        "Content-Type": res.headers.get("content-type") || "audio/mpeg",
        "X-Voice-Engine": "voicestudio-local-3900",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Local VoiceStudio request failed" },
      { status: 500 }
    );
  }
}