"use client";

import React, { useMemo, useState } from "react";
import {
  Play,
  Sparkles,
  Shuffle,
  Zap,
  Clock,
  Eye,
  CheckCircle2,
  LoaderCircle,
  Mic,
  UserCheck,
  Film,
  Layers,
  Volume2,
  VolumeX,
  ArrowUpRight,
} from "lucide-react";
import {
  AutopilotRunReport,
  AutopilotSettingsState,
  DbVideoRecord,
  DeepAnalysisReport,
  isJobDone,
} from "./autopilotData";
import { StudioCustomization } from "./AutopilotCreatorStudios";

interface LiveStudioNextDeckProps {
  settings: AutopilotSettingsState;
  setSettings: React.Dispatch<React.SetStateAction<AutopilotSettingsState>>;
  studio: StudioCustomization;
  onChangeStudio: (patch: Partial<StudioCustomization>) => void;
  dbVideos: DbVideoRecord[];
  runReport: AutopilotRunReport | null;
  liveJobStatus: {
    status: string;
    stage?: string;
    progress?: number;
    videoUrl?: string;
    errorCode?: string | null;
  } | null;
  analysisReport: DeepAnalysisReport | null;
  cronLabel: string;
  cronCountdown: string;
  overrideDuration: number;
  setOverrideDuration: (sec: number) => void;
  runningNow: boolean;
  anyConnected: boolean;
  approvingId: string | null;
  onQuickApprove: (video: DbVideoRecord) => void;
  onPreviewVideo: (video: {
    id?: string;
    title: string;
    url: string;
    script?: string | null;
    hook?: string | null;
    adminApproved?: boolean;
  }) => void;
  onRunWithNextBlueprint: (override: {
    category: string;
    subCategory: string;
    language: string;
    duration: number;
  }) => void;
  onOpenVoiceTab: () => void;
  onOpenFaceTab: () => void;
}

const BLUEPRINT_IDEAS: Record<
  string,
  { titleHi: string; titleEn: string; hookHi: string; hookEn: string; beats: string[] }[]
> = {
  psychology: [
    {
      titleHi: "3 Silent Body Language Signs Jo Log Pehle 4 Seconds Mein Notice Karte Hain",
      titleEn: "3 Silent Body Language Signs People Notice in the First 4 Seconds",
      hookHi: "Bina ek shabd bole aapka posture sab kuch bata deta hai—ye 3 signs abhi check karo.",
      hookEn: "Without saying a single word, your posture exposes everything—check these 3 signs.",
      beats: [
        "0-3s: Eye-level posture pattern interrupt",
        "3-15s: Open palm vs hidden hands trust trigger",
        "15-32s: Calm vocal pacing & 2-second pause rule",
        "32-45s: High-value exit takeaway & loop",
      ],
    },
    {
      titleHi: "Overthinking Rokne Ka 5-Second Brain Reset Rule (Dark Psychology)",
      titleEn: "The 5-Second Brain Reset Rule to Stop Overthinking Instantly",
      hookHi: "Raat ko dimag band nahi hota? Ye neuroscience trick 5 second mein loop tod degi.",
      hookEn: "Brain refuses to shut off at night? This neuroscience trick breaks the loop in 5 seconds.",
      beats: [
        "0-3s: Midnight overthinking relatable hook",
        "3-18s: Why prefrontal cortex gets stuck in 'what-if'",
        "18-35s: Physiological sigh + sensory grounding",
        "35-45s: Save-worthy daily mental rule",
      ],
    },
    {
      titleHi: "Log Aapko Tabhi Respect Dete Hain Jab Aap Ye 1 Boundary Set Karte Ho",
      titleEn: "People Only Respect You Once You Enforce This 1 Silent Boundary",
      hookHi: "Har baar 'haan' bolne wale logon ko duniya sabse pehle ignore karti hai.",
      hookEn: "People who always say 'yes' are the first ones everyone takes for granted.",
      beats: [
        "0-3s: Hard truth about over-explaining",
        "3-20s: The 'No Explanation' boundary formula",
        "20-36s: Real-life example in friendships & work",
        "36-45s: Power-pose closing statement",
      ],
    },
  ],
  tech: [
    {
      titleHi: "3 Free AI Tools Jo Ghanton Ka Kaam 60 Seconds Mein Khatam Karte Hain",
      titleEn: "3 Free AI Tools That Finish Hours of Work in 60 Seconds",
      hookHi: "Agar aap abhi bhi ye kaam manually kar rahe ho, toh aap roz 3 ghante waste kar rahe ho.",
      hookEn: "If you still do this manually, you are wasting 3 hours every single day.",
      beats: [
        "0-3s: Speed-comparison split screen hook",
        "3-18s: Tool #1 — Instant research & workflow automation",
        "18-34s: Tool #2 & #3 — Zero-cost creator & coding boost",
        "34-45s: Prompt checklist summary",
      ],
    },
  ],
  finance: [
    {
      titleHi: "Middle-Class Salary Se Wealth Banane Ka 50-30-20 Upgrade Rule",
      titleEn: "The Upgraded 50-30-20 Rule to Build Real Wealth on Any Salary",
      hookHi: "Paisa kamana mushkil nahi hai, mahine ke end mein zero balance bachna asli trap hai.",
      hookEn: "Earning money isn't the hard part—ending every month at zero is the real trap.",
      beats: [
        "0-3s: Salary credit vs 5th-date empty account hook",
        "3-20s: Pay-yourself-first auto-debit system",
        "20-35s: Compounding visual math over 5 years",
        "35-45s: Actionable first step tonight",
      ],
    },
  ],
};

export function LiveStudioNextDeck({
  settings,
  setSettings,
  studio,
  onChangeStudio,
  dbVideos,
  runReport,
  liveJobStatus,
  analysisReport,
  cronLabel,
  cronCountdown,
  overrideDuration,
  setOverrideDuration,
  runningNow,
  anyConnected,
  approvingId,
  onQuickApprove,
  onPreviewVideo,
  onRunWithNextBlueprint,
  onOpenVoiceTab,
  onOpenFaceTab,
}: LiveStudioNextDeckProps) {
  const [ideaIndex, setIdeaIndex] = useState(0);
  const [mutedPreview, setMutedPreview] = useState(true);

  const latestPlayableVideo = useMemo(
    () => dbVideos.find((v) => Boolean(v.videoFileUrl)) || dbVideos[0] || null,
    [dbVideos]
  );

  const activeLiveUrl = liveJobStatus?.videoUrl || latestPlayableVideo?.videoFileUrl || "";
  const isActivelyRendering =
    Boolean(runReport) &&
    Boolean(liveJobStatus) &&
    !isJobDone(liveJobStatus?.status || "") &&
    liveJobStatus?.status !== "failed";

  const nextBlueprint = useMemo(() => {
    const catKey = (settings.category || "psychology").toLowerCase();
    const pool = BLUEPRINT_IDEAS[catKey] || BLUEPRINT_IDEAS.psychology;
    const picked = pool[ideaIndex % pool.length];
    const isEnglish = settings.language === "en";

    const topicFromAnalysis =
      analysisReport?.bestTopics && analysisReport.bestTopics.length > 0
        ? analysisReport.bestTopics[ideaIndex % analysisReport.bestTopics.length]
        : null;

    const hookFromAnalysis =
      analysisReport?.winningHooks && analysisReport.winningHooks.length > 0
        ? analysisReport.winningHooks[ideaIndex % analysisReport.winningHooks.length]
        : null;

    return {
      title: topicFromAnalysis || (isEnglish ? picked.titleEn : picked.titleHi),
      hook: hookFromAnalysis || (isEnglish ? picked.hookEn : picked.hookHi),
      beats: picked.beats,
    };
  }, [settings.category, settings.language, ideaIndex, analysisReport]);

  const studioRecord = studio as unknown as Record<string, unknown>;
  const faceEnabled = Boolean(
    studioRecord.enableFaceOverlay ??
      studioRecord.faceOverlayEnabled ??
      studioRecord.useFaceAvatar ??
      false
  );
  const voiceLabel = String(
    studioRecord.voiceName || studioRecord.voicePreset || studioRecord.voiceStyle || "Neural Studio Voice"
  );
  const visualStyleLabel = String(
    studioRecord.visualStyle || studioRecord.videoFormat || studioRecord.qualityPreset || "9:16 Cinematic Vertical"
  );

  return (
    <div className="rounded-3xl border border-cyan-400/30 bg-gradient-to-br from-slate-950 via-slate-900/95 to-indigo-950/50 p-5 shadow-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2.5 w-2.5 animate-pulse rounded-full bg-cyan-400" />
          <h2 className="text-base font-bold text-white">
            Live Studio Monitor & “Up Next” Video Preview
          </h2>
          <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
            Real-Time Sync
          </span>
        </div>
        <div className="text-xs text-slate-400">
          Changes in Niche, Language, Duration, Voice or Face update the next video blueprint live
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT: LIVE VIDEO STAGE (ACTIVE RENDER OR LATEST MP4 INLINE PLAYER) */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-black/45 p-4 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-cyan-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                {isActivelyRendering
                  ? "Live Render Feed"
                  : activeLiveUrl
                  ? "Latest Rendered Output (9:16)"
                  : "Live Stage Ready"}
              </span>
            </div>
            {latestPlayableVideo && !isActivelyRendering && (
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  latestPlayableVideo.adminApproved
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-amber-500/20 text-amber-200"
                }`}
              >
                {latestPlayableVideo.adminApproved ? "Approved" : "Pending Review"}
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-12">
            {/* 9:16 Vertical Preview Frame */}
            <div className="relative mx-auto flex aspect-[9/16] w-full max-w-[210px] items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-inner sm:col-span-5">
              {isActivelyRendering ? (
                <div className="flex flex-col items-center justify-center gap-2.5 p-4 text-center">
                  <LoaderCircle className="h-9 w-9 animate-spin text-cyan-400" />
                  <div className="text-xs font-bold text-white">
                    Rendering {liveJobStatus?.progress ?? 20}%
                  </div>
                  <div className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[10px] uppercase text-cyan-200">
                    {liveJobStatus?.stage || "synthesizing"}
                  </div>
                  <p className="line-clamp-3 text-[10px] text-slate-400">{runReport?.title}</p>
                </div>
              ) : activeLiveUrl ? (
                <>
                  <video
                    key={activeLiveUrl}
                    src={activeLiveUrl}
                    autoPlay
                    loop
                    muted={mutedPreview}
                    playsInline
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setMutedPreview((m) => !m)}
                    className="absolute bottom-2.5 right-2.5 rounded-full border border-white/20 bg-black/70 p-1.5 text-white backdrop-blur-sm hover:bg-black"
                    title={mutedPreview ? "Unmute Preview" : "Mute Preview"}
                  >
                    {mutedPreview ? (
                      <VolumeX className="h-3.5 w-3.5 text-amber-300" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                    )}
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 p-4 text-center">
                  <Play className="h-8 w-8 text-cyan-400/70" />
                  <div className="text-xs font-semibold text-slate-200">9:16 Vertical Canvas</div>
                  <p className="text-[11px] text-slate-400">
                    Click “Generate Next Video Now” to watch your first live render here.
                  </p>
                </div>
              )}
            </div>

            {/* Right Metadata & Quick Controls inside Stage */}
            <div className="flex flex-col justify-between space-y-3 sm:col-span-7">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">
                  {isActivelyRendering ? "Currently Building:" : "Last Completed Video:"}
                </div>
                <div className="line-clamp-2 text-sm font-bold text-white">
                  {isActivelyRendering
                    ? runReport?.title
                    : latestPlayableVideo?.title || nextBlueprint.title}
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-xs text-slate-300">
                  <span className="font-semibold text-cyan-300">Hook: </span>
                  “
                  {isActivelyRendering
                    ? runReport?.hook
                    : latestPlayableVideo?.hook || nextBlueprint.hook}
                  ”
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                  <span className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-slate-300">
                    Format: <strong className="text-white">{visualStyleLabel}</strong>
                  </span>
                  <span className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-slate-300">
                    Voice: <strong className="text-cyan-300">{voiceLabel}</strong>
                  </span>
                  <span className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-slate-300">
                    Face Cam:{" "}
                    <strong className={faceEnabled ? "text-emerald-300" : "text-slate-400"}>
                      {faceEnabled ? "ON" : "OFF"}
                    </strong>
                  </span>
                </div>
              </div>

              {latestPlayableVideo && !isActivelyRendering && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {latestPlayableVideo.videoFileUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewVideo({
                          id: latestPlayableVideo.id,
                          title: latestPlayableVideo.title,
                          url: latestPlayableVideo.videoFileUrl!,
                          script: latestPlayableVideo.script,
                          hook: latestPlayableVideo.hook,
                          adminApproved: latestPlayableVideo.adminApproved,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      <Eye className="h-3.5 w-3.5" /> Fullscreen Player
                    </button>
                  )}
                  {!latestPlayableVideo.adminApproved && (
                    <button
                      type="button"
                      disabled={approvingId === latestPlayableVideo.id}
                      onClick={() => onQuickApprove(latestPlayableVideo)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {approvingId === latestPlayableVideo.id ? "Approving..." : "Approve Video"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: "UP NEXT" SCHEDULED VIDEO BLUEPRINT & INSTANT TWEAKS */}
        <div className="flex flex-col justify-between rounded-2xl border border-violet-400/25 bg-black/45 p-4 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-violet-300">
                  Up Next Scheduled Video
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-cyan-200">
                  <Clock className="h-3 w-3 text-cyan-400" /> {cronLabel} ({cronCountdown})
                </span>
                <button
                  type="button"
                  onClick={() => setIdeaIndex((i) => i + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25"
                  title="Preview another topic idea"
                >
                  <Shuffle className="h-3 w-3" /> Shuffle Idea
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-950/90 p-3.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-cyan-200">
                  {settings.category}
                </span>
                <span>•</span>
                <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-violet-200">
                  {settings.subCategory}
                </span>
                <span>•</span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-200">
                  {settings.language.toUpperCase()} • {overrideDuration}s
                </span>
              </div>
              <div className="mt-1.5 text-sm font-bold text-white">{nextBlueprint.title}</div>
              <p className="mt-1 text-xs text-cyan-200/90">“{nextBlueprint.hook}”</p>

              <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-2.5">
                {nextBlueprint.beats.map((b, idx) => (
                  <div
                    key={idx}
                    className="truncate rounded-lg bg-white/[0.03] px-2 py-1 text-[10px] text-slate-300"
                    title={b}
                  >
                    {b}
                  </div>
                ))}
              </div>
            </div>

            {/* LIVE QUICK-TWEAK CONTROLS RIGHT INSIDE PREVIEW */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                  Duration
                </label>
                <select
                  value={overrideDuration}
                  onChange={(e) => setOverrideDuration(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value={30}>30s Fast Short</option>
                  <option value={45}>45s Viral Sweetspot</option>
                  <option value={60}>60s Deep Story</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                  Language
                </label>
                <select
                  value={settings.language}
                  onChange={(e) => setSettings((prev) => ({ ...prev, language: e.target.value }))}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="hi">Hindi (हिंदी)</option>
                  <option value="hinglish">Hinglish</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                  Voice Studio
                </label>
                <button
                  type="button"
                  onClick={onOpenVoiceTab}
                  className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-cyan-200 hover:border-cyan-400/50"
                >
                  <span className="flex items-center gap-1 truncate">
                    <Mic className="h-3 w-3 shrink-0" /> Change
                  </span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" />
                </button>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
                  Face Overlay
                </label>
                <button
                  type="button"
                  onClick={() => {
                    onChangeStudio({
                      enableFaceOverlay: !faceEnabled,
                    } as unknown as Partial<StudioCustomization>);
                  }}
                  onDoubleClick={onOpenFaceTab}
                  className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                    faceEnabled
                      ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                      : "border-white/15 bg-slate-950 text-slate-300 hover:border-white/30"
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <UserCheck className="h-3 w-3" /> {faceEnabled ? "ON" : "OFF"}
                  </span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenFaceTab();
                    }}
                    className="text-[10px] underline opacity-80 hover:opacity-100"
                  >
                    Setup
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Layers className="h-3.5 w-3.5 text-violet-400" />
              <span>
                Mode:{" "}
                <strong className="text-white">
                  {settings.isAutoApprove ? "Auto-Publish Live" : "Vault Review First"}
                </strong>
              </span>
            </div>

            <button
              type="button"
              disabled={runningNow || !anyConnected}
              onClick={() =>
                onRunWithNextBlueprint({
                  category: settings.category,
                  subCategory: settings.subCategory,
                  language: settings.language,
                  duration: overrideDuration,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {runningNow ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Zap className="h-3.5 w-3.5" />
              )}
              {runningNow ? "Starting Render..." : "Generate This Next Video Now"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
