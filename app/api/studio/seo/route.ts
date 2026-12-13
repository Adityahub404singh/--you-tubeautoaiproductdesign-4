import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { buildPlatformSeo, buildThumbnailConcepts } from "@/lib/studio-seo.mjs";
import { getStudioSubcategory } from "@/lib/studio-catalog";

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body.topic !== "string" || !body.topic.trim() || body.topic.length > 500) {
    return NextResponse.json(
      { error: "A valid topic under 500 characters is required." },
      { status: 400 }
    );
  }

  const theme = getStudioSubcategory(
    typeof body.subcategoryId === "string" ? body.subcategoryId : ""
  );

  const seo = buildPlatformSeo({
    topic: body.topic,
    script: typeof body.script === "string" ? body.script : "",
    category: typeof body.category === "string" ? body.category : theme?.name || "",
    tags: Array.isArray(body.tags) ? body.tags : [],
    cta: typeof body.cta === "string" && body.cta.trim() ? body.cta : undefined,
    durationSec: typeof body.durationSec === "number" ? body.durationSec : 45,
  });

  const thumbnailConcepts = buildThumbnailConcepts({
    topic: body.topic,
    category: body.category || theme?.name,
    platform: typeof body.platform === "string" ? body.platform : "youtube",
    palette: theme?.thumbnailTheme?.palette,
  });

  return NextResponse.json({
    seo,
    thumbnailConcepts,
    generatedAt: new Date().toISOString(),
  });
}