import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { randomUUID } from "crypto";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { analyzeUserChannels, SupportedPlatform } from "@/lib/autopilot/profile-analyzer";
import { resolveStudioSelection } from "@/lib/category-registry.mjs";
import { parseCron } from "@/lib/autopilot/cron";
import {
  FULL_NICHE_INTELLIGENCE_MATRIX,
  detectLanguageFromSamples,
  getNichePlaybook,
} from "@/lib/autopilot/intelligence-matrix";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const ALLOWED_LANGUAGES = ["hi", "hinglish", "en"] as const;
const SUPPORTED_PLATFORMS: SupportedPlatform[] = ["youtube", "instagram"];
// Minimum gap between two scans per user. It also applies to forceRefresh, because every scan
// spends YouTube / Instagram API quota that is shared by all users of the project.
const MIN_SCAN_INTERVAL_MS = 20_000;
const STALE_PROFILE_MS = 24 * 60 * 60 * 1000;
const ACTIVE_SCAN_TIMEOUT_MS = 90_000;
const DEFAULT_IST_PEAK_CRON = "30 12 * * *"; // 6:00 PM IST (12:30 UTC)
const OLD_UTC_DEFAULT_CRON = "0 18 * * *"; // 11:30 PM IST, the old default (treated as "not chosen")

type SupportedLanguage = (typeof ALLOWED_LANGUAGES)[number];

interface HydratedChannelProfile {
  id: string;
  platform: string;
  detectedNiche: string;
  audienceLanguage: string;
  contentStyle: string;
  bestTopics: string[];
  underperforming: string[];
  contentGaps: string[];
  winningHooks: string[];
  hookFormulas: string[];
  calendarPlan: string[];
  lastAnalyzedAt: string;
  ageMinutes: number;
  isStale: boolean;
  intelligenceScore: number;
}

interface OutlierItemNormalized {
  id: string;
  title: string;
  views: number;
  likes: number;
  comments: number;
  engagementRatePct: number;
  outlierMultiplier: number;
  publishedAt: string;
  isShortForm: boolean;
  viralScore: number;
  retentionTier: "mega_outlier" | "strong_performer" | "baseline";
}

interface PlatformTelemetryLike {
  platform?: string;
  accountName?: string;
  accountId?: string;
  dataSource?: string;
  warning?: string;
  metrics?: {
    followersOrSubscribers?: number;
    totalViews?: number;
    mediaCount?: number;
    avgEngagementPerPost?: number;
  };
  benchmarks?: {
    sampleSize?: number;
    avgViews?: number;
    medianViews?: number;
    avgLikes?: number;
    avgComments?: number;
    avgEngagementRatePct?: number;
    bestPostingHourUtc?: number | null;
    shortsSharePct?: number;
    detectedScriptMix?: string;
  };
  topOutliers?: Array<{
    id?: string;
    title?: string;
    views?: number;
    likes?: number;
    comments?: number;
    engagementRatePct?: number;
    outlierMultiplier?: number;
    publishedAt?: string;
    isShortForm?: boolean;
  }>;
}

interface CrossChannelSynthesis {
  totalAudience: number;
  totalViews: number;
  totalMediaAnalyzed: number;
  weightedEngagementRatePct: number;
  dominantPlatform: string | null;
  recommendedIstWindow: string;
  suggestedCronUtc: string;
  recommendedWeeklyCadence: number;
  nicheAlignmentStatus: "aligned" | "fallback_applied" | "unconfigured";
  crossPostReadinessScore: number;
  actionableInsights: string[];
  platformComparison: Array<{
    platform: string;
    accountName: string;
    audience: number;
    medianViews: number;
    engagementRatePct: number;
    shortsSharePct: number;
    status: "healthy" | "needs_hooks" | "warning";
  }>;
}

// Kept on globalThis so Next.js hot reload in dev does not wipe them.
// They are per server process; with several instances you would move them to Redis.
const globalStore = globalThis as unknown as {
  __autopilotActiveScans?: Map<string, number>;
  __autopilotLastScanStart?: Map<string, number>;
};
if (!globalStore.__autopilotActiveScans) globalStore.__autopilotActiveScans = new Map<string, number>();
if (!globalStore.__autopilotLastScanStart) globalStore.__autopilotLastScanStart = new Map<string, number>();
const activeScans: Map<string, number> = globalStore.__autopilotActiveScans;
const lastScanStart: Map<string, number> = globalStore.__autopilotLastScanStart;

function safeParseList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr)
      ? arr.map((x: unknown) => String(x).trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function dedupeStrings(items: string[], maxItems = 12): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = String(raw || "").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

function normalizeSlug(raw?: string | null): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}

function normalizeLanguageCode(raw?: string | null): SupportedLanguage | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  if (val === "hi" || val === "hi-in" || val.includes("hindi")) return "hi";
  if (val === "hinglish" || val === "hi-en" || val.includes("mix")) return "hinglish";
  if (val === "en" || val.startsWith("en-") || val.includes("english")) return "en";
  return null;
}

// Missing or empty body is fine ({}), but a body that is present and not valid JSON is a 400.
async function readJsonBody(request: NextRequest): Promise<{ ok: true; body: unknown } | { ok: false }> {
  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return { ok: false };
  }
  if (!raw.trim()) return { ok: true, body: {} };
  try {
    return { ok: true, body: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

function resolveIntelligentCategory(
  detectedNiche?: string | null,
  detectedSub?: string | null
): { category: string; subCategory: string; matchedVia: "direct" | "slug" | "alias" | "none" } {
  const rawNiche = String(detectedNiche || "").trim();
  const rawSub = String(detectedSub || "").trim();

  const direct = resolveStudioSelection(rawNiche, rawSub);
  if (direct.ok) {
    return { category: direct.categoryKey, subCategory: direct.subcategoryId, matchedVia: "direct" };
  }

  const slugNiche = normalizeSlug(rawNiche);
  const slugSub = normalizeSlug(rawSub);
  const slugged = resolveStudioSelection(slugNiche, slugSub);
  if (slugged.ok) {
    return { category: slugged.categoryKey, subCategory: slugged.subcategoryId, matchedVia: "slug" };
  }

  const lower = `${rawNiche} ${rawSub}`.toLowerCase();
  for (const entry of Object.values(FULL_NICHE_INTELLIGENCE_MATRIX)) {
    if (entry.keywords.some((kw) => lower.includes(kw.toLowerCase()))) {
      const check = resolveStudioSelection(entry.category, slugSub || entry.defaultSubCategory);
      if (check.ok) {
        return {
          category: check.categoryKey,
          subCategory: slugSub || check.subcategoryId,
          matchedVia: "alias",
        };
      }
    }
  }

  return {
    category: slugNiche || "psychology",
    subCategory: slugSub || "psychology_shorts",
    matchedVia: "none",
  };
}

function utcHourToIstWindow(utcHour?: number | null): { istLabel: string; cronUtc: string } {
  if (typeof utcHour !== "number" || !Number.isFinite(utcHour) || utcHour < 0 || utcHour > 23) {
    return { istLabel: "6:00 PM IST (Peak Evening Window)", cronUtc: DEFAULT_IST_PEAK_CRON };
  }

  const totalIstMinutes = (Math.floor(utcHour) * 60 + 330) % (24 * 60);
  const istHour24 = Math.floor(totalIstMinutes / 60);
  const istMin = totalIstMinutes % 60;
  const suffix = istHour24 >= 12 ? "PM" : "AM";
  const istHour12 = istHour24 % 12 === 0 ? 12 : istHour24 % 12;
  const paddedMin = String(istMin).padStart(2, "0");

  return {
    istLabel: `${istHour12}:${paddedMin} ${suffix} IST (${String(Math.floor(utcHour)).padStart(2, "0")}:00 UTC)`,
    cronUtc: `0 ${Math.floor(utcHour)} * * *`,
  };
}

function scoreOutliers(platforms: PlatformTelemetryLike[]): OutlierItemNormalized[] {
  const scored: OutlierItemNormalized[] = [];
  for (const plat of platforms) {
    const items = Array.isArray(plat.topOutliers) ? plat.topOutliers : [];
    for (const item of items) {
      const views = Math.max(0, Number(item.views || 0));
      const likes = Math.max(0, Number(item.likes || 0));
      const comments = Math.max(0, Number(item.comments || 0));
      const mult = Math.max(0.1, Number(item.outlierMultiplier || 1));
      const engRate =
        typeof item.engagementRatePct === "number"
          ? item.engagementRatePct
          : views > 0
          ? Number((((likes + comments * 2) / views) * 100).toFixed(2))
          : 0;

      const viralScore = Math.min(
        100,
        Math.round(Math.min(55, mult * 16) + Math.min(35, engRate * 4.5) + (item.isShortForm !== false ? 10 : 4))
      );

      const retentionTier: OutlierItemNormalized["retentionTier"] =
        mult >= 2.5 || viralScore >= 82
          ? "mega_outlier"
          : mult >= 1.4 || viralScore >= 62
          ? "strong_performer"
          : "baseline";

      scored.push({
        id: String(item.id || randomUUID()),
        title: String(item.title || "Untitled Short"),
        views,
        likes,
        comments,
        engagementRatePct: engRate,
        outlierMultiplier: Number(mult.toFixed(2)),
        publishedAt: String(item.publishedAt || new Date().toISOString()),
        isShortForm: item.isShortForm !== false,
        viralScore,
        retentionTier,
      });
    }
  }
  return scored.sort((a, b) => b.viralScore - a.viralScore);
}

function computeProfileCompletenessScore(profile: {
  bestTopics: string[];
  contentGaps: string[];
  winningHooks: string[];
  hookFormulas: string[];
  calendarPlan: string[];
  contentStyle: string;
}): number {
  let score = 25;
  if (profile.contentStyle.length > 15) score += 15;
  score += Math.min(15, profile.bestTopics.length * 3);
  score += Math.min(15, profile.winningHooks.length * 3);
  score += Math.min(10, profile.hookFormulas.length * 3);
  score += Math.min(10, profile.contentGaps.length * 2);
  score += Math.min(10, profile.calendarPlan.length * 2);
  return Math.min(100, score);
}

function hydrateProfileRow(p: {
  id: string;
  platform: string;
  detectedNiche: string;
  audienceLanguage: string;
  contentStyle: string;
  bestTopicsJson: string;
  underperformingJson: string;
  contentGapsJson: string;
  calendarPlanJson: string;
  lastAnalyzedAt: Date;
}): HydratedChannelProfile {
  const rawGaps = safeParseList(p.contentGapsJson);
  const bestTopics = safeParseList(p.bestTopicsJson);
  const underperforming = safeParseList(p.underperformingJson);
  const contentGaps = rawGaps.filter((x) => !x.startsWith("HOOK:") && !x.startsWith("FORMULA:"));
  const winningHooks = rawGaps
    .filter((x) => x.startsWith("HOOK:"))
    .map((x) => x.replace(/^HOOK:\s*/, ""));
  const hookFormulas = rawGaps
    .filter((x) => x.startsWith("FORMULA:"))
    .map((x) => x.replace(/^FORMULA:\s*/, ""));
  const calendarPlan = safeParseList(p.calendarPlanJson);
  const ageMs = Math.max(0, Date.now() - p.lastAnalyzedAt.getTime());

  return {
    id: p.id,
    platform: p.platform,
    detectedNiche: p.detectedNiche,
    audienceLanguage: p.audienceLanguage,
    contentStyle: p.contentStyle,
    bestTopics,
    underperforming,
    contentGaps,
    winningHooks,
    hookFormulas,
    calendarPlan,
    lastAnalyzedAt: p.lastAnalyzedAt.toISOString(),
    ageMinutes: Math.round(ageMs / 60_000),
    isStale: ageMs > STALE_PROFILE_MS,
    intelligenceScore: computeProfileCompletenessScore({
      bestTopics,
      contentGaps,
      winningHooks,
      hookFormulas,
      calendarPlan,
      contentStyle: p.contentStyle,
    }),
  };
}

// The scan response merges the niche playbook into the saved profile, but only the raw profile is
// stored. Applying the same merge when reading keeps the page identical before and after a reload.
function enrichWithPlaybook(p: HydratedChannelProfile): HydratedChannelProfile {
  const playbook = getNichePlaybook(p.detectedNiche);
  const bestTopics = dedupeStrings([...p.bestTopics, ...playbook.bestTopics], 8);
  const winningHooks = dedupeStrings([...p.winningHooks, ...playbook.winningHooks], 8);
  const hookFormulas = dedupeStrings([...p.hookFormulas, ...playbook.hookFormulas], 6);
  const contentGaps = dedupeStrings([...p.contentGaps, ...playbook.contentGaps], 6);
  const underperforming = dedupeStrings([...p.underperforming, ...playbook.underperformingAngles], 6);
  const calendarPlan = dedupeStrings([...p.calendarPlan, ...playbook.calendarPlan], 7);
  const contentStyle = p.contentStyle || playbook.contentStyle;

  return {
    ...p,
    contentStyle,
    bestTopics,
    winningHooks,
    hookFormulas,
    contentGaps,
    underperforming,
    calendarPlan,
    intelligenceScore: computeProfileCompletenessScore({
      bestTopics,
      contentGaps,
      winningHooks,
      hookFormulas,
      calendarPlan,
      contentStyle,
    }),
  };
}

function buildCrossChannelSynthesis(
  platforms: PlatformTelemetryLike[],
  recommendedCron: string | undefined,
  nicheAligned: boolean
): CrossChannelSynthesis {
  let totalAudience = 0;
  let totalViews = 0;
  let totalMediaAnalyzed = 0;
  let weightedEngagementSum = 0;
  let engagementWeight = 0;
  let dominantPlatform: string | null = null;
  let maxAudience = -1;
  let bestHourUtc: number | null = null;

  const platformComparison: CrossChannelSynthesis["platformComparison"] = [];

  for (const plat of platforms) {
    const followers = Number(plat.metrics?.followersOrSubscribers || 0);
    const views = Number(plat.metrics?.totalViews || 0);
    const media = Number(plat.metrics?.mediaCount || 0);
    const engRate = Number(plat.benchmarks?.avgEngagementRatePct || 0);
    const medianViews = Number(plat.benchmarks?.medianViews || plat.benchmarks?.avgViews || 0);
    const shortsSharePct = Number(plat.benchmarks?.shortsSharePct ?? 100);
    const sample = Math.max(1, Number(plat.benchmarks?.sampleSize || 1));

    totalAudience += followers;
    totalViews += views;
    totalMediaAnalyzed += media;
    weightedEngagementSum += engRate * sample;
    engagementWeight += sample;

    if (followers > maxAudience && plat.platform) {
      maxAudience = followers;
      dominantPlatform = plat.platform;
    }

    if (bestHourUtc === null && typeof plat.benchmarks?.bestPostingHourUtc === "number") {
      bestHourUtc = plat.benchmarks.bestPostingHourUtc;
    }

    platformComparison.push({
      platform: String(plat.platform || "unknown"),
      accountName: String(plat.accountName || plat.platform || "Connected Account"),
      audience: followers,
      medianViews,
      engagementRatePct: Number(engRate.toFixed(2)),
      shortsSharePct,
      status: plat.warning ? "warning" : engRate >= 3.5 ? "healthy" : "needs_hooks",
    });
  }

  const weightedEngagementRatePct =
    engagementWeight > 0 ? Number((weightedEngagementSum / engagementWeight).toFixed(2)) : 0;

  const istWindow = utcHourToIstWindow(bestHourUtc);
  const suggestedCronUtc =
    recommendedCron && parseCron(recommendedCron) ? recommendedCron : istWindow.cronUtc;

  const recommendedWeeklyCadence = totalAudience >= 10_000 ? 14 : 7;
  const crossPostReadinessScore = Math.min(
    100,
    45 + platforms.length * 20 + (weightedEngagementRatePct >= 3 ? 15 : 8)
  );

  const actionableInsights: string[] = [];
  if (totalAudience > 0) {
    actionableInsights.push(
      `Combined reach of ${totalAudience.toLocaleString()} followers/subscribers across ${platforms.length} connected channel(s).`
    );
  }
  if (weightedEngagementRatePct >= 4) {
    actionableInsights.push(
      `Strong ${weightedEngagementRatePct}% engagement rate — replicate top outlier hook structures immediately.`
    );
  } else if (weightedEngagementRatePct > 0) {
    actionableInsights.push(
      `Current engagement rate is ${weightedEngagementRatePct}% — tighten first 3-second pattern-interrupt hooks.`
    );
  }
  if (platforms.length >= 2) {
    actionableInsights.push(
      `Dual-channel YouTube + Instagram active: render 9:16 vertical MP4 once and cross-publish to double reach.`
    );
  }
  actionableInsights.push(`Optimal publishing window calibrated to ${istWindow.istLabel}.`);

  return {
    totalAudience,
    totalViews,
    totalMediaAnalyzed,
    weightedEngagementRatePct,
    dominantPlatform,
    recommendedIstWindow: istWindow.istLabel,
    suggestedCronUtc,
    recommendedWeeklyCadence,
    nicheAlignmentStatus: nicheAligned ? "aligned" : "fallback_applied",
    crossPostReadinessScore,
    actionableInsights,
    platformComparison,
  };
}

export async function GET(request: NextRequest) {
  const requestId = randomUUID();
  const startedAt = Date.now();

  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json(
        { ok: false, requestId, code: "UNAUTHORIZED", error: "Authentication required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const platformFilter = searchParams.get("platform")?.trim().toLowerCase();

    const [profiles, connectedAccounts, currentSettings, recentVideosCount] = await Promise.all([
      prisma.channelProfile.findMany({
        where: {
          userId,
          ...(platformFilter ? { platform: platformFilter } : {}),
        },
        orderBy: { lastAnalyzedAt: "desc" },
      }),
      prisma.socialAccount.findMany({
        where: { userId, isConnected: true },
        select: { provider: true, accountName: true },
      }),
      prisma.autopilotSettings.findUnique({
        where: { userId },
        select: {
          category: true,
          subCategory: true,
          language: true,
          cronSchedule: true,
          isActive: true,
          isAutoApprove: true,
        },
      }),
      prisma.video.count({ where: { userId } }).catch(() => 0),
    ]);

    const hydrated = profiles.map((row) => enrichWithPlaybook(hydrateProfileRow(row)));
    const needsRefresh =
      connectedAccounts.length > 0 && (hydrated.length === 0 || hydrated.some((p) => p.isStale));

    const activeCategory = hydrated[0]?.detectedNiche || currentSettings?.category || "psychology";
    const playbookPreview = getNichePlaybook(activeCategory);

    return NextResponse.json({
      ok: true,
      requestId,
      durationMs: Date.now() - startedAt,
      profiles: hydrated,
      connectedPlatforms: connectedAccounts.map((a) => ({
        platform: a.provider,
        accountName: a.accountName,
      })),
      currentSettings,
      playbookPreview,
      telemetryStatus: {
        hasSavedProfiles: hydrated.length > 0,
        needsRefresh,
        connectedCount: connectedAccounts.length,
        totalRenderedVideos: recentVideosCount,
      },
    });
  } catch (err: unknown) {
    console.error(`[AUTOPILOT ANALYZE GET FAILED] requestId=${requestId}`, err);
    return NextResponse.json(
      {
        ok: false,
        requestId,
        code: "ANALYZE_FETCH_FAILED",
        error: "Failed to load saved channel intelligence.",
        durationMs: Date.now() - startedAt,
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const analysisId = randomUUID();
  const startedAt = Date.now();

  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json(
      { ok: false, analysisId, code: "UNAUTHORIZED", error: "Authentication required." },
      { status: 401 }
    );
  }

  const parsedBody = await readJsonBody(request);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { ok: false, analysisId, code: "INVALID_JSON", error: "Malformed JSON payload." },
      { status: 400 }
    );
  }

  const rawBody = parsedBody.body;
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json(
      { ok: false, analysisId, code: "INVALID_BODY", error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const body = rawBody as {
    platform?: string;
    applyToSettings?: boolean;
    forceRefresh?: boolean;
  };

  let targetPlatform: SupportedPlatform | undefined;
  if (body.platform !== undefined && body.platform !== null && body.platform !== "") {
    const normalizedPlat = String(body.platform).trim().toLowerCase() as SupportedPlatform;
    if (!SUPPORTED_PLATFORMS.includes(normalizedPlat)) {
      return NextResponse.json(
        {
          ok: false,
          analysisId,
          code: "INVALID_PLATFORM",
          error: `Unsupported platform "${body.platform}". Use "youtube" or "instagram".`,
        },
        { status: 400 }
      );
    }
    targetPlatform = normalizedPlat;
  }

  const activeStartedAt = activeScans.get(userId);
  if (activeStartedAt && Date.now() - activeStartedAt < ACTIVE_SCAN_TIMEOUT_MS) {
    return NextResponse.json(
      {
        ok: false,
        analysisId,
        code: "SCAN_IN_PROGRESS",
        error: "A channel analysis is already running. Please wait a few seconds.",
      },
      { status: 409 }
    );
  }

  // Scan cooldown. It applies to forceRefresh too (the page always sends it), otherwise repeated
  // clicks would burn the shared YouTube / Instagram API quota.
  const latestProfile = await prisma.channelProfile
    .findFirst({
      where: { userId, ...(targetPlatform ? { platform: targetPlatform } : {}) },
      orderBy: { lastAnalyzedAt: "desc" },
      select: { lastAnalyzedAt: true },
    })
    .catch(() => null);

  const lastScanAt = Math.max(lastScanStart.get(userId) ?? 0, latestProfile?.lastAnalyzedAt.getTime() ?? 0);
  if (lastScanAt && Date.now() - lastScanAt < MIN_SCAN_INTERVAL_MS) {
    const retryAfterSec = Math.max(1, Math.ceil((MIN_SCAN_INTERVAL_MS - (Date.now() - lastScanAt)) / 1000));
    return NextResponse.json(
      {
        ok: false,
        analysisId,
        code: "RATE_LIMITED",
        retryAfterSec,
        error: `Channel was just analyzed. Wait ${retryAfterSec}s before scanning again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      }
    );
  }

  activeScans.set(userId, Date.now());

  try {
    const [connectedAccounts, previousProfiles] = await Promise.all([
      prisma.socialAccount.findMany({
        where: {
          userId,
          isConnected: true,
          ...(targetPlatform ? { provider: targetPlatform } : {}),
        },
        select: { provider: true, accountName: true },
      }),
      prisma.channelProfile.findMany({
        where: { userId },
        orderBy: { lastAnalyzedAt: "desc" },
      }),
    ]);

    if (connectedAccounts.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          analysisId,
          code: "NO_CONNECTED_PLATFORM",
          error: targetPlatform
            ? `No connected ${targetPlatform} account found. Connect it before running analysis.`
            : "Connect YouTube or Instagram before running channel intelligence.",
        },
        { status: 400 }
      );
    }

    // From here on a real API scan happens, so it counts towards the cooldown.
    lastScanStart.set(userId, Date.now());

    const result = await analyzeUserChannels(userId, targetPlatform);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          analysisId,
          code: "UPSTREAM_ANALYSIS_ERROR",
          error: result.error,
          warnings: result.warnings ?? [],
          durationMs: Date.now() - startedAt,
        },
        { status: 400 }
      );
    }

    const report = result.report;
    const reportExtra = report as unknown as {
      platformsAnalyzed?: PlatformTelemetryLike[];
      underperforming?: string[];
      warnings?: string[];
    };
    const extraWarnings: string[] = [];
    let updatedSettings: any = null;

    const existing = await prisma.autopilotSettings.findUnique({ where: { userId } });
    const resolvedNiche = resolveIntelligentCategory(report.detectedNiche, report.subCategory);
    const nicheAligned = resolvedNiche.matchedVia !== "none";

    const category = nicheAligned
      ? resolvedNiche.category
      : existing?.category || "psychology";
    const subCategory = nicheAligned
      ? resolvedNiche.subCategory
      : resolvedNiche.subCategory || existing?.subCategory || "psychology_shorts";

    if (!nicheAligned) {
      extraWarnings.push(
        `Detected niche "${report.detectedNiche}" is outside preset Studio categories; kept "${category}".`
      );
    }

    const playbook = getNichePlaybook(category);
    const platformsList = Array.isArray(reportExtra.platformsAnalyzed) ? reportExtra.platformsAnalyzed : [];

    const scoredOutliers = scoreOutliers(platformsList);
    const sampleTitles = scoredOutliers.map((o) => o.title);
    const inferredLangStats = detectLanguageFromSamples(sampleTitles);

    const normalizedLang = normalizeLanguageCode(report.audienceLanguage);
    const inferredLang =
      sampleTitles.length > 0 ? normalizeLanguageCode(String(inferredLangStats.language || "")) : null;
    const existingLang = normalizeLanguageCode(existing?.language);
    const language: SupportedLanguage = normalizedLang || inferredLang || existingLang || "hi";

    if (!normalizedLang && report.audienceLanguage) {
      extraWarnings.push(
        `Detected language "${report.audienceLanguage}" normalized to "${language.toUpperCase()}".`
      );
    }

    const synthesis = buildCrossChannelSynthesis(platformsList, report.recommendedCron, nicheAligned);

    if (report.recommendedCron && !parseCron(report.recommendedCron)) {
      extraWarnings.push(`Suggested cron "${report.recommendedCron}" was invalid and was ignored.`);
    }

    // What the analysis recommends versus what actually gets saved are different things.
    // A schedule the user already chose is never overwritten by an automatic scan; only a missing
    // schedule or the old 11:30 PM IST default is replaced.
    const recommendedCron = synthesis.suggestedCronUtc || playbook.recommendedCronUtc;
    const existingCron =
      existing?.cronSchedule &&
      existing.cronSchedule !== OLD_UTC_DEFAULT_CRON &&
      parseCron(existing.cronSchedule)
        ? existing.cronSchedule
        : null;
    const cronSchedule = existingCron ?? recommendedCron;

    if (existingCron && existingCron !== recommendedCron) {
      extraWarnings.push(
        `Kept your current schedule "${existingCron}". The analysis suggests "${recommendedCron}" if you want to switch.`
      );
    }

    const enrichedBestTopics = dedupeStrings(
      [...(Array.isArray(report.bestTopics) ? report.bestTopics : []), ...playbook.bestTopics],
      8
    );
    const enrichedWinningHooks = dedupeStrings(
      [...(Array.isArray(report.winningHooks) ? report.winningHooks : []), ...playbook.winningHooks],
      8
    );
    const enrichedHookFormulas = dedupeStrings(
      [...(Array.isArray(report.hookFormulas) ? report.hookFormulas : []), ...playbook.hookFormulas],
      6
    );
    const enrichedContentGaps = dedupeStrings(
      [...(Array.isArray(report.contentGaps) ? report.contentGaps : []), ...playbook.contentGaps],
      6
    );
    const enrichedUnderperforming = dedupeStrings(
      [
        ...(Array.isArray(reportExtra.underperforming) ? reportExtra.underperforming : []),
        ...playbook.underperformingAngles,
      ],
      6
    );
    const enrichedCalendarPlan = dedupeStrings(
      [...(Array.isArray(report.calendarPlan) ? report.calendarPlan : []), ...playbook.calendarPlan],
      7
    );

    // Compare like with like: the previous scan is enriched the same way as the new one.
    const prevHydrated = previousProfiles[0]
      ? enrichWithPlaybook(hydrateProfileRow(previousProfiles[0]))
      : null;

    // A niche that did not match any preset must not be presented as a confident detection.
    const nicheConfidence = Math.min(
      97,
      Math.max(
        30,
        (nicheAligned ? 74 : 40) +
          (resolvedNiche.matchedVia === "direct" ? 6 : 0) +
          Math.min(12, scoredOutliers.length * 2) +
          (platformsList.length > 1 ? 4 : 0)
      )
    );

    const deltaComparison = {
      hadPreviousScan: Boolean(prevHydrated),
      previousNiche: prevHydrated?.detectedNiche || null,
      nicheChanged: prevHydrated ? prevHydrated.detectedNiche !== category : false,
      previousScore: prevHydrated?.intelligenceScore || 0,
      newScore: computeProfileCompletenessScore({
        bestTopics: enrichedBestTopics,
        contentGaps: enrichedContentGaps,
        winningHooks: enrichedWinningHooks,
        hookFormulas: enrichedHookFormulas,
        calendarPlan: enrichedCalendarPlan,
        contentStyle: report.contentStyle || playbook.contentStyle,
      }),
    };

    const shouldApply = body.applyToSettings !== false;
    if (shouldApply) {
      updatedSettings = await prisma.autopilotSettings.upsert({
        where: { userId },
        update: { category, subCategory, language, cronSchedule },
        create: {
          userId,
          category,
          subCategory,
          language,
          cronSchedule,
          isAutoApprove: false,
          isActive: false,
        },
      });

      await prisma.notification
        .create({
          data: {
            userId,
            type: "autopilot_analyzed",
            title: `Channel Intelligence Updated (${category.toUpperCase()})`,
            message: `Detected ${category}/${subCategory} (${language.toUpperCase()}) across ${connectedAccounts.length} channel(s) with ${nicheConfidence}% confidence.`,
            link: "/dashboard/autopilot",
          },
        })
        .catch(() => undefined);
    }

    const reportWarnings = reportExtra.warnings ?? [];

    return NextResponse.json(
      {
        ok: true,
        analysisId,
        durationMs: Date.now() - startedAt,
        analyzedAt: new Date().toISOString(),
        appliedToSettings: shouldApply,
        detectedNiche: category,
        subCategory,
        audienceLanguage: language,
        contentStyle: report.contentStyle || playbook.contentStyle,
        audiencePersona: playbook.audiencePersona,
        visualDirection: playbook.visualDirection,
        pacingBpmLabel: playbook.pacingBpmLabel,
        nicheConfidence,
        languageDiagnostics: inferredLangStats,
        recommendedCron,
        bestTopics: enrichedBestTopics,
        winningHooks: enrichedWinningHooks,
        hookFormulas: enrichedHookFormulas,
        contentGaps: enrichedContentGaps,
        underperforming: enrichedUnderperforming,
        calendarPlan: enrichedCalendarPlan,
        scoredOutliers,
        deltaComparison,
        resolutionMeta: {
          category,
          subCategory,
          matchedVia: resolvedNiche.matchedVia,
          language,
          // This is the schedule that is actually saved (may differ from recommendedCron).
          cronSchedule,
        },
        synthesis,
        platformsAnalyzed: platformsList,
        warnings: [...reportWarnings, ...extraWarnings],
        settings: updatedSettings,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    console.error(`[AUTOPILOT ANALYZE FAILED] analysisId=${analysisId}`, err);
    const msg = err instanceof Error ? err.message : "Channel analysis failed. Please try again.";
    return NextResponse.json(
      {
        ok: false,
        analysisId,
        code: "INTERNAL_ANALYSIS_ERROR",
        error: msg,
        durationMs: Date.now() - startedAt,
      },
      { status: 500 }
    );
  } finally {
    activeScans.delete(userId);
  }
}

export async function DELETE(request: NextRequest) {
  const requestId = randomUUID();
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json(
        { ok: false, requestId, code: "UNAUTHORIZED", error: "Authentication required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const platform = searchParams.get("platform")?.trim().toLowerCase();

    const deleted = await prisma.channelProfile.deleteMany({
      where: {
        userId,
        ...(platform ? { platform } : {}),
      },
    });

    return NextResponse.json({
      ok: true,
      requestId,
      deletedCount: deleted.count,
      clearedPlatform: platform || "all",
    });
  } catch (err: unknown) {
    console.error(`[AUTOPILOT ANALYZE DELETE FAILED] requestId=${requestId}`, err);
    return NextResponse.json(
      {
        ok: false,
        requestId,
        code: "ANALYZE_DELETE_FAILED",
        error: "Failed to reset channel intelligence cache.",
      },
      { status: 500 }
    );
  }
}