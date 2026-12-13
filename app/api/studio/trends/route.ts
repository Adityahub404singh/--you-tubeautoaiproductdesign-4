import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { fetchTrends } from "@/lib/trends/index.mjs";
import { prisma } from "@/lib/prisma";
import { routeAIRequest, AIProviderChoice } from "@/lib/ai/router";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const region = request.nextUrl.searchParams.get("region") || "IN";
  if (!/^[A-Z]{2}$/i.test(region)) return NextResponse.json({ error: "Region must be a two-letter country code." }, { status: 400 });
  try { return NextResponse.json(await fetchTrends({ region: region.toUpperCase() })); }
  catch { return NextResponse.json({ error: "Trend sources are temporarily unavailable." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const platform = body.platform === "instagram" ? "instagram" : "youtube";
  const aiProvider = (body.aiProvider === "openai" ? "openai" : "gemini") as AIProviderChoice;

  const [socialAccount, recentVideos] = await Promise.all([
    prisma.socialAccount.findFirst({ where: { userId, provider: platform, isConnected: true } }),
    prisma.video.findMany({
      where: { userId },
      orderBy: { views: "desc" },
      take: 15,
      select: { title: true, topic: true, subCategory: true, views: true, retentionRate: true },
    }),
  ]);

  const channelName = socialAccount?.accountName || "Creator Channel";

  const aiResult = await routeAIRequest({
    userId,
    operation: "analysis",
    preferredProvider: aiProvider,
    jsonMode: true,
    systemInstruction:
      "You are a YouTube & Instagram growth strategist. Analyze the creator's channel and recent performance. Return strict JSON with keys: detectedNiche (string), audienceLanguage (string), contentStyle (string), bestTopics (array of strings), underperformingTopics (array of strings), contentGaps (array of strings), calendarPlan (array of 7 objects with {day, topic, hook, format}).",
    prompt: `Platform: ${platform}\nAccount Name: ${channelName}\nRecent Videos Data: ${JSON.stringify(recentVideos)}`,
  });

  const parsed = JSON.parse(aiResult.text);

  const profileData = {
    userId,
    socialAccountId: socialAccount?.id ?? null,
    platform,
    detectedNiche: String(parsed.detectedNiche ?? "General Education & Storytelling"),
    audienceLanguage: String(parsed.audienceLanguage ?? "hi"),
    contentStyle: String(parsed.contentStyle ?? "High-retention short-form & explainer"),
    bestTopicsJson: JSON.stringify(parsed.bestTopics ?? []),
    underperformingJson: JSON.stringify(parsed.underperformingTopics ?? []),
    contentGapsJson: JSON.stringify(parsed.contentGaps ?? []),
    calendarPlanJson: JSON.stringify(parsed.calendarPlan ?? []),
    lastAnalyzedAt: new Date(),
  };

  const profile = socialAccount?.id
    ? await prisma.channelProfile.upsert({
        where: { socialAccountId: socialAccount.id },
        create: profileData,
        update: profileData,
      })
    : await prisma.channelProfile.create({ data: profileData });

  return NextResponse.json({
    ok: true,
    profile,
    analysis: parsed,
    aiMeta: { provider: aiResult.provider, model: aiResult.model, costInr: aiResult.costInr },
  });
}