import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const REPLICATE_TOKEN = process.env.REPLICATE_API_TOKEN || process.env.REPLICATE_API_KEY;
const PAID_IMAGE_PROVIDER_ENABLED = false;

const STYLES = {
  cinematic:   "cinematic dark dramatic lighting, lone man suit, rain street 8k photorealistic",
  fakes:       "dark mode smartphone chat screen UI, verified badge, high contrast modern design",
  mysteries:   "mysterious dark ancient ruins, glowing red eyes fog, eerie atmosphere 8k",
  brainrot:    "vibrant colorful satisfying kinetic sand cutting, hydraulic press 4k hyper-realistic",
  quiz:        "neon gameshow studio, glowing digital clock timer, interactive quiz graphic",
  avatar:      "professional news anchor studio, futuristic holographic displays, ultra-detailed 8k",
  localizer:   "expressive narrator in warm cultural setting, natural dramatic lighting",
  facts:       "indian scientist shocked, cinematic blue neon 4K, science lab dark",
  motivation:  "young indian athlete determined, golden hour epic 4K, mountain sunrise",
  tech:        "indian tech person excited, cyberpunk neon blue 4K, holographic displays",
  story:       "indian person emotional, dark film noir 4K, mysterious foggy",
  horror:      "scared indian person pale, horror dark red 4K, haunted darkness",
  shorts:      "young indian creator energetic, vibrant colorful 4K, urban neon",
  finance:     "indian businessman confident, professional gold 4K, financial charts",
  health:      "healthy indian person peaceful, warm natural 4K, yoga nature",
  general:     "indian person expressive, cinematic warm 4K, beautiful India sky",
};

async function generateWithReplicate(prompt, isShorts) {
  if (!PAID_IMAGE_PROVIDER_ENABLED || !REPLICATE_TOKEN || process.env.ENABLE_OPTIONAL_PAID_PROVIDERS !== "true") return null;
  try {
    const res = await fetch(
      "https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions",
      {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + REPLICATE_TOKEN,
          "Content-Type": "application/json",
          "Prefer": "wait"
        },
        body: JSON.stringify({
          input: {
            prompt,
            aspect_ratio: isShorts ? "9:16" : "16:9",
            output_format: "jpg",
            output_quality: 85,
            num_inference_steps: 4,
            go_fast: true
          }
        }),
        signal: AbortSignal.timeout(60000)
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data.error) return null;
    const imgUrl = Array.isArray(data.output) ? data.output[0] : data.output;
    if (!imgUrl || typeof imgUrl !== "string" || !imgUrl.startsWith("http")) return null;
    return imgUrl;
  } catch { return null; }
}

export async function POST(req) {
  try {
    if (!(await getServerSession(authOptions))) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    const body = await req.json();
    const { sceneText, category = "general", videoType = "shorts", sceneIndex = 0, totalScenes = 1, videoId } = body;
    if (typeof sceneText !== "string" || !sceneText.trim() || sceneText.length > 5000) return NextResponse.json({ error: "sceneText must be 1–5000 characters." }, { status: 400 });
    if (videoType !== "shorts" && videoType !== "long") return NextResponse.json({ error: "videoType must be shorts or long." }, { status: 400 });
    if (typeof category !== "string" || !Number.isInteger(sceneIndex) || sceneIndex < 0 || !Number.isInteger(totalScenes) || totalScenes < 1) return NextResponse.json({ error: "Invalid category or scene index." }, { status: 400 });
    const isShorts = videoType === "shorts";

    const dir = path.join(process.cwd(), "storage", "images");
    if (!existsSync(dir)) await mkdir(dir, { recursive: true });

    const catKey = (category || "general").toLowerCase().replace(/[^a-z]/g, "");
    const style = STYLES[catKey] || STYLES.general;
    const pos = sceneIndex === 0 ? "opening hook" : sceneIndex === totalScenes - 1 ? "powerful ending" : "building scene";
    const prompt = style + ", scene: " + sceneText.trim().slice(0, 1200) + ", " + pos + ", no text no watermark";

    const safeVideoId = String(videoId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
    const fname = "ai_" + safeVideoId + "_s" + sceneIndex + ".jpg";
    const fpath = path.join(dir, fname);

    // Replicate FLUX.1 [schnell] is the only enabled generated-image provider.
    // The model is Apache-2.0; provider/model limits and output rights still apply.
    const replicateUrl = await generateWithReplicate(prompt, isShorts);
    if (replicateUrl) {
      try {
        const ir = await fetch(replicateUrl, { signal: AbortSignal.timeout(30000) });
        const buf = Buffer.from(await ir.arrayBuffer());
        if (buf.length > 10000) {
          await writeFile(fpath, buf);
          return NextResponse.json({ success: true, imageUrl: "/storage/images/" + fname, scene: sceneIndex, provider: "replicate-flux-schnell", model: "black-forest-labs/flux-schnell", license: "Apache-2.0", licenseUrl: "https://replicate.com/black-forest-labs/flux-schnell/readme", commercialUse: true });
        }
      } catch {}
    }

    return NextResponse.json({ success: false, error: "Configured Replicate FLUX.1 [schnell] image generation failed or is unavailable." }, { status: 502 });

  } catch (error) {
    console.error("AI image generation failed:", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json({ error: "AI image generation failed." }, { status: 500 });
  }
}

