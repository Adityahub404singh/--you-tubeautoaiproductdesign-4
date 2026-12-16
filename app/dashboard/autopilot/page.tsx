"use client";

import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Bot,
  RefreshCw,
  LoaderCircle,
  CheckCircle2,
  AlertTriangle,
  Youtube,
  Instagram,
  ShieldCheck,
  CalendarClock,
  ArrowRight,
  Film,
  Layers,
  Sparkles,
  Zap,
  SlidersHorizontal,
  Eye,
  Clock,
  Check,
  X,
  Copy,
  BarChart3,
  Cpu,
  Radio,
  FileVideo,
  Wand2,
  Activity,
  Lock,
  Unlock,
  ChevronRight,
  Download,
  History,
  Gauge,
  Rocket,
  FileText,
} from "lucide-react";
import {
  ActiveTab,
  ActivityLogEntry,
  AutopilotRunReport,
  AutopilotSettingsState,
  CATEGORIES,
  CRON_PRESETS,
  ChannelProfileSummary,
  DbVideoRecord,
  DeepAnalysisReport,
  INITIAL_SETTINGS,
  PIPELINE_STAGES,
  QUICK_LAUNCH_RECIPES,
  ReadinessState,
  RenderHistoryItem,
  SUBTOPIC_SUGGESTIONS,
  VaultFilter,
  formatIstClock,
  formatRelativeTime,
  getNextCronInfo,
  isJobDone,
  resolveStageIndex,
} from "@/components/autopilot/autopilotData";
import { AutopilotSubPanels } from "@/components/autopilot/AutopilotVaultAndIntelligence";
import { LiveStudioNextDeck } from "@/components/autopilot/LiveStudioNextDeck";
import { NeonOverviewDeck } from "@/components/autopilot/NeonOverviewDeck";
import { NeonProUpgradeModal, ActiveSubscriptionState } from "@/components/autopilot/NeonProUpgradeModal";
import { SUBSCRIPTION_PLANS } from "@/lib/monetization/plans";
import {
  DEFAULT_STUDIO_CUSTOMIZATION,
  FaceAvatarStudioPanel,
  StudioCustomization,
  VideoBasisAndQualityCard,
  VoiceStudioPanel,
} from "@/components/autopilot/AutopilotCreatorStudios";

const PEAK_IST_CRON = "30 12 * * *"; // 6:00 PM IST = 12:30 UTC
const OLD_UTC_DEFAULT_CRON = "0 18 * * *"; // 11:30 PM IST

const FALLBACK_PSYCHOLOGY_PLAN = [
  "Mon (6:00 PM IST): Silent Confidence - 3 Body Language Signs People Notice First",
  "Tue (6:00 PM IST): Dark Psychology - How Subtle Mirroring Builds Instant Trust",
  "Wed (9:00 PM IST): Overthinking Cure - The 5-Second Brain Reset Rule",
  "Thu (6:00 PM IST): First Impression - What People Judge in the First 4 Seconds",
  "Fri (6:00 PM IST): High-Value Boundaries - Saying No Without Explaining Yourself",
  "Sat (11:00 AM IST): Spotlight Effect - Why Your Embarrassing Moments Are Forgotten",
  "Sun (6:00 PM IST): Weekly Recap - 3 Mindset Shifts That Upgrade Your Aura",
];

function settingsFingerprint(s: AutopilotSettingsState): string {
  return JSON.stringify([
    s.category,
    s.subCategory,
    s.language,
    s.cronSchedule,
    Boolean(s.isAutoApprove),
    Boolean(s.isActive),
  ]);
}

/* ============================================================================
   ROBUST API PAYLOAD UNWRAPPERS & NORMALIZERS (FIXES MISSING/EMPTY DATA)
   ============================================================================ */

function unwrapArrayPayload<T = Record<string, unknown>>(
  raw: unknown,
  candidateKeys: string[]
): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;

  for (const key of candidateKeys) {
    if (Array.isArray(obj[key])) return obj[key] as T[];
  }
  if (obj.data && typeof obj.data === "object") {
    const dataObj = obj.data as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    for (const key of candidateKeys) {
      if (Array.isArray(dataObj[key])) return dataObj[key] as T[];
    }
  }
  return [];
}

function normalizeDbVideoRecord(raw: Record<string, unknown>, idx: number): DbVideoRecord {
  const checkpoint =
    raw.checkpoint && typeof raw.checkpoint === "object"
      ? (raw.checkpoint as Record<string, unknown>)
      : undefined;
  const result =
    checkpoint?.result && typeof checkpoint.result === "object"
      ? (checkpoint.result as Record<string, unknown>)
      : undefined;

  const resolvedUrl = String(
    raw.videoFileUrl ||
      raw.cloudUrl ||
      raw.videoUrl ||
      raw.outputUrl ||
      checkpoint?.videoUrl ||
      result?.videoUrl ||
      result?.outputUrl ||
      ""
  ).trim();

  const resolvedYoutubeUrl = String(
    raw.youtubeUrl ||
      (raw.youtubeVideoId ? `https://www.youtube.com/watch?v=${raw.youtubeVideoId}` : "")
  ).trim();

  const resolvedStatus = String(
    raw.status || (raw.adminApproved ? "approved" : "pending-approval")
  ).toLowerCase();

  return {
    ...(raw as unknown as DbVideoRecord),
    id: String(raw.id || raw._id || `vid-${idx + 1}`),
    title: String(raw.title || raw.topic || checkpoint?.title || `Autopilot Short #${idx + 1}`),
    topic: String(raw.topic || raw.title || "Autopilot Generated"),
    subCategory: String(raw.subCategory || raw.category || "shorts"),
    script: (raw.script || raw.description || checkpoint?.script || null) as string | null,
    hook: (raw.hook || checkpoint?.hook || null) as string | null,
    videoFileUrl: resolvedUrl || null,
    youtubeUrl: resolvedYoutubeUrl || null,
    status: resolvedStatus,
    adminApproved: Boolean(
      raw.adminApproved || resolvedStatus === "approved" || resolvedStatus === "published" || resolvedStatus === "live"
    ),
    createdAt: String(raw.createdAt || raw.uploadedAt || raw.updatedAt || new Date().toISOString()),
  };
}

function normalizeRenderJobRecord(raw: Record<string, unknown>, idx: number): RenderHistoryItem {
  const checkpoint =
    raw.checkpoint && typeof raw.checkpoint === "object"
      ? (raw.checkpoint as Record<string, unknown>)
      : {};
  const meta =
    raw.meta && typeof raw.meta === "object" ? (raw.meta as Record<string, unknown>) : {};

  return {
    ...(raw as unknown as RenderHistoryItem),
    id: String(raw.id || raw.jobId || `job-${idx + 1}`),
    status: String(raw.status || raw.state || "queued"),
    stage: String(raw.stage || raw.currentStage || "rendering"),
    progress: typeof raw.progress === "number" ? raw.progress : isJobDone(String(raw.status)) ? 100 : 25,
    createdAt: String(raw.createdAt || raw.updatedAt || new Date().toISOString()),
    errorCode: (raw.errorCode || raw.error || null) as string | null,
    checkpoint: {
      ...checkpoint,
      source: String(checkpoint.source || raw.source || meta.source || "autopilot"),
      title: String(checkpoint.title || raw.title || meta.title || ""),
      topic: String(checkpoint.topic || raw.topic || meta.topic || ""),
      videoUrl: String(
        checkpoint.videoUrl || raw.videoUrl || raw.outputUrl || raw.videoFileUrl || ""
      ),
    },
  };
}

export default function AutopilotCommandCenterPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("command");
  const [settings, setSettings] = useState<AutopilotSettingsState>(INITIAL_SETTINGS);
  const [savedSettings, setSavedSettings] = useState<AutopilotSettingsState>(INITIAL_SETTINGS);
  const [readiness, setReadiness] = useState<ReadinessState | null>(null);
  const [profile, setProfile] = useState<ChannelProfileSummary | null>(null);
  const [ytStatus, setYtStatus] = useState<{
    connected: boolean;
    channelName?: string;
    subscribers?: number;
  } | null>(null);
  const [igStatus, setIgStatus] = useState<{
    connected: boolean;
    username?: string;
    followers?: number;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [runningNow, setRunningNow] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [istNowMs, setIstNowMs] = useState<number>(() => Date.now());

  const [error, setError] = useState("");
  const [bannerMsg, setBannerMsg] = useState("");
  const [analysisReport, setAnalysisReport] = useState<DeepAnalysisReport | null>(null);
  const [runReport, setRunReport] = useState<AutopilotRunReport | null>(null);
  const [liveJobStatus, setLiveJobStatus] = useState<{
    status: string;
    stage?: string;
    progress?: number;
    videoUrl?: string;
    errorCode?: string | null;
  } | null>(null);

  const [recentJobs, setRecentJobs] = useState<RenderHistoryItem[]>([]);
  const [rawDbVideos, setRawDbVideos] = useState<DbVideoRecord[]>([]);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [vaultFilter, setVaultFilter] = useState<VaultFilter>("all");
  const [vaultSearch, setVaultSearch] = useState("");
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);

  const [previewVideo, setPreviewVideo] = useState<{
    id?: string;
    title: string;
    url: string;
    script?: string | null;
    hook?: string | null;
    adminApproved?: boolean;
  } | null>(null);

  const [inspectVideo, setInspectVideo] = useState<DbVideoRecord | null>(null);

  const [showRunOverrides, setShowRunOverrides] = useState(false);
  const [overrideDuration, setOverrideDuration] = useState<number>(45);
  const [allowConcurrent, setAllowConcurrent] = useState<boolean>(false);

    const [customIstHour, setCustomIstHour] = useState<number>(18);
  const [customIstMinute, setCustomIstMinute] = useState<number>(0);
  const [studioCustom, setStudioCustom] = useState<StudioCustomization>(DEFAULT_STUDIO_CUSTOMIZATION);
  const [subscription, setSubscription] = useState<ActiveSubscriptionState>({
    tier: "FREE",
    cycle: "monthly",
    status: "FREE",
  });
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  useEffect(() => {
    try {
      const savedSub = localStorage.getItem("ytauto_pro_subscription_v1");
      if (savedSub) {
        const parsed = JSON.parse(savedSub);
        if (parsed && typeof parsed === "object" && parsed.tier) {
          setSubscription(parsed);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ytauto_studio_v4_custom");
      if (saved) setStudioCustom((prev) => ({ ...prev, ...JSON.parse(saved) }));
    } catch {}
  }, []);

  const updateStudioCustom = useCallback((patch: Partial<StudioCustomization>) => {
    setStudioCustom((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem("ytauto_studio_v4_custom", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const saveStudioCustom = useCallback(() => {
    try {
      localStorage.setItem("ytauto_studio_v4_custom", JSON.stringify(studioCustom));
    } catch {}
    setBannerMsg("Studio Format, Voice & Face Overlay settings saved and synced with Autopilot!");
  }, [studioCustom]);

  const terminalLoggedRef = useRef<string | null>(null);

  const isDirty = useMemo(
    () => settingsFingerprint(settings) !== settingsFingerprint(savedSettings),
    [settings, savedSettings]
  );

  const pushActivityLog = useCallback(
    (type: ActivityLogEntry["type"], title: string, detail: string) => {
      setActivityLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          type,
          title,
          detail,
        },
        ...prev.slice(0, 39),
      ]);
    },
    []
  );

  useEffect(() => {
    const timer = setInterval(() => setIstNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (previewVideo) setPreviewVideo(null);
        if (inspectVideo) setInspectVideo(null);
        return;
      }
      if (e.altKey && ["1", "2", "3", "4", "5"].includes(e.key)) {
        e.preventDefault();
        const tabMap: Record<string, ActiveTab> = {
          "1": "command",
          "2": "vault",
          "3": "intelligence",
          "4": "schedule",
          "5": "logs",
        };
        setActiveTab(tabMap[e.key]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewVideo, inspectVideo]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const dbVideos = useMemo(() => {
    const counts: Record<string, number> = {};
    return rawDbVideos.map((v) => {
      const key = (v.title || "").trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
      return { ...v, duplicateIndex: counts[key] };
    });
  }, [rawDbVideos]);

  const loadDbVideos = useCallback(async () => {
    try {
      const r = await fetch("/api/db/videos", { cache: "no-store" });
      if (!r.ok) return;
      const payload = await r.json().catch(() => null);
      const list = unwrapArrayPayload<Record<string, unknown>>(payload, [
        "videos",
        "items",
        "records",
        "rows",
      ]);
      // Keep ALL valid database videos (do not silently drop rows if URL field has an alternate key)
      const normalized = list.map((row, idx) => normalizeDbVideoRecord(row, idx));
      setRawDbVideos(normalized);
    } catch {
      // ignore transient network error
    }
  }, []);

  const loadJobs = useCallback(async () => {
    try {
      const r = await fetch("/api/studio/renders", { cache: "no-store" });
      if (!r.ok) return;
      const payload = await r.json().catch(() => null);
      const list = unwrapArrayPayload<Record<string, unknown>>(payload, [
        "jobs",
        "renders",
        "items",
        "queue",
      ]);
      const normalized = list.map((row, idx) => normalizeRenderJobRecord(row, idx));
      const autoJobs = normalized.filter((j) => {
        const src = String(j.checkpoint?.source || "").toLowerCase();
        return !src || src.includes("autopilot") || src.includes("studio");
      });
      setRecentJobs((autoJobs.length > 0 ? autoJobs : normalized).slice(0, 20));
    } catch {
      // ignore transient network error
    }
  }, []);

  const refreshReadiness = useCallback(async () => {
    try {
      const r = await fetch("/api/autopilot/settings", { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json().catch(() => null);
      if (d?.readiness) setReadiness(d.readiness);
    } catch {
      // ignore
    }
  }, []);

  const loadAll = useCallback(
    async (opts?: { preserveEdits?: boolean; silent?: boolean }) => {
      if (!opts?.silent) setSyncingAll(true);
      try {
        const endpoints = [
          fetch("/api/autopilot/settings", { cache: "no-store" }),
          fetch("/api/autopilot/analyze", { cache: "no-store" }),
          fetch("/api/youtube/status", { cache: "no-store" }),
          fetch("/api/instagram/status", { cache: "no-store" }),
          fetch("/api/studio/renders", { cache: "no-store" }),
          fetch("/api/db/videos", { cache: "no-store" }),
        ];

        const settled = await Promise.allSettled(endpoints);
        const parseJson = async (idx: number) => {
          const item = settled[idx];
          if (item.status !== "fulfilled" || !item.value.ok) return null;
          return item.value.json().catch(() => null);
        };

        const [settingsRes, analyzeRes, ytRes, igRes, rendersRes, videosRes] = await Promise.all([
          parseJson(0),
          parseJson(1),
          parseJson(2),
          parseJson(3),
          parseJson(4),
          parseJson(5),
        ]);

        // 1. Autopilot Settings & Readiness
        const settingsObj = settingsRes?.settings || settingsRes?.data?.settings;
        if (settingsObj && typeof settingsObj === "object") {
          const loaded = { ...INITIAL_SETTINGS, ...settingsObj };
          setSavedSettings(loaded);
          if (!opts?.preserveEdits) {
            setSettings(loaded);
          }
        }
        const readinessObj = settingsRes?.readiness || settingsRes?.data?.readiness;
        if (readinessObj) setReadiness(readinessObj);

        const profileObj = settingsRes?.channelProfile || settingsRes?.data?.channelProfile;
        if (profileObj) setProfile(profileObj);

        // 2. YouTube & Instagram Connection Status (supports nested shapes)
        if (ytRes) {
          const ytData = ytRes.data || ytRes;
          setYtStatus({
            connected: Boolean(ytData.connected || ytData.isConnected),
            channelName: ytData.channelName || ytData.channelTitle || ytData.title,
            subscribers: Number(ytData.subscribers ?? ytData.subscriberCount ?? 0),
          });
        } else {
          setYtStatus((prev) => prev || { connected: false });
        }

        if (igRes) {
          const igData = igRes.data || igRes;
          setIgStatus({
            connected: Boolean(igData.connected || igData.isConnected),
            username: igData.username || igData.handle,
            followers: Number(igData.followers ?? igData.followersCount ?? 0),
          });
        } else {
          setIgStatus((prev) => prev || { connected: false });
        }

        // 3. Channel Intelligence Analysis Report
        const profilesList = unwrapArrayPayload<Record<string, unknown>>(analyzeRes, [
          "profiles",
          "channels",
          "items",
        ]);
        if (profilesList.length > 0) {
          const p0 = profilesList[0];
          setAnalysisReport({
            detectedNiche: String(p0.detectedNiche || settingsObj?.category || "psychology"),
            subCategory: String(settingsObj?.subCategory || p0.subCategory || "Psychology Facts"),
            audienceLanguage: String(p0.audienceLanguage || settingsObj?.language || "hi"),
            contentStyle: String(p0.contentStyle || "High-Retention Vertical Shorts"),
            recommendedCron: String(settingsObj?.cronSchedule || PEAK_IST_CRON),
            nicheConfidence: Number(p0.intelligenceScore ?? p0.nicheConfidence ?? 92),
            bestTopics: (p0.bestTopics as string[]) || [],
            underperforming: (p0.underperforming as string[]) || [],
            contentGaps: (p0.contentGaps as string[]) || [],
            winningHooks: (p0.winningHooks as string[]) || [],
            hookFormulas: (p0.hookFormulas as string[]) || [],
            calendarPlan: (p0.calendarPlan as string[]) || [],
          });
        } else if (analyzeRes?.detectedNiche) {
          setAnalysisReport(analyzeRes as DeepAnalysisReport);
        }

        // 4. Studio Render Jobs
        const rawJobs = unwrapArrayPayload<Record<string, unknown>>(rendersRes, [
          "jobs",
          "renders",
          "items",
          "queue",
        ]);
        const normalizedJobs = rawJobs.map((row, idx) => normalizeRenderJobRecord(row, idx));
        const autoJobs = normalizedJobs.filter((j) => {
          const src = String(j.checkpoint?.source || "").toLowerCase();
          return !src || src.includes("autopilot") || src.includes("studio");
        });
        setRecentJobs((autoJobs.length > 0 ? autoJobs : normalizedJobs).slice(0, 20));

        // 5. DB Videos Vault (Keep ALL valid records so none disappear)
        const rawVids = unwrapArrayPayload<Record<string, unknown>>(videosRes, [
          "videos",
          "items",
          "records",
          "rows",
        ]);
        const normalizedVids = rawVids.map((row, idx) => normalizeDbVideoRecord(row, idx));
        setRawDbVideos(normalizedVids);

        setLastSyncedTime(
          new Date().toLocaleTimeString("en-IN", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );

        if (!opts?.silent) {
          pushActivityLog(
            "settings",
            "Command Center Synced",
            `Synced ${normalizedVids.length} vault videos & ${normalizedJobs.length} render jobs.`
          );
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Could not refresh your dashboard right now.";
        if (!opts?.silent) {
          setError(msg);
          pushActivityLog("error", "Sync Warning", msg);
        }
      } finally {
        setLoading(false);
        setSyncingAll(false);
      }
    },
    [pushActivityLog]
  );

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Background auto-refresh every 25s (preserves unsaved user edits)
  useEffect(() => {
    const interval = setInterval(() => {
      void loadAll({ preserveEdits: true, silent: true });
    }, 25000);
    return () => clearInterval(interval);
  }, [loadAll]);

  // Live render polling
  useEffect(() => {
    const jobId = runReport?.jobId;
    const runTitle = runReport?.title || "Autopilot video";
    if (!jobId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const poll = async () => {
      try {
        const res = await fetch(`/api/studio/renders?jobId=${encodeURIComponent(jobId)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        const job = (data.job || data.data?.job) as RenderHistoryItem | undefined;
        if (cancelled || !job?.status) return;

        const videoUrl =
          job.checkpoint?.videoUrl ||
          job.checkpoint?.result?.videoUrl ||
          job.checkpoint?.result?.outputUrl;
        setLiveJobStatus({
          status: String(job.status),
          stage: job.stage ? String(job.stage) : undefined,
          progress: typeof job.progress === "number" ? job.progress : undefined,
          videoUrl,
          errorCode: job.errorCode,
        });

        const finished = isJobDone(job.status);
        const failed = job.status === "failed";
        if (finished || failed) {
          stop();
          if (terminalLoggedRef.current !== jobId) {
            terminalLoggedRef.current = jobId;
            void loadJobs();
            void loadDbVideos();
            void refreshReadiness();
            if (finished) {
              pushActivityLog(
                "run",
                "Render Completed (100%)",
                `Video "${runTitle}" is ready in Video Vault.`
              );
            } else {
              pushActivityLog(
                "error",
                "Render Failed",
                `Job ${jobId.slice(0, 8)} failed (${job.errorCode || "RENDER_ERROR"}).`
              );
            }
          }
        }
      } catch {
        // ignore
      }
    };

    void poll();
    timer = setInterval(poll, 3500);
    return () => {
      cancelled = true;
      stop();
    };
  }, [runReport?.jobId, runReport?.title, loadJobs, loadDbVideos, refreshReadiness, pushActivityLog]);

  const anyConnected = Boolean(
    ytStatus?.connected || igStatus?.connected || readiness?.hasConnectedPlatform
  );
  const cronInfo = useMemo(
    () => getNextCronInfo(settings.cronSchedule, istNowMs),
    [settings.cronSchedule, istNowMs]
  );

  const metricsSummary = useMemo(() => {
    const completedJobsCount = recentJobs.filter((j) => isJobDone(j.status)).length;
    const completedCount = Math.max(completedJobsCount, dbVideos.length);
    const failedCount = recentJobs.filter((j) => j.status === "failed").length;
    const activeCount = recentJobs.filter(
      (j) => j.status === "queued" || j.status === "active" || j.status === "processing"
    ).length;
    const successRate =
      completedCount + failedCount > 0
        ? Math.round((completedCount / (completedCount + failedCount)) * 100)
        : 100;
    const pendingApprovalCount = dbVideos.filter(
      (v) => !v.adminApproved && v.status !== "rejected"
    ).length;
    const approvedCount = dbVideos.filter((v) => v.adminApproved).length;
    const publishedCount = dbVideos.filter(
      (v) => Boolean(v.youtubeUrl) || v.status === "published" || v.status === "live"
    ).length;
    const activePreset = CRON_PRESETS.find((p) => p.value === settings.cronSchedule);

    return {
      completedCount,
      failedCount,
      activeCount,
      successRate,
      pendingApprovalCount,
      approvedCount,
      publishedCount,
      scheduleLabel: activePreset ? activePreset.label : settings.cronSchedule,
      weeklyQuota: activePreset ? activePreset.slotsPerWeek : 7,
      isUsingOldUtcDefault: settings.cronSchedule === OLD_UTC_DEFAULT_CRON,
      hasCustomCron: !activePreset,
    };
  }, [recentJobs, dbVideos, settings.cronSchedule]);

  const filteredVaultVideos = useMemo(() => {
    return dbVideos.filter((v) => {
      if (vaultFilter === "pending" && (v.adminApproved || v.status === "rejected")) return false;
      if (vaultFilter === "approved" && !v.adminApproved) return false;
      if (
        vaultFilter === "published" &&
        !v.youtubeUrl &&
        v.status !== "published" &&
        v.status !== "live"
      )
        return false;
      if (vaultSearch.trim()) {
        const q = vaultSearch.toLowerCase();
        const hay = `${v.title} ${v.topic} ${v.subCategory} ${v.hook || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dbVideos, vaultFilter, vaultSearch]);

  async function saveSettings(nextOverride?: Partial<AutopilotSettingsState>) {
    setSaving(true);
    setError("");
    setBannerMsg("");
    const payload = { ...settings, ...(nextOverride || {}), studioCustomization: studioCustom };
    try {
      const r = await fetch("/api/autopilot/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Unable to save settings.");
      const saved = { ...INITIAL_SETTINGS, ...(d.settings || payload) };
      setSettings(saved);
      setSavedSettings(saved);
      if (d.readiness) setReadiness(d.readiness);
      const msg = saved.isActive
        ? "Autopilot is ACTIVE - automated runs will execute on your configured schedule."
        : "Autopilot configuration saved.";
      setBannerMsg(msg);
      pushActivityLog(
        "settings",
        saved.isActive ? "Autopilot Activated" : "Configuration Saved",
        `${payload.category}/${payload.subCategory} | ${payload.language.toUpperCase()} | ${payload.cronSchedule}`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save settings.";
      setError(msg);
      pushActivityLog("error", "Save Settings Failed", msg);
    } finally {
      setSaving(false);
    }
  }

  async function analyzeRealProfile() {
    setAnalyzing(true);
    setError("");
    setBannerMsg("");
    try {
      const r = await fetch("/api/autopilot/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applyToSettings: true, forceRefresh: true }),
      });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        throw new Error(d.error || "Could not analyze real channel data.");
      }
      if (d.settings) {
        setSettings((prev) => ({ ...prev, ...d.settings }));
        setSavedSettings((prev) => ({ ...prev, ...d.settings }));
      }
      setProfile({
        platform: "connected",
        detectedNiche: d.detectedNiche,
        audienceLanguage: d.audienceLanguage,
        contentStyle: d.contentStyle,
        lastAnalyzedAt: new Date().toISOString(),
      });
      setAnalysisReport(d);
      setActiveTab("intelligence");
      const msg = `Channel Intelligence Updated: Detected "${d.detectedNiche}" (${String(d.audienceLanguage || "").toUpperCase()}) with ${d.nicheConfidence || 92}% confidence.`;
      setBannerMsg(msg);
      pushActivityLog("analyze", "Channel Intelligence Scanned", msg);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Real channel analysis failed.";
      setError(msg);
      pushActivityLog("error", "Channel Analysis Failed", msg);
    } finally {
      setAnalyzing(false);
    }
  }

  async function runAutopilotNow(customOverride?: {
    category?: string;
    subCategory?: string;
    language?: string;
    duration?: number;
  }) {
        const activePlan = SUBSCRIPTION_PLANS[subscription.tier] || SUBSCRIPTION_PLANS.FREE;
    const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weeklyCount = dbVideos.filter((v) => new Date(v.createdAt).getTime() >= weekAgoMs).length;
    if (activePlan.weeklyVideoLimit > 0 && weeklyCount >= activePlan.weeklyVideoLimit) {
      setError(`Starter Free weekly limit (${activePlan.weeklyVideoLimit} videos/week) reached. Upgrade to Pro for unlimited renders!`);
      setUpgradeModalOpen(true);
      return;
    }

    setRunningNow(true);
    setError("");
    setBannerMsg("");
    setLiveJobStatus(null);

    const effectiveCategory = customOverride?.category || settings.category;
    const effectiveSub = customOverride?.subCategory || settings.subCategory;
    const effectiveLang = customOverride?.language || settings.language;
    const effectiveDuration = customOverride?.duration || overrideDuration;

    try {
      const r = await fetch("/api/autopilot/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manualRun: true,
          allowConcurrent,
          overrideCategory: effectiveCategory,
          overrideSubCategory: effectiveSub,
          overrideLanguage: effectiveLang,
          durationSec: effectiveDuration,
          studioCustomization: studioCustom,
        }),
      });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        throw new Error(d.error || "Autopilot execution failed.");
      }
      terminalLoggedRef.current = null;
      setRunReport(d);
      setActiveTab("command");
      setBannerMsg(`Autopilot Queued: "${d.title}" - Live 9:16 vertical rendering started.`);
      pushActivityLog(
        "run",
        "Autopilot Run Triggered",
        `"${d.title}" (${effectiveCategory}/${effectiveSub}, ${effectiveDuration}s)`
      );
      void Promise.all([loadJobs(), loadDbVideos()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Autopilot execution failed.";
      setError(msg);
      pushActivityLog("error", "Autopilot Run Blocked/Failed", msg);
    } finally {
      setRunningNow(false);
    }
  }

  async function quickApproveDbVideo(video: DbVideoRecord): Promise<boolean> {
    setApprovingId(video.id);
    setError("");
    try {
      const res = await fetch("/api/db/videos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: video.id, status: "approved", adminApproved: true }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Approval update failed.");
      }
      setBannerMsg(`Approved "${video.title}"! Ready for publishing.`);
      pushActivityLog("approval", "Video Approved", `Approved "${video.title}" for publishing.`);
      setSelectedVideoIds((prev) => prev.filter((id) => id !== video.id));
      await Promise.all([loadDbVideos(), refreshReadiness()]);
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to approve video.");
      return false;
    } finally {
      setApprovingId(null);
    }
  }

  async function rejectDbVideo(video: DbVideoRecord) {
    setRejectingId(video.id);
    setError("");
    try {
      const res = await fetch("/api/db/videos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: video.id, status: "rejected", adminApproved: false }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Reject update failed.");
      }
      setBannerMsg(`Marked "${video.title}" as rejected.`);
      pushActivityLog("approval", "Video Rejected", `Rejected "${video.title}" in vault.`);
      await loadDbVideos();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to reject video.");
    } finally {
      setRejectingId(null);
    }
  }

  async function handleBulkApproveSelected() {
    if (selectedVideoIds.length === 0) return;
    setBulkApproving(true);
    setError("");
    let approvedCount = 0;
    let failedBulkCount = 0;
    try {
      for (const id of selectedVideoIds) {
        const res = await fetch("/api/db/videos", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status: "approved", adminApproved: true }),
        });
        if (res.ok) approvedCount += 1;
        else failedBulkCount += 1;
      }
      setBannerMsg(
        failedBulkCount > 0
          ? `Bulk approved ${approvedCount} video(s); ${failedBulkCount} could not be updated.`
          : `Bulk Approved ${approvedCount} video(s)!`
      );
      pushActivityLog("approval", "Bulk Approval Completed", `Approved ${approvedCount} videos in vault.`);
      setSelectedVideoIds([]);
      await Promise.all([loadDbVideos(), refreshReadiness()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Bulk approval encountered an error.");
    } finally {
      setBulkApproving(false);
    }
  }

  async function approveFromPreview() {
    if (!previewVideo?.id) return;
    const target = dbVideos.find((v) => v.id === previewVideo.id);
    if (!target) return;
    const ok = await quickApproveDbVideo(target);
    if (ok) setPreviewVideo((prev) => (prev ? { ...prev, adminApproved: true } : null));
  }

  function toggleVideoSelection(id: string) {
    setSelectedVideoIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function applyIstTimeToCron() {
    let totalUtcMin = customIstHour * 60 + customIstMinute - 330;
    if (totalUtcMin < 0) totalUtcMin += 24 * 60;
    const utcH = Math.floor(totalUtcMin / 60) % 24;
    const utcM = totalUtcMin % 60;
    const newCron = `${utcM} ${utcH} * * *`;
    setSettings((prev) => ({ ...prev, cronSchedule: newCron }));
    setBannerMsg(
      `Converted ${String(customIstHour).padStart(2, "0")}:${String(customIstMinute).padStart(2, "0")} IST to Daily Schedule "${newCron}". Click Save Autopilot Configuration.`
    );
  }

  function handleCopy(text: string, label: string) {
    void navigator.clipboard?.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  }

  function downloadCalendarBlueprint() {
    const nicheLabel = String(
      analysisReport?.detectedNiche || profile?.detectedNiche || settings.category || "autopilot"
    );

    const analysedPlan = ((analysisReport?.calendarPlan ?? []) as unknown[])
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
      .filter(Boolean);

    let planLines: string[];
    if (analysedPlan.length > 0) {
      planLines = analysedPlan;
    } else if (nicheLabel.toLowerCase().includes("psych")) {
      planLines = FALLBACK_PSYCHOLOGY_PLAN;
    } else {
      setError('No content plan yet for this niche. Click "AI Auto-Detect & Fill" first, then download again.');
      return;
    }

    const content = [
      `# 7-Day Autopilot Content Blueprint (${nicheLabel.toUpperCase()})`,
      `Generated: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`,
      `Schedule: ${metricsSummary.scheduleLabel}`,
      "",
      ...planLines.map((line, i) => `${i + 1}. ${line}`),
    ].join("\n");

    const safeName = nicheLabel.replace(/[^a-z0-9_-]+/gi, "_");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `autopilot-7day-plan-${safeName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="flex min-h-[75vh] flex-col items-center justify-center gap-4 text-slate-300">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/10 shadow-lg shadow-cyan-500/10">
          <LoaderCircle className="h-8 w-8 animate-spin text-cyan-400" />
        </div>
        <div className="text-base font-semibold text-white">Initializing AI Autopilot Studio v3...</div>
        <div className="text-xs text-slate-400">Loading your channel, schedule, and saved videos...</div>
      </div>
    );
  }

  const currentStageIdx = liveJobStatus
    ? resolveStageIndex(liveJobStatus.stage, liveJobStatus.status, liveJobStatus.progress)
    : -1;

  const cronMatchesPreset = CRON_PRESETS.some((p) => p.value === settings.cronSchedule);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 text-slate-100">
      {/* TOP HERO COMMAND HEADER */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#141033] via-[#100d28] to-[#1e1447] border-indigo-400/25 shadow-[0_12px_50px_rgba(91,33,182,0.22)] p-6 shadow-2xl">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-violet-600/10 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
                <Bot className="h-3.5 w-3.5" /> Autonomous Creator Studio v3
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  settings.isActive
                    ? "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                    : "border border-amber-400/30 bg-amber-500/10 text-amber-200"
                }`}
              >
                <Radio
                  className={`h-3 w-3 ${
                    settings.isActive ? "animate-pulse text-emerald-400" : "text-amber-400"
                  }`}
                />
                {settings.isActive ? `LIVE | ${metricsSummary.scheduleLabel}` : "STANDBY MODE"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] text-slate-300">
                <Clock className="h-3 w-3 text-cyan-400" /> {formatIstClock(istNowMs)} IST
              </span>
              {lastSyncedTime && (
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-slate-400">
                  Synced {lastSyncedTime}
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              AI Autopilot Command Center
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
              End-to-end automated short-form factory: mines real channel outliers, writes 5-beat high-retention scripts,
              Adds natural AI voiceover, renders 9:16 vertical MP4s, and routes to Approvals or Auto-Publish.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={syncingAll}
              onClick={() => void loadAll({ preserveEdits: isDirty })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-cyan-300 ${syncingAll ? "animate-spin" : ""}`} />
              {syncingAll ? "Syncing..." : "Sync All Data"}
            </button>

            <button
              type="button"
              onClick={() => setShowRunOverrides((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                showRunOverrides
                  ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                  : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Run Options
            </button>

            <button
              type="button"
              disabled={saving || (!settings.isActive && !anyConnected)}
              onClick={() => void saveSettings({ isActive: !settings.isActive })}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                settings.isActive
                  ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                  : "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  settings.isActive ? "animate-pulse bg-emerald-400" : "bg-slate-500"
                }`}
              />
              {settings.isActive ? "Autopilot: ON" : "Autopilot: OFF"}
            </button>

            <button
              type="button"
              disabled={runningNow || !anyConnected}
              onClick={() => void runAutopilotNow()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {runningNow ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              {runningNow ? "Generating & Queuing..." : "Run Autopilot Now"}
            </button>
          </div>
        </div>

        {/* EXPANDABLE RUN OVERRIDES BAR */}
        {showRunOverrides && (
          <div className="relative mt-5 grid gap-4 rounded-2xl border border-cyan-400/25 bg-black/45 p-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                Target Video Duration
              </label>
              <div className="flex items-center gap-2">
                {[30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setOverrideDuration(sec)}
                    className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold transition ${
                      overrideDuration === sec
                        ? "border-cyan-400 bg-cyan-500/20 text-white"
                        : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                    }`}
                  >
                    {sec}s Short
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                Active Niche & Language
              </label>
              <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200">
                <span className="font-semibold uppercase text-cyan-300">{settings.category}</span> /{" "}
                <span>{settings.subCategory}</span> |{" "}
                <span className="uppercase text-violet-300">{settings.language}</span>
              </div>
            </div>

            <div className="flex flex-col justify-center">
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs">
                <span className="text-slate-200">Create Multiple Videos at Once</span>
                <input
                  type="checkbox"
                  checked={allowConcurrent}
                  onChange={(e) => setAllowConcurrent(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
              </label>
            </div>
          </div>
        )}

        {/* 5-CARD KPI TELEMETRY STRIP */}
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Channels</span>
              <Activity className="h-3.5 w-3.5 text-cyan-400" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-white">
              {(ytStatus?.connected ? 1 : 0) + (igStatus?.connected ? 1 : 0)} / 2
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-400">
              {ytStatus?.connected && igStatus?.connected
                ? "YT + IG Connected"
                : ytStatus?.connected
                ? ytStatus.channelName || "YouTube Live"
                : igStatus?.connected
                ? igStatus.username || "Instagram Live"
                : "Connect Required"}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Vault Videos</span>
              <Film className="h-3.5 w-3.5 text-violet-400" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-white">{metricsSummary.completedCount}</div>
            <div className="mt-0.5 text-[11px] text-emerald-300">
              {metricsSummary.activeCount > 0
                ? `${metricsSummary.activeCount} rendering live`
                : `${dbVideos.length} stored in Vault`}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Pipeline Health</span>
              <Gauge className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-emerald-300">{metricsSummary.successRate}%</div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {metricsSummary.weeklyQuota} videos/wk cadence
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Pending Review</span>
              <Clock className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="mt-1.5 text-xl font-bold text-amber-300">
              {metricsSummary.pendingApprovalCount}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {metricsSummary.approvedCount} approved | {metricsSummary.publishedCount} live
            </div>
          </div>

          <div className="col-span-2 rounded-2xl border border-white/10 bg-black/35 p-3.5 sm:col-span-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Auto-Publish</span>
              {readiness?.canEnableAutoApprove ? (
                <Unlock className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-amber-400" />
              )}
            </div>
            <div className="mt-1.5 text-xl font-bold text-white">
              {settings.isAutoApprove
                ? "Direct Live"
                : readiness?.canEnableAutoApprove
                ? "Unlocked"
                : "Review First"}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-cyan-300" title={cronInfo.label}>
              {cronInfo.label} ({cronInfo.countdown})
            </div>
          </div>
        </div>
      </div>

      {/* SMART IST PEAK SCHEDULE OPTIMIZER BANNER */}
      {metricsSummary.isUsingOldUtcDefault && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/35 bg-gradient-to-r from-cyan-500/15 via-blue-500/10 to-violet-500/15 p-4 text-xs text-cyan-100">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-cyan-300" />
            <span>
              Your schedule is currently set to <strong>11:30 PM IST (6:00 PM UTC)</strong>. Switch to{" "}
              <strong>6:00 PM IST (30 12 * * *)</strong> for peak evening Shorts & Reels engagement.
            </span>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveSettings({ cronSchedule: PEAK_IST_CRON })}
            className="rounded-xl bg-cyan-500 px-3.5 py-2 font-semibold text-slate-950 shadow-md hover:bg-cyan-400 disabled:opacity-50"
          >
            {saving ? "Switching..." : "Switch to 6:00 PM IST Peak"}
          </button>
        </div>
      )}

      {/* ALERTS & BANNERS */}
      {readiness?.hasCriticalIncident && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <div className="font-semibold text-white">Safety Incident Active - Autopilot Paused</div>
            <div className="text-xs text-rose-200/90">{readiness.criticalIncidentDetails}</div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>{error}</div>
          </div>
          <button type="button" onClick={() => setError("")} className="text-xs text-rose-300 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {bannerMsg && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>{bannerMsg}</div>
          </div>
          <button type="button" onClick={() => setBannerMsg("")} className="text-xs text-emerald-300 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* NAVIGATION TABS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "command", label: "1. Command & Render", icon: Cpu },
            { id: "vault", label: `2. Video Vault (${dbVideos.length})`, icon: FileVideo },
            { id: "intelligence", label: "3. Channel Intelligence", icon: BarChart3 },
            { id: "schedule", label: "4. Schedule & Rules", icon: CalendarClock },
            { id: "logs", label: `5. Audit Logs (${activityLogs.length})`, icon: History },
            { id: "voice" as ActiveTab, label: "6. Voice Studio", icon: Wand2 },
            { id: "face" as ActiveTab, label: "7. My Face Video", icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border border-cyan-400/40 bg-gradient-to-r from-cyan-500/25 to-violet-500/25 text-white shadow-sm"
                    : "border border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? "text-cyan-300" : ""}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <Link
          href="/admin/approvals"
          className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/30 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25"
        >
          Open Full Approvals Queue <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* LIVE PRODUCTION SPOTLIGHT */}
      {runReport && (
        <div className="space-y-4 rounded-3xl border border-cyan-400/35 bg-gradient-to-br from-cyan-950/30 via-slate-900/90 to-violet-950/30 p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  <Sparkles className="h-3 w-3" /> Active Production
                </span>
                {runReport.enginePlan?.label && (
                  <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300">
                    {runReport.enginePlan.label}
                  </span>
                )}
              </div>
              <h2 className="mt-1 text-xl font-bold text-white">{runReport.title}</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {liveJobStatus && (
                <span
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold uppercase ${
                    isJobDone(liveJobStatus.status)
                      ? "border border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                      : liveJobStatus.status === "failed"
                      ? "border border-rose-400/40 bg-rose-500/20 text-rose-200"
                      : "border border-cyan-400/40 bg-cyan-500/20 text-cyan-200"
                  }`}
                >
                  {isJobDone(liveJobStatus.status) ? "COMPLETE (100%)" : liveJobStatus.status}
                  {!isJobDone(liveJobStatus.status) && typeof liveJobStatus.progress === "number"
                    ? ` (${liveJobStatus.progress}%)`
                    : ""}
                </span>
              )}
              {typeof runReport.noveltyScore === "number" && (
                <span className="rounded-xl border border-violet-400/30 bg-violet-500/20 px-3 py-1.5 text-xs font-semibold text-violet-200">
                  Novelty {Math.round(runReport.noveltyScore * 100)}%
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            {PIPELINE_STAGES.map((st, idx) => {
              const done = currentStageIdx > idx || isJobDone(liveJobStatus?.status);
              const current = currentStageIdx === idx && !isJobDone(liveJobStatus?.status);
              return (
                <div
                  key={st.key}
                  className={`rounded-xl border p-2.5 transition ${
                    done
                      ? "border-emerald-400/35 bg-emerald-500/10"
                      : current
                      ? "border-cyan-400/50 bg-cyan-500/15"
                      : "border-white/10 bg-black/25 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className={done ? "text-emerald-300" : current ? "text-cyan-200" : "text-slate-400"}>
                      {idx + 1}. {st.label}
                    </span>
                    {done ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : current ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                    ) : null}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">{st.desc}</div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-3 rounded-2xl border border-white/10 bg-black/35 p-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Opening 3-Second Attention Hook
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(runReport.hook, "hook")}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                >
                  {copiedText === "hook" ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedText === "hook" ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="text-sm font-semibold leading-relaxed text-white">"{runReport.hook}"</p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/35 p-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Step-by-Step Video Script & Scenes
                </span>
                {runReport.fullNarrationScript && (
                  <button
                    type="button"
                    onClick={() => handleCopy(runReport.fullNarrationScript || "", "script")}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    {copiedText === "script" ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedText === "script" ? "Script Copied" : "Copy Full Script"}
                  </button>
                )}
              </div>
              <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {(runReport.scriptBeats || []).map((beat, i) => (
                  <div key={i} className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5 text-xs">
                    <div className="flex items-start gap-2">
                      <span className="shrink-0 rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[11px] text-violet-200">
                        {beat.secondRange}
                      </span>
                      <span className="font-medium text-slate-100">{beat.narration}</span>
                    </div>
                    {beat.visualCue && (
                      <div className="mt-1 pl-12 text-[11px] text-cyan-300/80">
                        Visual: {beat.visualCue}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-3">
            {liveJobStatus?.videoUrl && (
              <button
                type="button"
                onClick={() =>
                  setPreviewVideo({
                    title: runReport.title,
                    url: liveJobStatus.videoUrl!,
                    script: runReport.fullNarrationScript,
                    hook: runReport.hook,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
              >
                <Eye className="h-3.5 w-3.5" /> Preview Rendered MP4
              </button>
            )}
            <Link
              href="/admin/approvals"
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500/20 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/30"
            >
              Review & Publish <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

            {/* TAB 1: COMMAND & RENDER */}
      {activeTab === "command" && (
        <div className="space-y-6">
                              <NeonOverviewDeck
            healthScore={metricsSummary.successRate}
            weeklyQuota={metricsSummary.weeklyQuota}
            anyConnected={anyConnected}
            currentTier={subscription.tier}
            videosGeneratedThisWeek={dbVideos.filter((v) => new Date(v.createdAt).getTime() >= Date.now() - 7 * 24 * 60 * 60 * 1000).length}
            ytStatus={ytStatus}
            igStatus={igStatus}
            dbVideos={dbVideos}
            activityLogs={activityLogs}
            runningNow={runningNow}
            onOpenStudioCommand={() => setShowRunOverrides((prev) => !prev)}
            onOpenScheduleTab={() => setActiveTab("schedule")}
            onOpenVaultTab={() => setActiveTab("vault")}
            onOpenLogsTab={() => setActiveTab("logs")}
            onOpenUpgradeModal={() => setUpgradeModalOpen(true)}
            onGenerateNewClip={() => void runAutopilotNow()}
          />
          <LiveStudioNextDeck
            settings={settings}
            setSettings={setSettings}
            studio={studioCustom}
            onChangeStudio={updateStudioCustom}
            dbVideos={dbVideos}
            runReport={runReport}
            liveJobStatus={liveJobStatus}
            analysisReport={analysisReport}
            cronLabel={cronInfo.label}
            cronCountdown={cronInfo.countdown}
            overrideDuration={overrideDuration}
            setOverrideDuration={setOverrideDuration}
            runningNow={runningNow}
            anyConnected={anyConnected}
            approvingId={approvingId}
            onQuickApprove={(v) => void quickApproveDbVideo(v)}
            onPreviewVideo={(v) => setPreviewVideo(v)}
            onRunWithNextBlueprint={(ov) => void runAutopilotNow(ov)}
            onOpenVoiceTab={() => setActiveTab("voice" as ActiveTab)}
            onOpenFaceTab={() => setActiveTab("face" as ActiveTab)}
          />
          <VideoBasisAndQualityCard
            category={settings.category}
            subCategory={settings.subCategory}
            language={settings.language}
            cronLabel={metricsSummary.scheduleLabel}
            studio={studioCustom}
            onChangeStudio={updateStudioCustom}
            onSaveStudio={saveStudioCustom}
            onOpenVoiceTab={() => setActiveTab("voice" as ActiveTab)}
            onOpenFaceTab={() => setActiveTab("face" as ActiveTab)}
            onGenerateWithBlueprint={() => void runAutopilotNow()}
            runningNow={runningNow}
          />

          {/* 1-CLICK VIRAL LAUNCH RECIPES */}
          <div className="grid gap-4 md:grid-cols-3">
            {QUICK_LAUNCH_RECIPES.map((recipe) => (
              <div
                key={recipe.id}
                className={`flex flex-col justify-between rounded-2xl border bg-gradient-to-br ${recipe.accent} p-4 shadow-lg transition hover:brightness-110`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    <span>
                      {recipe.category} | {recipe.duration}s | {recipe.language.toUpperCase()}
                    </span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-cyan-200">
                      {recipe.badge}
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-white">{recipe.name}</div>
                  <p className="mt-1 text-xs text-slate-300">{recipe.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={runningNow || !anyConnected}
                  onClick={() =>
                    void runAutopilotNow({
                      category: recipe.category,
                      subCategory: recipe.subCategory,
                      language: recipe.language,
                      duration: recipe.duration,
                    })
                  }
                  className="mt-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-black/50 px-3 py-2 text-xs font-semibold text-white hover:bg-black/70 disabled:opacity-50"
                >
                  <Rocket className="h-3.5 w-3.5 text-cyan-300" /> Instant Generate
                </button>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              {/* CONNECTED CHANNELS CARD */}
              <div className="rounded-3xl border border-white/10 bg-[#121029]/90 border-indigo-400/20 p-5 shadow-xl">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-white">1. Connected Creator Accounts</h2>
                    <p className="text-xs text-slate-400">
                      Autopilot mines real analytics and publishes directly to linked accounts.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={analyzing || !anyConnected}
                    onClick={() => void analyzeRealProfile()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {analyzing ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" />
                    )}
                    {analyzing ? "Analyzing Channel..." : "AI Auto-Detect & Fill"}
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/35 p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15">
                        <Youtube className="h-5 w-5 text-rose-500" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {ytStatus?.connected
                            ? ytStatus.channelName || "YouTube Connected"
                            : "YouTube Shorts"}
                        </div>
                        <div className="text-xs text-slate-400">
                          {ytStatus?.connected
                            ? `${(ytStatus.subscribers ?? 0).toLocaleString()} subscribers`
                            : "Not connected"}
                        </div>
                      </div>
                    </div>
                    <a
                      href="/api/auth/youtube"
                      className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
                    >
                      {ytStatus?.connected ? "Reconnect" : "Connect"}
                    </a>
                  </div>

                  <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/35 p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-500/15">
                        <Instagram className="h-5 w-5 text-pink-500" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {igStatus?.connected
                            ? igStatus.username || "Instagram Connected"
                            : "Instagram Reels"}
                        </div>
                        <div className="text-xs text-slate-400">
                          {igStatus?.connected
                            ? `${(igStatus.followers ?? 0).toLocaleString()} followers`
                            : "Not connected"}
                        </div>
                      </div>
                    </div>
                    <a
                      href="/api/instagram?action=connect"
                      className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
                    >
                      {igStatus?.connected ? "Reconnect" : "Connect"}
                    </a>
                  </div>
                </div>
              </div>

              {/* RECENT AUTOPILOT RENDERS */}
              <div className="rounded-3xl border border-white/10 bg-[#121029]/90 border-indigo-400/20 p-5 shadow-xl">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Film className="h-4 w-4 text-cyan-400" />
                    <h2 className="text-base font-semibold text-white">Recent Autopilot Render Jobs</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void Promise.all([loadJobs(), loadDbVideos()])}
                    className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Refresh
                  </button>
                </div>

                {recentJobs.length === 0 && dbVideos.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-400">
                    No Autopilot jobs found yet. Click <strong>Run Autopilot Now</strong> above to generate your first video.
                  </div>
                ) : recentJobs.length === 0 ? (
                  <div className="space-y-2.5">
                    {dbVideos.slice(0, 6).map((vid) => (
                      <div
                        key={vid.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold text-white">{vid.title}</span>
                            {vid.duplicateIndex && vid.duplicateIndex > 1 && (
                              <span className="shrink-0 rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[10px] text-violet-300">
                                Take #{vid.duplicateIndex}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            <span>{formatRelativeTime(vid.createdAt)}</span>
                            <span>|</span>
                            <span>{vid.subCategory}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectVideo(vid)}
                            className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                            title="Inspect Script"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>
                          {vid.videoFileUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewVideo({
                                  id: vid.id,
                                  title: vid.title,
                                  url: vid.videoFileUrl!,
                                  script: vid.script,
                                  hook: vid.hook,
                                  adminApproved: vid.adminApproved,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                            >
                              <Eye className="h-3 w-3" /> Watch
                            </button>
                          )}
                          <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold uppercase text-emerald-200">
                            {vid.videoFileUrl ? "Complete" : vid.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {recentJobs.map((job) => {
                      const done = isJobDone(job.status);
                      const vidUrl =
                        job.checkpoint?.videoUrl ||
                        job.checkpoint?.result?.videoUrl ||
                        job.checkpoint?.result?.outputUrl;
                      return (
                        <div
                          key={job.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold text-white">
                              {job.checkpoint?.title ||
                                job.checkpoint?.topic ||
                                `Render ${job.id.slice(0, 8)}`}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              <span>{formatRelativeTime(job.createdAt)}</span>
                              <span>|</span>
                              <span>Stage: {job.stage}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {vidUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewVideo({
                                    title: job.checkpoint?.title || "Autopilot Render",
                                    url: vidUrl,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                              >
                                <Eye className="h-3 w-3" /> Watch
                              </button>
                            )}
                            <span
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase ${
                                done
                                  ? "bg-emerald-500/20 text-emerald-200"
                                  : job.status === "failed"
                                  ? "bg-rose-500/20 text-rose-200"
                                  : "bg-cyan-500/20 text-cyan-200"
                              }`}
                            >
                              {done ? "Complete" : `${job.status} (${job.progress}%)`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: CONTENT & SCHEDULE RULES + LATEST VIDEOS */}
            <div className="space-y-6 lg:col-span-5">
              <div className="space-y-4 rounded-3xl border border-white/10 bg-[#121029]/90 border-indigo-400/20 p-5 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-violet-400" />
                    <h2 className="text-base font-semibold text-white">2. Content & Schedule Rules</h2>
                  </div>
                  <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-[11px] font-semibold text-cyan-300">
                    IST Ready
                  </span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Primary Niche</label>
                  <select
                    value={settings.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      const firstSub =
                        (SUBTOPIC_SUGGESTIONS[nextCat] || [])[0] || settings.subCategory;
                      setSettings({ ...settings, category: nextCat, subCategory: firstSub });
                    }}
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label} ({c.badge})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Specific Video Topic</label>
                  <input
                    type="text"
                    value={settings.subCategory}
                    onChange={(e) => setSettings({ ...settings, subCategory: e.target.value })}
                    placeholder="e.g. Psychology Facts, Dark Psychology"
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                  {(SUBTOPIC_SUGGESTIONS[settings.category] || []).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(SUBTOPIC_SUGGESTIONS[settings.category] || []).map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setSettings({ ...settings, subCategory: chip })}
                          className={`rounded-md px-2 py-0.5 text-[11px] transition ${
                            settings.subCategory === chip
                              ? "border border-cyan-400/40 bg-cyan-500/25 text-cyan-200"
                              : "bg-white/5 text-slate-400 hover:text-white"
                          }`}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Video Language
                    </label>
                    <select
                      value={settings.language}
                      onChange={(e) => setSettings({ ...settings, language: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
                    >
                      <option value="hi">Hindi</option>
                      <option value="hinglish">Hinglish Mix</option>
                      <option value="en">English</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Daily Posting Time
                    </label>
                    <select
                      value={settings.cronSchedule}
                      onChange={(e) => setSettings({ ...settings, cronSchedule: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white"
                    >
                      {!cronMatchesPreset && (
                        <option value={settings.cronSchedule}>Custom ({settings.cronSchedule})</option>
                      )}
                      {CRON_PRESETS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 rounded-2xl border border-white/10 bg-black/35 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span className="text-xs font-semibold text-white">
                        Direct Auto-Publish (Skip Review)
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.isAutoApprove}
                      disabled={!readiness?.canEnableAutoApprove && !settings.isAutoApprove}
                      onChange={(e) => setSettings({ ...settings, isAutoApprove: e.target.checked })}
                      className="h-4 w-4 accent-cyan-500"
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    {readiness?.canEnableAutoApprove
                      ? "Unlocked: Rendered videos publish automatically to connected YouTube & Instagram accounts."
                      : "Locked until at least 1 rendered video is approved in Video Vault or Approvals."}
                  </p>
                </div>

                {isDirty && (
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
                    <AlertTriangle className="h-3 w-3" /> Unsaved changes. Save to apply them to your schedule.
                  </div>
                )}

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveSettings()}
                  className={`w-full rounded-xl py-2.5 text-sm font-semibold text-white ring-1 transition hover:brightness-110 disabled:opacity-50 ${
                    isDirty
                      ? "bg-gradient-to-r from-cyan-500/50 to-violet-500/50 ring-cyan-400/50"
                      : "bg-gradient-to-r from-cyan-500/25 to-violet-500/25 ring-white/15"
                  }`}
                >
                  {saving ? "Saving Configuration..." : "Save Autopilot Configuration"}
                </button>
              </div>

              {/* LATEST RENDERED VIDEOS */}
              {dbVideos.length > 0 && (
                <div className="space-y-3 rounded-3xl border border-violet-400/25 bg-[#121029]/90 border-indigo-400/20 p-5 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileVideo className="h-4 w-4 text-violet-400" />
                      <h3 className="text-sm font-semibold text-white">Latest Rendered Videos</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("vault")}
                      className="inline-flex items-center gap-1 text-xs text-violet-300 hover:underline"
                    >
                      Open Vault ({dbVideos.length}) <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {dbVideos.slice(0, 4).map((vid) => (
                      <div
                        key={vid.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 p-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-white">{vid.title}</span>
                            {vid.duplicateIndex && vid.duplicateIndex > 1 && (
                              <span className="shrink-0 rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[10px] text-violet-300">
                                #{vid.duplicateIndex}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            {vid.adminApproved ? "Approved" : "Pending Review"} |{" "}
                            {formatRelativeTime(vid.createdAt)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectVideo(vid)}
                            className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                            title="Inspect Script"
                          >
                            <FileText className="h-3.5 w-3.5" />
                          </button>
                          {vid.videoFileUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewVideo({
                                  id: vid.id,
                                  title: vid.title,
                                  url: vid.videoFileUrl!,
                                  script: vid.script,
                                  hook: vid.hook,
                                  adminApproved: vid.adminApproved,
                                })
                              }
                              className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                              title="Preview Video"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {!vid.adminApproved && (
                            <button
                              type="button"
                              disabled={approvingId === vid.id}
                              onClick={() => void quickApproveDbVideo(vid)}
                              className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
                            >
                              {approvingId === vid.id ? "..." : "Approve"}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TABS 2, 3, 4, 5, 6, 7 */}
      {(activeTab as string) === "voice" && (
        <VoiceStudioPanel
          studio={studioCustom}
          onChangeStudio={updateStudioCustom}
          onSaveStudio={saveStudioCustom}
        />
      )}

      {(activeTab as string) === "face" && (
        <FaceAvatarStudioPanel
          studio={studioCustom}
          onChangeStudio={updateStudioCustom}
          onSaveStudio={saveStudioCustom}
        />
      )}

      {activeTab !== "command" &&
        (activeTab as string) !== "voice" &&
        (activeTab as string) !== "face" && (
          <AutopilotSubPanels
            activeTab={activeTab}
            settings={settings}
            setSettings={setSettings}
            profile={profile}
            analysisReport={analysisReport}
            dbVideos={dbVideos}
            selectedVideoIds={selectedVideoIds}
            toggleVideoSelection={toggleVideoSelection}
            vaultFilter={vaultFilter}
            setVaultFilter={setVaultFilter}
            vaultSearch={vaultSearch}
            setVaultSearch={setVaultSearch}
            filteredVaultVideos={filteredVaultVideos}
            pendingCount={metricsSummary.pendingApprovalCount}
            approvedCount={metricsSummary.approvedCount}
            publishedCount={metricsSummary.publishedCount}
            approvingId={approvingId}
            rejectingId={rejectingId}
            bulkApproving={bulkApproving}
            analyzing={analyzing}
            saving={saving}
            runningNow={runningNow}
            anyConnected={anyConnected}
            copiedText={copiedText}
            istNowMs={istNowMs}
            customIstHour={customIstHour}
            setCustomIstHour={setCustomIstHour}
            customIstMinute={customIstMinute}
            setCustomIstMinute={setCustomIstMinute}
            activityLogs={activityLogs}
            setActivityLogs={setActivityLogs}
            onRefreshVault={() => void loadDbVideos()}
            onBulkApprove={() => void handleBulkApproveSelected()}
            onQuickApprove={(v) => void quickApproveDbVideo(v)}
            onRejectVideo={(v) => void rejectDbVideo(v)}
            onPreviewVideo={(v) => setPreviewVideo(v)}
            onInspectScript={(v) => setInspectVideo(v)}
            onCopy={handleCopy}
            onAnalyzeProfile={() => void analyzeRealProfile()}
            onRunNow={() => void runAutopilotNow()}
            onSaveSettings={(ov) => void saveSettings(ov)}
            onApplyIstTime={applyIstTimeToCron}
            onDownloadCalendar={downloadCalendarBlueprint}
          />
        )}

      {/* SCRIPT & METADATA INSPECTOR DRAWER */}
      {inspectVideo && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col justify-between border-l border-white/15 bg-slate-950 p-6 shadow-2xl">
            <div className="space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  Script & Hook Inspector
                </span>
                <button
                  type="button"
                  onClick={() => setInspectVideo(null)}
                  className="rounded-lg bg-white/10 p-1.5 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <h3 className="text-base font-bold text-white">{inspectVideo.title}</h3>
              <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 p-3 text-xs text-cyan-100">
                <div className="mb-1 font-semibold uppercase text-cyan-300">Hook</div>
                {inspectVideo.hook || "Generated dynamically by Autopilot engine"}
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs leading-relaxed text-slate-200">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-semibold uppercase text-violet-300">Full Narration Script</span>
                  {inspectVideo.script && (
                    <button
                      type="button"
                      onClick={() => handleCopy(inspectVideo.script || "", "drawer-script")}
                      className="text-cyan-300 hover:underline"
                    >
                      {copiedText === "drawer-script" ? "Copied!" : "Copy"}
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-wrap">
                  {inspectVideo.script || "No narration transcript stored."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-white/10 pt-4">
              {inspectVideo.videoFileUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectVideo;
                    setInspectVideo(null);
                    setPreviewVideo({
                      id: target.id,
                      title: target.title,
                      url: target.videoFileUrl!,
                      script: target.script,
                      hook: target.hook,
                      adminApproved: target.adminApproved,
                    });
                  }}
                  className="flex-1 rounded-xl bg-cyan-600 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Play MP4 Video
                </button>
              )}
              {!inspectVideo.adminApproved && (
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectVideo;
                    setInspectVideo(null);
                    void quickApproveDbVideo(target);
                  }}
                  className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Approve Now
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIDEO PREVIEW MODAL */}
      {previewVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-slate-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="truncate pr-4 text-sm font-bold text-white">{previewVideo.title}</div>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="rounded-lg bg-white/10 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-black p-4">
              <video
                src={previewVideo.url}
                controls
                autoPlay
                playsInline
                className="mx-auto max-h-[58vh] rounded-xl border border-white/10"
              />
            </div>
            {(previewVideo.hook || previewVideo.script) && (
              <div className="max-h-36 space-y-1.5 overflow-y-auto border-t border-white/10 px-5 py-3 text-xs text-slate-300">
                {previewVideo.hook && (
                  <div>
                    <span className="font-semibold text-cyan-300">Hook:</span> {previewVideo.hook}
                  </div>
                )}
                {previewVideo.script && (
                  <div>
                    <span className="font-semibold text-violet-300">Script:</span>{" "}
                    {previewVideo.script}
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-slate-900/70 px-5 py-3">
              <a
                href={previewVideo.url}
                download
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" /> Download MP4
              </a>
              <div className="flex items-center gap-2">
                {previewVideo.id && previewVideo.adminApproved === false && (
                  <button
                    type="button"
                    disabled={approvingId === previewVideo.id}
                    onClick={() => void approveFromPreview()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {approvingId === previewVideo.id ? "Approving..." : "Approve Now"}
                  </button>
                )}
                <Link
                  href="/admin/approvals"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  Open Approvals <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
      <NeonProUpgradeModal
        open={upgradeModalOpen}
        currentTier={subscription.tier}
        onClose={() => setUpgradeModalOpen(false)}
        onUpgraded={(nextSub) => {
          setSubscription(nextSub);
          setBannerMsg(`Upgraded to ${nextSub.tier} Plan! Unlimited Autopilot renders & Auto-Publish unlocked.`);
          pushActivityLog("settings", "Pro Plan Activated", `Upgraded to ${nextSub.tier} (${nextSub.cycle})`);
        }}
      />
    </div>
  );
}