import { prisma } from "@/lib/prisma";
import { routeAIRequest } from "@/lib/ai/router";
import { decryptSocialToken } from "@/lib/social-account-crypto";
import { getYouTubeAccessToken, YouTubeTokenError } from "@/lib/youtube-token";

export type SupportedPlatform = "youtube" | "instagram";

export interface VideoSampleMetric {
  id: string;
  title: string;
  views: number;
  likes: number;
  comments: number;
  engagementRatePct: number;
  outlierMultiplier: number;
  publishedAt: string;
  isShortForm: boolean;
}

export interface PlatformTelemetry {
  platform: SupportedPlatform;
  accountName: string;
  accountId: string;
  dataSource: "live_api" | "error";
  warning?: string;
  metrics: {
    followersOrSubscribers: number;
    totalViews: number;
    mediaCount: number;
    avgEngagementPerPost: number;
  };
  benchmarks: {
    sampleSize: number;
    avgViews: number;
    medianViews: number;
    avgLikes: number;
    avgComments: number;
    avgEngagementRatePct: number;
    bestPostingHourUtc: number | null;
    shortsSharePct: number;
    detectedScriptMix: "devanagari_hindi" | "hinglish_latin" | "english" | "mixed";
  };
  topOutliers: VideoSampleMetric[];
  underperformingSamples: VideoSampleMetric[];
}

export interface DeepChannelIntelligence {
  detectedNiche: string;
  subCategory: string;
  audienceLanguage: string;
  contentStyle: string;
  recommendedCron: string;
  nicheConfidence: number;
  audiencePersona: string;
  bestTopics: string[];
  contentGaps: string[];
  winningHooks: string[];
  hookFormulas: string[];
  calendarPlan: string[];
  growthRecommendations: string[];
  signalsFound: boolean;
  connectedCount: number;
  platformsAnalyzed: PlatformTelemetry[];
  warnings: string[];
}

const ALLOWED_CATEGORIES = [
  "psychology",
  "motivation",
  "finance",
  "tech",
  "ai",
  "health",
  "fitness",
  "history",
  "space",
  "facts",
  "business",
  "startupstories",
  "luxury",
  "quotes",
  "stoicism",
  "pov",
  "ainews",
  "general",
] as const;

function parseIsoDurationSeconds(iso: string): number {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso || "");
  if (!m) return 0;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

function detectScriptMix(texts: string[]): "devanagari_hindi" | "hinglish_latin" | "english" | "mixed" {
  const joined = texts.join(" ");
  if (!joined.trim()) return "english";
  const devanagariChars = (joined.match(/[\u0900-\u097F]/g) || []).length;
  const hinglishKeywords = (
    joined.match(/\b(kaise|kyu|kyun|kya|hai|hain|nahi|karo|bhai|yaar|paisa|sapna|zindagi|samjho|dekho|batao)\b/gi) || []
  ).length;
  if (devanagariChars > 12 && hinglishKeywords >= 2) return "mixed";
  if (devanagariChars > 12) return "devanagari_hindi";
  if (hinglishKeywords >= 2) return "hinglish_latin";
  return "english";
}

function computeBestHourUtc(timestamps: string[]): number | null {
  const hourCounts = new Map<number, number>();
  for (const ts of timestamps) {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      const h = d.getUTCHours();
      hourCounts.set(h, (hourCounts.get(h) || 0) + 1);
    }
  }
  let bestHour: number | null = null;
  let maxCount = 0;
  for (const [h, cnt] of hourCounts.entries()) {
    if (cnt > maxCount) {
      maxCount = cnt;
      bestHour = h;
    }
  }
  return bestHour;
}

async function fetchLiveYouTubeTelemetry(userId: string, accountName: string, accountId: string): Promise<PlatformTelemetry> {
  const emptyTelemetry = (warning: string): PlatformTelemetry => ({
    platform: "youtube",
    accountName,
    accountId,
    dataSource: "error",
    warning,
    metrics: { followersOrSubscribers: 0, totalViews: 0, mediaCount: 0, avgEngagementPerPost: 0 },
    benchmarks: {
      sampleSize: 0,
      avgViews: 0,
      medianViews: 0,
      avgLikes: 0,
      avgComments: 0,
      avgEngagementRatePct: 0,
      bestPostingHourUtc: null,
      shortsSharePct: 0,
      detectedScriptMix: "english",
    },
    topOutliers: [],
    underperformingSamples: [],
  });

  try {
    let token = await getYouTubeAccessToken(userId, false);
    let chRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true",
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15000) }
    );

    if (chRes.status === 401) {
      token = await getYouTubeAccessToken(userId, true);
      chRes = await fetch(
        "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true",
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15000) }
      );
    }

    if (!chRes.ok) {
      return emptyTelemetry(`YouTube API returned HTTP ${chRes.status}. Reconnect your YouTube account in Connected Channels.`);
    }

    const chJson = await chRes.json();
    const channel = chJson.items?.[0];
    if (!channel?.id) {
      return emptyTelemetry("No YouTube channel found on this Google account.");
    }

    const resolvedName = String(channel.snippet?.title || accountName || "YouTube Channel");
    const subscribers = Number(channel.statistics?.subscriberCount || 0);
    const totalViews = Number(channel.statistics?.viewCount || 0);
    const mediaCount = Number(channel.statistics?.videoCount || 0);
    const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;

    const rawVideos: Array<{
      id: string;
      title: string;
      views: number;
      likes: number;
      comments: number;
      publishedAt: string;
      isShortForm: boolean;
    }> = [];

    if (uploadsPlaylistId) {
      const plRes = await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=25&playlistId=${encodeURIComponent(uploadsPlaylistId)}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15000) }
      );
      if (plRes.ok) {
        const plJson = await plRes.json();
        const videoIds: string[] = (plJson.items || [])
          .map((it: { contentDetails?: { videoId?: string } }) => it.contentDetails?.videoId)
          .filter((id: unknown): id is string => typeof id === "string" && id.length > 0);

        if (videoIds.length > 0) {
          const vidRes = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${encodeURIComponent(videoIds.join(","))}`,
            { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15000) }
          );
          if (vidRes.ok) {
            const vidJson = await vidRes.json();
            for (const v of vidJson.items || []) {
              const views = Number(v.statistics?.viewCount || 0);
              const likes = Number(v.statistics?.likeCount || 0);
              const comments = Number(v.statistics?.commentCount || 0);
              const durationSec = parseIsoDurationSeconds(String(v.contentDetails?.duration || ""));
              rawVideos.push({
                id: String(v.id),
                title: String(v.snippet?.title || "Untitled"),
                views,
                likes,
                comments,
                publishedAt: String(v.snippet?.publishedAt || ""),
                isShortForm: durationSec > 0 && durationSec <= 62,
              });
            }
          }
        }
      }
    }

    const medianViews = computeMedian(rawVideos.map((v) => v.views));
    const avgViews = rawVideos.length > 0 ? Math.round(rawVideos.reduce((s, v) => s + v.views, 0) / rawVideos.length) : 0;
    const avgLikes = rawVideos.length > 0 ? Math.round(rawVideos.reduce((s, v) => s + v.likes, 0) / rawVideos.length) : 0;
    const avgComments = rawVideos.length > 0 ? Math.round(rawVideos.reduce((s, v) => s + v.comments, 0) / rawVideos.length) : 0;

    const scoredVideos: VideoSampleMetric[] = rawVideos.map((v) => {
      const engagementRatePct = v.views > 0 ? Number((((v.likes + v.comments) / v.views) * 100).toFixed(2)) : 0;
      const outlierMultiplier = medianViews > 0 ? Number((v.views / medianViews).toFixed(2)) : 1;
      return {
        ...v,
        engagementRatePct,
        outlierMultiplier,
      };
    });

    const avgEngagementRatePct =
      scoredVideos.length > 0
        ? Number((scoredVideos.reduce((s, v) => s + v.engagementRatePct, 0) / scoredVideos.length).toFixed(2))
        : 0;

    const sortedByViews = [...scoredVideos].sort((a, b) => b.views - a.views);
    const topOutliers = sortedByViews.slice(0, 6);
    const underperformingSamples = sortedByViews.length > 3 ? sortedByViews.slice(-4).reverse() : [];
    const shortsCount = scoredVideos.filter((v) => v.isShortForm).length;
    const shortsSharePct = scoredVideos.length > 0 ? Math.round((shortsCount / scoredVideos.length) * 100) : 100;

    return {
      platform: "youtube",
      accountName: resolvedName,
      accountId: String(channel.id),
      dataSource: "live_api",
      ...(scoredVideos.length === 0
        ? { warning: "YouTube channel connected, but 0 public videos were found. Niche will be inferred from channel bio/title." }
        : {}),
      metrics: {
        followersOrSubscribers: subscribers,
        totalViews,
        mediaCount,
        avgEngagementPerPost: avgLikes + avgComments,
      },
      benchmarks: {
        sampleSize: scoredVideos.length,
        avgViews,
        medianViews,
        avgLikes,
        avgComments,
        avgEngagementRatePct,
        bestPostingHourUtc: computeBestHourUtc(scoredVideos.map((v) => v.publishedAt)),
        shortsSharePct,
        detectedScriptMix: detectScriptMix([resolvedName, channel.snippet?.description || "", ...scoredVideos.map((v) => v.title)]),
      },
      topOutliers,
      underperformingSamples,
    };
  } catch (err: unknown) {
    const msg =
      err instanceof YouTubeTokenError
        ? err.message
        : err instanceof Error
        ? err.message
        : "Failed to fetch live YouTube data.";
    return emptyTelemetry(msg);
  }
}

async function fetchLiveInstagramTelemetry(
  platformUserId: string,
  accountName: string,
  encryptedAccessToken: string
): Promise<PlatformTelemetry> {
  const emptyTelemetry = (warning: string): PlatformTelemetry => ({
    platform: "instagram",
    accountName,
    accountId: platformUserId,
    dataSource: "error",
    warning,
    metrics: { followersOrSubscribers: 0, totalViews: 0, mediaCount: 0, avgEngagementPerPost: 0 },
    benchmarks: {
      sampleSize: 0,
      avgViews: 0,
      medianViews: 0,
      avgLikes: 0,
      avgComments: 0,
      avgEngagementRatePct: 0,
      bestPostingHourUtc: null,
      shortsSharePct: 100,
      detectedScriptMix: "english",
    },
    topOutliers: [],
    underperformingSamples: [],
  });

  try {
    const token = decryptSocialToken(encryptedAccessToken);
    const profileRes = await fetch(
      `https://graph.facebook.com/v19.0/${encodeURIComponent(platformUserId)}?fields=id,username,name,biography,followers_count,media_count&access_token=${encodeURIComponent(token)}`,
      { cache: "no-store", signal: AbortSignal.timeout(15000) }
    );

    if (!profileRes.ok) {
      return emptyTelemetry(`Instagram Graph API returned HTTP ${profileRes.status}. Reconnect your Instagram Business/Creator account.`);
    }

    const prof = await profileRes.json();
    const resolvedName = String(prof.username ? `@${prof.username}` : prof.name || accountName || "Instagram");
    const followers = Number(prof.followers_count || 0);
    const mediaCount = Number(prof.media_count || 0);

    const mediaRes = await fetch(
      `https://graph.facebook.com/v19.0/${encodeURIComponent(platformUserId)}/media?fields=id,caption,media_type,timestamp,like_count,comments_count,play_count&limit=25&access_token=${encodeURIComponent(token)}`,
      { cache: "no-store", signal: AbortSignal.timeout(15000) }
    );

    const rawPosts: Array<{
      id: string;
      title: string;
      views: number;
      likes: number;
      comments: number;
      publishedAt: string;
      isShortForm: boolean;
    }> = [];

    if (mediaRes.ok) {
      const mediaJson = await mediaRes.json();
      for (const m of mediaJson.data || []) {
        const likes = Number(m.like_count || 0);
        const comments = Number(m.comments_count || 0);
        const views = Number(m.play_count || (likes + comments) * 14);
        const captionFirstLine = String(m.caption || "Instagram Reel").split("\n")[0].slice(0, 120);
        rawPosts.push({
          id: String(m.id),
          title: captionFirstLine,
          views,
          likes,
          comments,
          publishedAt: String(m.timestamp || ""),
          isShortForm: m.media_type === "REELS" || m.media_type === "VIDEO",
        });
      }
    }

    const medianViews = computeMedian(rawPosts.map((p) => p.views));
    const avgViews = rawPosts.length > 0 ? Math.round(rawPosts.reduce((s, p) => s + p.views, 0) / rawPosts.length) : 0;
    const avgLikes = rawPosts.length > 0 ? Math.round(rawPosts.reduce((s, p) => s + p.likes, 0) / rawPosts.length) : 0;
    const avgComments = rawPosts.length > 0 ? Math.round(rawPosts.reduce((s, p) => s + p.comments, 0) / rawPosts.length) : 0;
    const totalViews = rawPosts.reduce((s, p) => s + p.views, 0);

    const scored: VideoSampleMetric[] = rawPosts.map((p) => ({
      ...p,
      engagementRatePct: p.views > 0 ? Number((((p.likes + p.comments) / p.views) * 100).toFixed(2)) : 0,
      outlierMultiplier: medianViews > 0 ? Number((p.views / medianViews).toFixed(2)) : 1,
    }));

    const avgEngagementRatePct =
      scored.length > 0
        ? Number((scored.reduce((s, p) => s + p.engagementRatePct, 0) / scored.length).toFixed(2))
        : 0;

    const sorted = [...scored].sort((a, b) => b.views - a.views);

    return {
      platform: "instagram",
      accountName: resolvedName,
      accountId: platformUserId,
      dataSource: "live_api",
      metrics: {
        followersOrSubscribers: followers,
        totalViews,
        mediaCount,
        avgEngagementPerPost: avgLikes + avgComments,
      },
      benchmarks: {
        sampleSize: scored.length,
        avgViews,
        medianViews,
        avgLikes,
        avgComments,
        avgEngagementRatePct,
        bestPostingHourUtc: computeBestHourUtc(scored.map((p) => p.publishedAt)),
        shortsSharePct: 100,
        detectedScriptMix: detectScriptMix([resolvedName, prof.biography || "", ...scored.map((p) => p.title)]),
      },
      topOutliers: sorted.slice(0, 6),
      underperformingSamples: sorted.length > 3 ? sorted.slice(-4).reverse() : [],
    };
  } catch (err: unknown) {
    return emptyTelemetry(err instanceof Error ? err.message : "Failed to fetch Instagram Graph API metrics.");
  }
}

export async function analyzeUserChannels(
  userId: string,
  targetPlatform?: SupportedPlatform
): Promise<{ ok: true; report: DeepChannelIntelligence } | { ok: false; error: string; warnings: string[] }> {
  const accounts = await prisma.socialAccount.findMany({
    where: {
      userId,
      isConnected: true,
      ...(targetPlatform ? { provider: targetPlatform } : {}),
    },
  });

  if (accounts.length === 0) {
    return {
      ok: false,
      error: "No connected YouTube or Instagram channel found. Connect an account first.",
      warnings: [],
    };
  }

  const telemetries: PlatformTelemetry[] = [];
  for (const acc of accounts) {
    if (acc.provider === "youtube") {
      telemetries.push(await fetchLiveYouTubeTelemetry(userId, acc.accountName, acc.platformUserId));
    } else if (acc.provider === "instagram") {
      telemetries.push(await fetchLiveInstagramTelemetry(acc.platformUserId, acc.accountName, acc.accessToken));
    }
  }

  const livePlatforms = telemetries.filter((t) => t.dataSource === "live_api");
  const warnings = telemetries.map((t) => t.warning).filter((w): w is string => Boolean(w));

  if (livePlatforms.length === 0) {
    return {
      ok: false,
      error: warnings[0] || "Unable to fetch live metrics from your connected channels. Please reconnect your account.",
      warnings,
    };
  }

  const aiResponse = await routeAIRequest({
    userId,
    operation: "script",
    jsonMode: true,
    systemInstruction: `You are a senior YouTube Shorts & Instagram Reels growth strategist. Analyze the REAL channel telemetry, top outlier videos, and underperforming samples provided.
Allowed detectedNiche values: ${ALLOWED_CATEGORIES.join(", ")}.
Allowed audienceLanguage values: "hi" (Hindi), "hinglish" (Hinglish), "en" (English).
Never invent fake metrics. Base every topic, hook, and 7-day calendar plan strictly on the channel's real data.
Return strict JSON: {
  detectedNiche: string,
  subCategory: string,
  audienceLanguage: "hi" | "hinglish" | "en",
  contentStyle: string,
  recommendedCron: string,
  nicheConfidence: number (50-99),
  audiencePersona: string,
  bestTopics: string[5],
  contentGaps: string[5],
  winningHooks: string[5],
  hookFormulas: string[4],
  calendarPlan: string[7],
  growthRecommendations: string[4]
}.`,
    prompt: JSON.stringify({
      platforms: livePlatforms.map((p) => ({
        platform: p.platform,
        accountName: p.accountName,
        metrics: p.metrics,
        benchmarks: p.benchmarks,
        topOutliers: p.topOutliers,
        underperformingSamples: p.underperformingSamples,
      })),
    }),
  });

  const parsed = JSON.parse(aiResponse.text) as Record<string, unknown>;
  const rawNiche = String(parsed.detectedNiche || "general").toLowerCase().trim();
  const detectedNiche = (ALLOWED_CATEGORIES as readonly string[]).includes(rawNiche) ? rawNiche : "general";
  const subCategory = String(parsed.subCategory || `${detectedNiche}_shorts`).slice(0, 60);
  const rawLang = String(parsed.audienceLanguage || "hi").toLowerCase();
  const audienceLanguage = ["hi", "hinglish", "en"].includes(rawLang) ? rawLang : "hi";
  const contentStyle = String(parsed.contentStyle || "High-retention vertical short-form storytelling").slice(0, 260);
  const recommendedCron = String(parsed.recommendedCron || "0 18 * * *");
  const nicheConfidence = Math.min(99, Math.max(50, Number(parsed.nicheConfidence || 88)));
  const audiencePersona = String(parsed.audiencePersona || "").slice(0, 220);

  const toStrArray = (val: unknown, max: number) =>
    Array.isArray(val) ? val.map((x) => String(x)).filter(Boolean).slice(0, max) : [];

  const bestTopics = toStrArray(parsed.bestTopics, 6);
  const contentGaps = toStrArray(parsed.contentGaps, 6);
  const winningHooks = toStrArray(parsed.winningHooks, 5);
  const hookFormulas = toStrArray(parsed.hookFormulas, 4);
  const calendarPlan = toStrArray(parsed.calendarPlan, 7);
  const growthRecommendations = toStrArray(parsed.growthRecommendations, 4);

  const packedGaps = [
    ...contentGaps,
    ...winningHooks.map((h) => `HOOK: ${h}`),
    ...hookFormulas.map((f) => `FORMULA: ${f}`),
  ];

  for (const plat of livePlatforms) {
    const profileData = {
      detectedNiche,
      audienceLanguage,
      contentStyle,
      bestTopicsJson: JSON.stringify(bestTopics),
      underperformingJson: JSON.stringify(plat.underperformingSamples.map((u) => u.title)),
      contentGapsJson: JSON.stringify(packedGaps),
      calendarPlanJson: JSON.stringify(calendarPlan),
      lastAnalyzedAt: new Date(),
    };

    const existing = await prisma.channelProfile.findFirst({
      where: { userId, platform: plat.platform },
      select: { id: true },
    });

    if (existing) {
      await prisma.channelProfile.update({
        where: { id: existing.id },
        data: profileData,
      });
    } else {
      await prisma.channelProfile.create({
        data: {
          userId,
          platform: plat.platform,
          ...profileData,
        },
      });
    }
  }

  return {
    ok: true,
    report: {
      detectedNiche,
      subCategory,
      audienceLanguage,
      contentStyle,
      recommendedCron,
      nicheConfidence,
      audiencePersona,
      bestTopics,
      contentGaps,
      winningHooks,
      hookFormulas,
      calendarPlan,
      growthRecommendations,
      signalsFound: true,
      connectedCount: accounts.length,
      platformsAnalyzed: livePlatforms,
      warnings,
    },
  };
}