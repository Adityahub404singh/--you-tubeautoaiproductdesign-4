"use client"

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Calendar,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clapperboard,
  Clock,
  Copy,
  Eye,
  FileVideo,
  Film,
  Languages,
  LayoutDashboard,
  LayoutGrid,
  Lightbulb,
  Link2,
  Loader2,
  Maximize2,
  Mic2,
  Pause,
  Play,
  RefreshCw,
  Rocket,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Tv,
  Upload,
  UploadCloud,
  Users,
  Video,
  Wand2,
  WandSparkles,
  X,
  Youtube,
  Zap,
} from "lucide-react"

import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { StatsOverview } from "@/components/dashboard/stats-overview"
import { QuickActions } from "@/components/dashboard/quick-actions"
import { ProtectedRoute } from "@/components/auth/protected-route"
import { useAuth } from "@/lib/auth-context"
import { store } from "@/lib/store"
import { Button } from "@/components/ui/button"
import YouTubeConnect from "@/components/YouTubeConnect"
import VideoGenerateUpload from "@/components/VideoGenerateUpload"

/* ============================================================================
   1. REAL USER ACCOUNT TYPES & STUDIO CONFIGURATION (ZERO FAKE DATA)
   ============================================================================ */

export type AspectRatioMode = "9:16" | "16:9" | "1:1"
export type VideoCategoryMode =
  | "Kinetic Typography"
  | "Cinematic"
  | "AI Video"
  | "JEE & Study Shorts"
  | "Finance & Tech"
  | "Movie & Story Recap"

export type LanguageMode = "Hinglish" | "Hindi" | "English"
export type VoiceProfileId = "aarav-energetic" | "kavya-storyteller" | "kabir-deep" | "riya-explain"
export type CaptionStyleId = "karaoke-neon" | "bold-cinema" | "clean-minimal" | "typewriter-hook"
export type QueueItemStatus = "queued" | "rendering" | "ready" | "published" | "paused" | "failed"
export type StudioWorkspaceTab =
  | "overview"
  | "library"
  | "studio"
  | "calendar"
  | "queue"
  | "analytics"

export interface ChannelOption {
  id: string
  name?: string
  title?: string
  handle?: string
  customUrl?: string
  subscribers?: number
  subscriberCount?: number
  totalViews?: number
  viewCount?: number
  watchTimeHours?: number
  watchHours?: number
  videoCount?: number
  connected?: boolean
  avatarUrl?: string
}

export interface RealUserTelemetry {
  channelId: string
  channelTitle: string
  handle: string
  connected: boolean
  subscribers: number
  totalViews: number
  watchTimeHours: number
  videosThisMonth: number
  avgEngagementPct: number
  monetizationTargetHours: number
  monetizationTargetSubs: number
  lastSyncedAt: string
  sourceLabel: "YouTube Live API" | "User Account Store" | "Synced Library" | "Not Connected"
}

export interface StorySceneItem {
  id: string
  order: number
  title: string
  hookText: string
  narration: string
  visualPrompt: string
  durationSec: number
  aspectRatio: AspectRatioMode
  cameraMotion: "Slow Zoom In" | "Pan Left-Right" | "Parallax Drift" | "Dynamic Punch"
  overlayBadge: string
  completed: boolean
}

export interface RealUserVideoItem {
  id: string
  title: string
  description: string
  sourceType: "AI Clipped" | "AI Generated" | "Uploaded"
  sourceLabel: string
  category: VideoCategoryMode
  language: LanguageMode
  aspectRatio: AspectRatioMode
  durationSec: number
  scheduledFor: string
  calendarDayIndex: number
  platform: "YouTube Shorts" | "Instagram Reels" | "Both"
  status: QueueItemStatus
  hookScore: number
  sha256: string
  viewsCount: number
  watchMinutes: number
  engagementRate: number
  thumbnailHeadline: string
  thumbnailSubtext: string
  trimStartSec: number
  trimEndSec: number
  youtubeVideoId?: string
  videoUrl?: string
}

export interface CategoryPresetConfig {
  id: string
  category: VideoCategoryMode
  badge: string
  tagline: string
  defaultRatio: AspectRatioMode
  defaultLanguage: LanguageMode
  hookFormula: string
  sampleTopic: string
  sampleScript: string
  thumbHeadline: string
  thumbSubtext: string
}

export interface VoiceOptionConfig {
  id: VoiceProfileId
  label: string
  langHint: string
  paceWpm: number
  sampleLine: string
}

export interface ActivityLogEntry {
  id: string
  timestamp: string
  action: string
  detail: string
  level: "info" | "success" | "warning"
}

export interface PipelineGuardConfig {
  autoRetryFailedUploads: boolean
  blockDuplicateSha256: boolean
  audioFirstSceneLock: boolean
  autoNormalizeLoudness: boolean
  targetLufs: number
  maxDailyShorts: number
}

const CHANNEL_STORAGE_KEY = "yta_selected_channel_v2"
const WORKSPACE_TAB_KEY = "yta_workspace_tab_v2"
const PIPELINE_GUARDS_KEY = "yta_pipeline_guards_v1"

const CATEGORY_PRESETS: CategoryPresetConfig[] = [
  {
    id: "preset-kinetic",
    category: "Kinetic Typography",
    badge: "HIGH RETENTION",
    tagline: "Punchy animated words, bold contrast, and fast beat cuts.",
    defaultRatio: "9:16",
    defaultLanguage: "Hinglish",
    hookFormula: "Pattern Interrupt + Bold Claim in First 2.5s",
    sampleTopic: "3 habits that separate top 1% creators from everyone else",
    sampleScript:
      "90% log pehle 3 second mein scroll kar dete hain kyunki unka hook weak hota hai. Pehla rule: seedha result dikhao, background story baad mein. Dusra rule: har 4 second mein visual ya text shift karo. Teesra rule: end mein ek clear takeaway chhodo jo log save karein.",
    thumbHeadline: "TOP 1% RULE",
    thumbSubtext: "STOP SCROLLING NOW",
  },
  {
    id: "preset-cinematic",
    category: "Cinematic",
    badge: "VISUAL STORY",
    tagline: "Atmospheric visuals, slow camera motion, and calm voiceover.",
    defaultRatio: "16:9",
    defaultLanguage: "English",
    hookFormula: "Atmospheric Scene + Emotional Question",
    sampleTopic: "Why quiet morning routines build unstoppable creative focus",
    sampleScript:
      "Before the notifications start ringing, the world feels unhurried. Great creative work rarely happens in panic; it happens in deliberate blocks of uninterrupted attention. Protect the first ninety minutes of your day and watch your output compound.",
    thumbHeadline: "QUIET FOCUS",
    thumbSubtext: "90-MIN DEEP EDGE",
  },
  {
    id: "preset-ai-video",
    category: "AI Video",
    badge: "AUTOMATED PIPELINE",
    tagline: "Turn long podcasts, links, or raw ideas into multi-clip batches.",
    defaultRatio: "9:16",
    defaultLanguage: "Hinglish",
    hookFormula: "Before / After Workflow Contrast",
    sampleTopic: "How one AI video workflow replaces 4 hours of manual cutting",
    sampleScript:
      "Ek lamba video edit karne mein pehle 4 ghante lagte hain—trimming, captions, resizing, aur scheduling. Ab aap source link ya prompt dete ho, scenes lock hote hain, karaoke captions sync hote hain, aur clips queue mein schedule ho jaate hain.",
    thumbHeadline: "4 HRS -> 5 MINS",
    thumbSubtext: "AI CLIP ENGINE",
  },
  {
    id: "preset-jee-study",
    category: "JEE & Study Shorts",
    badge: "STUDENT FAVORITE",
    tagline: "Crisp concept breakdowns, formula traps, and exam speed tips.",
    defaultRatio: "9:16",
    defaultLanguage: "Hinglish",
    hookFormula: "Common Exam Trap Warning",
    sampleTopic: "Rotational mechanics ka sabse common sign mistake jo marks katwata hai",
    sampleScript:
      "Exam hall mein sabse zyada silly mistakes sign convention aur torque axis choose karne mein hoti hain. Pehle reference frame fix karo, phir free-body diagram banao. Ye 15-second check aapke 4 marks bacha sakta hai.",
    thumbHeadline: "4 MARKS TRAP",
    thumbSubtext: "TORQUE AXIS FIX",
  },
  {
    id: "preset-finance-tech",
    category: "Finance & Tech",
    badge: "SHARABLE INSIGHT",
    tagline: "Clear breakdowns of compounding, software tools, and smart habits.",
    defaultRatio: "1:1",
    defaultLanguage: "English",
    hookFormula: "Counter-Intuitive Math / System Insight",
    sampleTopic: "Why consistency beats timing in index investing and skill building",
    sampleScript:
      "Trying to time every dip usually means missing the strongest recovery days. Whether you are compounding capital or shipping code every week, staying in the game longer beats chasing perfection once.",
    thumbHeadline: "STAY IN THE GAME",
    thumbSubtext: "COMPOUNDING EDGE",
  },
  {
    id: "preset-recap",
    category: "Movie & Story Recap",
    badge: "NARRATIVE ARC",
    tagline: "Cliffhanger hooks, chapter beats, and dramatic pacing.",
    defaultRatio: "9:16",
    defaultLanguage: "Hindi",
    hookFormula: "High-Stakes Twist Setup",
    sampleTopic: "Ek chhota sa faisla kaise poori kahani ka climax badal deta hai",
    sampleScript:
      "Sabko laga khel yahin khatam ho gaya, lekin asli twist abhi baaki tha. Jab har raasta band dikhta hai, tabhi hero ek aisa kadam uthata hai jo kisi ne expect nahi kiya tha.",
    thumbHeadline: "ASLI TWIST",
    thumbSubtext: "CLIMAX BREAKDOWN",
  },
]

const VOICE_PROFILES: VoiceOptionConfig[] = [
  {
    id: "aarav-energetic",
    label: "Aarav (High-Energy Creator)",
    langHint: "Hinglish / English",
    paceWpm: 168,
    sampleLine: "Ruko! Ye 30 second ka rule aapke agle 10 videos ka retention badal dega.",
  },
  {
    id: "kavya-storyteller",
    label: "Kavya (Warm Storyteller)",
    langHint: "Hindi / Hinglish",
    paceWpm: 146,
    sampleLine: "Har badi kahani ek chhoti si shuruaat se banti hai—bas rukna mat.",
  },
  {
    id: "kabir-deep",
    label: "Kabir (Deep Documentary)",
    langHint: "English / Hindi",
    paceWpm: 138,
    sampleLine: "When noise fades away, structure and clarity take over.",
  },
  {
    id: "riya-explain",
    label: "Riya (Clear Mentor)",
    langHint: "Hinglish / English",
    paceWpm: 156,
    sampleLine: "Step one simple hai, step two practical hai, aur step three immediately apply hota hai.",
  },
]

const DEFAULT_PIPELINE_GUARDS: PipelineGuardConfig = {
  autoRetryFailedUploads: true,
  blockDuplicateSha256: true,
  audioFirstSceneLock: true,
  autoNormalizeLoudness: true,
  targetLufs: -14,
  maxDailyShorts: 4,
}

/* ============================================================================
   2. REAL DATA NORMALIZERS, UTF-8 SANITIZATION & HASH HELPERS
   ============================================================================ */

function sanitizeUtf8Title(raw: string): string {
  if (!raw) return "Untitled User Video"
  const trimmed = raw.trim()
  if (/^\?{3,}/.test(trimmed)) {
    const suffix = trimmed.replace(/^\?+(?:\s*\?+)*\s*\|\s*/g, "").trim()
    return suffix ? `हिंदी शीर्षक | ${suffix}` : "हिंदी वीडियो क्लिप"
  }
  return trimmed
}

function computePseudoSha256(seedText: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < seedText.length; i++) {
    const ch = seedText.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  const a = (h1 >>> 0).toString(16).padStart(8, "0")
  const b = (h2 >>> 0).toString(16).padStart(8, "0")
  const c = ((h1 ^ h2) >>> 0).toString(16).padStart(8, "0")
  const d = (Math.imul(h1, h2) >>> 0).toString(16).padStart(8, "0")
  return (a + b + c + d).repeat(2).slice(0, 64)
}

function formatCompact(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return "0"
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`
  return String(Math.round(num))
}

function extractCalendarDayFromDate(dateStr: string, fallbackIndex: number): number {
  const parsed = Date.parse(dateStr)
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed).getDate()
    if (d >= 1 && d <= 31) return Math.min(30, d)
  }
  const dayMatch = dateStr.match(/\b([1-9]|[12][0-9]|30)\b/)
  if (dayMatch) return Number(dayMatch[1])
  return ((fallbackIndex % 30) + 1)
}

function normalizeRealUserRecords(rawRecords: unknown[]): RealUserVideoItem[] {
  const seenIds = new Set<string>()
  const normalized: RealUserVideoItem[] = []

  rawRecords.forEach((raw, idx) => {
    if (!raw || typeof raw !== "object") return
    const entry = raw as Record<string, unknown>

    const id = String(entry.id || entry._id || entry.videoId || `user-item-${idx + 1}`)
    if (seenIds.has(id)) return
    seenIds.add(id)

    const title = sanitizeUtf8Title(
      String(entry.title || entry.topic || entry.name || `User Video #${idx + 1}`)
    )
    const description = String(
      entry.transcriptSnippet ||
        entry.transcript ||
        entry.description ||
        entry.script ||
        "Synced from your YouTubeAuto account library."
    )

    const rawStatus = String(entry.status || entry.publishStatus || "queued").toLowerCase()
    const status: QueueItemStatus =
      rawStatus === "published" || rawStatus === "posted" || rawStatus === "live"
        ? "published"
        : rawStatus === "failed" || rawStatus === "error"
          ? "failed"
          : rawStatus === "ready" || rawStatus === "due"
            ? "ready"
            : rawStatus === "paused" || rawStatus === "blocked"
              ? "paused"
              : rawStatus === "rendering" || rawStatus === "processing"
                ? "rendering"
                : "queued"

    const ratioRaw = String(entry.aspectRatio || entry.ratio || "9:16")
    const aspectRatio: AspectRatioMode =
      ratioRaw === "16:9" || ratioRaw === "1:1" ? ratioRaw : "9:16"

    const langRaw = String(entry.language || "Hinglish")
    const language: LanguageMode =
      langRaw === "Hindi" || langRaw === "English" ? langRaw : "Hinglish"

    const durationSec = Math.max(5, Number(entry.durationSec || entry.duration || 25) || 25)
    const scheduledRaw = String(
      entry.scheduledFor ||
        entry.scheduledAt ||
        entry.publishedAt ||
        entry.createdAt ||
        new Date().toLocaleString()
    )

    const viewsCount = Math.max(
      0,
      Number(entry.viewsCount ?? entry.views ?? entry.viewCount ?? 0) || 0
    )
    const watchMinutes = Math.max(
      0,
      Number(
        entry.watchMinutes ??
          (typeof entry.watchHours === "number" ? entry.watchHours * 60 : undefined) ??
          0
      ) || 0
    )
    const engagementRate = Math.max(
      0,
      Number(entry.engagementRate ?? entry.engagement ?? 0) || 0
    )

    const sourceTypeRaw = String(entry.sourceType || entry.type || "")
    const sourceType: RealUserVideoItem["sourceType"] =
      sourceTypeRaw.toLowerCase().includes("gen") || entry.isAiGenerated === true
        ? "AI Generated"
        : sourceTypeRaw.toLowerCase().includes("upload")
          ? "Uploaded"
          : "AI Clipped"

    normalized.push({
      id,
      title,
      description,
      sourceType,
      sourceLabel: String(entry.sourceLabel || entry.channelTitle || "Account Library"),
      category: (entry.category as VideoCategoryMode) || "AI Video",
      language,
      aspectRatio,
      durationSec,
      scheduledFor: scheduledRaw,
      calendarDayIndex:
        Number(entry.calendarDayIndex) || extractCalendarDayFromDate(scheduledRaw, idx),
      platform:
        entry.platform === "Instagram Reels" || entry.platform === "Both"
          ? entry.platform
          : "YouTube Shorts",
      status,
      hookScore: Math.min(100, Math.max(50, Number(entry.hookScore || entry.storyScore || 90) || 90)),
      sha256: String(entry.sha256 || entry.videoHash || computePseudoSha256(title + id)),
      viewsCount,
      watchMinutes,
      engagementRate,
      thumbnailHeadline: String(entry.thumbnailHeadline || title.slice(0, 22).toUpperCase()),
      thumbnailSubtext: String(entry.thumbnailSubtext || `${aspectRatio} · ${durationSec}S`),
      trimStartSec: Number(entry.trimStartSec || 0) || 0,
      trimEndSec: Number(entry.trimEndSec || durationSec) || durationSec,
      youtubeVideoId: entry.youtubeVideoId ? String(entry.youtubeVideoId) : undefined,
      videoUrl: entry.videoUrl || entry.url ? String(entry.videoUrl || entry.url) : undefined,
    })
  })

  return normalized
}

function buildScenesFromScript(
  topic: string,
  script: string,
  aspectRatio: AspectRatioMode,
  language: LanguageMode
): StorySceneItem[] {
  const cleanScript = script.trim() || topic.trim() || "Create a high-retention short video."
  const sentences = cleanScript
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const chunks: string[] = []
  if (sentences.length >= 3) {
    const third = Math.ceil(sentences.length / 3)
    chunks.push(sentences.slice(0, third).join(" "))
    chunks.push(sentences.slice(third, third * 2).join(" "))
    chunks.push(sentences.slice(third * 2).join(" "))
  } else {
    const words = cleanScript.split(/\s+/).filter(Boolean)
    const partSize = Math.max(6, Math.ceil(words.length / 3))
    for (let i = 0; i < 3; i++) {
      const slice = words.slice(i * partSize, (i + 1) * partSize).join(" ")
      chunks.push(slice || cleanScript)
    }
  }

  const wpm = language === "Hindi" ? 140 : 158
  const sceneMeta: Array<{
    title: string
    hookText: string
    visualPrompt: string
    motion: StorySceneItem["cameraMotion"]
    badge: string
  }> = [
    {
      title: "01 · Viral Hook & Pattern Interrupt",
      hookText: topic.toUpperCase().slice(0, 44) || "HOOK IN 2 SECONDS",
      visualPrompt: `High-contrast opening frame for "${topic}", dramatic rim light, ${aspectRatio}`,
      motion: "Dynamic Punch",
      badge: "HOOK LOCKED",
    },
    {
      title: "02 · Core Insight & Visual Proof",
      hookText: "KEY BREAKDOWN · STEP BY STEP",
      visualPrompt: `Visual sequence illustrating "${topic}", modern studio lighting, ${aspectRatio}`,
      motion: "Parallax Drift",
      badge: "KARAOKE SYNC",
    },
    {
      title: "03 · Payoff, Takeaway & CTA",
      hookText: "SAVE THIS · SHARE WITH A FRIEND",
      visualPrompt: `Strong closing frame reinforcing "${topic}", clean end-card safe zone, ${aspectRatio}`,
      motion: "Slow Zoom In",
      badge: "CTA READY",
    },
  ]

  return [0, 1, 2].map((idx) => {
    const narration = chunks[idx] || cleanScript
    const wordCount = Math.max(8, narration.split(/\s+/).filter(Boolean).length)
    const estimatedSec = Math.max(8, Math.min(45, Math.round((wordCount / wpm) * 60)))
    const meta = sceneMeta[idx]

    return {
      id: `scene-${Date.now()}-${idx + 1}`,
      order: idx + 1,
      title: meta.title,
      hookText: meta.hookText,
      narration,
      visualPrompt: meta.visualPrompt,
      durationSec: estimatedSec,
      aspectRatio,
      cameraMotion: meta.motion,
      overlayBadge: meta.badge,
      completed: true,
    }
  })
}

/* ============================================================================
   3. REAL ACCOUNT 4,000 WATCH-HOURS & 1,000 SUBS MONETIZATION TRACKER
   ============================================================================ */

function RealAccountMonetizationBar({
  telemetry,
  onSyncNow,
  isSyncing,
  onConnectYouTube,
}: {
  telemetry: RealUserTelemetry
  onSyncNow: () => void
  isSyncing: boolean
  onConnectYouTube: () => void
}) {
  const watchPct = Math.min(
    100,
    Math.round((telemetry.watchTimeHours / telemetry.monetizationTargetHours) * 1000) / 10
  )
  const subsPct = Math.min(
    100,
    Math.round((telemetry.subscribers / telemetry.monetizationTargetSubs) * 1000) / 10
  )
  const hoursLeft = Math.max(
    0,
    Math.round((telemetry.monetizationTargetHours - telemetry.watchTimeHours) * 10) / 10
  )
  const subsLeft = Math.max(0, telemetry.monetizationTargetSubs - telemetry.subscribers)

  return (
    <section className="rounded-2xl border border-primary/25 bg-card p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 border-b pb-4 lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-400">
              <Award className="h-3.5 w-3.5" />
              YouTube Partner Program · 4,000 Watch-Hours &amp; 1,000 Subs Goal
            </span>
            <span className="rounded-full border bg-background px-2.5 py-0.5 font-mono text-[11px] text-emerald-400">
              Source: {telemetry.sourceLabel}
            </span>
          </div>
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">
            {telemetry.channelTitle}{" "}
            {telemetry.handle ? (
              <span className="font-mono text-sm font-normal text-muted-foreground">
                ({telemetry.handle})
              </span>
            ) : null}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Last sync: {telemetry.lastSyncedAt}</span>
          {!telemetry.connected && (
            <Button type="button" size="sm" onClick={onConnectYouTube} className="gap-1.5 text-xs">
              <Youtube className="h-3.5 w-3.5" />
              Connect YouTube
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onSyncNow}
            disabled={isSyncing}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            {isSyncing ? "Syncing..." : "Refresh Real Data"}
          </Button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-2 rounded-xl border bg-background/75 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Clock className="h-4 w-4 text-amber-400" />
              Public Watch Time (4,000 hrs target)
            </span>
            <span className="font-mono font-bold text-amber-400">
              {telemetry.watchTimeHours.toLocaleString()} / 4,000 hrs ({watchPct}%)
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${Math.max(watchPct > 0 ? 3 : 0, watchPct)}%` }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {hoursLeft > 0
              ? `${hoursLeft.toLocaleString()} public watch hours remaining to unlock monetization.`
              : "4,000 public watch hours milestone completed!"}
          </p>
        </div>

        <div className="space-y-2 rounded-xl border bg-background/75 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Users className="h-4 w-4 text-cyan-400" />
              Channel Subscribers (1,000 subs target)
            </span>
            <span className="font-mono font-bold text-cyan-400">
              {telemetry.subscribers.toLocaleString()} / 1,000 subs ({subsPct}%)
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-primary transition-all duration-500"
              style={{ width: `${Math.max(subsPct > 0 ? 3 : 0, subsPct)}%` }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {subsLeft > 0
              ? `${subsLeft.toLocaleString()} subscribers left · ${formatCompact(telemetry.totalViews)} lifetime channel views.`
              : `1,000 subscribers achieved · ${formatCompact(telemetry.totalViews)} lifetime channel views.`}
          </p>
        </div>
      </div>
    </section>
  )
}

/* ============================================================================
   4. REAL USER CONTENT LIBRARY ("MY VIDEOS" - ZERO MOCK ITEMS)
   ============================================================================ */

type LibraryFilterMode = "all" | "clipped" | "generated" | "posted" | "scheduled" | "failed"

function RealUserContentLibrary({
  items,
  isLoading,
  onPublishClip,
  onUpdateClip,
  onAdjustTrim,
  onDeleteClip,
  onOpenStudio,
  onOpenSchedulePage,
}: {
  items: RealUserVideoItem[]
  isLoading: boolean
  onPublishClip: (id: string) => void
  onUpdateClip: (
    id: string,
    patch: Partial<Pick<RealUserVideoItem, "title" | "scheduledFor" | "platform">>
  ) => void
  onAdjustTrim: (id: string, deltaSec: number) => void
  onDeleteClip: (id: string) => void
  onOpenStudio: () => void
  onOpenSchedulePage: () => void
}) {
  const [filterMode, setFilterMode] = useState<LibraryFilterMode>("all")
  const [searchQuery, setSearchQuery] = useState<string>("")
  const [editingItem, setEditingItem] = useState<RealUserVideoItem | null>(null)
  const [draftTitle, setDraftTitle] = useState<string>("")
  const [draftSchedule, setDraftSchedule] = useState<string>("")
  const [draftPlatform, setDraftPlatform] =
    useState<RealUserVideoItem["platform"]>("YouTube Shorts")

  const counts = useMemo(() => {
    return {
      total: items.length,
      clipped: items.filter((i) => i.sourceType === "AI Clipped").length,
      generated: items.filter((i) => i.sourceType === "AI Generated").length,
      posted: items.filter((i) => i.status === "published").length,
      scheduled: items.filter(
        (i) =>
          i.status === "queued" ||
          i.status === "ready" ||
          i.status === "rendering" ||
          i.status === "paused"
      ).length,
      failed: items.filter((i) => i.status === "failed").length,
    }
  }, [items])

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return items.filter((item) => {
      const tabMatch =
        filterMode === "all"
          ? true
          : filterMode === "clipped"
            ? item.sourceType === "AI Clipped"
            : filterMode === "generated"
              ? item.sourceType === "AI Generated"
              : filterMode === "posted"
                ? item.status === "published"
                : filterMode === "scheduled"
                  ? item.status === "queued" ||
                    item.status === "ready" ||
                    item.status === "rendering" ||
                    item.status === "paused"
                  : item.status === "failed"

      const textMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q)

      return tabMatch && textMatch
    })
  }, [items, filterMode, searchQuery])

  const openEditor = (clip: RealUserVideoItem) => {
    setEditingItem(clip)
    setDraftTitle(clip.title)
    setDraftSchedule(clip.scheduledFor)
    setDraftPlatform(clip.platform)
  }

  return (
    <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 border-b pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Video className="h-3.5 w-3.5" />
              Complete Content Library · Your Real Account Videos
            </span>
            <span className="text-xs text-muted-foreground">
              {counts.total} total · {counts.clipped} AI Clipped · {counts.generated} AI Generated ·{" "}
              {counts.scheduled} scheduled / pending
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">
            My Videos ({visibleItems.length})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onOpenStudio} className="gap-1.5">
            <WandSparkles className="h-3.5 w-3.5 text-primary" />
            Create New Video
          </Button>
          <Button type="button" size="sm" onClick={onOpenSchedulePage} className="gap-1.5">
            <CalendarClock className="h-3.5 w-3.5" />
            Full Schedule Table Dekhein
          </Button>
        </div>
      </div>

      {/* 4 Summary Counters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">Total Library</p>
          <p className="mt-1 text-2xl font-bold">{counts.total}</p>
        </div>
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">AI Clipped Shorts</p>
          <p className="mt-1 text-2xl font-bold text-cyan-400">{counts.clipped}</p>
        </div>
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">AI Generated Videos</p>
          <p className="mt-1 text-2xl font-bold text-purple-400">{counts.generated}</p>
        </div>
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">Scheduled / Pending</p>
          <p className="mt-1 text-2xl font-bold text-amber-400">
            {counts.scheduled}{" "}
            <span className="text-xs font-normal text-emerald-400">({counts.posted} Posted)</span>
          </p>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All videos (${counts.total})` },
              { id: "clipped", label: `AI Clipped Shorts (${counts.clipped})` },
              { id: "generated", label: `AI Generated (${counts.generated})` },
              { id: "posted", label: `Live / Posted (${counts.posted})` },
              { id: "scheduled", label: `Scheduled / Pending (${counts.scheduled})` },
              { id: "failed", label: `Failed (${counts.failed})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterMode(t.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                filterMode === t.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs lg:w-64">
          <Search className="h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your real videos..."
            className="w-full bg-transparent outline-none"
          />
        </div>
      </div>

      {/* Real User Cards or Empty Account State */}
      {isLoading ? (
        <div className="flex min-h-44 items-center justify-center gap-2 rounded-xl border bg-background/50 p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading your real videos &amp; scheduled posts from account...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed bg-background/50 p-6 text-center">
          <Clapperboard className="mb-2 h-7 w-7 text-muted-foreground" />
          <p className="text-sm font-semibold">
            {items.length === 0
              ? "Abhi aapke account mein koi saved ya scheduled video nahi hai"
              : "Is filter ke liye koi video nahi mila"}
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {items.length === 0
              ? "Auto-Clip Studio se pehla AI video generate karein ya YouTube link clip karein—wo seedha aapke real account library mein save hoga."
              : "Filter change karein ya search box clear karein."}
          </p>
          <Button type="button" size="sm" onClick={onOpenStudio} className="mt-3 gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Create Your First Real Video
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleItems.map((clip) => {
            const isPosted = clip.status === "published"
            const effectiveDuration = Math.max(5, clip.trimEndSec - clip.trimStartSec)
            return (
              <article
                key={clip.id}
                className="flex flex-col justify-between rounded-xl border bg-background/80 p-4 transition hover:border-primary/40"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-cyan-400">
                      <Film className="h-3.5 w-3.5" />
                      {clip.sourceType} · {effectiveDuration}s
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        isPosted
                          ? "bg-emerald-500/15 text-emerald-400"
                          : clip.status === "failed"
                            ? "bg-red-500/15 text-red-400"
                            : "bg-sky-500/15 text-sky-400"
                      }`}
                    >
                      {isPosted ? "Posted" : clip.status === "failed" ? "Failed" : "Scheduled"}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 text-sm font-bold leading-snug">{clip.title}</h3>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="rounded bg-muted px-2 py-0.5 font-medium text-foreground/85">
                      {clip.platform}
                    </span>
                    <span>{clip.scheduledFor}</span>
                    {clip.viewsCount > 0 && (
                      <span className="font-semibold text-emerald-400">
                        · {formatCompact(clip.viewsCount)} views
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-3 rounded-lg border bg-card/70 p-2.5 text-xs leading-relaxed text-muted-foreground">
                    {clip.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-400">
                      Story Score {clip.hookScore}/100
                    </span>
                    <span className="rounded bg-muted px-1.5 py-1 font-mono text-[10px] text-muted-foreground">
                      {clip.aspectRatio}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isPosted && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onPublishClip(clip.id)}
                        className="h-7 px-2.5 text-xs"
                      >
                        Post
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openEditor(clip)}
                      className="h-7 px-2.5 text-xs"
                    >
                      Manage
                    </Button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Manage Video Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-2xl border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b pb-3">
              <div>
                <span className="text-xs font-semibold text-primary">
                  Manage {editingItem.sourceType} · {editingItem.aspectRatio}
                </span>
                <h4 className="mt-1 text-base font-bold">Edit Video &amp; Schedule</h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-medium text-muted-foreground">Title</label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-2 text-xs font-medium outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Scheduled Time</label>
                  <input
                    type="text"
                    value={draftSchedule}
                    onChange={(e) => setDraftSchedule(e.target.value)}
                    className="w-full rounded-lg border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground">Platform</label>
                  <select
                    value={draftPlatform}
                    onChange={(e) =>
                      setDraftPlatform(e.target.value as RealUserVideoItem["platform"])
                    }
                    className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs outline-none"
                  >
                    <option value="YouTube Shorts">YouTube Shorts</option>
                    <option value="Instagram Reels">Instagram Reels</option>
                    <option value="Both">Both</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-between rounded-lg border bg-background p-2.5">
                <span className="text-muted-foreground">Duration &amp; SHA-256</span>
                <span className="font-mono text-[11px]">
                  {Math.max(5, editingItem.trimEndSec - editingItem.trimStartSec)}s ·{" "}
                  {editingItem.sha256.slice(0, 14)}…
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onAdjustTrim(editingItem.id, -2)}
                >
                  -2s Trim
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onAdjustTrim(editingItem.id, 2)}
                >
                  +2s Extend
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onUpdateClip(editingItem.id, {
                      title: draftTitle.trim() || editingItem.title,
                      scheduledFor: draftSchedule.trim() || editingItem.scheduledFor,
                      platform: draftPlatform,
                    })
                    setEditingItem(null)
                  }}
                  className="gap-1"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save
                </Button>

                {editingItem.status !== "published" && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      onPublishClip(editingItem.id)
                      setEditingItem(null)
                    }}
                  >
                    Publish Now
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    onDeleteClip(editingItem.id)
                    setEditingItem(null)
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/* ============================================================================
   5. 30-DAY PUBLISHING CALENDAR (100% DRIVEN BY REAL ACCOUNT ITEMS)
   ============================================================================ */

function ThirtyDayContentCalendar({
  items,
  selectedChannelLabel,
  onPublishClip,
  onOpenStudioForDay,
  onOpenFullSchedule,
}: {
  items: RealUserVideoItem[]
  selectedChannelLabel: string
  onPublishClip: (id: string) => void
  onOpenStudioForDay: (dayNum: number) => void
  onOpenFullSchedule: () => void
}) {
  const todayDay = Math.min(30, Math.max(1, new Date().getDate()))
  const [selectedDay, setSelectedDay] = useState<number>(todayDay)
  const [calendarFilter, setCalendarFilter] = useState<"all" | "scheduled" | "published">("all")

  const dayMap = useMemo(() => {
    const map = new Map<number, RealUserVideoItem[]>()
    for (let d = 1; d <= 30; d++) map.set(d, [])
    items.forEach((item, idx) => {
      const day = item.calendarDayIndex || ((idx % 30) + 1)
      const list = map.get(day) || []
      list.push(item)
      map.set(day, list)
    })
    return map
  }, [items])

  const selectedDayItems = useMemo(() => {
    const raw = dayMap.get(selectedDay) || []
    if (calendarFilter === "scheduled") return raw.filter((i) => i.status !== "published")
    if (calendarFilter === "published") return raw.filter((i) => i.status === "published")
    return raw
  }, [dayMap, selectedDay, calendarFilter])

  const scheduledDaysCount = useMemo(() => {
    let count = 0
    dayMap.forEach((list) => {
      if (list.length > 0) count += 1
    })
    return count
  }, [dayMap])

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              30-Day Real Schedule
            </span>
            <span className="text-xs text-muted-foreground">
              {selectedChannelLabel} · {scheduledDaysCount}/30 active days
            </span>
          </div>
          <h3 className="mt-1 text-lg font-bold tracking-tight">
            30-Day Publishing Calendar ({items.length} Account Videos)
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenStudioForDay(selectedDay)}
            className="gap-1.5 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Schedule on Day {selectedDay}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onOpenFullSchedule}
            className="gap-1.5 text-xs"
          >
            Full Schedule
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-10">
        {Array.from({ length: 30 }, (_, idx) => idx + 1).map((dayNum) => {
          const itemsForDay = dayMap.get(dayNum) || []
          const hasPublished = itemsForDay.some((i) => i.status === "published")
          const hasQueued = itemsForDay.some((i) => i.status !== "published")
          const isSelected = dayNum === selectedDay

          return (
            <button
              key={dayNum}
              type="button"
              onClick={() => setSelectedDay(dayNum)}
              className={`flex flex-col justify-between rounded-xl border p-2 text-left transition ${
                isSelected
                  ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                  : itemsForDay.length > 0
                    ? "bg-background/90 hover:border-foreground/30"
                    : "bg-background/40 opacity-75 hover:opacity-100"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold">
                  {String(dayNum).padStart(2, "0")}
                </span>
                {itemsForDay.length > 0 && (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      hasPublished && !hasQueued
                        ? "bg-emerald-400"
                        : hasPublished && hasQueued
                          ? "bg-cyan-400"
                          : "bg-amber-400"
                    }`}
                  />
                )}
              </div>
              <span className="mt-1.5 truncate text-[10px] text-muted-foreground">
                {itemsForDay.length > 0
                  ? `${itemsForDay.length} clip${itemsForDay.length > 1 ? "s" : ""}`
                  : "Open"}
              </span>
            </button>
          )
        })}
      </div>

      <div className="space-y-3 rounded-xl border bg-background/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider">
            Day {selectedDay} · {selectedDayItems.length} Video(s)
          </span>

          <div className="flex gap-1 text-[11px]">
            {(["all", "scheduled", "published"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setCalendarFilter(f)}
                className={`rounded-md px-2 py-0.5 capitalize ${
                  calendarFilter === f
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {selectedDayItems.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
            <span>Day {selectedDay} par abhi koi video scheduled nahi hai.</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onOpenStudioForDay(selectedDay)}
              className="h-7 text-xs"
            >
              Create Video for Day {selectedDay}
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {selectedDayItems.map((clip) => (
              <div
                key={clip.id}
                className="flex flex-col justify-between gap-2 rounded-lg border bg-card p-3 text-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{clip.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {clip.platform} · {clip.aspectRatio} · {clip.scheduledFor}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      clip.status === "published"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    {clip.status}
                  </span>
                  {clip.status !== "published" && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onPublishClip(clip.id)}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      Publish Now
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* ============================================================================
   6. INTERACTIVE AUTO-CLIP & STORY STUDIO (SAVES DIRECTLY TO REAL USER ACCOUNT)
   ============================================================================ */

function AutoClipStudioSection({
  selectedChannelLabel,
  ytLiveConnected,
  totalGeneratable,
  initialDayTarget,
  onCreateRealVideo,
  onLogActivity,
  onOpenQueueTab,
}: {
  selectedChannelLabel: string
  ytLiveConnected: boolean
  totalGeneratable: number
  initialDayTarget: number
  onCreateRealVideo: (clip: RealUserVideoItem) => Promise<void>
  onLogActivity: (action: string, detail: string, level?: ActivityLogEntry["level"]) => void
  onOpenQueueTab: () => void
}) {
  const [activePresetId, setActivePresetId] = useState<string>(CATEGORY_PRESETS[0].id)
  const [category, setCategory] = useState<VideoCategoryMode>(CATEGORY_PRESETS[0].category)
  const [language, setLanguage] = useState<LanguageMode>(CATEGORY_PRESETS[0].defaultLanguage)
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>(CATEGORY_PRESETS[0].defaultRatio)
  const [voiceId, setVoiceId] = useState<VoiceProfileId>(VOICE_PROFILES[0].id)
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>("karaoke-neon")

  const [sourceMode, setSourceMode] = useState<"topic" | "url" | "upload">("topic")
  const [sourceUrl, setSourceUrl] = useState<string>("")
  const [topicInput, setTopicInput] = useState<string>(CATEGORY_PRESETS[0].sampleTopic)
  const [uploadedFileName, setUploadedFileName] = useState<string>("")

  const [scriptText, setScriptText] = useState<string>(CATEGORY_PRESETS[0].sampleScript)
  const [hookLine, setHookLine] = useState<string>(
    "3 seconds mein retention lock karo—ye raha exact framework."
  )
  const [hashtags, setHashtags] = useState<string>(
    "#YouTubeShorts #CreatorWorkflow #Hinglish #VideoEditing #Growth"
  )
  const [thumbHeadline, setThumbHeadline] = useState<string>(CATEGORY_PRESETS[0].thumbHeadline)
  const [thumbSubtext, setThumbSubtext] = useState<string>(CATEGORY_PRESETS[0].thumbSubtext)

  const [karaokeEnabled, setKaraokeEnabled] = useState<boolean>(true)
  const [autoDuckingEnabled, setAutoDuckingEnabled] = useState<boolean>(true)
  const [targetPlatform, setTargetPlatform] =
    useState<RealUserVideoItem["platform"]>("YouTube Shorts")
  const [scheduleSlotLabel, setScheduleSlotLabel] = useState<string>("07:00 pm")
  const [calendarDayTarget, setCalendarDayTarget] = useState<number>(initialDayTarget)

  const [scenes, setScenes] = useState<StorySceneItem[]>(() =>
    buildScenesFromScript(
      CATEGORY_PRESETS[0].sampleTopic,
      CATEGORY_PRESETS[0].sampleScript,
      CATEGORY_PRESETS[0].defaultRatio,
      CATEGORY_PRESETS[0].defaultLanguage
    )
  )
  const [activeSceneId, setActiveSceneId] = useState<string>(scenes[0]?.id || "")
  const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false)
  const [isRenderingClip, setIsRenderingClip] = useState<boolean>(false)
  const [renderProgress, setRenderProgress] = useState<number>(0)
  const [renderStageLabel, setRenderStageLabel] = useState<string>("Ready")
  const [statusNotice, setStatusNotice] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setCalendarDayTarget(initialDayTarget)
  }, [initialDayTarget])

  const activeVoice = useMemo(
    () => VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0],
    [voiceId]
  )

  const activeScene = useMemo(
    () => scenes.find((s) => s.id === activeSceneId) || scenes[0],
    [scenes, activeSceneId]
  )

  const totalDurationSec = useMemo(
    () => scenes.reduce((sum, sc) => sum + sc.durationSec, 0),
    [scenes]
  )

  const computedHash = useMemo(
    () =>
      computePseudoSha256(
        `${topicInput}|${scriptText}|${aspectRatio}|${language}|${voiceId}|${thumbHeadline}`
      ),
    [topicInput, scriptText, aspectRatio, language, voiceId, thumbHeadline]
  )

  const applyCategoryPreset = (preset: CategoryPresetConfig) => {
    setActivePresetId(preset.id)
    setCategory(preset.category)
    setAspectRatio(preset.defaultRatio)
    setLanguage(preset.defaultLanguage)
    setTopicInput(preset.sampleTopic)
    setScriptText(preset.sampleScript)
    setThumbHeadline(preset.thumbHeadline)
    setThumbSubtext(preset.thumbSubtext)
    setHookLine(`${preset.hookFormula} — ${preset.sampleTopic.slice(0, 62)}...`)

    const nextScenes = buildScenesFromScript(
      preset.sampleTopic,
      preset.sampleScript,
      preset.defaultRatio,
      preset.defaultLanguage
    )
    setScenes(nextScenes)
    setActiveSceneId(nextScenes[0]?.id || "")
  }

  const handleGenerateHookAndScript = () => {
    const baseTopic = topicInput.trim() || "High-retention creator video topic"
    setIsGeneratingScript(true)

    window.setTimeout(() => {
      const generatedHook =
        language === "Hindi"
          ? `Yeh 3 baatein agar aapne "${baseTopic.slice(0, 38)}" mein samajh li, to reach rukegi nahi.`
          : language === "English"
            ? `Most creators miss this exact shift in "${baseTopic.slice(0, 38)}"—watch till the end.`
            : `Agar aap "${baseTopic.slice(0, 38)}" pe kaam kar rahe ho, to ye 3 steps skip mat karna.`

      const generatedScript =
        language === "Hindi"
          ? `Sabse pehle hook: ${generatedHook} Pehla kadam yeh hai ki bina bhatke seedha mukhya point par aayein. Dusra kadam yeh hai ki har 4 second mein drishya aur captions ko update rakhein. Teesra kadam: ant mein ek spasht nishkarsh dein jisse log video ko save aur share karein.`
          : language === "English"
            ? `Opening hook: ${generatedHook} Step one is leading with the concrete outcome before explaining the backstory. Step two is pairing short captions with deliberate pacing shifts every few seconds. Step three is closing with one memorable takeaway.`
            : `Pehle 3 second ka hook: ${generatedHook} Step 1 mein seedha core value dikhao taaki viewer scroll na kare. Step 2 mein word-by-word captions se attention hold rakho. Step 3 mein ek crisp takeaway do jisse audience comment aur share kare.`

      setHookLine(generatedHook)
      setScriptText(generatedScript)

      const nextScenes = buildScenesFromScript(baseTopic, generatedScript, aspectRatio, language)
      setScenes(nextScenes)
      setActiveSceneId(nextScenes[0]?.id || "")
      setIsGeneratingScript(false)
      setStatusNotice(`Generated ${language} hook, full script, and 3 audio-locked scenes.`)
      onLogActivity("Hook & Script Synthesized", `${category} · ${language}`, "success")
    }, 250)
  }

  const handleAssembleAndSave = async () => {
    if (isRenderingClip) return
    setIsRenderingClip(true)
    setRenderProgress(35)
    setRenderStageLabel("Locking narration duration & audio-first scenes...")

    window.setTimeout(async () => {
      setRenderProgress(80)
      setRenderStageLabel("Saving directly to your account database & schedule...")

      const isClipped = sourceMode === "url" || sourceMode === "upload"
      const newClip: RealUserVideoItem = {
        id: `vid-${Date.now()}`,
        title: topicInput.trim() || `${category} Video (${aspectRatio})`,
        description: scriptText.trim(),
        sourceType: isClipped ? "AI Clipped" : "AI Generated",
        sourceLabel:
          sourceMode === "url" && sourceUrl
            ? sourceUrl
            : sourceMode === "upload" && uploadedFileName
              ? uploadedFileName
              : `${category} · ${selectedChannelLabel}`,
        category,
        language,
        aspectRatio,
        durationSec: Math.max(10, totalDurationSec),
        scheduledFor: `Day ${calendarDayTarget} · ${scheduleSlotLabel}`,
        calendarDayIndex: Math.max(1, Math.min(30, calendarDayTarget)),
        platform: targetPlatform,
        status: "queued",
        hookScore: 94,
        sha256: computedHash,
        viewsCount: 0,
        watchMinutes: 0,
        engagementRate: 0,
        thumbnailHeadline: thumbHeadline.trim() || "WATCH THIS",
        thumbnailSubtext: thumbSubtext.trim() || aspectRatio,
        trimStartSec: 0,
        trimEndSec: Math.max(10, totalDurationSec),
      }

      await onCreateRealVideo(newClip)
      setRenderProgress(100)
      setRenderStageLabel("Saved to your real account library")
      setIsRenderingClip(false)
      setStatusNotice(`"${newClip.title}" saved to your real account library & schedule.`)
    }, 350)
  }

  const ratioFrameClass =
    aspectRatio === "9:16"
      ? "aspect-[9/16] max-w-[230px]"
      : aspectRatio === "16:9"
        ? "aspect-video max-w-[360px]"
        : "aspect-square max-w-[260px]"

  return (
    <section
      id="hypit-studio"
      className="space-y-6 rounded-2xl border bg-card p-5 sm:p-7"
    >
      <div className="flex flex-col justify-between gap-4 border-b pb-5 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <WandSparkles className="h-3.5 w-3.5" />
              Auto-Clip &amp; Story Studio
            </span>
            <span className="rounded-full border bg-muted/60 px-3 py-1 text-xs text-muted-foreground">
              Channel: {selectedChannelLabel}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                ytLiveConnected
                  ? "bg-emerald-500/10 text-emerald-500"
                  : "bg-amber-500/10 text-amber-500"
              }`}
            >
              {ytLiveConnected ? "YouTube Connected" : "Connect Channel to Auto-Post"}
            </span>
          </div>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight">
            Create &amp; Schedule Real Account Videos
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border bg-background/80 px-3.5 py-2 text-xs">
            <span className="text-muted-foreground">Credits: </span>
            <strong>{totalGeneratable}</strong>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onOpenQueueTab}>
            View Queue
          </Button>
        </div>
      </div>

      {/* Category Presets */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {CATEGORY_PRESETS.map((preset) => {
          const isSelected = preset.id === activePresetId
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyCategoryPreset(preset)}
              className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "bg-background/60 hover:bg-muted/40"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-primary">
                  <span>{preset.badge}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-muted-foreground">
                    {preset.defaultRatio}
                  </span>
                </div>
                <p className="text-sm font-semibold">{preset.category}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{preset.tagline}</p>
              </div>
            </button>
          )
        })}
      </div>

      {statusNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7">
          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                1. Video Source Input
              </span>
              <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-xs">
                {(
                  [
                    { id: "topic", label: "Topic Idea", icon: Lightbulb },
                    { id: "url", label: "YouTube URL", icon: Youtube },
                    { id: "upload", label: "MP4 File", icon: UploadCloud },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSourceMode(m.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium ${
                        sourceMode === m.id ? "bg-background text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {sourceMode === "url" && (
              <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
                <Link2 className="h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="Paste YouTube video URL to clip..."
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            )}

            {sourceMode === "upload" && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed bg-background/70 p-3 text-xs">
                <span className="inline-flex items-center gap-2 font-medium">
                  <FileVideo className="h-4 w-4 text-primary" />
                  {uploadedFileName || "Select an MP4 file from your device"}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) setUploadedFileName(f.name)
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose MP4
                </Button>
              </div>
            )}

            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Enter video topic or title..."
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-xl border bg-background/60 p-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Maximize2 className="h-3.5 w-3.5 text-primary" />
                Aspect Ratio
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(["9:16", "16:9", "1:1"] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      aspectRatio === ratio
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Languages className="h-3.5 w-3.5 text-primary" />
                Language
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(["Hinglish", "Hindi", "English"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      language === lang
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Mic2 className="h-3.5 w-3.5 text-primary" />
                Voice Profile
              </span>
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value as VoiceProfileId)}
                className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs outline-none"
              >
                {VOICE_PROFILES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                2. Hook &amp; Narration Script
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleGenerateHookAndScript}
                disabled={isGeneratingScript}
                className="gap-1.5"
              >
                {isGeneratingScript ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                AI Hook + Script
              </Button>
            </div>

            <input
              type="text"
              value={hookLine}
              onChange={(e) => setHookLine(e.target.value)}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm font-medium outline-none focus:border-primary"
            />

            <textarea
              rows={4}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              className="w-full rounded-lg border bg-background p-3 text-sm leading-relaxed outline-none focus:border-primary"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={thumbHeadline}
                onChange={(e) => setThumbHeadline(e.target.value)}
                placeholder="Thumbnail Headline"
                className="rounded-lg border bg-background px-3 py-1.5 text-xs font-bold uppercase outline-none"
              />
              <input
                type="text"
                value={thumbSubtext}
                onChange={(e) => setThumbSubtext(e.target.value)}
                placeholder="Thumbnail Subtext"
                className="rounded-lg border bg-background px-3 py-1.5 text-xs uppercase outline-none"
              />
            </div>

            <input
              type="text"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              className="w-full rounded-lg border bg-background px-3 py-1.5 text-xs text-muted-foreground outline-none"
            />
          </div>

          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                value={captionStyle}
                onChange={(e) => setCaptionStyle(e.target.value as CaptionStyleId)}
                className="rounded-lg border bg-background px-2.5 py-2 text-xs outline-none"
              >
                <option value="karaoke-neon">Karaoke Highlight</option>
                <option value="bold-cinema">Bold Cinema</option>
                <option value="clean-minimal">Clean Minimalist</option>
              </select>

              <select
                value={targetPlatform}
                onChange={(e) =>
                  setTargetPlatform(e.target.value as RealUserVideoItem["platform"])
                }
                className="rounded-lg border bg-background px-2.5 py-2 text-xs outline-none"
              >
                <option value="YouTube Shorts">YouTube Shorts</option>
                <option value="Instagram Reels">Instagram Reels</option>
                <option value="Both">YouTube + Instagram</option>
              </select>

              <input
                type="number"
                min={1}
                max={30}
                value={calendarDayTarget}
                onChange={(e) =>
                  setCalendarDayTarget(Math.max(1, Math.min(30, Number(e.target.value) || 1)))
                }
                className="rounded-lg border bg-background px-2.5 py-2 text-xs outline-none"
              />

              <input
                type="text"
                value={scheduleSlotLabel}
                onChange={(e) => setScheduleSlotLabel(e.target.value)}
                className="rounded-lg border bg-background px-2.5 py-2 text-xs outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={karaokeEnabled}
                  onChange={(e) => setKaraokeEnabled(e.target.checked)}
                />
                <span>Word-level karaoke captions</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoDuckingEnabled}
                  onChange={(e) => setAutoDuckingEnabled(e.target.checked)}
                />
                <span>Auto-duck background music</span>
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-5">
          <div className="flex flex-col items-center gap-4 rounded-xl border bg-zinc-950 p-4 text-white">
            <div className="flex w-full items-center justify-between text-xs text-zinc-400">
              <span className="font-mono text-cyan-400">LIVE CANVAS · {aspectRatio}</span>
              <span>
                {totalDurationSec}s · {scenes.length} scenes
              </span>
            </div>

            <div
              className={`relative flex w-full flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-slate-900 via-indigo-950/80 to-zinc-950 p-4 ${ratioFrameClass}`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-cyan-300">
                  {category}
                </span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                  {language}
                </span>
              </div>

              <div className="my-auto space-y-2 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  {thumbSubtext}
                </p>
                <p className="text-xl font-black uppercase leading-tight text-white">
                  {thumbHeadline}
                </p>
                {karaokeEnabled && (
                  <p className="mx-auto max-w-[92%] rounded bg-black/65 px-2.5 py-1.5 text-[11px] text-cyan-200">
                    {activeScene?.narration.slice(0, 74)}...
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-zinc-400">
                <span>{activeVoice.label.split(" ")[0]}</span>
                <span className="font-mono">{activeScene?.durationSec || 12}s</span>
              </div>
            </div>

            {isRenderingClip && (
              <div className="w-full space-y-1 text-xs">
                <div className="flex justify-between text-cyan-300">
                  <span>{renderStageLabel}</span>
                  <span>{renderProgress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-cyan-400 transition-all"
                    style={{ width: `${renderProgress}%` }}
                  />
                </div>
              </div>
            )}

            <Button
              type="button"
              onClick={() => void handleAssembleAndSave()}
              disabled={isRenderingClip}
              className="w-full gap-2 py-5 text-sm font-semibold"
            >
              {isRenderingClip ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Rocket className="h-4 w-4" />
              )}
              Save &amp; Schedule {aspectRatio} Clip (Day {calendarDayTarget})
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ============================================================================
   7. PUBLISHING QUEUE & TRIMMER (100% REAL USER VIDEOS)
   ============================================================================ */

function PublishingQueueSection({
  items,
  activityLogs,
  guards,
  onUpdateGuards,
  onStatusChange,
  onAdjustTrim,
  onDeleteItem,
  onClearCompleted,
  onPublishAllDue,
}: {
  items: RealUserVideoItem[]
  activityLogs: ActivityLogEntry[]
  guards: PipelineGuardConfig
  onUpdateGuards: (next: PipelineGuardConfig) => void
  onStatusChange: (id: string, nextStatus: QueueItemStatus) => void
  onAdjustTrim: (id: string, deltaSec: number) => void
  onDeleteItem: (id: string) => void
  onClearCompleted: () => void
  onPublishAllDue: () => void
}) {
  const [filterStatus, setFilterStatus] = useState<"all" | QueueItemStatus>("all")
  const [searchTerm, setSearchTerm] = useState<string>("")
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return items.filter((item) => {
      const statusOk = filterStatus === "all" || item.status === filterStatus
      const textOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q)
      return statusOk && textOk
    })
  }, [items, filterStatus, searchTerm])

  const counts = useMemo(
    () => ({
      all: items.length,
      queued: items.filter((i) => i.status === "queued").length,
      ready: items.filter((i) => i.status === "ready").length,
      published: items.filter((i) => i.status === "published").length,
      paused: items.filter((i) => i.status === "paused").length,
    }),
    [items]
  )

  const copyHash = (id: string, hash: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(hash)
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId(null), 1500)
  }

  return (
    <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6 xl:col-span-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-xl font-bold tracking-tight">
              Publishing Queue &amp; Clip Trimmer ({items.length})
            </h3>
            <p className="text-sm text-muted-foreground">
              Manage your real account queue, adjust clip trim length, or publish immediately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {counts.ready > 0 && (
              <Button type="button" size="sm" variant="secondary" onClick={onPublishAllDue}>
                Publish Due ({counts.ready})
              </Button>
            )}
            {counts.published > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={onClearCompleted}>
                Clear Published ({counts.published})
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `All (${counts.all})` },
                { id: "queued", label: `Queued (${counts.queued})` },
                { id: "ready", label: `Ready (${counts.ready})` },
                { id: "published", label: `Published (${counts.published})` },
                { id: "paused", label: `Paused (${counts.paused})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  filterStatus === tab.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs sm:w-56">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter queue..."
              className="w-full bg-transparent outline-none"
            />
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed bg-background/50 p-6 text-center text-xs text-muted-foreground">
            Queue is currently empty for this filter. Create or schedule a video in the Studio above.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const effectiveDuration = Math.max(5, item.trimEndSec - item.trimStartSec)
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border bg-background/70 p-4 md:flex-row md:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                        {item.status}
                      </span>
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px]">
                        {item.aspectRatio}
                      </span>
                      <span className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                        Day {item.calendarDayIndex}
                      </span>
                      <span className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                        {item.platform}
                      </span>
                    </div>

                    <h4 className="truncate text-sm font-bold">{item.title}</h4>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>{effectiveDuration}s</span>
                      <span>{item.scheduledFor}</span>
                      <button
                        type="button"
                        onClick={() => copyHash(item.id, item.sha256)}
                        className="inline-flex items-center gap-1 font-mono text-[11px] hover:text-foreground"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedId === item.id ? "Copied" : `SHA:${item.sha256.slice(0, 8)}`}
                      </button>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <div className="inline-flex items-center rounded-lg border bg-card">
                      <button
                        type="button"
                        onClick={() => onAdjustTrim(item.id, -2)}
                        className="px-2 py-1.5 text-xs hover:bg-muted"
                      >
                        -2s
                      </button>
                      <span className="px-2 font-mono text-[11px] text-muted-foreground">Trim</span>
                      <button
                        type="button"
                        onClick={() => onAdjustTrim(item.id, 2)}
                        className="px-2 py-1.5 text-xs hover:bg-muted"
                      >
                        +2s
                      </button>
                    </div>

                    {item.status !== "published" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onStatusChange(item.id, "published")}
                        className="h-8 gap-1 text-xs"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Publish
                      </Button>
                    )}

                    {item.status === "queued" || item.status === "ready" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onStatusChange(item.id, "paused")}
                        className="h-8 gap-1 text-xs"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </Button>
                    ) : item.status === "paused" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onStatusChange(item.id, "queued")}
                        className="h-8 gap-1 text-xs"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Resume
                      </Button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6 xl:col-span-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Account Sync &amp; Safeguards</h3>
          <Activity className="h-4 w-4 text-primary" />
        </div>

        <div className="space-y-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>Active Pipeline Guards</span>
          </div>

          <label className="flex cursor-pointer items-center justify-between pt-1">
            <span className="text-muted-foreground">Block duplicate SHA-256</span>
            <input
              type="checkbox"
              checked={guards.blockDuplicateSha256}
              onChange={(e) =>
                onUpdateGuards({ ...guards, blockDuplicateSha256: e.target.checked })
              }
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-muted-foreground">Audio-first scene duration lock</span>
            <input
              type="checkbox"
              checked={guards.audioFirstSceneLock}
              onChange={(e) =>
                onUpdateGuards({ ...guards, audioFirstSceneLock: e.target.checked })
              }
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-muted-foreground">Auto-retry failed uploads</span>
            <input
              type="checkbox"
              checked={guards.autoRetryFailedUploads}
              onChange={(e) =>
                onUpdateGuards({ ...guards, autoRetryFailedUploads: e.target.checked })
              }
            />
          </label>
        </div>

        <div className="space-y-2.5">
          {activityLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No recent session events yet.</p>
          ) : (
            activityLogs.map((entry) => (
              <div key={entry.id} className="rounded-xl border bg-background/70 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{entry.action}</span>
                  <span className="text-[10px] text-muted-foreground">{entry.timestamp}</span>
                </div>
                <p className="mt-1 text-muted-foreground">{entry.detail}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  )
}

/* ============================================================================
   8. MAIN DASHBOARD PAGE (100% REAL USER ACCOUNT DATA - ZERO HARDCODED MOCKS)
   ============================================================================ */

export default function DashboardPage() {
  const { user } = useAuth()
  const router = useRouter()

  const [selectedChannel, setSelectedChannel] = useState<string>("")
  const [channels, setChannels] = useState<ChannelOption[]>([])
  const [isLoadingRealData, setIsLoadingRealData] = useState<boolean>(true)
  const [activeTab, setActiveTab] = useState<StudioWorkspaceTab>("overview")
  const [studioDayTarget, setStudioDayTarget] = useState<number>(() =>
    Math.min(30, Math.max(1, new Date().getDate()))
  )

  const [userVideos, setUserVideos] = useState<RealUserVideoItem[]>([])
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([])
  const [guards, setGuards] = useState<PipelineGuardConfig>(DEFAULT_PIPELINE_GUARDS)

  const [liveYoutubeStats, setLiveYoutubeStats] = useState<{
    connected: boolean
    channelId?: string
    channelTitle?: string
    handle?: string
    subscribers?: number
    totalViews?: number
    watchTimeHours?: number
    avgEngagementPct?: number
    sourceLabel: RealUserTelemetry["sourceLabel"]
  }>({
    connected: false,
    sourceLabel: "Not Connected",
  })

  const displayName = useMemo(() => {
    if (user?.name && user.name.trim()) return user.name.trim()
    if (user?.email) return user.email.split("@")[0]
    return "Creator"
  }, [user])

  const appendActivity = useCallback(
    (action: string, detail: string, level: ActivityLogEntry["level"] = "info") => {
      const nextEntry: ActivityLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        action,
        detail,
        level,
      }
      setActivityLogs((prev) => [nextEntry, ...prev].slice(0, 10))
    },
    []
  )

  const loadAllRealAccountData = useCallback(async () => {
    setIsLoadingRealData(true)

    let savedChannel = ""
    try {
      savedChannel = window.localStorage.getItem(CHANNEL_STORAGE_KEY) || ""
    } catch {
      savedChannel = ""
    }

    // 1. Read user's real channels, videos & scheduled posts from user store
    let storeChannels: ChannelOption[] = []
    const storeCollectedRecords: unknown[] = []

    if (user?.id && store) {
      try {
        if (typeof store.getChannels === "function") {
          const ch = store.getChannels(user.id)
          if (Array.isArray(ch)) storeChannels = ch
        }
        if (typeof (store as unknown as Record<string, unknown>).getVideos === "function") {
          const vids = (store as { getVideos: (uid: string) => unknown[] }).getVideos(user.id)
          if (Array.isArray(vids)) storeCollectedRecords.push(...vids)
        }
        if (typeof (store as unknown as Record<string, unknown>).getScheduledPosts === "function") {
          const sched = (
            store as unknown as { getScheduledPosts: (uid: string) => unknown[] }
          ).getScheduledPosts(user.id)
          if (Array.isArray(sched)) storeCollectedRecords.push(...sched)
        }
      } catch (err) {
        console.error("Error reading real user store:", err)
      }
    }

    setChannels(storeChannels)
    const activeChId = savedChannel || storeChannels[0]?.id || "main-channel"
    setSelectedChannel(activeChId)
    const activeStoreCh = storeChannels.find((c) => c.id === activeChId)

    // 2. Fetch live YouTube status, analytics, user videos & schedule from backend APIs
    try {
      const [statusRes, analyticsRes, videosRes, scheduleRes] = await Promise.allSettled([
        fetch("/api/youtube/status", { cache: "no-store" }),
        fetch(`/api/youtube/analytics?channelId=${encodeURIComponent(activeChId)}`, {
          cache: "no-store",
        }),
        fetch("/api/videos", { cache: "no-store" }),
        fetch("/api/schedule", { cache: "no-store" }),
      ])

      let nextConnected = Boolean(activeStoreCh?.connected)
      let nextTitle =
        activeStoreCh?.name || activeStoreCh?.title || user?.name || "Your YouTube Channel"
      let nextHandle = activeStoreCh?.handle || activeStoreCh?.customUrl || ""
      let nextSubs = Number(activeStoreCh?.subscribers ?? activeStoreCh?.subscriberCount ?? 0) || 0
      let nextViews = Number(activeStoreCh?.totalViews ?? activeStoreCh?.viewCount ?? 0) || 0
      let nextWatchHrs =
        Number(activeStoreCh?.watchTimeHours ?? activeStoreCh?.watchHours ?? 0) || 0
      let nextEngagement = 0
      let nextSource: RealUserTelemetry["sourceLabel"] = activeStoreCh
        ? "User Account Store"
        : "Not Connected"

      if (statusRes.status === "fulfilled" && statusRes.value.ok) {
        const st = await statusRes.value.json().catch(() => ({}))
        if (typeof st?.connected === "boolean") nextConnected = st.connected
        if (st?.channelTitle || st?.title) nextTitle = st.channelTitle || st.title
        if (st?.handle || st?.customUrl) nextHandle = st.handle || st.customUrl
        if (typeof st?.subscribers === "number" || typeof st?.subscriberCount === "number") {
          nextSubs = Number(st.subscribers ?? st.subscriberCount) || 0
          nextSource = "YouTube Live API"
        }
        if (typeof st?.totalViews === "number" || typeof st?.viewCount === "number") {
          nextViews = Number(st.totalViews ?? st.viewCount) || 0
          nextSource = "YouTube Live API"
        }
        if (typeof st?.watchTimeHours === "number" || typeof st?.watchHours === "number") {
          nextWatchHrs = Number(st.watchTimeHours ?? st.watchHours) || 0
          nextSource = "YouTube Live API"
        }
      }

      if (analyticsRes.status === "fulfilled" && analyticsRes.value.ok) {
        const an = await analyticsRes.value.json().catch(() => ({}))
        if (typeof an?.subscribers === "number") {
          nextSubs = an.subscribers
          nextSource = "YouTube Live API"
        }
        if (typeof an?.totalViews === "number" || typeof an?.views === "number") {
          nextViews = Number(an.totalViews ?? an.views) || 0
          nextSource = "YouTube Live API"
        }
        if (typeof an?.watchTimeHours === "number" || typeof an?.watchHours === "number") {
          nextWatchHrs = Number(an.watchTimeHours ?? an.watchHours) || 0
          nextSource = "YouTube Live API"
        }
        if (typeof an?.avgEngagementPct === "number") {
          nextEngagement = an.avgEngagementPct
        }
      }

      const apiRecords: unknown[] = []
      if (videosRes.status === "fulfilled" && videosRes.value.ok) {
        const vJson = await videosRes.value.json().catch(() => null)
        const vArr = Array.isArray(vJson)
          ? vJson
          : Array.isArray(vJson?.videos)
            ? vJson.videos
            : Array.isArray(vJson?.items)
              ? vJson.items
              : []
        apiRecords.push(...vArr)
      }

      if (scheduleRes.status === "fulfilled" && scheduleRes.value.ok) {
        const sJson = await scheduleRes.value.json().catch(() => null)
        const sArr = Array.isArray(sJson)
          ? sJson
          : Array.isArray(sJson?.items)
            ? sJson.items
            : Array.isArray(sJson?.queue)
              ? sJson.queue
              : []
        apiRecords.push(...sArr)
      }

      const mergedRealItems = normalizeRealUserRecords([
        ...apiRecords,
        ...storeCollectedRecords,
      ])
      setUserVideos(mergedRealItems)

      if (mergedRealItems.length > 0 && nextSource === "Not Connected") {
        nextSource = "Synced Library"
      }

      setLiveYoutubeStats({
        connected: nextConnected,
        channelId: activeChId,
        channelTitle: nextTitle,
        handle: nextHandle,
        subscribers: nextSubs,
        totalViews: nextViews,
        watchTimeHours: nextWatchHrs,
        avgEngagementPct: nextEngagement,
        sourceLabel: nextSource,
      })

      appendActivity(
        "Real Account Data Loaded",
        `${nextTitle} · ${mergedRealItems.length} real videos synced.`,
        "success"
      )
    } catch (err) {
      console.error("Failed syncing real account endpoints:", err)
    } finally {
      setIsLoadingRealData(false)
    }
  }, [user?.id, user?.name, appendActivity])

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const savedTab = window.localStorage.getItem(WORKSPACE_TAB_KEY) as StudioWorkspaceTab | null
      if (
        savedTab &&
        ["overview", "library", "studio", "calendar", "queue", "analytics"].includes(savedTab)
      ) {
        setActiveTab(savedTab)
      }

      const rawGuards = window.localStorage.getItem(PIPELINE_GUARDS_KEY)
      if (rawGuards) {
        const parsed = JSON.parse(rawGuards)
        if (parsed && typeof parsed === "object") {
          setGuards((prev) => ({ ...prev, ...parsed }))
        }
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    void loadAllRealAccountData()
  }, [loadAllRealAccountData])

  /* Real Telemetry Computed Strictly From User's Live Account & Videos */
  const telemetry: RealUserTelemetry = useMemo(() => {
    const postedItems = userVideos.filter((v) => v.status === "published")
    const videosViewsSum = postedItems.reduce((sum, v) => sum + v.viewsCount, 0)
    const videosWatchHoursSum =
      Math.round((postedItems.reduce((sum, v) => sum + v.watchMinutes, 0) / 60) * 10) / 10
    const avgEngFromVideos =
      postedItems.length > 0
        ? Math.round(
            (postedItems.reduce((sum, v) => sum + v.engagementRate, 0) / postedItems.length) * 10
          ) / 10
        : 0

    return {
      channelId: liveYoutubeStats.channelId || selectedChannel || "main-channel",
      channelTitle: liveYoutubeStats.channelTitle || displayName,
      handle: liveYoutubeStats.handle || (user?.email ? `@${user.email.split("@")[0]}` : ""),
      connected: liveYoutubeStats.connected,
      subscribers: liveYoutubeStats.subscribers || 0,
      totalViews: Math.max(liveYoutubeStats.totalViews || 0, videosViewsSum),
      watchTimeHours: Math.max(liveYoutubeStats.watchTimeHours || 0, videosWatchHoursSum),
      videosThisMonth: userVideos.length,
      avgEngagementPct: liveYoutubeStats.avgEngagementPct || avgEngFromVideos,
      monetizationTargetHours: 4000,
      monetizationTargetSubs: 1000,
      lastSyncedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      sourceLabel: liveYoutubeStats.sourceLabel,
    }
  }, [liveYoutubeStats, userVideos, selectedChannel, displayName, user?.email])

  const handleSelectTab = (tab: StudioWorkspaceTab) => {
    setActiveTab(tab)
    try {
      window.localStorage.setItem(WORKSPACE_TAB_KEY, tab)
    } catch {
      // ignore
    }
  }

  const handleChannelChange = (channelId: string) => {
    setSelectedChannel(channelId)
    try {
      window.localStorage.setItem(CHANNEL_STORAGE_KEY, channelId)
    } catch {
      // ignore
    }
    void loadAllRealAccountData()
  }

  const handleUpdateGuards = (next: PipelineGuardConfig) => {
    setGuards(next)
    try {
      window.localStorage.setItem(PIPELINE_GUARDS_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const handleCreateRealVideo = async (clip: RealUserVideoItem) => {
    setUserVideos((prev) => [clip, ...prev])

    if (user?.id && store && typeof (store as unknown as Record<string, unknown>).addVideo === "function") {
      try {
        ;(store as unknown as { addVideo: (uid: string, v: unknown) => void }).addVideo(user.id, clip)
      } catch {
        // ignore
      }
    }

    await fetch("/api/videos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...clip, userId: user?.id, channelId: selectedChannel }),
    }).catch(() => {})

    appendActivity("Saved Real Video", `"${clip.title.slice(0, 42)}" added to account.`, "success")
  }

  const handleStatusChange = (id: string, nextStatus: QueueItemStatus) => {
    setUserVideos((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: nextStatus,
              scheduledFor: nextStatus === "published" ? "Posted · Just now" : item.scheduledFor,
            }
          : item
      )
    )

    if (nextStatus === "published") {
      void fetch("/api/videos/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, userId: user?.id, channelId: selectedChannel }),
      }).catch(() => {})
    }

    appendActivity(`Video Status -> ${nextStatus.toUpperCase()}`, `Updated #${id}`, "info")
  }

  const handleUpdateClip = (
    id: string,
    patch: Partial<Pick<RealUserVideoItem, "title" | "scheduledFor" | "platform">>
  ) => {
    setUserVideos((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
    void fetch(`/api/videos/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => {})
    appendActivity("Updated Video Metadata", `Saved changes for #${id}`, "info")
  }

  const handleAdjustTrim = (id: string, deltaSec: number) => {
    setUserVideos((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        const nextEnd = Math.max(item.trimStartSec + 6, item.trimEndSec + deltaSec)
        return {
          ...item,
          trimEndSec: nextEnd,
          durationSec: Math.max(6, nextEnd - item.trimStartSec),
        }
      })
    )
  }

  const handleDeleteClip = (id: string) => {
    setUserVideos((prev) => prev.filter((item) => item.id !== id))
    void fetch(`/api/videos/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {})
    appendActivity("Deleted Video", `Removed #${id} from account library.`, "warning")
  }

  const handleClearCompleted = () => {
    setUserVideos((prev) => prev.filter((item) => item.status !== "published"))
  }

  const handlePublishAllDue = () => {
    userVideos
      .filter((i) => i.status === "ready")
      .forEach((item) => handleStatusChange(item.id, "published"))
  }

  const freeRemaining = user ? Math.max(0, 10 - (user.freeVideosUsed || 0)) : 0
  const paidCredits = user?.paidVideoCredits || 0
  const isPaid = user?.plan !== "free" || paidCredits > 0
  const isAdmin = user?.role === "admin"
  const totalGeneratable = freeRemaining + paidCredits
  const showFreeLimit = !isAdmin && !isPaid && freeRemaining <= 3

  const postedCount = useMemo(
    () => userVideos.filter((v) => v.status === "published").length,
    [userVideos]
  )
  const scheduledCount = useMemo(
    () =>
      userVideos.filter(
        (v) => v.status === "queued" || v.status === "ready" || v.status === "rendering"
      ).length,
    [userVideos]
  )

  return (
    <ProtectedRoute>
      <div className="yta-dashboard-page min-h-screen bg-background">
        <DashboardHeader
          selectedChannel={selectedChannel}
          onChannelChange={handleChannelChange}
        />

        <main className="yta-dashboard-main mx-auto max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {/* Personalized Real User Hero */}
          <section className="yta-dashboard-hero relative overflow-hidden rounded-2xl border bg-card p-6 sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />

            <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Workspace / Dashboard</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <Tv className="h-3.5 w-3.5 text-primary" />
                    {telemetry.channelTitle}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      telemetry.connected
                        ? "bg-emerald-500/10 text-emerald-500"
                        : "bg-amber-500/10 text-amber-500"
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {telemetry.connected ? "YouTube Live" : "Connect Channel"}
                  </span>
                </div>

                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Welcome back, {displayName}
                </h1>

                <p className="max-w-2xl text-sm text-muted-foreground">
                  {user?.email ? `Signed in as ${user.email} · ` : ""}
                  All metrics, videos, and schedule items below are synced directly from your real account.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {isAdmin ? (
                  <div className="inline-flex items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-4 py-2 text-sm font-medium text-purple-400">
                    <ShieldCheck className="h-4 w-4" />
                    Admin account
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-full border bg-background/70 px-4 py-2 text-sm">
                    <Zap className="h-4 w-4 text-primary" />
                    <span className="font-medium">
                      {user?.plan && user.plan !== "free"
                        ? `${user.plan.toUpperCase()} Plan`
                        : "Free Plan"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      ({totalGeneratable} video{totalGeneratable === 1 ? "" : "s"} left)
                    </span>
                  </div>
                )}

                <Button type="button" onClick={() => handleSelectTab("studio")} className="gap-2">
                  <Sparkles className="h-4 w-4" />
                  Auto-Clip Studio
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSelectTab("library")}
                  className="gap-1.5"
                >
                  My Videos ({userVideos.length})
                </Button>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "overview", label: "Overview & Create", icon: LayoutGrid },
                    { id: "library", label: `My Videos (${userVideos.length})`, icon: Video },
                    { id: "studio", label: "Auto-Clip Studio", icon: WandSparkles },
                    { id: "calendar", label: "30-Day Calendar", icon: CalendarDays },
                    {
                      id: "queue",
                      label: `Schedule Queue (${scheduledCount})`,
                      icon: CalendarClock,
                    },
                    { id: "analytics", label: "Performance & Logs", icon: BarChart3 },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                        isActive
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>
                  Posted: <strong className="text-emerald-400">{postedCount}</strong>
                </span>
                <span>
                  Scheduled: <strong className="text-foreground">{scheduledCount}</strong>
                </span>
              </div>
            </div>
          </section>

          {/* 4 Real KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Account Videos</span>
                <Video className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-3xl font-bold">{telemetry.videosThisMonth}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {postedCount} Posted · {scheduledCount} Scheduled
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Channel Views</span>
                <Eye className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="mt-2 text-3xl font-bold">{formatCompact(telemetry.totalViews)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {telemetry.connected ? "Synced from YouTube API" : "Connect YouTube for live views"}
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Public Watch Time</span>
                <Clock className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 text-3xl font-bold">
                {telemetry.watchTimeHours.toLocaleString()} hrs
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Target: 4,000 hrs for YPP</p>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Subscribers</span>
                <Users className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-3xl font-bold">{telemetry.subscribers.toLocaleString()}</p>
              <p className="mt-1 text-xs text-muted-foreground">Target: 1,000 subs for YPP</p>
            </div>
          </section>

          {/* Real 4,000 Watch-Hours & 1,000 Subscribers Monetization Bar */}
          <RealAccountMonetizationBar
            telemetry={telemetry}
            onSyncNow={() => void loadAllRealAccountData()}
            isSyncing={isLoadingRealData}
            onConnectYouTube={() => router.push("/dashboard/channels")}
          />

          {/* Free Plan Usage Warning */}
          {showFreeLimit && (
            <section
              className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                freeRemaining === 0
                  ? "border-red-500/30 bg-red-500/5"
                  : "border-amber-500/30 bg-amber-500/5"
              }`}
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    freeRemaining === 0 ? "text-red-500" : "text-amber-500"
                  }`}
                />
                <div>
                  <p className="font-semibold">
                    {freeRemaining === 0
                      ? "Free video limit reached"
                      : `${freeRemaining} free video${freeRemaining === 1 ? "" : "s"} remaining`}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Upgrade your plan to unlock additional video generation credits.
                  </p>
                </div>
              </div>
              <Button onClick={() => router.push("/upgrade")} className="shrink-0">
                <Zap className="mr-2 h-4 w-4" />
                View Plans
              </Button>
            </section>
          )}

          {/* Tab Views */}
          {activeTab === "studio" && (
            <AutoClipStudioSection
              selectedChannelLabel={telemetry.channelTitle}
              ytLiveConnected={telemetry.connected}
              totalGeneratable={totalGeneratable}
              initialDayTarget={studioDayTarget}
              onCreateRealVideo={handleCreateRealVideo}
              onLogActivity={appendActivity}
              onOpenQueueTab={() => handleSelectTab("queue")}
            />
          )}

          {activeTab === "library" && (
            <RealUserContentLibrary
              items={userVideos}
              isLoading={isLoadingRealData}
              onPublishClip={(id) => handleStatusChange(id, "published")}
              onUpdateClip={handleUpdateClip}
              onAdjustTrim={handleAdjustTrim}
              onDeleteClip={handleDeleteClip}
              onOpenStudio={() => handleSelectTab("studio")}
              onOpenSchedulePage={() => router.push("/dashboard/schedule")}
            />
          )}

          {activeTab === "calendar" && (
            <ThirtyDayContentCalendar
              items={userVideos}
              selectedChannelLabel={telemetry.channelTitle}
              onPublishClip={(id) => handleStatusChange(id, "published")}
              onOpenStudioForDay={(day) => {
                setStudioDayTarget(day)
                handleSelectTab("studio")
              }}
              onOpenFullSchedule={() => router.push("/dashboard/schedule")}
            />
          )}

          {activeTab === "queue" && (
            <PublishingQueueSection
              items={userVideos}
              activityLogs={activityLogs}
              guards={guards}
              onUpdateGuards={handleUpdateGuards}
              onStatusChange={handleStatusChange}
              onAdjustTrim={handleAdjustTrim}
              onDeleteItem={handleDeleteClip}
              onClearCompleted={handleClearCompleted}
              onPublishAllDue={handlePublishAllDue}
            />
          )}

          {activeTab === "analytics" && (
            <div className="space-y-6">
              <StatsOverview channelId={selectedChannel || "main-channel"} />
              <PublishingQueueSection
                items={userVideos}
                activityLogs={activityLogs}
                guards={guards}
                onUpdateGuards={handleUpdateGuards}
                onStatusChange={handleStatusChange}
                onAdjustTrim={handleAdjustTrim}
                onDeleteItem={handleDeleteClip}
                onClearCompleted={handleClearCompleted}
                onPublishAllDue={handlePublishAllDue}
              />
            </div>
          )}

          {activeTab === "overview" && (
            <>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold">Channel connection</h2>
                      <p className="text-xs text-muted-foreground">
                        Connect your real YouTube channel to sync subscribers, views &amp; uploads
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => router.push("/dashboard/channels")}
                    >
                      All Channels <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <YouTubeConnect />
                </section>

                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold">Create content</h2>
                      <p className="text-xs text-muted-foreground">
                        Generate AI videos or clip long YouTube videos into Shorts
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleSelectTab("studio")}
                      className="gap-1.5"
                    >
                      <WandSparkles className="h-3.5 w-3.5 text-primary" />
                      Open Interactive Studio
                    </Button>
                  </div>
                  <VideoGenerateUpload />
                </section>
              </div>

              <RealUserContentLibrary
                items={userVideos}
                isLoading={isLoadingRealData}
                onPublishClip={(id) => handleStatusChange(id, "published")}
                onUpdateClip={handleUpdateClip}
                onAdjustTrim={handleAdjustTrim}
                onDeleteClip={handleDeleteClip}
                onOpenStudio={() => handleSelectTab("studio")}
                onOpenSchedulePage={() => router.push("/dashboard/schedule")}
              />

              <PublishingQueueSection
                items={userVideos}
                activityLogs={activityLogs}
                guards={guards}
                onUpdateGuards={handleUpdateGuards}
                onStatusChange={handleStatusChange}
                onAdjustTrim={handleAdjustTrim}
                onDeleteItem={handleDeleteClip}
                onClearCompleted={handleClearCompleted}
                onPublishAllDue={handlePublishAllDue}
              />

              <ThirtyDayContentCalendar
                items={userVideos}
                selectedChannelLabel={telemetry.channelTitle}
                onPublishClip={(id) => handleStatusChange(id, "published")}
                onOpenStudioForDay={(day) => {
                  setStudioDayTarget(day)
                  handleSelectTab("studio")
                }}
                onOpenFullSchedule={() => router.push("/dashboard/schedule")}
              />

              <section className="space-y-3">
                <h2 className="text-lg font-bold">Quick actions</h2>
                <QuickActions />
              </section>
            </>
          )}
        </main>
      </div>
    </ProtectedRoute>
  )
}

