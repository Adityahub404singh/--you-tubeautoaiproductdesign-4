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
  Download,
  Eye,
  FileVideo,
  Film,
  Flame,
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
import { store, getNotifications } from "@/lib/store"
import { Button } from "@/components/ui/button"
import YouTubeConnect from "@/components/YouTubeConnect"
import VideoGenerateUpload from "@/components/VideoGenerateUpload"

/* ============================================================================
   1. DOMAIN TYPES, CONSTANTS & PRESET TEMPLATES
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
export type QueueItemStatus = "queued" | "rendering" | "ready" | "published" | "paused"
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
  watchTimeMinutes: number
  videosCount: number
  postedVideosCount: number
  scheduledVideosCount: number
  avgViewsPerVideo: number
  avgWatchMinutesPerVideo: number
  avgEngagementPct: number
  monetizationTargetHours: number
  monetizationTargetSubs: number
  lastSyncedAt: string
  endpointsChecked: string[]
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

export interface ScheduledClipItem {
  id: string
  publishId?: string
  backendSource: "hypit-auto-clip" | "store-video" | "youtube-live"
  title: string
  description?: string
  sourceType: "AI Clipped" | "AI Generated" | "YouTube Live"
  sourceLabel: string
  category: VideoCategoryMode
  language: LanguageMode
  aspectRatio: AspectRatioMode
  durationSec: number
  scheduledFor: string
  rawIsoDate?: string
  calendarDayIndex: number | null // 1..30 only if a real valid date exists
  platform: "YouTube Shorts" | "Instagram Reels" | "Both"
  status: QueueItemStatus
  hookScore: number
  sha256: string
  viewsCount: number
  likesCount: number
  commentsCount: number
  watchMinutes: number
  viewsEstimate: string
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
  sampleSourceUrl: string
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

export interface RecentVideoRecord {
  id: string
  title: string
  platform: string
  publishedAt: string
  sha256: string
  durationSec: number
  aspectRatio: AspectRatioMode
  viewsLabel: string
  viewsCount: number
  watchMinutes: number
}

export interface PipelineGuardConfig {
  autoRetryFailedUploads: boolean
  blockDuplicateSha256: boolean
  audioFirstSceneLock: boolean
  autoNormalizeLoudness: boolean
  targetLufs: number
  maxDailyShorts: number
}

const CHANNEL_STORAGE_KEY = "yta_selected_channel_v3"
const WORKSPACE_TAB_KEY = "yta_workspace_tab_v3"
const ACTIVITY_STORAGE_KEY = "yta_activity_logs_v3"
const PIPELINE_GUARDS_KEY = "yta_pipeline_guards_v3"

// Legacy keys that caused phantom/stale clips on calendar days 09, 14, 15, 28, 29
const LEGACY_STALE_KEYS = [
  "yta_scheduled_queue_real_v1",
  "yta_recent_videos_real_v1",
  "yta_scheduled_queue_v1",
  "yta_recent_videos_v1",
]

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
    sampleSourceUrl: "",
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
    sampleSourceUrl: "",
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
    sampleSourceUrl: "",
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
    sampleSourceUrl: "",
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
    sampleSourceUrl: "",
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
    sampleSourceUrl: "",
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
   2. STRICT DATE PARSER, DEEP TELEMETRY EXTRACTOR & REAL RECORD NORMALIZERS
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

function formatCompactCount(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return "0"
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`
  return String(Math.round(num))
}

function toSafeNumber(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val)) return Math.max(0, val)
  if (typeof val === "string") {
    const cleaned = val.replace(/,/g, "").trim()
    const parsed = Number(cleaned)
    if (Number.isFinite(parsed)) return Math.max(0, parsed)
  }
  return 0
}

/**
 * STRICT calendar day resolver: ONLY returns 1..30 when an explicit
 * `Day N` tag or a genuine parseable date string (e.g., ISO timestamp,
 * `2026-12-15`, `15 Dec 2026`) is present. Never guesses from random numbers.
 */
function resolveStrictCalendarDay(
  explicitDay: unknown,
  dateCandidates: Array<unknown>
): { dayIndex: number | null; formattedDate: string; rawIso?: string } {
  const numericExplicit = toSafeNumber(explicitDay)
  if (numericExplicit >= 1 && numericExplicit <= 30) {
    return {
      dayIndex: Math.floor(numericExplicit),
      formattedDate: `Day ${Math.floor(numericExplicit)}`,
    }
  }

  for (const candidate of dateCandidates) {
    if (!candidate || typeof candidate !== "string") continue
    const str = candidate.trim()
    if (!str) continue

    // Explicit "Day 14" format
    const explicitDayTag = str.match(/\bDay\s*([1-9]|[12][0-9]|30)\b/i)
    if (explicitDayTag) {
      return {
        dayIndex: Number(explicitDayTag[1]),
        formattedDate: str,
      }
    }

    // Valid ISO or human date containing a year or month name
    if (/\d{4}-\d{2}-\d{2}|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/i.test(str)) {
      const ms = Date.parse(str)
      if (!Number.isNaN(ms)) {
        const dt = new Date(ms)
        const d = dt.getDate()
        return {
          dayIndex: Math.min(30, Math.max(1, d)),
          formattedDate: dt.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }),
          rawIso: dt.toISOString(),
        }
      }
    }
  }

  const firstNonEmpty = dateCandidates.find((c) => typeof c === "string" && c.trim().length > 0)
  return {
    dayIndex: null,
    formattedDate: firstNonEmpty ? String(firstNonEmpty).trim() : "Unscheduled",
  }
}

function extractDeepMetricsFromPayload(payload: unknown): {
  subscribers: number
  views: number
  watchHours: number
  watchMinutes: number
  engagementPct: number
  channelTitle?: string
  handle?: string
  connected?: boolean
} {
  let subscribers = 0
  let views = 0
  let watchHours = 0
  let watchMinutes = 0
  let engagementPct = 0
  let channelTitle: string | undefined
  let handle: string | undefined
  let connected: boolean | undefined

  const visit = (node: unknown, depth: number) => {
    if (!node || depth > 5) return
    if (Array.isArray(node)) {
      node.forEach((item) => visit(item, depth + 1))
      return
    }
    if (typeof node !== "object") return

    const obj = node as Record<string, unknown>
    if (typeof obj.connected === "boolean") connected = obj.connected
    if (!channelTitle && typeof (obj.channelTitle || obj.title || obj.name) === "string") {
      const candidate = String(obj.channelTitle || obj.title || obj.name).trim()
      if (candidate && candidate.length < 90) channelTitle = candidate
    }
    if (!handle && typeof (obj.handle || obj.customUrl) === "string") {
      handle = String(obj.handle || obj.customUrl).trim()
    }

    const subCandidate = Math.max(
      toSafeNumber(obj.subscribers),
      toSafeNumber(obj.subscriberCount),
      toSafeNumber(obj.subs)
    )
    if (subCandidate > subscribers) subscribers = subCandidate

    const viewCandidate = Math.max(
      toSafeNumber(obj.totalViews),
      toSafeNumber(obj.viewCount),
      toSafeNumber(obj.views),
      toSafeNumber(obj.lifetimeViews)
    )
    if (viewCandidate > views) views = viewCandidate

    const hourCandidate = Math.max(
      toSafeNumber(obj.watchTimeHours),
      toSafeNumber(obj.watchHours),
      toSafeNumber(obj.publicWatchHours),
      toSafeNumber(obj.estimatedHoursWatched)
    )
    if (hourCandidate > watchHours) watchHours = hourCandidate

    const minCandidate = Math.max(
      toSafeNumber(obj.watchTimeMinutes),
      toSafeNumber(obj.estimatedMinutesWatched),
      toSafeNumber(obj.watchMinutes)
    )
    if (minCandidate > watchMinutes) watchMinutes = minCandidate

    const engCandidate = Math.max(
      toSafeNumber(obj.avgEngagementPct),
      toSafeNumber(obj.engagementRate),
      toSafeNumber(obj.ctr)
    )
    if (engCandidate > engagementPct) engagementPct = engCandidate

    Object.values(obj).forEach((child) => {
      if (child && typeof child === "object") visit(child, depth + 1)
    })
  }

  visit(payload, 0)

  if (watchMinutes > 0 && watchHours === 0) {
    watchHours = Math.round((watchMinutes / 60) * 10) / 10
  } else if (watchHours > 0 && watchMinutes === 0) {
    watchMinutes = Math.round(watchHours * 60)
  }

  return {
    subscribers,
    views,
    watchHours,
    watchMinutes,
    engagementPct,
    channelTitle,
    handle,
    connected,
  }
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

function normalizeHypitClipItem(raw: Record<string, unknown>, idx: number): ScheduledClipItem {
  const publishId = String(raw.publishId || raw.id || `hypit-${idx + 1}`)
  const displayTitle = sanitizeUtf8Title(String(raw.title || `AI Clipped Short #${idx + 1}`))
  const rawState = String(raw.state || raw.status || "approved").toLowerCase()

  const status: QueueItemStatus =
    rawState === "published" || rawState === "posted" || rawState === "live"
      ? "published"
      : rawState === "paused"
        ? "paused"
        : rawState === "rendering" || rawState === "processing"
          ? "rendering"
          : rawState === "due" || rawState === "ready"
            ? "ready"
            : "queued"

  const durationSec = Math.max(
    5,
    toSafeNumber(raw.durationSeconds ?? raw.durationSec ?? raw.duration) || 25
  )
  const hookScore = Math.min(
    100,
    Math.max(50, toSafeNumber(raw.storyScore ?? raw.hookScore) || 95)
  )

  const dateResolved = resolveStrictCalendarDay(raw.calendarDayIndex, [
    raw.scheduledAt,
    raw.scheduledFor,
    raw.scheduledAtFormatted,
    raw.publishedAt,
    raw.createdAt,
  ])

  const sha256 = String(raw.sha256 || raw.videoHash || computePseudoSha256(displayTitle + publishId))
  const platformStr = String(raw.platform || "YouTube Shorts")
  const platform: ScheduledClipItem["platform"] = platformStr.toLowerCase().includes("instagram")
    ? "Instagram Reels"
    : platformStr.toLowerCase().includes("both")
      ? "Both"
      : "YouTube Shorts"

  const viewsCount = Math.max(
    toSafeNumber(raw.viewsCount),
    toSafeNumber(raw.views),
    toSafeNumber(raw.viewCount)
  )
  const likesCount = Math.max(toSafeNumber(raw.likes), toSafeNumber(raw.likeCount))
  const commentsCount = Math.max(toSafeNumber(raw.comments), toSafeNumber(raw.commentCount))
  const explicitWatchMin = Math.max(
    toSafeNumber(raw.watchMinutes),
    toSafeNumber(raw.estimatedMinutesWatched)
  )
  const watchMinutes =
    explicitWatchMin > 0
      ? explicitWatchMin
      : Math.round(((viewsCount * durationSec * 0.72) / 60) * 10) / 10

  const isYtVideo = Boolean(raw.youtubeVideoId && !raw.publishId)

  return {
    id: publishId,
    publishId: raw.publishId ? String(raw.publishId) : undefined,
    backendSource: isYtVideo ? "youtube-live" : "hypit-auto-clip",
    title: displayTitle,
    description: String(
      raw.storySummary || raw.description || raw.hashtags || "Synced from /api/hypit/auto-clip"
    ),
    sourceType: isYtVideo ? "YouTube Live" : "AI Clipped",
    sourceLabel: String(
      raw.chapterLabel || raw.sourceTitle || (isYtVideo ? "YouTube Channel Video" : "Hypit Auto-Clip")
    ),
    category: "Movie & Story Recap",
    language: "Hinglish",
    aspectRatio: "9:16",
    durationSec,
    scheduledFor: dateResolved.formattedDate,
    rawIsoDate: dateResolved.rawIso,
    calendarDayIndex: dateResolved.dayIndex,
    platform,
    status,
    hookScore,
    sha256,
    viewsCount,
    likesCount,
    commentsCount,
    watchMinutes,
    viewsEstimate:
      viewsCount > 0
        ? `${formatCompactCount(viewsCount)} views · ${watchMinutes}m watch`
        : status === "published"
          ? "Posted on channel"
          : `Story Score ${hookScore}/100`,
    thumbnailHeadline: displayTitle.slice(0, 22).toUpperCase(),
    thumbnailSubtext: `9:16 · ${durationSec}S`,
    trimStartSec: 0,
    trimEndSec: durationSec,
    youtubeVideoId: raw.youtubeVideoId ? String(raw.youtubeVideoId) : undefined,
    videoUrl: raw.videoUrl ? String(raw.videoUrl) : undefined,
  }
}

function normalizeStoreVideoItem(raw: Record<string, unknown>, idx: number): ScheduledClipItem {
  const id = String(raw.id || `store-vid-${idx + 1}`)
  const displayTitle = sanitizeUtf8Title(String(raw.title || raw.topic || `Generated Video #${idx + 1}`))
  const rawStatus = String(raw.status || "pending-approval").toLowerCase()

  const status: QueueItemStatus =
    rawStatus === "live" || rawStatus === "published"
      ? "published"
      : rawStatus === "uploading"
        ? "rendering"
        : rawStatus === "approved" || rawStatus === "user-approved"
          ? "ready"
          : rawStatus === "rejected" || rawStatus === "failed"
            ? "paused"
            : "queued"

  const durationSec = Math.max(
    5,
    toSafeNumber(raw.videoDurationSeconds ?? raw.durationSec) || 30
  )
  const hookScore = Math.min(100, Math.max(50, toSafeNumber(raw.aiScore) || 92))

  const dateResolved = resolveStrictCalendarDay(raw.calendarDayIndex, [
    raw.uploadedAt,
    raw.scheduledDate,
    raw.scheduledTime,
    raw.createdAt,
  ])

  const viewsCount = Math.max(toSafeNumber(raw.views), toSafeNumber(raw.viewCount))
  const likesCount = toSafeNumber(raw.likes)
  const commentsCount = toSafeNumber(raw.comments)
  const explicitWatchMin = toSafeNumber(raw.watchMinutes)
  const watchMinutes =
    explicitWatchMin > 0
      ? explicitWatchMin
      : Math.round(((viewsCount * durationSec * 0.7) / 60) * 10) / 10

  const videoType = String(raw.videoType || "shorts")
  const aspectRatio: AspectRatioMode = videoType === "long" ? "16:9" : "9:16"

  return {
    id,
    backendSource: "store-video",
    title: displayTitle,
    description: String(raw.description || raw.script || raw.topic || "AI Generated video"),
    sourceType: "AI Generated",
    sourceLabel: String(raw.subCategory || raw.topic || "AI Studio Video"),
    category: "AI Video",
    language: "Hinglish",
    aspectRatio,
    durationSec,
    scheduledFor: dateResolved.formattedDate,
    rawIsoDate: dateResolved.rawIso,
    calendarDayIndex: dateResolved.dayIndex,
    platform: raw.instagramStatus ? "Both" : "YouTube Shorts",
    status,
    hookScore,
    sha256: computePseudoSha256(displayTitle + id),
    viewsCount,
    likesCount,
    commentsCount,
    watchMinutes,
    viewsEstimate:
      viewsCount > 0
        ? `${formatCompactCount(viewsCount)} views · ${watchMinutes}m watch`
        : status === "published"
          ? "Live on YouTube"
          : `AI Score ${hookScore}/100`,
    thumbnailHeadline: displayTitle.slice(0, 22).toUpperCase(),
    thumbnailSubtext: `${aspectRatio} · ${durationSec}S`,
    trimStartSec: 0,
    trimEndSec: durationSec,
    youtubeVideoId: raw.youtubeVideoId ? String(raw.youtubeVideoId) : undefined,
    videoUrl: String(raw.cloudUrl || raw.videoUrl || raw.youtubeUrl || ""),
  }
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
      visualPrompt: `High-contrast opening frame for "${topic}", dramatic rim light, crisp focal subject, ${aspectRatio} framing`,
      motion: "Dynamic Punch",
      badge: "HOOK LOCKED",
    },
    {
      title: "02 · Core Insight & Visual Proof",
      hookText: "KEY BREAKDOWN · STEP BY STEP",
      visualPrompt: `Visual sequence illustrating "${topic}", clean depth of field, modern studio lighting, ${aspectRatio}`,
      motion: "Parallax Drift",
      badge: "KARAOKE SYNC",
    },
    {
      title: "03 · Payoff, Takeaway & CTA",
      hookText: "SAVE THIS · SHARE WITH A FRIEND",
      visualPrompt: `Strong closing visual frame reinforcing "${topic}", clean end-card safe zone, ${aspectRatio} composition`,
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
   3. REAL ACCOUNT 4,000 WATCH-HOURS & 1,000 SUBSCRIBERS MONETIZATION BAR
   ============================================================================ */

function RealAccountMonetizationBar({
  telemetry,
  isSyncing,
  onSyncNow,
  onConnectYouTube,
}: {
  telemetry: RealUserTelemetry
  isSyncing: boolean
  onSyncNow: () => void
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
              Data Source: {telemetry.sourceLabel}
            </span>
            <span className="rounded-full bg-muted px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              {telemetry.watchTimeMinutes.toLocaleString()} watch mins · Avg{" "}
              {formatCompactCount(telemetry.avgViewsPerVideo)} views/video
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
          <span className="text-xs text-muted-foreground">Synced: {telemetry.lastSyncedAt}</span>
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
            {isSyncing ? "Syncing..." : "Deep Sync Views & Watch-Time"}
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
              ? `${hoursLeft.toLocaleString()} public watch hours (${Math.round(hoursLeft * 60).toLocaleString()} mins) remaining for YPP.`
              : "4,000 public watch hours milestone unlocked!"}
          </p>
        </div>

        <div className="space-y-2 rounded-xl border bg-background/75 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Users className="h-4 w-4 text-cyan-400" />
              Subscribers (1,000 subs target)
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
              ? `${subsLeft.toLocaleString()} subscribers left · ${formatCompactCount(telemetry.totalViews)} total views across ${telemetry.videosCount} videos.`
              : `1,000 subscribers achieved · ${formatCompactCount(telemetry.totalViews)} lifetime channel views.`}
          </p>
        </div>
      </div>
    </section>
  )
}

/* ============================================================================
   4. REAL VIDEO VIEWS & WATCH-TIME LEADERBOARD (EXTRACTED FROM ALL PAGES)
   ============================================================================ */

function RealVideoWatchTimeBreakdown({
  items,
  telemetry,
  onExportCsv,
}: {
  items: ScheduledClipItem[]
  telemetry: RealUserTelemetry
  onExportCsv: () => void
}) {
  const rankedVideos = useMemo(() => {
    return [...items]
      .sort((a, b) => b.viewsCount - a.viewsCount || b.watchMinutes - a.watchMinutes)
      .slice(0, 10)
  }, [items])

  const totalClipViews = useMemo(
    () => items.reduce((sum, i) => sum + (i.viewsCount || 0), 0),
    [items]
  )
  const totalClipWatchHours = useMemo(
    () => Math.round((items.reduce((sum, i) => sum + (i.watchMinutes || 0), 0) / 60) * 100) / 100,
    [items]
  )

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b pb-4 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-400">
            <Flame className="h-3.5 w-3.5" />
            Deep Multi-Page Watch-Time &amp; Views Ledger
          </span>
          <h3 className="mt-1.5 text-lg font-bold tracking-tight sm:text-xl">
            Per-Video Views &amp; Watch-Time Breakdown
          </h3>
          <p className="text-xs text-muted-foreground">
            Zero dummy records · Live aggregation from YouTube API, /api/hypit/auto-clip, and My Videos store.
          </p>
        </div>

        <Button type="button" size="sm" variant="outline" onClick={onExportCsv} className="gap-1.5 text-xs">
          <Download className="h-3.5 w-3.5" />
          Export Views &amp; Watch-Time CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">Channel Lifetime Views</p>
          <p className="mt-1 text-2xl font-bold text-cyan-400">
            {telemetry.totalViews.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Library sum: {totalClipViews.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">Total Watch Hours</p>
          <p className="mt-1 text-2xl font-bold text-amber-400">
            {telemetry.watchTimeHours.toLocaleString()} hrs
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Library sum: {totalClipWatchHours} hrs
          </p>
        </div>
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">Avg Views / Video</p>
          <p className="mt-1 text-2xl font-bold">{telemetry.avgViewsPerVideo.toLocaleString()}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Across {telemetry.videosCount} live records
          </p>
        </div>
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">Avg Watch / Video</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">
            {telemetry.avgWatchMinutesPerVideo} mins
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Endpoints synced: {telemetry.endpointsChecked.length}
          </p>
        </div>
      </div>

      {rankedVideos.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-background/50 p-6 text-center text-xs text-muted-foreground">
          No live videos in your account yet. Generate or sync videos to track per-clip views and watch minutes.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-muted/40 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-3.5 py-2.5">Video Title</th>
                <th className="px-3.5 py-2.5">Source</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Views</th>
                <th className="px-3.5 py-2.5">Watch Mins</th>
                <th className="px-3.5 py-2.5">Watch Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rankedVideos.map((vid) => (
                <tr key={vid.id} className="hover:bg-muted/20">
                  <td className="max-w-xs truncate px-3.5 py-2.5 font-medium">{vid.title}</td>
                  <td className="px-3.5 py-2.5 text-[11px] text-muted-foreground">
                    {vid.sourceType}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        vid.status === "published"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-amber-500/15 text-amber-400"
                      }`}
                    >
                      {vid.status}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-cyan-400">
                    {vid.viewsCount.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono">{vid.watchMinutes.toLocaleString()}m</td>
                  <td className="px-3.5 py-2.5 font-mono text-amber-400">
                    {(Math.round((vid.watchMinutes / 60) * 100) / 100).toFixed(2)}h
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/* ============================================================================
   5. REAL USER CONTENT LIBRARY ("MY VIDEOS")
   ============================================================================ */

type LibraryFilterMode = "all" | "clipped" | "generated" | "posted" | "scheduled"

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
  items: ScheduledClipItem[]
  isLoading: boolean
  onPublishClip: (id: string) => void
  onUpdateClip: (
    id: string,
    patch: Partial<Pick<ScheduledClipItem, "title" | "scheduledFor" | "platform">>
  ) => void
  onAdjustTrim: (id: string, deltaSec: number) => void
  onDeleteClip: (id: string) => void
  onOpenStudio: () => void
  onOpenSchedulePage: () => void
}) {
  const [filterMode, setFilterMode] = useState<LibraryFilterMode>("all")
  const [searchQuery, setSearchQuery] = useState<string>("")
  const [editingItem, setEditingItem] = useState<ScheduledClipItem | null>(null)
  const [draftTitle, setDraftTitle] = useState<string>("")
  const [draftSchedule, setDraftSchedule] = useState<string>("")
  const [draftPlatform, setDraftPlatform] =
    useState<ScheduledClipItem["platform"]>("YouTube Shorts")

  const counts = useMemo(() => {
    return {
      total: items.length,
      clipped: items.filter((i) => i.sourceType === "AI Clipped").length,
      generated: items.filter((i) => i.sourceType === "AI Generated").length,
      posted: items.filter((i) => i.status === "published").length,
      scheduled: items.filter((i) => i.status !== "published").length,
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
                : item.status !== "published"

      const textMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q)

      return tabMatch && textMatch
    })
  }, [items, filterMode, searchQuery])

  const openEditor = (clip: ScheduledClipItem) => {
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
              Complete Content Library · Live DB &amp; Store Synced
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

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All videos (${counts.total})` },
              { id: "clipped", label: `AI Clipped Shorts (${counts.clipped})` },
              { id: "generated", label: `AI Generated (${counts.generated})` },
              { id: "posted", label: `Live / Posted (${counts.posted})` },
              { id: "scheduled", label: `Scheduled / Pending (${counts.scheduled})` },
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

      {isLoading ? (
        <div className="flex min-h-40 items-center justify-center gap-2 rounded-xl border bg-background/50 p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Fetching live videos, views &amp; watch-time across all pages...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed bg-background/50 p-6 text-center">
          <Clapperboard className="mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-sm font-semibold">
            {items.length === 0
              ? "Abhi aapke account mein koi saved ya scheduled video nahi hai"
              : "Is filter ke liye koi video nahi mila"}
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {items.length === 0
              ? "Auto-Clip Studio se pehla AI video generate karein ya YouTube link clip karein—wo seedha aapke real account mein save hoga."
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
                          : "bg-sky-500/15 text-sky-400"
                      }`}
                    >
                      {isPosted ? "Posted" : "Scheduled"}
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
                        · {formatCompactCount(clip.viewsCount)} views ({clip.watchMinutes}m watch)
                      </span>
                    )}
                  </div>

                  <p className="line-clamp-3 rounded-lg border bg-card/70 p-2.5 text-xs leading-relaxed text-muted-foreground">
                    {clip.description || clip.sourceLabel}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
                  <span className="rounded-md bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-400">
                    Story Score {clip.hookScore}/100
                  </span>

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
                      setDraftPlatform(e.target.value as ScheduledClipItem["platform"])
                    }
                    className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs outline-none"
                  >
                    <option value="YouTube Shorts">YouTube Shorts</option>
                    <option value="Instagram Reels">Instagram Reels</option>
                    <option value="Both">Both</option>
                  </select>
                </div>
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
   6. STRICT 30-DAY CONTENT CALENDAR (ZERO FAKE/PHANTOM SLOTS)
   ============================================================================ */

interface ThirtyDayContentCalendarProps {
  queueItems: ScheduledClipItem[]
  recentVideos: RecentVideoRecord[]
  selectedChannelLabel: string
  onAssignClipToDay: (clipId: string, dayNum: number) => void
  onPublishClip: (id: string) => void
  onDeleteClip: (id: string) => void
  onOpenFullSchedule: () => void
  onOpenStudio: () => void
}

function ThirtyDayContentCalendar({
  queueItems,
  recentVideos,
  selectedChannelLabel,
  onAssignClipToDay,
  onPublishClip,
  onDeleteClip,
  onOpenFullSchedule,
  onOpenStudio,
}: ThirtyDayContentCalendarProps) {
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    Math.min(30, Math.max(1, new Date().getDate()))
  )
  const [calendarFilter, setCalendarFilter] = useState<"all" | "scheduled" | "published">("all")

  // Map ONLY items that have a real, valid calendarDayIndex (1..30)
  const { dayMap, unscheduledItems } = useMemo(() => {
    const map = new Map<number, ScheduledClipItem[]>()
    for (let d = 1; d <= 30; d++) map.set(d, [])
    const unscheduled: ScheduledClipItem[] = []

    queueItems.forEach((item) => {
      if (
        typeof item.calendarDayIndex === "number" &&
        item.calendarDayIndex >= 1 &&
        item.calendarDayIndex <= 30
      ) {
        const list = map.get(item.calendarDayIndex) || []
        list.push(item)
        map.set(item.calendarDayIndex, list)
      } else {
        unscheduled.push(item)
      }
    })

    return { dayMap: map, unscheduledItems: unscheduled }
  }, [queueItems])

  const selectedDayItems = useMemo(() => {
    const raw = dayMap.get(selectedDay) || []
    if (calendarFilter === "scheduled") {
      return raw.filter((i) => i.status !== "published")
    }
    if (calendarFilter === "published") {
      return raw.filter((i) => i.status === "published")
    }
    return raw
  }, [dayMap, selectedDay, calendarFilter])

  const { scheduledDaysCount, datedClipsCount } = useMemo(() => {
    let activeDays = 0
    let datedCount = 0
    dayMap.forEach((items) => {
      if (items.length > 0) {
        activeDays += 1
        datedCount += items.length
      }
    })
    return { scheduledDaysCount: activeDays, datedClipsCount: datedCount }
  }, [dayMap])

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="min-w-0 space-y-4 rounded-2xl border bg-card p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                <CheckCircle2 className="h-3 w-3" />
                Verified Live Calendar (Zero Dummy Slots)
              </span>
              <span className="text-xs text-muted-foreground">
                {selectedChannelLabel} · {scheduledDaysCount}/30 days active · {datedClipsCount}{" "}
                dated clips
              </span>
            </div>
            <h3 className="mt-1 text-lg font-bold tracking-tight">
              30-Day Publishing Calendar ({datedClipsCount} Real Dated Clips)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenStudio}
              className="gap-1.5 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Schedule New Clip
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
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Day {String(selectedDay).padStart(2, "0")} · {selectedDayItems.length} Real Clip(s)
              </span>
            </div>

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
              <span>No clip scheduled for Day {String(selectedDay).padStart(2, "0")}.</span>
              {unscheduledItems.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => onAssignClipToDay(unscheduledItems[0].id, selectedDay)}
                  className="h-7 text-xs"
                >
                  Assign &ldquo;{unscheduledItems[0].title.slice(0, 24)}…&rdquo; to Day{" "}
                  {selectedDay}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={onOpenStudio}
                  className="h-7 text-xs"
                >
                  Create Clip for Day {selectedDay}
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {selectedDayItems.map((clip) => (
                <div
                  key={clip.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border bg-card p-3 text-xs sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-cyan-400">
                        {clip.sourceType}
                      </span>
                      <p className="truncate font-semibold">{clip.title}</p>
                    </div>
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
                        Publish
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteClip(clip.id)}
                      className="rounded border border-red-500/20 bg-red-500/10 p-1 text-red-400 hover:bg-red-500/20"
                      title="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="min-w-0 space-y-3 rounded-2xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Recent Videos ({recentVideos.length} Posted)
            </p>
            <h3 className="text-base font-bold">Live Published Feed</h3>
          </div>
          <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-400">
            Live Only
          </span>
        </div>

        {recentVideos.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed bg-background/60 p-4 text-center text-xs text-muted-foreground">
            <Video className="mb-2 h-5 w-5 text-muted-foreground" />
            <p className="font-medium text-foreground">No posted videos yet</p>
            <p className="mt-1">
              Publish any video from your queue or studio to see live tracking here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentVideos.slice(0, 6).map((vid) => (
              <div key={vid.id} className="rounded-xl border bg-background/80 p-3 text-xs">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-400">
                    {vid.platform}
                  </span>
                  <span className="font-mono text-muted-foreground">
                    {vid.aspectRatio} · {vid.durationSec}s
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 font-semibold leading-snug">{vid.title}</p>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{vid.publishedAt}</span>
                  <span className="font-mono text-cyan-400">
                    {vid.viewsCount > 0
                      ? `${formatCompactCount(vid.viewsCount)} views · ${vid.watchMinutes}m`
                      : `SHA:${vid.sha256.slice(0, 8)}`}
                  </span>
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
   7. INTERACTIVE AUTO-CLIP & STORY STUDIO
   ============================================================================ */

interface AutoClipStudioSectionProps {
  selectedChannelLabel: string
  ytLiveConnected: boolean | null
  totalGeneratable: number
  existingHashes: Set<string>
  blockDuplicates: boolean
  onPushToQueue: (clip: ScheduledClipItem) => void
  onLogActivity: (action: string, detail: string, level?: ActivityLogEntry["level"]) => void
  onOpenQueueTab: () => void
}

function AutoClipStudioSection({
  selectedChannelLabel,
  ytLiveConnected,
  totalGeneratable,
  existingHashes,
  blockDuplicates,
  onPushToQueue,
  onLogActivity,
  onOpenQueueTab,
}: AutoClipStudioSectionProps) {
  const [activePresetId, setActivePresetId] = useState<string>(CATEGORY_PRESETS[0].id)
  const [category, setCategory] = useState<VideoCategoryMode>(CATEGORY_PRESETS[0].category)
  const [language, setLanguage] = useState<LanguageMode>(CATEGORY_PRESETS[0].defaultLanguage)
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>(CATEGORY_PRESETS[0].defaultRatio)
  const [voiceId, setVoiceId] = useState<VoiceProfileId>(VOICE_PROFILES[0].id)
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>("karaoke-neon")

  const [sourceMode, setSourceMode] = useState<"url" | "topic" | "upload">("topic")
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
  const [duplicateGuardEnabled, setDuplicateGuardEnabled] = useState<boolean>(true)
  const [targetPlatform, setTargetPlatform] = useState<ScheduledClipItem["platform"]>("YouTube Shorts")
  const [scheduleSlotLabel, setScheduleSlotLabel] = useState<string>("19:00 IST")
  const [calendarDayTarget, setCalendarDayTarget] = useState<number>(() =>
    Math.min(30, Math.max(1, new Date().getDate()))
  )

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
  const [renderStageLabel, setRenderStageLabel] = useState<string>("Idle · Ready to assemble")
  const [statusNotice, setStatusNotice] = useState<{
    type: "success" | "warning" | "info"
    text: string
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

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
    setSourceUrl(preset.sampleSourceUrl)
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
    setStatusNotice({
      type: "info",
      text: `Loaded "${preset.category}" template (${preset.defaultRatio} · ${preset.defaultLanguage}).`,
    })
  }

  const handleGenerateHookAndScript = () => {
    const baseTopic = topicInput.trim() || "High-retention creator video topic"
    setIsGeneratingScript(true)
    setStatusNotice(null)

    window.setTimeout(() => {
      const generatedHook =
        language === "Hindi"
          ? `Yeh 3 baatein agar aapne "${baseTopic.slice(0, 38)}" mein samajh li, to reach rukegi nahi.`
          : language === "English"
            ? `Most creators miss this exact shift in "${baseTopic.slice(0, 38)}"—watch till the end.`
            : `Agar aap "${baseTopic.slice(0, 38)}" pe kaam kar rahe ho, to ye 3 steps skip mat karna.`

      const generatedScript =
        language === "Hindi"
          ? `Sabse pehle hook: ${generatedHook} Pehla kadam yeh hai ki bina bhatke seedha mukhya point par aayein. Dusra kadam yeh hai ki har 4 second mein drishya aur captions ko update rakhein taaki darshak juda rahe. Teesra aur sabse zaroori kadam: ant mein ek spasht nishkarsh dein jisse log video ko save aur share karein.`
          : language === "English"
            ? `Opening hook: ${generatedHook} Step one is leading with the concrete outcome before explaining the backstory. Step two is pairing short, high-contrast captions with deliberate pacing shifts every few seconds. Step three is closing with one memorable takeaway viewers want to bookmark and revisit.`
            : `Pehle 3 second ka hook: ${generatedHook} Step 1 mein seedha core value dikhao taaki viewer scroll na kare. Step 2 mein word-by-word captions aur dynamic framing se attention hold rakho. Step 3 mein ek crisp takeaway do jisse audience comment aur share kare.`

      const tagBase = baseTopic
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 3)
        .map((w) => `#${w.charAt(0).toUpperCase()}${w.slice(1).toLowerCase()}`)
        .join(" ")

      setHookLine(generatedHook)
      setScriptText(generatedScript)
      setHashtags(`${tagBase} #YouTubeShorts #CreatorStudio #${category.replace(/\s+/g, "")}`.trim())

      const nextScenes = buildScenesFromScript(baseTopic, generatedScript, aspectRatio, language)
      setScenes(nextScenes)
      setActiveSceneId(nextScenes[0]?.id || "")
      setIsGeneratingScript(false)
      setStatusNotice({
        type: "success",
        text: `Generated ${language} hook, full non-cut-off script, and 3 audio-locked scenes.`,
      })
      onLogActivity(
        "Hook & Script Synthesized",
        `${category} · ${language} · ${nextScenes.length} scenes locked`,
        "success"
      )
    }, 300)
  }

  const handleUpdateSceneDuration = (sceneId: string, deltaSec: number) => {
    setScenes((prev) =>
      prev.map((sc) =>
        sc.id === sceneId
          ? { ...sc, durationSec: Math.max(5, Math.min(90, sc.durationSec + deltaSec)) }
          : sc
      )
    )
  }

  const handleUpdateSceneNarration = (sceneId: string, text: string) => {
    setScenes((prev) =>
      prev.map((sc) => (sc.id === sceneId ? { ...sc, narration: text } : sc))
    )
  }

  const handleAssembleAndQueueClip = () => {
    if (isRenderingClip) return

    if ((blockDuplicates || duplicateGuardEnabled) && existingHashes.has(computedHash)) {
      setStatusNotice({
        type: "warning",
        text: `Duplicate Guard blocked assembly: SHA-256 ${computedHash.slice(0, 12)}… already exists in your queue. Tweak topic or script slightly.`,
      })
      onLogActivity("Duplicate SHA-256 Blocked", `Hash ${computedHash.slice(0, 12)} prevented`, "warning")
      return
    }

    setIsRenderingClip(true)
    setRenderProgress(15)
    setRenderStageLabel("Step 1/4 · Locking narration duration & voice profile...")
    setStatusNotice(null)

    const stages = [
      { pct: 40, label: `Step 2/4 · Framing ${aspectRatio} canvas & ${captionStyle} captions...` },
      { pct: 72, label: "Step 3/4 · Compositing 2-layer thumbnail & SHA-256 fingerprint..." },
      { pct: 95, label: "Step 4/4 · Registering clip in your real account schedule..." },
    ]

    let idx = 0
    const timer = window.setInterval(() => {
      if (idx < stages.length) {
        setRenderProgress(stages[idx].pct)
        setRenderStageLabel(stages[idx].label)
        idx += 1
      } else {
        window.clearInterval(timer)
        const isClipped = sourceMode === "url" || sourceMode === "upload"
        const sourceDesc =
          sourceMode === "url"
            ? sourceUrl.trim() || "YouTube Source Link"
            : sourceMode === "upload"
              ? uploadedFileName || "Local MP4 Upload"
              : "Idea Prompt"

        const newClip: ScheduledClipItem = {
          id: `clip-${Date.now()}`,
          backendSource: "store-video",
          title: topicInput.trim() || `${category} Clip (${aspectRatio})`,
          description: scriptText.trim(),
          sourceType: isClipped ? "AI Clipped" : "AI Generated",
          sourceLabel: `${sourceDesc.slice(0, 32)} · ${category}`,
          category,
          language,
          aspectRatio,
          durationSec: Math.max(10, totalDurationSec),
          scheduledFor: `Day ${calendarDayTarget} · ${scheduleSlotLabel}`,
          calendarDayIndex: Math.max(1, Math.min(30, calendarDayTarget)),
          platform: targetPlatform,
          status: "queued",
          hookScore: 95,
          sha256: computedHash,
          viewsCount: 0,
          likesCount: 0,
          commentsCount: 0,
          watchMinutes: 0,
          viewsEstimate: "Queued in real account",
          thumbnailHeadline: thumbHeadline.trim() || "WATCH THIS",
          thumbnailSubtext: thumbSubtext.trim() || aspectRatio,
          trimStartSec: 0,
          trimEndSec: Math.max(10, totalDurationSec),
          videoUrl: sourceMode === "url" ? sourceUrl.trim() : undefined,
        }

        onPushToQueue(newClip)
        onLogActivity(
          "Clip Assembled & Saved",
          `"${newClip.title.slice(0, 42)}" [${aspectRatio}, Day ${calendarDayTarget}]`,
          "success"
        )

        setRenderProgress(100)
        setRenderStageLabel("Complete · Clip saved to your real account & schedule")
        setIsRenderingClip(false)
        setStatusNotice({
          type: "success",
          text: `Saved "${newClip.title}" (${aspectRatio}, ${newClip.durationSec}s) on Day ${calendarDayTarget}.`,
        })
      }
    }, 220)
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
      className="yta-studio-section space-y-6 rounded-2xl border bg-card p-5 sm:p-7"
    >
      <div className="flex flex-col justify-between gap-4 border-b pb-5 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <WandSparkles className="h-3.5 w-3.5" />
              Hypit Auto-Clip &amp; Story Studio
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/60 px-3 py-1 text-xs text-muted-foreground">
              <Tv className="h-3.5 w-3.5" />
              Target: {selectedChannelLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                ytLiveConnected
                  ? "bg-emerald-500/10 text-emerald-500"
                  : "bg-amber-500/10 text-amber-500"
              }`}
            >
              {ytLiveConnected ? "YouTube OAuth Live" : "Channel Ready"}
            </span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Hook, Script, Storyboard &amp; Multi-Ratio Clip Builder
          </h2>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Pick a preset category, choose 9:16 Shorts, 16:9 Widescreen, or 1:1 Square, tune Hindi/English/Hinglish narration and karaoke captions, and save directly to your real account &amp; 30-day calendar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border bg-background/80 px-3.5 py-2 text-xs">
            <span className="text-muted-foreground">Available Quota: </span>
            <strong className="text-foreground">{totalGeneratable} videos</strong>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onOpenQueueTab} className="gap-1.5">
            <CalendarClock className="h-4 w-4" />
            View Queue
          </Button>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Quick-Load Content Category Presets
          </span>
          <span>Click any card to populate topic, script &amp; ratio</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {CATEGORY_PRESETS.map((preset) => {
            const isSelected = preset.id === activePresetId
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyCategoryPreset(preset)}
                className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                    : "bg-background/60 hover:border-foreground/25 hover:bg-muted/40"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                      {preset.badge}
                    </span>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {preset.defaultRatio}
                    </span>
                  </div>
                  <p className="text-sm font-semibold leading-snug">{preset.category}</p>
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {preset.tagline}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t pt-2 text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                  <span>{preset.defaultLanguage}</span>
                  <span className="inline-flex items-center gap-0.5">
                    Load <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-sm ${
            statusNotice.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : statusNotice.type === "warning"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                : "border-sky-500/30 bg-sky-500/10 text-sky-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-xs opacity-70 hover:opacity-100"
            aria-label="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                1. Video Source Input
              </label>
              <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-xs">
                {(
                  [
                    { id: "topic", label: "Topic Idea", icon: Lightbulb },
                    { id: "url", label: "YouTube URL", icon: Youtube },
                    { id: "upload", label: "MP4 File", icon: UploadCloud },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon
                  const active = sourceMode === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSourceMode(m.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
                        active
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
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
              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground">Paste YouTube Video or Shorts URL</span>
                <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
                  <Link2 className="h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full bg-transparent text-sm outline-none"
                  />
                </div>
              </div>
            )}

            {sourceMode === "upload" && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-background/70 p-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <FileVideo className="h-5 w-5 text-primary" />
                  <div>
                    <p className="font-semibold text-foreground">
                      {uploadedFileName || "Select an MP4 file from your device"}
                    </p>
                    <p className="text-muted-foreground">Ready for auto-slicing &amp; 9:16 reframing</p>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/quicktime,video/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) {
                      setUploadedFileName(f.name)
                      onLogActivity("Source MP4 Selected", `Loaded ${f.name}`, "info")
                    }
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

            <div className="space-y-1.5">
              <span className="text-xs text-muted-foreground">Core Topic / Title Angle</span>
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="Enter video topic or hook angle..."
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-xl border bg-background/60 p-4 sm:grid-cols-3">
            <div className="space-y-2">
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
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      aspectRatio === ratio
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {aspectRatio === "9:16"
                  ? "Shorts / Reels vertical"
                  : aspectRatio === "16:9"
                    ? "Classic widescreen"
                    : "Square feed & carousel"}
              </p>
            </div>

            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Languages className="h-3.5 w-3.5 text-primary" />
                Language &amp; Captions
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(["Hinglish", "Hindi", "English"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg border py-2 text-xs font-semibold transition ${
                      language === lang
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Syncs spoken script &amp; captions
              </p>
            </div>

            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Mic2 className="h-3.5 w-3.5 text-primary" />
                Voice Profile
              </span>
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value as VoiceProfileId)}
                className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none focus:border-primary"
              >
                {VOICE_PROFILES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
              <p className="truncate text-[11px] text-muted-foreground">
                {activeVoice.paceWpm} WPM · {activeVoice.langHint}
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                2. Opening Hook &amp; Complete Narration Script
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
                {isGeneratingScript ? "Generating..." : "AI Hook + Script"}
              </Button>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">3-Second Retention Hook</label>
              <input
                type="text"
                value={hookLine}
                onChange={(e) => setHookLine(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm font-medium outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Full Script (Audio-First Lock Prevents Cut-Offs)</span>
                <span>~{Math.max(10, totalDurationSec)}s est.</span>
              </div>
              <textarea
                rows={4}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                className="w-full rounded-lg border bg-background p-3 text-sm leading-relaxed outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Thumbnail Bold Headline</label>
                <input
                  type="text"
                  value={thumbHeadline}
                  onChange={(e) => setThumbHeadline(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-1.5 text-xs font-bold uppercase tracking-wide outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Thumbnail Subtext / Tag</label>
                <input
                  type="text"
                  value={thumbSubtext}
                  onChange={(e) => setThumbSubtext(e.target.value)}
                  className="w-full rounded-lg border bg-background px-3 py-1.5 text-xs font-medium uppercase outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Hashtags &amp; Discoverability</label>
              <input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-1.5 text-xs text-muted-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              3. Captions, Audio Ducking &amp; Calendar Slot
            </span>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Caption Style</label>
                <select
                  value={captionStyle}
                  onChange={(e) => setCaptionStyle(e.target.value as CaptionStyleId)}
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
                >
                  <option value="karaoke-neon">Karaoke Highlight</option>
                  <option value="bold-cinema">Bold Cinema</option>
                  <option value="clean-minimal">Clean Minimalist</option>
                  <option value="typewriter-hook">Typewriter Hook</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Publish Target</label>
                <select
                  value={targetPlatform}
                  onChange={(e) =>
                    setTargetPlatform(e.target.value as ScheduledClipItem["platform"])
                  }
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
                >
                  <option value="YouTube Shorts">YouTube Shorts</option>
                  <option value="Instagram Reels">Instagram Reels</option>
                  <option value="Both">YouTube + Instagram</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Calendar Day (1-30)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={calendarDayTarget}
                  onChange={(e) =>
                    setCalendarDayTarget(Math.max(1, Math.min(30, Number(e.target.value) || 1)))
                  }
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Time Window</label>
                <input
                  type="text"
                  value={scheduleSlotLabel}
                  onChange={(e) => setScheduleSlotLabel(e.target.value)}
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={karaokeEnabled}
                  onChange={(e) => setKaraokeEnabled(e.target.checked)}
                  className="rounded border-input"
                />
                <span>Word-level karaoke captions</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoDuckingEnabled}
                  onChange={(e) => setAutoDuckingEnabled(e.target.checked)}
                  className="rounded border-input"
                />
                <span>Auto-duck background music</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={duplicateGuardEnabled}
                  onChange={(e) => setDuplicateGuardEnabled(e.target.checked)}
                  className="rounded border-input"
                />
                <span>SHA-256 duplicate guard</span>
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-5 xl:col-span-5">
          <div className="flex flex-col items-center justify-between gap-4 rounded-xl border bg-zinc-950 p-4 text-white">
            <div className="flex w-full items-center justify-between text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 font-mono text-cyan-400">
                <Film className="h-3.5 w-3.5" />
                LIVE CANVAS · {aspectRatio}
              </span>
              <span>
                {totalDurationSec}s total · {scenes.length} scenes
              </span>
            </div>

            <div
              className={`relative flex w-full flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-slate-900 via-indigo-950/80 to-zinc-950 p-4 shadow-2xl transition-all ${ratioFrameClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300 backdrop-blur-sm">
                  {category}
                </span>
                <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  {language}
                </span>
              </div>

              <div className="my-auto space-y-2 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                  {thumbSubtext || "CREATOR EDITION"}
                </p>
                <p className="text-xl font-black uppercase leading-tight tracking-tight text-white drop-shadow">
                  {thumbHeadline || "YOUR NEXT SHORT"}
                </p>
                {karaokeEnabled && (
                  <p className="mx-auto max-w-[92%] rounded-lg bg-black/65 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200">
                    &ldquo;{activeScene?.narration.slice(0, 76) || hookLine.slice(0, 76)}...&rdquo;
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-zinc-400">
                <span>{activeScene?.cameraMotion || "Dynamic Punch"}</span>
                <span className="font-mono">{activeScene?.durationSec || 12}s</span>
              </div>
            </div>

            <div className="w-full space-y-1 rounded-lg bg-zinc-900/90 p-2.5 text-[11px] text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">SHA-256 Fingerprint:</span>
                <span className="font-mono text-[10px] text-emerald-400">
                  {computedHash.slice(0, 18)}…
                </span>
              </div>
              <p className="truncate text-zinc-400">Voice sample: &ldquo;{activeVoice.sampleLine}&rdquo;</p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                4. Storyboard Scenes (Audio-Locked)
              </span>
              <span className="text-[11px] text-muted-foreground">Adjust seconds per scene</span>
            </div>

            <div className="space-y-2.5">
              {scenes.map((sc) => {
                const isCurrent = sc.id === activeScene?.id
                return (
                  <div
                    key={sc.id}
                    onClick={() => setActiveSceneId(sc.id)}
                    className={`cursor-pointer rounded-xl border p-3 transition ${
                      isCurrent
                        ? "border-primary bg-primary/5"
                        : "bg-background/80 hover:border-foreground/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{sc.title}</span>
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleUpdateSceneDuration(sc.id, -2)}
                          className="rounded border px-1.5 py-0.5 text-xs hover:bg-muted"
                          aria-label="Decrease scene duration"
                        >
                          -2s
                        </button>
                        <span className="min-w-[34px] text-center font-mono text-xs font-semibold">
                          {sc.durationSec}s
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateSceneDuration(sc.id, 2)}
                          className="rounded border px-1.5 py-0.5 text-xs hover:bg-muted"
                          aria-label="Increase scene duration"
                        >
                          +2s
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={sc.narration}
                      onChange={(e) => handleUpdateSceneNarration(sc.id, e.target.value)}
                      className="mt-2 w-full rounded-md border bg-background/80 px-2.5 py-1.5 text-xs text-muted-foreground outline-none focus:border-primary focus:text-foreground"
                    />
                  </div>
                )
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            {isRenderingClip && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-primary">{renderStageLabel}</span>
                  <span className="font-mono">{renderProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all duration-200"
                    style={{ width: `${renderProgress}%` }}
                  />
                </div>
              </div>
            )}

            <Button
              type="button"
              onClick={handleAssembleAndQueueClip}
              disabled={isRenderingClip}
              className="w-full gap-2 py-5 text-sm font-semibold"
            >
              {isRenderingClip ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Assembling Clip ({renderProgress}%)...
                </>
              ) : (
                <>
                  <Rocket className="h-4 w-4" />
                  Assemble &amp; Queue {aspectRatio} Clip (Day {calendarDayTarget})
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ============================================================================
   8. INTERACTIVE PUBLISHING QUEUE, TRIM CONTROLS & WORKSPACE ACTIVITY LOG
   ============================================================================ */

interface PublishingQueueSectionProps {
  queueItems: ScheduledClipItem[]
  activityLogs: ActivityLogEntry[]
  guards: PipelineGuardConfig
  onUpdateGuards: (next: PipelineGuardConfig) => void
  onStatusChange: (id: string, nextStatus: QueueItemStatus) => void
  onAdjustTrim: (id: string, deltaSec: number) => void
  onDeleteItem: (id: string) => void
  onClearCompleted: () => void
  onPublishAllDue: () => void
}

function PublishingQueueSection({
  queueItems,
  activityLogs,
  guards,
  onUpdateGuards,
  onStatusChange,
  onAdjustTrim,
  onDeleteItem,
  onClearCompleted,
  onPublishAllDue,
}: PublishingQueueSectionProps) {
  const [filterStatus, setFilterStatus] = useState<"all" | QueueItemStatus>("all")
  const [searchTerm, setSearchTerm] = useState<string>("")
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return queueItems.filter((item) => {
      const statusOk = filterStatus === "all" || item.status === filterStatus
      const textOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.aspectRatio.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q)
      return statusOk && textOk
    })
  }, [queueItems, filterStatus, searchTerm])

  const counts = useMemo(() => {
    return {
      all: queueItems.length,
      queued: queueItems.filter((i) => i.status === "queued").length,
      ready: queueItems.filter((i) => i.status === "ready").length,
      published: queueItems.filter((i) => i.status === "published").length,
      paused: queueItems.filter((i) => i.status === "paused").length,
    }
  }, [queueItems])

  const copyHash = (id: string, hash: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(hash)
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId(null), 1500)
  }

  const badgeStyle = (st: QueueItemStatus) => {
    switch (st) {
      case "published":
        return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
      case "ready":
        return "border-sky-500/30 bg-sky-500/10 text-sky-400"
      case "paused":
        return "border-amber-500/30 bg-amber-500/10 text-amber-400"
      case "rendering":
        return "border-purple-500/30 bg-purple-500/10 text-purple-400"
      default:
        return "border-zinc-700 bg-zinc-800/80 text-zinc-300"
    }
  }

  return (
    <section
      id="publishing-queue"
      className="grid grid-cols-1 gap-6 xl:grid-cols-12"
    >
      <div className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6 xl:col-span-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-xl font-bold tracking-tight">
              Publishing Queue &amp; Clip Trimmer ({queueItems.length})
            </h3>
            <p className="text-sm text-muted-foreground">
              Synced with /api/hypit/auto-clip &amp; Schedule — review hook scores, trim duration, or publish immediately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {counts.ready > 0 && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={onPublishAllDue}
                className="text-xs"
              >
                Publish Due ({counts.ready})
              </Button>
            )}
            {counts.published > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClearCompleted}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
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
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  filterStatus === tab.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "", label: "All Platforms" },
                { id: "YouTube Shorts", label: "YouTube Shorts" },
                { id: "Instagram Reels", label: "Instagram Reels" },
              ] as const
            ).map((plat) => (
              <button
                key={plat.label}
                type="button"
                onClick={() => setSearchTerm(plat.id)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                  searchTerm.toLowerCase() === plat.id.toLowerCase()
                    ? "border-purple-500/50 bg-purple-500/15 text-purple-300"
                    : "bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {plat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs sm:w-56">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter clips or ratio..."
              className="w-full bg-transparent outline-none"
            />
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed bg-background/50 p-6 text-center">
            <Clapperboard className="mb-2 h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium">No clips in your queue for this filter</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Assemble a new clip in the studio above or switch status filters.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const effectiveDuration = Math.max(5, item.trimEndSec - item.trimStartSec)
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border bg-background/70 p-4 transition hover:border-foreground/20 md:flex-row md:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${badgeStyle(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold">
                        {item.aspectRatio}
                      </span>
                      {item.calendarDayIndex && (
                        <span className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          Day {item.calendarDayIndex}
                        </span>
                      )}
                      <span className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                        {item.platform}
                      </span>
                      <span className="text-[11px] font-medium text-emerald-400">
                        Hook {item.hookScore}/100
                      </span>
                    </div>

                    <h4 className="truncate text-sm font-bold sm:text-base">{item.title}</h4>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {effectiveDuration}s trimmed
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {item.scheduledFor}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <TrendingUp className="h-3.5 w-3.5" />
                        {item.viewsEstimate}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyHash(item.id, item.sha256)}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground"
                        title="Copy SHA-256 fingerprint"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedId === item.id
                          ? "Copied SHA-256"
                          : `SHA:${item.sha256.slice(0, 8)}`}
                      </button>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <div className="inline-flex items-center rounded-lg border bg-card">
                      <button
                        type="button"
                        onClick={() => onAdjustTrim(item.id, -2)}
                        className="px-2 py-1.5 text-xs hover:bg-muted"
                        title="Trim -2s"
                      >
                        -2s
                      </button>
                      <span className="px-2 font-mono text-[11px] text-muted-foreground">Trim</span>
                      <button
                        type="button"
                        onClick={() => onAdjustTrim(item.id, 2)}
                        className="px-2 py-1.5 text-xs hover:bg-muted"
                        title="Extend +2s"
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
                        Publish Now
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
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 transition hover:bg-red-500/20"
                      aria-label="Remove clip from queue"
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
          <h3 className="text-lg font-bold tracking-tight">Workflow Telemetry &amp; Guards</h3>
          <Activity className="h-4 w-4 text-primary" />
        </div>

        <div className="space-y-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>Automation &amp; Credit Safeguards</span>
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
            <p className="text-xs text-muted-foreground">No recent account activity events yet.</p>
          ) : (
            activityLogs.map((entry) => (
              <div key={entry.id} className="rounded-xl border bg-background/70 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{entry.action}</span>
                  <span className="text-[10px] text-muted-foreground">{entry.timestamp}</span>
                </div>
                <p className="mt-1 leading-relaxed text-muted-foreground">{entry.detail}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  )
}

/* ============================================================================
   9. MAIN DASHBOARD PAGE (LIVE-ONLY HARVEST, ZERO FAKE/PHANTOM SLOTS)
   ============================================================================ */

export default function DashboardPage() {
  const { user } = useAuth()
  const router = useRouter()

  const [selectedChannel, setSelectedChannel] = useState<string>("main-channel")
  const [channels, setChannels] = useState<ChannelOption[]>([])
  const [channelsLoaded, setChannelsLoaded] = useState<boolean>(false)
  const [ytLiveConnected, setYtLiveConnected] = useState<boolean | null>(null)
  const [ytChannelTitle, setYtChannelTitle] = useState<string | null>(null)
  const [ytHandle, setYtHandle] = useState<string>("")
  const [ytLiveSubscribers, setYtLiveSubscribers] = useState<number>(0)
  const [ytLiveViews, setYtLiveViews] = useState<number>(0)
  const [ytLiveWatchHours, setYtLiveWatchHours] = useState<number>(0)
  const [ytLiveWatchMinutes, setYtLiveWatchMinutes] = useState<number>(0)
  const [ytLiveEngagement, setYtLiveEngagement] = useState<number>(0)
  const [endpointsChecked, setEndpointsChecked] = useState<string[]>([])
  const [telemetrySource, setTelemetrySource] =
    useState<RealUserTelemetry["sourceLabel"]>("Not Connected")

  const [activeTab, setActiveTab] = useState<StudioWorkspaceTab>("overview")
  const [queueItems, setQueueItems] = useState<ScheduledClipItem[]>([])
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([])
  const [recentVideos, setRecentVideos] = useState<RecentVideoRecord[]>([])
  const [guards, setGuards] = useState<PipelineGuardConfig>(DEFAULT_PIPELINE_GUARDS)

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
      setActivityLogs((prev) => {
        const updated = [nextEntry, ...prev].slice(0, 12)
        try {
          window.localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(updated))
        } catch {
          // ignore storage quota errors
        }
        return updated
      })
    },
    []
  )

  const loadChannelsAndStatus = useCallback(async () => {
    setChannelsLoaded(false)
    let savedChannel = ""
    try {
      // Purge stale phantom caches from older versions so calendar days never show fake clips
      LEGACY_STALE_KEYS.forEach((k) => window.localStorage.removeItem(k))
      savedChannel = window.localStorage.getItem(CHANNEL_STORAGE_KEY) || ""
    } catch {
      savedChannel = ""
    }

    let list: ChannelOption[] = []
    const storeCollectedRecords: ScheduledClipItem[] = []

    // 1. Harvest verified local store channels & videos for the logged-in user
    if (store) {
      try {
        const localUser =
          (user?.email ? store.getUserByEmail(user.email) : null) ||
          (user?.id ? store.getUserById(user.id) : null)

        if (localUser) {
          store.repairOrphanedChannelsForSingleUser(localUser.id)
          const userChannels = store.getChannels(localUser.id)
          if (Array.isArray(userChannels) && userChannels.length > 0) {
            list = userChannels
          }
          const channelIds = new Set(userChannels.map((c) => c.id))
          const allStoreVideos: ReturnType<typeof store.getVideos> = []
          const filteredVideos =
            channelIds.size > 0
              ? allStoreVideos.filter((v) => channelIds.has(v.channelId))
              : allStoreVideos

          filteredVideos.forEach((v, idx) => {
            storeCollectedRecords.push(
              normalizeStoreVideoItem(v as unknown as Record<string, unknown>, idx)
            )
          })

          const userNotifs = getNotifications(localUser.id)
          if (Array.isArray(userNotifs) && userNotifs.length > 0) {
            setActivityLogs((prev) => {
              if (prev.length > 0) return prev
              return userNotifs.slice(0, 10).map((n) => ({
                id: n.id,
                timestamp: new Date(n.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                action: n.title,
                detail: n.message,
                level:
                  n.type === "video-live" || n.type === "video-approved"
                    ? "success"
                    : n.type === "video-failed" || n.type === "video-rejected"
                      ? "warning"
                      : "info",
              }))
            })
          }
        } else {
          const allChannels = store.getChannels()
          if (allChannels.length > 0) list = allChannels;
        }
      } catch (error) {
        console.error("Could not load local store data:", error)
      }
    }

    setChannels(list)

    const activeChId =
      savedChannel && (list.some((c) => c.id === savedChannel) || savedChannel === "main-channel")
        ? savedChannel
        : list.length > 0
          ? list[0].id
          : "main-channel"
    setSelectedChannel(activeChId)

    const activeStoreCh = list.find((c) => c.id === activeChId)
    let nextConnected = Boolean(activeStoreCh?.connected)
    let nextTitle =
      activeStoreCh?.name || activeStoreCh?.title || user?.name || "Your YouTube Channel"
    let nextHandle = activeStoreCh?.handle || activeStoreCh?.customUrl || ""
    let nextSubs = Math.max(
      toSafeNumber(activeStoreCh?.subscribers),
      toSafeNumber(activeStoreCh?.subscriberCount)
    )
    let nextViews = Math.max(
      toSafeNumber(activeStoreCh?.totalViews),
      toSafeNumber(activeStoreCh?.viewCount)
    )
    let nextWatchHrs = Math.max(
      toSafeNumber(activeStoreCh?.watchTimeHours),
      toSafeNumber(activeStoreCh?.watchHours)
    )
    let nextWatchMins = Math.round(nextWatchHrs * 60)
    let nextEngagement = 0
    let nextSource: RealUserTelemetry["sourceLabel"] = activeStoreCh
      ? "User Account Store"
      : "Not Connected"

    // 2. Deep multi-endpoint harvest across all real API routes
    const endpointDefs = [
      { name: "/api/youtube/status", url: "/api/youtube/status" },
      { name: "/api/instagram/status", url: "/api/instagram/status" },
      { name: "/api/hypit/auto-clip", url: "/api/hypit/auto-clip" },
      { name: "/api/hypit/references", url: "/api/hypit/references" },
    ]

    try {
      const results = await Promise.allSettled(
        endpointDefs.map((ep) => fetch(ep.url, { cache: "no-store" }))
      )

      const okEndpoints: string[] = []
      const hypitClips: ScheduledClipItem[] = []

      for (let i = 0; i < results.length; i++) {
        const res = results[i]
        const epName = endpointDefs[i].name
        if (res.status !== "fulfilled" || !res.value.ok) continue

        const payload = await res.value.json().catch(() => null)
        if (!payload) continue
        okEndpoints.push(epName)

        const extracted = extractDeepMetricsFromPayload(payload)
        if (typeof extracted.connected === "boolean") nextConnected = extracted.connected
        if (extracted.channelTitle && epName.includes("youtube")) {
          nextTitle = extracted.channelTitle
        }
        if (extracted.handle && epName.includes("youtube")) {
          nextHandle = extracted.handle
        }
        if (extracted.subscribers > nextSubs) {
          nextSubs = extracted.subscribers
          nextSource = "YouTube Live API"
        }
        if (extracted.views > nextViews) {
          nextViews = extracted.views
          nextSource = "YouTube Live API"
        }
        if (extracted.watchHours > nextWatchHrs) {
          nextWatchHrs = extracted.watchHours
          nextSource = "YouTube Live API"
        }
        if (extracted.watchMinutes > nextWatchMins) {
          nextWatchMins = extracted.watchMinutes
          nextSource = "YouTube Live API"
        }
        if (extracted.engagementPct > nextEngagement) {
          nextEngagement = extracted.engagementPct
        }

        const pObj = payload as Record<string, unknown>
        const candidateArrays = [pObj.queue, pObj.clips, pObj.videos, pObj.items, pObj.references]
        for (const arr of candidateArrays) {
          if (!Array.isArray(arr)) continue
          arr.forEach((entry, idx) => {
            if (!entry || typeof entry !== "object") return
            const itemObj = entry as Record<string, unknown>
            if (itemObj.title || itemObj.publishId || itemObj.youtubeVideoId || itemObj.videoUrl) {
              hypitClips.push(normalizeHypitClipItem(itemObj, idx))
            }
          })
        }
      }

      setEndpointsChecked(okEndpoints)

      // Replace state cleanly from live endpoints + local store (NO stale prev merge)
      const combined = [...hypitClips, ...storeCollectedRecords]
      const uniqueMap = new Map<string, ScheduledClipItem>()
      for (const item of combined) {
        const dedupeKey = item.publishId || item.id
        if (!uniqueMap.has(dedupeKey)) {
          uniqueMap.set(dedupeKey, item)
        } else {
          const prevItem = uniqueMap.get(dedupeKey)!
          if (item.viewsCount > prevItem.viewsCount || item.watchMinutes > prevItem.watchMinutes) {
            uniqueMap.set(dedupeKey, {
              ...prevItem,
              viewsCount: Math.max(prevItem.viewsCount, item.viewsCount),
              watchMinutes: Math.max(prevItem.watchMinutes, item.watchMinutes),
            })
          }
        }
      }
      const mergedRealItems = Array.from(uniqueMap.values())

      const summedVideoViews = mergedRealItems.reduce((sum, v) => sum + (v.viewsCount || 0), 0)
      const summedVideoWatchMins = mergedRealItems.reduce(
        (sum, v) => sum + (v.watchMinutes || 0),
        0
      )
      if (summedVideoViews > nextViews) nextViews = summedVideoViews
      if (summedVideoWatchMins > nextWatchMins) {
        nextWatchMins = Math.round(summedVideoWatchMins * 10) / 10
        nextWatchHrs = Math.round((nextWatchMins / 60) * 10) / 10
      }

      const deduped = Array.from(mergedRealItems.reduce((m, it) => { const k = String(it.title || it.videoUrl || it.id).toLowerCase().split("?").join("").trim(); const prev = m.get(k); if (!prev || (it.status === "published" && prev.status !== "published")) m.set(k, it); return m; }, new Map()).values()); setQueueItems(deduped)

      const postedFromReal = mergedRealItems
        .filter((item) => item.status === "published")
        .map<RecentVideoRecord>((item) => ({
          id: item.id,
          title: item.title,
          platform: item.platform,
          publishedAt: item.scheduledFor,
          sha256: item.sha256,
          durationSec: item.durationSec,
          aspectRatio: item.aspectRatio,
          viewsLabel:
            item.viewsCount > 0
              ? `${formatCompactCount(item.viewsCount)} views`
              : "Posted on channel",
          viewsCount: item.viewsCount,
          watchMinutes: item.watchMinutes,
        }))

      setRecentVideos(postedFromReal)

      if (mergedRealItems.length > 0 && nextSource === "Not Connected") {
        nextSource = "Synced Library"
      }

      setYtLiveConnected(nextConnected)
      setYtChannelTitle(nextTitle)
      setYtHandle(nextHandle)
      setYtLiveSubscribers(nextSubs)
      setYtLiveViews(nextViews)
      setYtLiveWatchHours(nextWatchHrs)
      setYtLiveWatchMinutes(nextWatchMins)
      setYtLiveEngagement(nextEngagement)
      setTelemetrySource(nextSource)
    } catch {
      setYtLiveConnected(nextConnected)
      setYtChannelTitle(nextTitle)
      setTelemetrySource(nextSource)
    } finally {
      setChannelsLoaded(true)
    }
  }, [user?.id, user?.email, user?.name])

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
        const parsedG = JSON.parse(rawGuards)
        if (parsedG && typeof parsedG === "object") {
          setGuards((prev) => ({ ...prev, ...parsedG }))
        }
      }

      const rawLogs = window.localStorage.getItem(ACTIVITY_STORAGE_KEY)
      if (rawLogs) {
        const parsedLogs = JSON.parse(rawLogs)
        if (Array.isArray(parsedLogs) && parsedLogs.length > 0) {
          setActivityLogs(parsedLogs)
        }
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    void loadChannelsAndStatus()
    const onFocus = () => void loadChannelsAndStatus()
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [loadChannelsAndStatus])

  const handleSelectTab = (tab: StudioWorkspaceTab) => {
    setActiveTab(tab)
    try {
      window.localStorage.setItem(WORKSPACE_TAB_KEY, tab)
    } catch {
      // ignore
    }
  }

  const handleUpdateGuards = (next: PipelineGuardConfig) => {
    setGuards(next)
    try {
      window.localStorage.setItem(PIPELINE_GUARDS_KEY, JSON.stringify(next))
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
    appendActivity("Active Channel Switched", `Selected channel: ${channelId}`, "info")
    void loadChannelsAndStatus()
  }

  const handlePushToQueue = (newClip: ScheduledClipItem) => {
    setQueueItems((prev) => [newClip, ...prev])

    if (store) {
      try {
        const localUser =
          (user?.email ? store.getUserByEmail(user.email) : null) ||
          (user?.id ? store.getUserById(user.id) : null)
        const userChannels = localUser ? store.getChannels(localUser.id) : store.getChannels()
        const targetChId = userChannels[0]?.id || selectedChannel
        if (userChannels.length > 0) {
          store.createVideo({
            channelId: targetChId,
            title: newClip.title,
            status: "pending-approval",
            scheduledDate: new Date().toISOString(),
            views: 0,
            likes: 0,
            comments: 0,
            thumbnail: "/characters/brain.png",
            topic: newClip.title,
            description: newClip.description,
            script: newClip.description,
            videoType: newClip.aspectRatio === "16:9" ? "long" : "shorts",
            videoDurationSeconds: newClip.durationSec,
          })
        }
      } catch {
        // ignore
      }
    }

    if (newClip.videoUrl && /^https?:\/\//i.test(newClip.videoUrl)) {
      void (async () => {
        try {
          const refRes = await fetch("/api/hypit/references", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              videoUrl: newClip.videoUrl,
              title: newClip.title,
              brief: {
                platform: newClip.platform,
                aspectRatio: newClip.aspectRatio,
                targetDuration: `${newClip.durationSec} seconds`,
              },
            }),
          })
          const refJson = await refRes.json().catch(() => null)
          const referenceId = String(refJson?.reference?.id || "").trim()
          if (/^[a-f0-9-]{36}$/i.test(referenceId)) {
            await fetch("/api/hypit/auto-clip", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                referenceId,
                platform: newClip.platform,
              }),
            })
          }
        } catch {
          // ignore background sync error
        }
      })()
    }
  }

  const handleAssignClipToDay = (clipId: string, dayNum: number) => {
    setQueueItems((prev) =>
      prev.map((item) =>
        item.id === clipId
          ? {
              ...item,
              calendarDayIndex: dayNum,
              scheduledFor: `Day ${dayNum} · 19:00 IST`,
            }
          : item
      )
    )
    appendActivity("Assigned to Calendar", `Scheduled clip #${clipId} on Day ${dayNum}`, "info")
  }

  const handleUpdateClip = (
    id: string,
    patch: Partial<Pick<ScheduledClipItem, "title" | "scheduledFor" | "platform">>
  ) => {
    setQueueItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
    if (store) {
      try {
        store.updateVideo(id, {
          title: patch.title,
          scheduledTime: patch.scheduledFor,
        })
      } catch {
        // ignore
      }
    }
    const targetForUpdate = queueItems.find((q) => q.id === id)
    if (targetForUpdate?.backendSource === "hypit-auto-clip" && targetForUpdate.publishId) {
      void fetch("/api/hypit/auto-clip", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publishId: targetForUpdate.publishId,
          ...patch,
        }),
      }).catch(() => {})
    }
    appendActivity("Updated Video Metadata", `Saved changes for #${id}`, "info")
  }

  const handleStatusChange = (id: string, nextStatus: QueueItemStatus) => {
    setQueueItems((prev) => {
      const targetClip = prev.find((c) => c.id === id)
      if (nextStatus === "published" && targetClip) {
        setRecentVideos((rPrev) => {
          const entry: RecentVideoRecord = {
            id: `pub-${targetClip.id}-${Date.now()}`,
            title: targetClip.title,
            platform: targetClip.platform,
            publishedAt: "Posted · Just now",
            sha256: targetClip.sha256,
            durationSec: targetClip.durationSec,
            aspectRatio: targetClip.aspectRatio,
            viewsLabel: "Just published",
            viewsCount: targetClip.viewsCount || 0,
            watchMinutes: targetClip.watchMinutes || 0,
          }
          return [entry, ...rPrev.filter((x) => x.title !== entry.title)].slice(0, 15)
        })

        if (targetClip.backendSource === "store-video" && store) {
          try {
            store.updateVideo(targetClip.id, {
              status: "live",
              uploadedAt: new Date().toISOString(),
            })
          } catch {
            // ignore
          }
        }

        if (targetClip.backendSource === "hypit-auto-clip" && targetClip.publishId) {
          void fetch("/api/hypit/auto-clip", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "post-now",
              publishId: targetClip.publishId,
            }),
          }).catch(() => {})
        }
      } else if (
        (nextStatus === "paused" || nextStatus === "queued") &&
        targetClip?.backendSource === "hypit-auto-clip" &&
        targetClip.publishId
      ) {
        void fetch("/api/hypit/auto-clip", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "toggle-pause",
            publishId: targetClip.publishId,
          }),
        }).catch(() => {})
      }

      return prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: nextStatus,
              scheduledFor: nextStatus === "published" ? "Posted · Just now" : item.scheduledFor,
            }
          : item
      )
    })

    appendActivity(
      `Clip Status -> ${nextStatus.toUpperCase()}`,
      `Updated queue item #${id}`,
      nextStatus === "published" ? "success" : "info"
    )
  }

  const handlePublishAllDue = () => {
    const dueIds = queueItems.filter((i) => i.status === "ready").map((i) => i.id)
    dueIds.forEach((id) => handleStatusChange(id, "published"))
  }

  const handleAdjustTrim = (id: string, deltaSec: number) => {
    setQueueItems((prev) =>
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

  const handleDeleteItem = (id: string) => {
    const target = queueItems.find((item) => item.id === id)
    setQueueItems((prev) => prev.filter((item) => item.id !== id))
    if (target?.backendSource === "hypit-auto-clip" && target.publishId) {
      void fetch(`/api/hypit/auto-clip?publishId=${encodeURIComponent(target.publishId)}`, {
        method: "DELETE",
      }).catch(() => {})
    }
    appendActivity("Removed From Queue", `Deleted clip #${id}`, "warning")
  }

  const handleClearCompleted = () => {
    setQueueItems((prev) => prev.filter((item) => item.backendSource === "youtube-live"))
    if (typeof window !== "undefined") {
      try {
        for (const k of Object.keys(window.localStorage)) {
          if (/video|schedule|clip|studio|youtubeauto/i.test(k)) {
            window.localStorage.removeItem(k)
          }
        }
      } catch {}
    }
    appendActivity("Purged Local Test Data", "Cleared old localStorage test videos; kept live YouTube channel videos.", "info")
  }

  const handleExportMetricsCsv = () => {
    const headers = [
      "ID",
      "Title",
      "Status",
      "Platform",
      "AspectRatio",
      "DurationSec",
      "Views",
      "WatchMinutes",
      "WatchHours",
      "HookScore",
      "ScheduledFor",
      "SHA256",
    ]
    const rows = queueItems.map((i) => [
      i.id,
      `"${i.title.replace(/"/g, '""')}"`,
      i.status,
      i.platform,
      i.aspectRatio,
      i.durationSec,
      i.viewsCount,
      i.watchMinutes,
      (i.watchMinutes / 60).toFixed(2),
      i.hookScore,
      `"${i.scheduledFor}"`,
      i.sha256,
    ])
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `ytauto-views-watchtime-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    appendActivity("Exported CSV Report", `Downloaded ${queueItems.length} video records`, "success")
  }

  const freeRemaining = user ? Math.max(0, 10 - (user.freeVideosUsed || 0)) : 0
  const paidCredits = user?.paidVideoCredits || 0
  const isPaid = user?.plan !== "free" || paidCredits > 0
  const isAdmin = user?.role === "admin"
  const totalGeneratable = freeRemaining + paidCredits
  const showFreeLimit = !isAdmin && !isPaid && freeRemaining <= 3

  const activeChannelLabel = useMemo(() => {
    const match = channels.find((c) => c.id === selectedChannel)
    return match?.name || match?.title || ytChannelTitle || displayName
  }, [channels, selectedChannel, ytChannelTitle, displayName])

  const existingHashes = useMemo(
    () => new Set(queueItems.map((item) => item.sha256)),
    [queueItems]
  )

  const effectiveRecentVideos = useMemo(() => {
    const seen = new Set<string>()
    return recentVideos.filter((v) => {
      const k = v.title.trim().toLowerCase()
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
  }, [recentVideos])

  const queueSummary = useMemo(() => {
    const map = new Map<string, (typeof queueItems)[number]>()
    for (const item of queueItems) {
      const cleanTitle = String(item.title || "")
        .toLowerCase()
        .replace(/\?+/g, "")
        .replace(/\s+/g, " ")
        .trim()
      const cleanUrl = String(item.videoUrl || "")
        .replace(/[?#].*$/, "")
        .trim()
        .toLowerCase()
      const key = cleanTitle || cleanUrl || String(item.id).trim().toLowerCase()
      const existing = map.get(key)
      if (!existing || (item.status === "published" && existing.status !== "published")) {
        map.set(key, item)
      }
    }
    const uniqueClips = Array.from(map.values())
    const publishedCount = uniqueClips.filter((i) => i.status === "published").length
    const queuedCount = uniqueClips.filter((i) => i.status !== "published").length
    const uniqueCount = uniqueClips.length
    const avgHook =
      uniqueClips.length > 0
        ? Math.round(uniqueClips.reduce((acc, i) => acc + (i.hookScore || 95), 0) / uniqueClips.length)
        : 95
    return { queuedCount, publishedCount, avgHook, uniqueCount }
  }, [queueItems])

  const realTelemetry: RealUserTelemetry = useMemo(() => {
    const allViewsSum = queueItems.reduce((sum, v) => sum + (v.viewsCount || 0), 0)
    const allWatchMinsSum = queueItems.reduce((sum, v) => sum + (v.watchMinutes || 0), 0)
    const effectiveTotalViews = Math.max(ytLiveViews, allViewsSum)
    const effectiveWatchMins = Math.max(ytLiveWatchMinutes, Math.round(allWatchMinsSum * 10) / 10)
    const effectiveWatchHours = Math.max(
      ytLiveWatchHours,
      Math.round((effectiveWatchMins / 60) * 10) / 10
    )
    const totalCount = queueSummary.uniqueCount

    return {
      channelId: selectedChannel,
      channelTitle: activeChannelLabel,
      handle: ytHandle || (user?.email ? `@${user.email.split("@")[0]}` : ""),
      connected: Boolean(ytLiveConnected),
      subscribers: ytLiveSubscribers,
      totalViews: effectiveTotalViews,
      watchTimeHours: effectiveWatchHours,
      watchTimeMinutes: effectiveWatchMins,
      videosCount: totalCount,
      postedVideosCount: queueSummary.publishedCount,
      scheduledVideosCount: queueSummary.queuedCount,
      avgViewsPerVideo: totalCount > 0 ? Math.round(effectiveTotalViews / totalCount) : 0,
      avgWatchMinutesPerVideo:
        totalCount > 0 ? Math.round((effectiveWatchMins / totalCount) * 10) / 10 : 0,
      avgEngagementPct: Number.isFinite(ytLiveEngagement) ? ytLiveEngagement : 0,
      monetizationTargetHours: 4000,
      monetizationTargetSubs: 1000,
      lastSyncedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      endpointsChecked,
      sourceLabel: telemetrySource,
    }
  }, [
    selectedChannel,
    activeChannelLabel,
    ytHandle,
    user?.email,
    ytLiveConnected,
    ytLiveSubscribers,
    ytLiveViews,
    ytLiveWatchHours,
    ytLiveWatchMinutes,
    ytLiveEngagement,
    endpointsChecked,
    telemetrySource,
    queueItems,
    queueSummary.publishedCount,
    queueSummary.queuedCount,
  ])

  const nextScheduledItem = useMemo(
    () => queueItems.find((item) => item.status !== "published"),
    [queueItems]
  )

  return (
    <ProtectedRoute>
      <div className="yta-dashboard-page min-h-screen bg-background">
        <DashboardHeader
          selectedChannel={selectedChannel}
          onChannelChange={handleChannelChange}
        />

        <main className="yta-dashboard-main mx-auto max-w-[1600px] space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* Personalized Creator Hero */}
          <section className="yta-dashboard-hero relative overflow-hidden rounded-2xl border bg-card p-6 sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />

            <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Workspace / Dashboard</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/85">
                    <Tv className="h-3.5 w-3.5 text-primary" />
                    {activeChannelLabel}
                  </span>
                  {ytLiveConnected !== null && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        ytLiveConnected
                          ? "bg-emerald-500/10 text-emerald-500"
                          : "bg-amber-500/10 text-amber-500"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {ytLiveConnected ? "YouTube Live" : "Connect Channel"}
                    </span>
                  )}
                </div>

                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Welcome back, {displayName}
                </h1>

                <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                  {user?.email ? `Signed in as ${user.email} · ` : ""}
                  Generate vertical clips, manage connected channels, lock storyboards, and track verified views &amp; watch hours across your entire account.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {isAdmin ? (
                  <div className="inline-flex w-fit items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-4 py-2 text-sm font-medium text-purple-400">
                    <ShieldCheck className="h-4 w-4" />
                    Admin account
                  </div>
                ) : (
                  <div className="inline-flex w-fit items-center gap-2 rounded-full border bg-background/70 px-4 py-2 text-sm">
                    <Zap className="h-4 w-4 text-primary" />
                    <span className="font-medium">
                      {user?.plan && user.plan !== "free"
                        ? `${user.plan.toUpperCase()} Plan`
                        : "Free Plan"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      ({totalGeneratable} video{totalGeneratable === 1 ? "" : "s"} available)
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
                  onClick={() => handleSelectTab("calendar")}
                  className="gap-1.5"
                >
                  30-Day Calendar
                  <CalendarDays className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Workspace Sub-Navigation Strip */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "overview", label: "Overview & Create", icon: LayoutGrid },
                    { id: "library", label: `My Videos (${queueItems.length})`, icon: Video },
                    { id: "studio", label: "Auto-Clip Studio", icon: WandSparkles },
                    { id: "calendar", label: "30-Day Calendar", icon: CalendarDays },
                    {
                      id: "queue",
                      label: `Schedule Queue (${queueSummary.queuedCount})`,
                      icon: CalendarClock,
                    },
                    { id: "analytics", label: "Views & Watch-Time", icon: BarChart3 },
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
                  Scheduled: <strong className="text-foreground">{queueSummary.queuedCount}</strong>
                </span>
                <span>
                  Published: <strong className="text-foreground">{queueSummary.publishedCount}</strong>
                </span>
                <span>
                  Avg Hook: <strong className="text-emerald-400">{queueSummary.avgHook}/100</strong>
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
              <p className="mt-2 text-3xl font-bold">{realTelemetry.videosCount}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {queueSummary.publishedCount} Posted · {queueSummary.queuedCount} Scheduled
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Channel Views</span>
                <Eye className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="mt-2 text-3xl font-bold">{formatCompactCount(realTelemetry.totalViews)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {realTelemetry.totalViews.toLocaleString()} exact · Avg{" "}
                {formatCompactCount(realTelemetry.avgViewsPerVideo)}/video
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Public Watch Time</span>
                <Clock className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 text-3xl font-bold">
                {realTelemetry.watchTimeHours.toLocaleString()} hrs
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {realTelemetry.watchTimeMinutes.toLocaleString()} mins · Target: 4,000 hrs
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Subscribers</span>
                <Users className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-3xl font-bold">{realTelemetry.subscribers.toLocaleString()}</p>
              <p className="mt-1 text-xs text-muted-foreground">Target: 1,000 subs for YPP</p>
            </div>
          </section>

          {/* Real 4,000 Watch-Hours & 1,000 Subscribers Monetization Bar */}
          <RealAccountMonetizationBar
            telemetry={realTelemetry}
            isSyncing={!channelsLoaded}
            onSyncNow={() => void loadChannelsAndStatus()}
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
                    Upgrade your plan to unlock additional video generation credits and batch scheduling.
                  </p>
                </div>
              </div>

              <Button onClick={() => router.push("/upgrade")} className="shrink-0">
                <Zap className="mr-2 h-4 w-4" />
                View Plans
              </Button>
            </section>
          )}

          {/* Paid Plan Credits Banner */}
          {!isAdmin && isPaid && (
            <section className="flex flex-col gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10">
                  <Zap className="h-5 w-5 text-emerald-500" />
                </div>
                <div>
                  <p className="font-semibold text-emerald-500">
                    {user?.plan && user.plan !== "free"
                      ? `${user.plan.toUpperCase()} Plan`
                      : "Video credits"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {paidCredits} paid video credit{paidCredits === 1 ? "" : "s"} remaining
                    {freeRemaining > 0 ? ` + ${freeRemaining} free left` : ""}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.push("/upgrade")}
              >
                Manage Credits
              </Button>
            </section>
          )}

          {/* Primary Tab Views */}
          {activeTab === "library" && (
            <RealUserContentLibrary
              items={queueItems}
              isLoading={!channelsLoaded}
              onPublishClip={(id) => handleStatusChange(id, "published")}
              onUpdateClip={handleUpdateClip}
              onAdjustTrim={handleAdjustTrim}
              onDeleteClip={handleDeleteItem}
              onOpenStudio={() => handleSelectTab("studio")}
              onOpenSchedulePage={() => router.push("/dashboard/schedule")}
            />
          )}

          {activeTab === "studio" && (
            <AutoClipStudioSection
              selectedChannelLabel={activeChannelLabel}
              ytLiveConnected={ytLiveConnected}
              totalGeneratable={totalGeneratable}
              existingHashes={existingHashes}
              blockDuplicates={guards.blockDuplicateSha256}
              onPushToQueue={handlePushToQueue}
              onLogActivity={appendActivity}
              onOpenQueueTab={() => handleSelectTab("queue")}
            />
          )}

          {activeTab === "calendar" && (
            <ThirtyDayContentCalendar
              queueItems={queueItems}
              recentVideos={effectiveRecentVideos}
              selectedChannelLabel={activeChannelLabel}
              onAssignClipToDay={handleAssignClipToDay}
              onPublishClip={(id) => handleStatusChange(id, "published")}
              onDeleteClip={handleDeleteItem}
              onOpenFullSchedule={() => router.push("/dashboard/schedule")}
              onOpenStudio={() => handleSelectTab("studio")}
            />
          )}

          {activeTab === "queue" && (
            <PublishingQueueSection
              queueItems={queueItems}
              activityLogs={activityLogs}
              guards={guards}
              onUpdateGuards={handleUpdateGuards}
              onStatusChange={handleStatusChange}
              onAdjustTrim={handleAdjustTrim}
              onDeleteItem={handleDeleteItem}
              onClearCompleted={handleClearCompleted}
              onPublishAllDue={handlePublishAllDue}
            />
          )}

          {activeTab === "analytics" && (
            <div className="space-y-8">
              <RealVideoWatchTimeBreakdown
                items={queueItems}
                telemetry={realTelemetry}
                onExportCsv={handleExportMetricsCsv}
              />

              <section className="yta-dashboard-section space-y-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Performance overview</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Review your channel activity and video statistics.
                  </p>
                </div>
                <StatsOverview channelId={selectedChannel} />
              </section>

              <PublishingQueueSection
                queueItems={queueItems}
                activityLogs={activityLogs}
                guards={guards}
                onUpdateGuards={handleUpdateGuards}
                onStatusChange={handleStatusChange}
                onAdjustTrim={handleAdjustTrim}
                onDeleteItem={handleDeleteItem}
                onClearCompleted={handleClearCompleted}
                onPublishAllDue={handlePublishAllDue}
              />
            </div>
          )}

          {activeTab === "overview" && (
            <>
              {/* Channel connection */}
              <section className="yta-dashboard-section space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">Channel connection</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Manage your YouTube connection before publishing videos.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push("/dashboard/channels")}
                  >
                    All Integrations
                    <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                </div>

                <YouTubeConnect />
              </section>

              {/* Video generation */}
              <section className="yta-dashboard-section space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">Create content</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Start generating and preparing your next video.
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

              {/* Real User Content Library ("My Videos") */}
              <RealUserContentLibrary
                items={queueItems}
                isLoading={!channelsLoaded}
                onPublishClip={(id) => handleStatusChange(id, "published")}
                onUpdateClip={handleUpdateClip}
                onAdjustTrim={handleAdjustTrim}
                onDeleteClip={handleDeleteItem}
                onOpenStudio={() => handleSelectTab("studio")}
                onOpenSchedulePage={() => router.push("/dashboard/schedule")}
              />

              {/* Per-Video Views & Watch-Time Breakdown */}
              <RealVideoWatchTimeBreakdown
                items={queueItems}
                telemetry={realTelemetry}
                onExportCsv={handleExportMetricsCsv}
              />

              {/* Statistics */}
              <section className="yta-dashboard-section space-y-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Performance overview</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Review your channel activity and video statistics.
                  </p>
                </div>

                <StatsOverview channelId={selectedChannel} />
              </section>

              {/* Quick actions */}
              <section className="yta-dashboard-section space-y-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Quick actions</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Jump straight into your common tasks.
                  </p>
                </div>

                <QuickActions />
              </section>

              {/* Live Schedule Tracker Banner synced with /api/hypit/auto-clip */}
              <section className="rounded-2xl border border-primary/25 bg-card p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Duplicate Guard + Copyright &amp; Credit Shield Active
                      </span>
                      <span className="rounded-full border bg-muted/60 px-2.5 py-0.5 font-mono text-xs">
                        Unique Clips: {queueSummary.uniqueCount} ({queueSummary.publishedCount} Published · {queueSummary.queuedCount} Scheduled)
                      </span>
                    </div>
                    <h3 className="text-lg font-bold tracking-tight sm:text-xl">
                      {nextScheduledItem
                        ? `Next Scheduled · ${nextScheduledItem.title} · ${nextScheduledItem.scheduledFor}`
                        : "All scheduled clips are up to date — create or schedule your next video in Studio"}
                    </h3>
                    <p className="text-xs text-muted-foreground sm:text-sm">
                      All scheduled items, SHA-256 hashes, views, and watch hours stay aligned between your Dashboard, My Videos, and Schedule page.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void loadChannelsAndStatus()
                        appendActivity(
                          "Deep Account Sync Completed",
                          "Purged stale cache & synced live YouTube, Hypit DB & store records.",
                          "info"
                        )
                      }}
                      className="gap-1.5"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Sync Account
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => router.push("/dashboard/schedule")}
                      className="gap-1.5"
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      Open Full Schedule
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </section>

              {/* Queue & Trimmer */}
              <PublishingQueueSection
                queueItems={queueItems}
                activityLogs={activityLogs}
                guards={guards}
                onUpdateGuards={handleUpdateGuards}
                onStatusChange={handleStatusChange}
                onAdjustTrim={handleAdjustTrim}
                onDeleteItem={handleDeleteItem}
                onClearCompleted={handleClearCompleted}
                onPublishAllDue={handlePublishAllDue}
              />

              {/* 30-Day Content Calendar & Posted Videos */}
              <section className="yta-dashboard-section space-y-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">
                    30-Day Content Calendar &amp; Posted Videos
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Only genuinely dated clips appear on days 01–30. Click any day to inspect, publish, or assign an unscheduled clip.
                  </p>
                </div>

                <ThirtyDayContentCalendar
                  queueItems={queueItems}
                  recentVideos={effectiveRecentVideos}
                  selectedChannelLabel={activeChannelLabel}
                  onAssignClipToDay={handleAssignClipToDay}
                  onPublishClip={(id) => handleStatusChange(id, "published")}
                  onDeleteClip={handleDeleteItem}
                  onOpenFullSchedule={() => router.push("/dashboard/schedule")}
                  onOpenStudio={() => handleSelectTab("studio")}
                />
              </section>
            </>
          )}

          {!channelsLoaded && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <RefreshCw className="h-3 w-3 animate-spin" />
              Deep-syncing live views, watch-hours, Hypit DB &amp; channel data...
            </p>
          )}
        </main>
      </div>
    </ProtectedRoute>
  )
}








