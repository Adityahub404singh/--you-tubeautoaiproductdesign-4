import { prisma } from "@/lib/prisma";
import { routeAIRequest } from "@/lib/ai/router";
import { resolveProductionEngine } from "@/lib/ai/production-engines";
import { reserveCredits, refundCredits } from "@/lib/billing/credits";
import { resolveStudioSelection } from "@/lib/category-registry.mjs";
import { getQueue } from "@/lib/studio-queue";

type ConnectedAccountRow = { provider: string; accountName: string };
type ConceptRow = { topic: string };
type ChannelProfileRow = {
  platform: string;
  detectedNiche: string;
  audienceLanguage: string;
  contentStyle: string;
  bestTopicsJson: string;
  underperformingJson: string;
  contentGapsJson: string;
  calendarPlanJson: string;
};

export type GeneratedConceptCandidate = {
  topic: string;
  hook: string;
  title: string;
  angle: string;
  retentionScore: number;
  hashtags: string[];
  scriptBeats: Array<{
    secondRange: string;
    narration: string;
    visualCue: string;
  }>;
  fullNarrationScript: string;
  thumbnailPrompt: string;
};

export type AutopilotExecutionOptions = {
  userId: string;
  source: "autopilot" | "autopilot_cron";
  forceManualTest?: boolean;
  allowConcurrent?: boolean;
  overrideCategory?: string;
  overrideSubCategory?: string;
  overrideLanguage?: string;
  durationSec?: number;
};

function safeParseArray(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((item: unknown) => String(item)) : [];
  } catch {
    return [];
  }
}

function parseAiJson(raw: string): unknown {
  const text = String(raw || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:json)?\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  try {
    return JSON.parse(text);
  } catch {
    const s = text.indexOf("{");
    const e = text.lastIndexOf("}");
    if (s !== -1 && e > s) {
      try {
        return JSON.parse(text.slice(s, e + 1));
      } catch {
        // fall through to the error below
      }
    }
  }
  throw new AutopilotPipelineError("AI returned an unreadable script. Credits were refunded; please try again.", 502);
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097F\s]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function computeTopicSimilarity(candidate: string, pastTopics: string[]): number {
  const candTokens = tokenize(candidate);
  if (candTokens.size === 0) return 0;
  let maxSim = 0;
  for (const past of pastTopics) {
    const pastTokens = tokenize(past);
    if (pastTokens.size === 0) continue;
    let overlap = 0;
    for (const tok of candTokens) {
      if (pastTokens.has(tok)) overlap += 1;
    }
    const union = new Set([...candTokens, ...pastTokens]).size;
    const jaccard = union > 0 ? overlap / union : 0;
    if (jaccard > maxSim) maxSim = jaccard;
  }
  return maxSim;
}

export class AutopilotPipelineError extends Error {
  status: number;
  extra?: Record<string, unknown>;
  constructor(message: string, status: number, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const runningUsers = new Set<string>();

export async function executeAutopilotRun(opts: AutopilotExecutionOptions) {
  const { userId } = opts;
  if (runningUsers.has(userId) && !opts.allowConcurrent) {
    throw new AutopilotPipelineError("An Autopilot run is already starting for this account. Please wait a moment.", 409);
  }
  runningUsers.add(userId);
  try {
    return await executeAutopilotRunInner(opts);
  } finally {
    runningUsers.delete(userId);
  }
}

async function executeAutopilotRunInner(opts: AutopilotExecutionOptions) {
  const { userId, source } = opts;

  const [settings, openCritical, connectedAccounts, channelProfiles, recentConcepts, recentProjects, activeJob] =
    await Promise.all([
      prisma.autopilotSettings.findUnique({ where: { userId } }),
      prisma.incident.findFirst({ where: { userId, status: "open", severity: "critical" }, select: { details: true } }),
      prisma.socialAccount.findMany({ where: { userId, isConnected: true }, select: { provider: true, accountName: true } }),
      prisma.channelProfile.findMany({ where: { userId }, orderBy: { lastAnalyzedAt: "desc" } }),
      prisma.conceptHistory.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 40,
        select: { topic: true },
      }),
      prisma.project.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { title: true, topic: true },
      }),
      prisma.renderJob.findFirst({
        where: { userId, status: { in: ["queued", "active"] } },
        orderBy: { createdAt: "desc" },
        select: { id: true, projectId: true, status: true, stage: true, progress: true },
      }),
    ]);

  const typedAccounts: ConnectedAccountRow[] = connectedAccounts;
  const typedProfiles: ChannelProfileRow[] = channelProfiles;
  const typedConcepts: ConceptRow[] = recentConcepts;

  if (!settings?.isActive && !opts.forceManualTest) {
    throw new AutopilotPipelineError("Autopilot is currently paused. Enable it or trigger a manual test run.", 409);
  }

  if (openCritical) {
    throw new AutopilotPipelineError(`Autopilot blocked due to active safety incident: ${openCritical.details}`, 403);
  }

  if (typedAccounts.length === 0) {
    throw new AutopilotPipelineError("Connect YouTube or Instagram before running Autopilot.", 400);
  }

  if (activeJob && !opts.allowConcurrent) {
    throw new AutopilotPipelineError(
      "An Autopilot render is already in progress. Wait for it to finish or monitor it in Studio.",
      409,
      { activeJob }
    );
  }

  const primaryProfile = typedProfiles[0];
  const category = opts.overrideCategory || settings?.category || primaryProfile?.detectedNiche || "psychology";
  const subCategory = opts.overrideSubCategory || settings?.subCategory || "mindset_triggers";
  const language = opts.overrideLanguage || settings?.language || primaryProfile?.audienceLanguage || "hi";
  const targetDurationSec = Math.min(60, Math.max(25, Number(opts.durationSec || 45)));

  const selection = resolveStudioSelection(category, subCategory);
  if (!selection.ok) {
    console.warn("[AUTOPILOT] category/subcategory not recognised; falling back to psychology.", { category, subCategory });
  }
  const resolvedCategoryId = selection.ok ? selection.categoryKey : "psychology";
  const resolvedSubcategoryId = selection.ok ? selection.subcategoryId : "psychology";
  const enginePlan = resolveProductionEngine(resolvedCategoryId, resolvedSubcategoryId);

  const approvedVideosCount = await prisma.video.count({ where: { userId, adminApproved: true } }).catch(() => 0);
  const autoApprove = Boolean(settings?.isAutoApprove) && approvedVideosCount > 0;
  if (settings?.isAutoApprove && !autoApprove) {
    console.warn("[AUTOPILOT] auto-approve ignored: no admin-approved video on this account yet.", { userId });
  }

  let reservation: { source: "free_tier" | "paid_credits"; deducted: number };
  try {
    reservation = await reserveCredits({
      userId,
      creditsRequired: enginePlan.creditCost,
      description: `${source === "autopilot_cron" ? "Scheduled Autopilot" : "Autopilot run"} (${category}/${subCategory})`,
    });
  } catch (err: unknown) {
    const code = err instanceof Error ? err.message : "CREDIT_ERROR";
    if (code !== "INSUFFICIENT_CREDITS") console.error("[AUTOPILOT CREDIT ERROR]", err);
    throw new AutopilotPipelineError(
      code === "INSUFFICIENT_CREDITS" ? "Not enough video credits for Autopilot run." : "Credit check failed.",
      code === "INSUFFICIENT_CREDITS" ? 402 : 500
    );
  }

  let createdProjectId: string | null = null;
  try {
    const pastTopics = [
      ...typedConcepts.map((c: ConceptRow) => c.topic),
      ...recentProjects.map((p: { title: string; topic: string }) => `${p.title} ${p.topic}`),
    ];

    const bestTopics = typedProfiles.flatMap((p: ChannelProfileRow) => safeParseArray(p.bestTopicsJson)).slice(0, 8);
    const rawGapsAndHooks = typedProfiles.flatMap((p: ChannelProfileRow) => safeParseArray(p.contentGapsJson));
    const contentGaps = rawGapsAndHooks.filter((g) => !g.startsWith("HOOK:") && !g.startsWith("FORMULA:")).slice(0, 8);
    const winningHooks = rawGapsAndHooks.filter((g) => g.startsWith("HOOK:")).map((g) => g.replace(/^HOOK:\s*/, "")).slice(0, 5);
    const hookFormulas = rawGapsAndHooks.filter((g) => g.startsWith("FORMULA:")).map((g) => g.replace(/^FORMULA:\s*/, "")).slice(0, 4);
    const calendarPlan = typedProfiles.flatMap((p: ChannelProfileRow) => safeParseArray(p.calendarPlanJson)).slice(0, 7);
    const underperforming = typedProfiles.flatMap((p: ChannelProfileRow) => safeParseArray(p.underperformingJson)).slice(0, 6);

    const aiRes = await routeAIRequest({
      userId,
      operation: "script",
      jsonMode: true,
      systemInstruction:
        "You are an elite viral short-form showrunner for YouTube Shorts & Instagram Reels. Generate 3 distinct, non-repetitive short-form video candidates tailored to the channel's niche, winning topics, hook formulas, content gaps, and audience language. Each candidate must include a 5-beat retention script (pattern-interrupt hook, stakes, core insight, twist/proof, seamless loop ending) and visual scene cues. Never repeat avoidPastTopics or underperforming patterns. Return strict JSON: { candidates: Array<{ topic (string), hook (string), title (string), angle (string), retentionScore (number 1-100), hashtags (string[6]), scriptBeats: Array<{ secondRange (string), narration (string), visualCue (string) }>, fullNarrationScript (string), thumbnailPrompt (string) }> }.",
      prompt: JSON.stringify({
        category,
        subCategory,
        language,
        targetDurationSec,
        contentStyle: primaryProfile?.contentStyle || "High-retention short-form storytelling",
        targetPlatforms: typedAccounts.map((a: ConnectedAccountRow) => a.provider),
        bestTopics,
        contentGaps,
        winningHooks,
        hookFormulas,
        calendarPlan,
        avoidUnderperforming: underperforming,
        avoidPastTopics: pastTopics.slice(0, 35),
      }),
    });

    const parsed = parseAiJson(aiRes.text) as { candidates?: Array<Record<string, unknown>> } & Record<string, unknown>;
    const rawCandidates = Array.isArray(parsed.candidates) && parsed.candidates.length > 0 ? parsed.candidates : [parsed];

    const normalizedCandidates: GeneratedConceptCandidate[] = rawCandidates.map((item) => {
      const topic = String(item.topic || `${category} secret most people miss`).slice(0, 200);
      const hook = String(item.hook || topic).slice(0, 300);
      const title = String(item.title || topic).slice(0, 100);
      const angle = String(item.angle || "High-retention psychological reveal").slice(0, 180);
      const retentionScore = Math.min(100, Math.max(1, Number(item.retentionScore || 80)));
      const hashtags = Array.isArray(item.hashtags) ? item.hashtags.map((h: unknown) => String(h)).slice(0, 8) : [];
      const scriptBeats = Array.isArray(item.scriptBeats)
        ? item.scriptBeats.map((b: unknown) => {
            const beat = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
            return {
              secondRange: String(beat.secondRange || "0-9s"),
              narration: String(beat.narration || ""),
              visualCue: String(beat.visualCue || "Cinematic high-contrast vertical visual"),
            };
          })
        : [];
      const fullNarrationScript =
        String(item.fullNarrationScript || "").trim() ||
        scriptBeats.map((b) => b.narration).filter(Boolean).join(" ") ||
        `${hook}. ${topic}.`;
      const thumbnailPrompt = String(
        item.thumbnailPrompt || `Dramatic vertical 9:16 high-contrast thumbnail visual for: ${title}`
      ).slice(0, 300);

      return {
        topic,
        hook,
        title,
        angle,
        retentionScore,
        hashtags,
        scriptBeats,
        fullNarrationScript,
        thumbnailPrompt,
      };
    });

    const usableCandidates = normalizedCandidates.filter(
      (c) => c.fullNarrationScript.trim().split(/\s+/).length >= 25 && c.title.trim().length >= 5
    );
    if (usableCandidates.length === 0) {
      throw new Error("AI did not return a usable script (too short or empty).");
    }

    const rankedCandidates = usableCandidates
      .map((cand) => {
        const similarity = computeTopicSimilarity(`${cand.topic} ${cand.title}`, pastTopics);
        const adjustedScore = cand.retentionScore - Math.round(similarity * 60);
        return { cand, similarity, adjustedScore };
      })
      .sort((a, b) => b.adjustedScore - a.adjustedScore);

    const winner = rankedCandidates[0].cand;

    await prisma.category.upsert({
      where: { id: resolvedCategoryId },
      update: {},
      create: {
        id: resolvedCategoryId,
        name: resolvedCategoryId.replace(/_/g, " ").replace(/\b\w/g, (ch: string) => ch.toUpperCase()),
      },
    });
    await prisma.subcategory.upsert({
      where: { id: resolvedSubcategoryId },
      update: {},
      create: {
        id: resolvedSubcategoryId,
        categoryId: resolvedCategoryId,
        name: resolvedSubcategoryId.replace(/_/g, " ").replace(/\b\w/g, (ch: string) => ch.toUpperCase()),
      },
    });

    const project = await prisma.project.create({
      data: {
        userId,
        title: winner.title,
        topic: winner.topic,
        categoryId: resolvedCategoryId,
        subcategoryId: resolvedSubcategoryId,
        language,
        targetDurationSec,
        formatPresetId: "vertical-1080",
        status: "queued",
        settingsJson: JSON.stringify({
          source,
          isAutoApprove: Boolean(autoApprove),
          enginePlan,
          hook: winner.hook,
          angle: winner.angle,
          hashtags: winner.hashtags,
          scriptBeats: winner.scriptBeats,
          fullNarrationScript: winner.fullNarrationScript,
          thumbnailPrompt: winner.thumbnailPrompt,
          candidateCountEvaluated: rankedCandidates.length,
          noveltyScore: Number((1 - rankedCandidates[0].similarity).toFixed(2)),
          connectedPlatforms: typedAccounts.map((a: ConnectedAccountRow) => a.provider),
        }),
      },
    });

    createdProjectId = project.id;

    await prisma.conceptHistory
      .create({ data: { userId, category, subCategory, topic: winner.topic, hook: winner.hook } })
      .catch((e: unknown) => console.warn("[AUTOPILOT] conceptHistory save failed", e));

    const createdPublishRecords: Array<{ id: string; platform: string; state: string }> = [];
    for (const acc of typedAccounts) {
      const platformHashtags =
        acc.provider === "youtube"
          ? [...new Set([...winner.hashtags, "#Shorts"])].slice(0, 8)
          : [...new Set([...winner.hashtags, "#Reels", "#Explore"])].slice(0, 10);

      const pub = await prisma.publishRecord.create({
        data: {
          projectId: project.id,
          userId,
          platform: acc.provider,
          state: "rendering", // render queue sets preview/approved when the video is ready
          userApproved: Boolean(autoApprove),
          scheduledAt: new Date(),
          metadataJson: JSON.stringify({
            title: winner.title,
            hook: winner.hook,
            topic: winner.topic,
            angle: winner.angle,
            language,
            hashtags: platformHashtags,
            scriptBeats: winner.scriptBeats,
            thumbnailPrompt: winner.thumbnailPrompt,
            accountName: acc.accountName,
            engineId: enginePlan.engineId,
          }),
        },
      });
      createdPublishRecords.push({ id: pub.id, platform: pub.platform, state: pub.state });
    }

    const renderRequestPayload = {
      projectId: project.id,
      topic: winner.topic,
      hook: winner.hook,
      title: winner.title,
      script: winner.fullNarrationScript,
      scriptBeats: winner.scriptBeats,
      hashtags: winner.hashtags,
      thumbnailPrompt: winner.thumbnailPrompt,
      category: resolvedCategoryId,
      subcategory: resolvedSubcategoryId,
      subCategory,
      language,
      videoType: "shorts",
      aspectRatio: "9:16",
      duration: targetDurationSec,
      strictNoSlideshowFallback: enginePlan.strictNoSlideshowFallback,
      productionEngineId: enginePlan.engineId,
      source,
    };

    const job = await getQueue().submit({
      projectId: project.id,
      userId,
      request: renderRequestPayload,
      payload: {
        ...renderRequestPayload,
        creditReservation: reservation,
      },
    });

    await prisma.notification.create({
      data: {
        userId,
        type: "autopilot_queued",
        title: `Autopilot Started: ${winner.title}`,
        message: autoApprove
          ? "Rendering started. Auto-publish is active once quality checks pass."
          : "Rendering started. Video will wait in Approvals before publishing.",
        link: "/dashboard/studio",
      },
    }).catch(() => undefined);

    return {
      ok: true,
      projectId: project.id,
      jobId: job.id,
      topic: winner.topic,
      hook: winner.hook,
      title: winner.title,
      angle: winner.angle,
      hashtags: winner.hashtags,
      scriptBeats: winner.scriptBeats,
      fullNarrationScript: winner.fullNarrationScript,
      noveltyScore: Number((1 - rankedCandidates[0].similarity).toFixed(2)),
      enginePlan,
      requiresApproval: !autoApprove,
      publishRecords: createdPublishRecords,
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : "AUTOPILOT_RUN_FAILED";
    if (createdProjectId) {
      await prisma.publishRecord
        .updateMany({ where: { projectId: createdProjectId, userId }, data: { state: "failed" } })
        .catch(() => undefined);
      await prisma.project
        .update({ where: { id: createdProjectId }, data: { status: "failed" } })
        .catch(() => undefined);
    }
    let creditsRefunded = true;
    try {
      await refundCredits({ userId, source: reservation.source, amount: reservation.deducted, reason });
    } catch (refundErr) {
      creditsRefunded = false;
      console.error("[AUTOPILOT REFUND FAILED]", refundErr);
    }
    console.error("[AUTOPILOT RUN FAILED]", err);
    throw new AutopilotPipelineError(reason, err instanceof AutopilotPipelineError ? err.status : 500, { creditsRefunded });
  }
}