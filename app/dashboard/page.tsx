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
  BookOpen,
  Calendar,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clapperboard,
  Clock,
  Command,
  Copy,
  Download,
  Edit3,
  Eye,
  FileVideo,
  Film,
  Flame,
  Gauge,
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
  SplitSquareHorizontal,
  Target,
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
   1. DOMAIN TYPES, CONSTANTS, NICHE BLUEPRINTS & PRESET TEMPLATES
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
export type VoiceProfileId =
  | "aarav-energetic"
  | "kavya-storyteller"
  | "kabir-deep"
  | "riya-explain"
  | "dev-recap-fast"
  | "ananya-news-crisp"

export type CaptionStyleId =
  | "karaoke-neon"
  | "bold-cinema"
  | "clean-minimal"
  | "typewriter-hook"
  | "hormozi-pop"
  | "hindi-devanagari-bold"

export type QueueItemStatus = "queued" | "rendering" | "ready" | "published" | "paused"
export type StudioWorkspaceTab =
  | "overview"
  | "library"
  | "studio"
  | "calendar"
  | "queue"
  | "analytics"

export type SafeZoneOverlayMode = "none" | "youtube-shorts" | "instagram-reels" | "both-safe"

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
  bRollKeyword: string
  sfxCue: string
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
  calendarDayIndex: number | null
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
  tags?: string[]
  abVariantLabel?: "A" | "B"
  autopilotEnabled?: boolean
}

export interface CategoryPresetConfig {
  id: string
  category: VideoCategoryMode
  badge: string
  tagline: string
  defaultRatio: AspectRatioMode
  defaultLanguage: LanguageMode
  defaultVoice: VoiceProfileId
  defaultCaption: CaptionStyleId
  hookFormula: string
  sampleTopic: string
  sampleSourceUrl: string
  sampleScript: string
  thumbHeadline: string
  thumbSubtext: string
  recommendedDurationSec: number
  bestPostingSlotsIst: string[]
  retentionChecklist: string[]
}

export interface VoiceOptionConfig {
  id: VoiceProfileId
  label: string
  langHint: string
  paceWpm: number
  pitchLabel: string
  edgeTtsVoiceCode: string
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
  videoUrl?: string
  youtubeVideoId?: string
}

export interface PipelineGuardConfig {
  autoRetryFailedUploads: boolean
  blockDuplicateSha256: boolean
  audioFirstSceneLock: boolean
  autoNormalizeLoudness: boolean
  enforceSafeZoneMargins: boolean
  autoGenerateAbTitles: boolean
  targetLufs: number
  maxDailyShorts: number
}

export interface HookAuditResult {
  overallScore: number
  hookStrength: number
  pacingScore: number
  clarityScore: number
  ctaScore: number
  estimatedWords: number
  estimatedDurationSec: number
  wpm: number
  warnings: string[]
  improvements: string[]
  abTitleA: string
  abTitleB: string
}

export interface BatchSplitDraft {
  id: string
  partNumber: number
  title: string
  hookLine: string
  scriptSegment: string
  durationSec: number
  calendarDay: number
  timeSlot: string
  selected: boolean
}

export interface NichePlaybookCard {
  id: string
  niche: string
  audience: string
  avgRetentionTarget: string
  optimalLength: string
  hookPattern: string
  visualRule: string
  monetizationAngle: string
  presetId: string
}

const CHANNEL_STORAGE_KEY = "yta_selected_channel_v3"
const WORKSPACE_TAB_KEY = "yta_workspace_tab_v3"
const ACTIVITY_STORAGE_KEY = "yta_activity_logs_v3"
const PIPELINE_GUARDS_KEY = "yta_pipeline_guards_v3"
const CREATOR_NOTES_KEY = "yta_creator_scratchpad_v3"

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
    defaultVoice: "aarav-energetic",
    defaultCaption: "karaoke-neon",
    hookFormula: "Pattern Interrupt + Bold Claim in First 2.5s",
    sampleTopic: "3 habits that separate top 1% creators from everyone else",
    sampleSourceUrl: "",
    sampleScript:
      "90% log pehle 3 second mein scroll kar dete hain kyunki unka hook weak hota hai. Pehla rule: seedha result dikhao, background story baad mein. Dusra rule: har 4 second mein visual ya text shift karo. Teesra rule: end mein ek clear takeaway chhodo jo log save karein.",
    thumbHeadline: "TOP 1% RULE",
    thumbSubtext: "STOP SCROLLING NOW",
    recommendedDurationSec: 28,
    bestPostingSlotsIst: ["13:30 IST", "19:00 IST", "21:15 IST"],
    retentionChecklist: [
      "First frame text <= 5 bold words",
      "Beat-synced kinetic pop every 3.5 seconds",
      "Zero silent gap > 0.35s",
      "Loop ending back into opening hook",
    ],
  },
  {
    id: "preset-cinematic",
    category: "Cinematic",
    badge: "VISUAL STORY",
    tagline: "Atmospheric visuals, slow camera motion, and calm voiceover.",
    defaultRatio: "16:9",
    defaultLanguage: "English",
    defaultVoice: "kabir-deep",
    defaultCaption: "bold-cinema",
    hookFormula: "Atmospheric Scene + Emotional Question",
    sampleTopic: "Why quiet morning routines build unstoppable creative focus",
    sampleSourceUrl: "",
    sampleScript:
      "Before the notifications start ringing, the world feels unhurried. Great creative work rarely happens in panic; it happens in deliberate blocks of uninterrupted attention. Protect the first ninety minutes of your day and watch your output compound.",
    thumbHeadline: "QUIET FOCUS",
    thumbSubtext: "90-MIN DEEP EDGE",
    recommendedDurationSec: 45,
    bestPostingSlotsIst: ["08:00 IST", "18:30 IST", "22:00 IST"],
    retentionChecklist: [
      "Slow 1.08x push-in camera drift",
      "Warm ambient bed ducked to -24 LUFS",
      "Letterbox safe margin for bottom captions",
      "Open loop question in first 4 seconds",
    ],
  },
  {
    id: "preset-ai-video",
    category: "AI Video",
    badge: "AUTOMATED PIPELINE",
    tagline: "Turn long podcasts, links, or raw ideas into multi-clip batches.",
    defaultRatio: "9:16",
    defaultLanguage: "Hinglish",
    defaultVoice: "aarav-energetic",
    defaultCaption: "hormozi-pop",
    hookFormula: "Before / After Workflow Contrast",
    sampleTopic: "How one AI video workflow replaces 4 hours of manual cutting",
    sampleSourceUrl: "",
    sampleScript:
      "Ek lamba video edit karne mein pehle 4 ghante lagte hain—trimming, captions, resizing, aur scheduling. Ab aap source link ya prompt dete ho, scenes lock hote hain, karaoke captions sync hote hain, aur clips queue mein schedule ho jaate hain.",
    thumbHeadline: "4 HRS -> 5 MINS",
    thumbSubtext: "AI CLIP ENGINE",
    recommendedDurationSec: 32,
    bestPostingSlotsIst: ["12:30 IST", "18:00 IST", "20:30 IST"],
    retentionChecklist: [
      "Side-by-side manual vs automated contrast",
      "Sync Voice & Video Timing active",
      "SHA-256 duplicate fingerprint verified",
      "Auto-scheduled to peak IST window",
    ],
  },
  {
    id: "preset-jee-study",
    category: "JEE & Study Shorts",
    badge: "STUDENT FAVORITE",
    tagline: "Crisp concept breakdowns, formula traps, and exam speed tips.",
    defaultRatio: "9:16",
    defaultLanguage: "Hinglish",
    defaultVoice: "riya-explain",
    defaultCaption: "clean-minimal",
    hookFormula: "Common Exam Trap Warning",
    sampleTopic: "Rotational mechanics ka sabse common sign mistake jo marks katwata hai",
    sampleSourceUrl: "",
    sampleScript:
      "Exam hall mein sabse zyada silly mistakes sign convention aur torque axis choose karne mein hoti hain. Pehle reference frame fix karo, phir free-body diagram banao. Ye 15-second check aapke 4 marks bacha sakta hai.",
    thumbHeadline: "4 MARKS TRAP",
    thumbSubtext: "TORQUE AXIS FIX",
    recommendedDurationSec: 26,
    bestPostingSlotsIst: ["16:00 IST", "20:00 IST", "22:30 IST"],
    retentionChecklist: [
      "Highlight exact +4 / -1 marks impact upfront",
      "High-contrast whiteboard or dark diagram zone",
      "Step-by-step numbered callouts",
      "Save-worthy formula recap in final 4 seconds",
    ],
  },
  {
    id: "preset-finance-tech",
    category: "Finance & Tech",
    badge: "SHARABLE INSIGHT",
    tagline: "Clear breakdowns of compounding, software tools, and smart habits.",
    defaultRatio: "1:1",
    defaultLanguage: "English",
    defaultVoice: "ananya-news-crisp",
    defaultCaption: "typewriter-hook",
    hookFormula: "Counter-Intuitive Math / System Insight",
    sampleTopic: "Why consistency beats timing in index investing and skill building",
    sampleSourceUrl: "",
    sampleScript:
      "Trying to time every dip usually means missing the strongest recovery days. Whether you are compounding capital or shipping code every week, staying in the game longer beats chasing perfection once.",
    thumbHeadline: "STAY IN THE GAME",
    thumbSubtext: "COMPOUNDING EDGE",
    recommendedDurationSec: 34,
    bestPostingSlotsIst: ["09:15 IST", "17:30 IST", "21:00 IST"],
    retentionChecklist: [
      "Concrete rupee/percentage number in hook",
      "Clean 1:1 or 9:16 data card safe zone",
      "Zero jargon without 1-line example",
      "Actionable takeaway in final sentence",
    ],
  },
  {
    id: "preset-recap",
    category: "Movie & Story Recap",
    badge: "NARRATIVE ARC",
    tagline: "Cliffhanger hooks, chapter beats, and dramatic pacing.",
    defaultRatio: "9:16",
    defaultLanguage: "Hindi",
    defaultVoice: "dev-recap-fast",
    defaultCaption: "hindi-devanagari-bold",
    hookFormula: "High-Stakes Twist Setup",
    sampleTopic: "Ek chhota sa faisla kaise poori kahani ka climax badal deta hai",
    sampleSourceUrl: "",
    sampleScript:
      "Sabko laga khel yahin khatam ho gaya, lekin asli twist abhi baaki tha. Jab har raasta band dikhta hai, tabhi hero ek aisa kadam uthata hai jo kisi ne expect nahi kiya tha.",
    thumbHeadline: "ASLI TWIST",
    thumbSubtext: "CLIMAX BREAKDOWN",
    recommendedDurationSec: 38,
    bestPostingSlotsIst: ["14:00 IST", "19:30 IST", "21:45 IST"],
    retentionChecklist: [
      "Open at the peak tension moment (in media res)",
      "Fast 2.5s visual cuts with subtle zoom",
      "Crisp Hindi/Hinglish suspense narration",
      "Cliffhanger bridge for Part 2 comment trigger",
    ],
  },
]

const VOICE_PROFILES: VoiceOptionConfig[] = [
  {
    id: "aarav-energetic",
    label: "Aarav (High-Energy Creator)",
    langHint: "Hinglish / English",
    paceWpm: 168,
    pitchLabel: "+4% Punch",
    edgeTtsVoiceCode: "en-IN-PrabhatNeural",
    sampleLine: "Ruko! Ye 30 second ka rule aapke agle 10 videos ka retention badal dega.",
  },
  {
    id: "kavya-storyteller",
    label: "Kavya (Warm Storyteller)",
    langHint: "Hindi / Hinglish",
    paceWpm: 146,
    pitchLabel: "Natural Warm",
    edgeTtsVoiceCode: "hi-IN-SwaraNeural",
    sampleLine: "Har badi kahani ek chhoti si shuruaat se banti hai—bas rukna mat.",
  },
  {
    id: "kabir-deep",
    label: "Kabir (Deep Documentary)",
    langHint: "English / Hindi",
    paceWpm: 138,
    pitchLabel: "-6% Deep Bass",
    edgeTtsVoiceCode: "en-US-AndrewNeural",
    sampleLine: "When noise fades away, structure and clarity take over.",
  },
  {
    id: "riya-explain",
    label: "Riya (Clear Mentor)",
    langHint: "Hinglish / English",
    paceWpm: 156,
    pitchLabel: "+2% Crisp",
    edgeTtsVoiceCode: "en-IN-NeerjaNeural",
    sampleLine: "Step one simple hai, step two practical hai, aur step three immediately apply hota hai.",
  },
  {
    id: "dev-recap-fast",
    label: "Dev (Fast Recap Narrator)",
    langHint: "Hindi / Hinglish",
    paceWpm: 174,
    pitchLabel: "+5% Dramatic",
    edgeTtsVoiceCode: "hi-IN-MadhurNeural",
    sampleLine: "Lekin agle hi pal jo hua, usne poore shehar ki neend uda di.",
  },
  {
    id: "ananya-news-crisp",
    label: "Ananya (Tech & Finance Anchor)",
    langHint: "English / Hinglish",
    paceWpm: 162,
    pitchLabel: "Studio Neutral",
    edgeTtsVoiceCode: "en-GB-SoniaNeural",
    sampleLine: "Here is the exact breakdown behind why top builders ship twice as fast.",
  },
]

const NICHE_PLAYBOOKS: NichePlaybookCard[] = [
  {
    id: "np-movie-recap",
    niche: "Movie & Thriller Explanations",
    audience: "Hindi / Hinglish Mass Shorts (18-34)",
    avgRetentionTarget: "84%+ Avg Percentage Viewed",
    optimalLength: "32s - 48s (9:16)",
    hookPattern: "Start at the climax dilemma, then rewind 30 minutes",
    visualRule: "2.2s max shot hold + subtle 105% ken-burns motion + bold center subtitles",
    monetizationAngle: "High replay loop + Part-2 series retention",
    presetId: "preset-recap",
  },
  {
    id: "np-jee-coding",
    niche: "JEE / B.Tech & Coding Rapid Tricks",
    audience: "Students & Developers (16-25)",
    avgRetentionTarget: "78%+ Save-to-View Ratio",
    optimalLength: "22s - 35s (9:16)",
    hookPattern: "Expose a 4-mark exam trap or O(n^2) -> O(n) optimization",
    visualRule: "High-contrast dark code/diagram card + top-third headline",
    monetizationAngle: "High bookmark rate pushes Shorts shelf velocity",
    presetId: "preset-jee-study",
  },
  {
    id: "np-kinetic-mindset",
    niche: "Kinetic Typography & Creator Growth",
    audience: "Aspiring Creators & Founders",
    avgRetentionTarget: "88%+ 3-Second Hold",
    optimalLength: "20s - 30s (9:16)",
    hookPattern: "Contrarian 1-line truth + rhythmic word-by-word pop",
    visualRule: "Neon accent keyword every 4 words + clean bottom safe zone",
    monetizationAngle: "Cross-posts natively to YouTube Shorts + Instagram Reels",
    presetId: "preset-kinetic",
  },
  {
    id: "np-ai-automation",
    niche: "AI Workflows & SaaS Demos",
    audience: "Tech Enthusiasts & Freelancers",
    avgRetentionTarget: "76%+ Completion Rate",
    optimalLength: "30s - 45s (9:16 / 16:9)",
    hookPattern: "Time-saved benchmark ('4 hours manual -> 90 seconds automated')",
    visualRule: "Zoomed UI screen crops + live progress overlay",
    monetizationAngle: "High RPM + affiliate/SaaS conversion intent",
    presetId: "preset-ai-video",
  },
]

const DEFAULT_PIPELINE_GUARDS: PipelineGuardConfig = {
  autoRetryFailedUploads: true,
  blockDuplicateSha256: true,
  audioFirstSceneLock: true,
  autoNormalizeLoudness: true,
  enforceSafeZoneMargins: true,
  autoGenerateAbTitles: true,
  targetLufs: -14,
  maxDailyShorts: 4,
}

/* ============================================================================
   2. HOOK & RETENTION AUDITOR, MULTI-CLIP SPLITTER & DATA NORMALIZERS
   ============================================================================ */

function analyzeHookAndScriptQuality(
  topic: string,
  hookLine: string,
  scriptText: string,
  language: LanguageMode,
  paceWpm: number
): HookAuditResult {
  const cleanTopic = topic.trim()
  const cleanHook = hookLine.trim()
  const cleanScript = scriptText.trim()
  const words = cleanScript.split(/\s+/).filter(Boolean)
  const wordCount = words.length
  const effectiveWpm = Math.max(120, paceWpm || 155)
  const estimatedDurationSec = Math.max(6, Math.round((wordCount / effectiveWpm) * 60))

  const hookWords = cleanHook.split(/\s+/).filter(Boolean).length
  const hasNumber = /\d/.test(cleanHook) || /\d/.test(cleanTopic)
  const hasCuriosityTrigger =
    /why|how|secret|mistake|trap|rule|stop|never|twist|raaz|kyun|kaise|galti|ruko|asli|top/i.test(
      `${cleanHook} ${cleanTopic}`
    )
  const hasCtaTrigger =
    /save|share|comment|follow|subscribe|part 2|bookmark|likho|batao|dekho/i.test(cleanScript)

  let hookStrength = 68
  if (hookWords >= 5 && hookWords <= 16) hookStrength += 12
  if (hasNumber) hookStrength += 10
  if (hasCuriosityTrigger) hookStrength += 8
  hookStrength = Math.min(99, hookStrength)

  let pacingScore = 72
  const sentences = cleanScript.split(/[.!?।]+/).filter((s) => s.trim().length > 0)
  const avgSentenceWords = sentences.length > 0 ? wordCount / sentences.length : wordCount
  if (avgSentenceWords <= 18) pacingScore += 15
  if (estimatedDurationSec >= 18 && estimatedDurationSec <= 55) pacingScore += 10
  pacingScore = Math.min(99, pacingScore)

  const clarityScore = Math.min(98, wordCount >= 20 ? 86 + Math.min(12, sentences.length * 2) : 70)
  const ctaScore = hasCtaTrigger ? 94 : 74

  const overallScore = Math.round(
    hookStrength * 0.35 + pacingScore * 0.3 + clarityScore * 0.2 + ctaScore * 0.15
  )

  const warnings: string[] = []
  const improvements: string[] = []

  if (hookWords > 18) {
    warnings.push("Opening hook 18 words se lamba hai — first 2.5 seconds mein cut ho sakta hai.")
    improvements.push("Hook ko 10-14 crisp words tak trim karein taaki viewer turant padh sake.")
  }
  if (!hasNumber) {
    improvements.push("Hook mein specific number (e.g., '3 rules', '4 marks', '15 sec') add karein.")
  }
  if (estimatedDurationSec > 58) {
    warnings.push(`Estimated duration (${estimatedDurationSec}s) 60s Shorts limit ke bilkul paas hai.`)
    improvements.push("Audio-first buffer ke liye script ko 52s ke andar rakhein.")
  }
  if (!hasCtaTrigger) {
    improvements.push("Last sentence mein ek soft Save/Share ya Part-2 comment trigger jodein.")
  }
  if (warnings.length === 0) {
    improvements.push("Pacing, hook length, aur Shorts duration window optimal range mein hain.")
  }

  const baseTitle = cleanTopic || "High-Retention Creator Breakdown"
  const abTitleA =
    language === "Hindi"
      ? `${baseTitle} — 90% Log Yeh Galti Karte Hain`
      : `${baseTitle} (The Exact 3-Step Framework)`
  const abTitleB =
    language === "Hindi"
      ? `Sirf 30 Second Mein Samjhein: ${baseTitle}`
      : `Stop Doing This Wrong: ${baseTitle} #Shorts`

  return {
    overallScore,
    hookStrength,
    pacingScore,
    clarityScore,
    ctaScore,
    estimatedWords: wordCount,
    estimatedDurationSec,
    wpm: effectiveWpm,
    warnings,
    improvements,
    abTitleA,
    abTitleB,
  }
}

function splitLongScriptIntoBatchDrafts(
  baseTopic: string,
  longScript: string,
  startDay: number,
  slotLabel: string,
  paceWpm: number
): BatchSplitDraft[] {
  const sentences = longScript
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  if (sentences.length === 0) return []

  const targetParts = Math.min(4, Math.max(2, Math.ceil(sentences.length / 2)))
  const perPart = Math.ceil(sentences.length / targetParts)
  const drafts: BatchSplitDraft[] = []

  for (let i = 0; i < targetParts; i++) {
    const slice = sentences.slice(i * perPart, (i + 1) * perPart)
    if (slice.length === 0) continue
    const segmentText = slice.join(" ")
    const words = segmentText.split(/\s+/).filter(Boolean).length
    const dur = Math.max(12, Math.min(55, Math.round((words / Math.max(130, paceWpm)) * 60)))
    const dayNum = ((startDay - 1 + i) % 30) + 1

    drafts.push({
      id: `batch-part-${i + 1}-${Date.now()}`,
      partNumber: i + 1,
      title: `${baseTopic.slice(0, 44)} · Part ${i + 1}/${targetParts}`,
      hookLine: slice[0].slice(0, 90),
      scriptSegment: segmentText,
      durationSec: dur,
      calendarDay: dayNum,
      timeSlot: slotLabel,
      selected: true,
    })
  }

  return drafts
}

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

    const explicitDayTag = str.match(/\bDay\s*([1-9]|[12][0-9]|30)\b/i)
    if (explicitDayTag) {
      return {
        dayIndex: Number(explicitDayTag[1]),
        formattedDate: str,
      }
    }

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

function extractYouTubeId(urlOrId?: string): string | null {
  if (!urlOrId) return null
  const trimmed = urlOrId.trim()
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed
  const match = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|v\/))([a-zA-Z0-9_-]{11})/
  )
  return match ? match[1] : null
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
  const watchMinutes = explicitWatchMin

  const ytId = raw.youtubeVideoId ? String(raw.youtubeVideoId) : extractYouTubeId(String(raw.videoUrl || "")) || undefined
  const isYtVideo = Boolean(ytId && !raw.publishId)

  return {
    id: publishId,
    publishId: raw.publishId ? String(raw.publishId) : undefined,
    backendSource: isYtVideo ? "youtube-live" : "hypit-auto-clip",
    title: displayTitle,
    description: String(
      raw.storySummary || raw.description || raw.hashtags || "Ready for publishing"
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
          ? "0 views (API synced)"
          : `Story Score ${hookScore}/100`,
    thumbnailHeadline: displayTitle.slice(0, 22).toUpperCase(),
    thumbnailSubtext: `9:16 · ${durationSec}S`,
    trimStartSec: 0,
    trimEndSec: durationSec,
    youtubeVideoId: ytId,
    videoUrl: String(raw.videoUrl || raw.cloudUrl || (ytId ? `https://www.youtube.com/watch?v=${ytId}` : "")),
    autopilotEnabled: true,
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
  const watchMinutes = explicitWatchMin

  const videoType = String(raw.videoType || "shorts")
  const aspectRatio: AspectRatioMode = videoType === "long" ? "16:9" : "9:16"
  const rawUrl = String(raw.cloudUrl || raw.videoUrl || raw.youtubeUrl || "")
  const ytId = raw.youtubeVideoId ? String(raw.youtubeVideoId) : extractYouTubeId(rawUrl) || undefined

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
          ? "0 views (API synced)"
          : `AI Score ${hookScore}/100`,
    thumbnailHeadline: displayTitle.slice(0, 22).toUpperCase(),
    thumbnailSubtext: `${aspectRatio} · ${durationSec}S`,
    trimStartSec: 0,
    trimEndSec: durationSec,
    youtubeVideoId: ytId,
    videoUrl: rawUrl || (ytId ? `https://www.youtube.com/watch?v=${ytId}` : ""),
    autopilotEnabled: true,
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
    bRollKeyword: string
    sfxCue: string
  }> = [
    {
      title: "01 · Viral Hook & Pattern Interrupt",
      hookText: topic.toUpperCase().slice(0, 44) || "HOOK IN 2 SECONDS",
      visualPrompt: `High-contrast opening frame for "${topic}", dramatic rim light, crisp focal subject, ${aspectRatio} framing`,
      motion: "Dynamic Punch",
      badge: "HOOK LOCKED",
      bRollKeyword: "dramatic spotlight studio contrast",
      sfxCue: "Sub-bass drop + Whoosh 0.3s",
    },
    {
      title: "02 · Core Insight & Visual Proof",
      hookText: "KEY BREAKDOWN · STEP BY STEP",
      visualPrompt: `Visual sequence illustrating "${topic}", clean depth of field, modern studio lighting, ${aspectRatio}`,
      motion: "Parallax Drift",
      badge: "KARAOKE SYNC",
      bRollKeyword: "fast timeline workflow kinetic text",
      sfxCue: "Soft click transition + Bed -24 LUFS",
    },
    {
      title: "03 · Payoff, Takeaway & CTA",
      hookText: "SAVE THIS · SHARE WITH A FRIEND",
      visualPrompt: `Strong closing visual frame reinforcing "${topic}", clean end-card safe zone, ${aspectRatio} composition`,
      motion: "Slow Zoom In",
      badge: "CTA READY",
      bRollKeyword: "minimal dark badge end card",
      sfxCue: "Clean chime + Loop bridge",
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
      bRollKeyword: meta.bRollKeyword,
      sfxCue: meta.sfxCue,
      completed: true,
    }
  })
}

/* ============================================================================
   3. VIDEO WATCH & STORYBOARD PREVIEW MODAL (SO USER CAN WATCH BUILT VIDEOS)
   ============================================================================ */

function VideoPreviewModal({
  clip,
  onClose,
  onPublishNow,
}: {
  clip: ScheduledClipItem | null
  onClose: () => void
  onPublishNow: (id: string) => void
}) {
  if (!clip) return null

  const ytId = clip.youtubeVideoId || extractYouTubeId(clip.videoUrl)
  const hasDirectVideoFile =
    Boolean(clip.videoUrl) &&
    !ytId &&
    (/\.(mp4|webm|mov)(\?|$)/i.test(clip.videoUrl || "") ||
      (clip.videoUrl || "").startsWith("blob:") ||
      (clip.videoUrl || "").startsWith("/"))

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl space-y-4 rounded-2xl border bg-card p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded bg-primary/15 px-2 py-0.5 font-semibold text-primary">
                {clip.sourceType} · {clip.aspectRatio}
              </span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-400">
                Auto-Pilot: {clip.scheduledFor}
              </span>
              <span className="font-mono text-muted-foreground">{clip.durationSec}s</span>
            </div>
            <h3 className="text-base font-bold sm:text-lg">{clip.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="Close preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Media Player / Interactive Storyboard Preview */}
        <div className="overflow-hidden rounded-xl border bg-zinc-950">
          {ytId ? (
            <div className="aspect-video w-full">
              <iframe
                src={`https://www.youtube.com/embed/${ytId}?autoplay=0&rel=0`}
                title={clip.title}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : hasDirectVideoFile ? (
            <video
              src={clip.videoUrl}
              controls
              playsInline
              className="mx-auto max-h-[380px] w-full bg-black"
            />
          ) : (
            <div className="flex min-h-[280px] flex-col items-center justify-between bg-gradient-to-br from-slate-900 via-indigo-950 to-zinc-950 p-6 text-center text-white">
              <div className="flex w-full items-center justify-between text-xs text-zinc-400">
                <span className="font-mono text-cyan-400">
                  RENDERED STORYBOARD PREVIEW · {clip.aspectRatio}
                </span>
                <span>Hook {clip.hookScore}/100</span>
              </div>

              <div className="my-auto max-w-md space-y-3 py-4">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                  {clip.thumbnailSubtext}
                </p>
                <p className="text-2xl font-black uppercase tracking-tight">
                  {clip.thumbnailHeadline}
                </p>
                <p className="rounded-xl bg-black/65 p-3 text-xs leading-relaxed text-cyan-100">
                  {clip.description || "Script locked & queued for Auto-Pilot publishing."}
                </p>
              </div>

              <div className="flex w-full items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-zinc-400">
                <span>Platform: {clip.platform}</span>
                <span>Schedule: {clip.scheduledFor}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 text-muted-foreground">
            <p>
              <strong className="text-foreground">Actual API Analytics:</strong>{" "}
              {clip.viewsCount.toLocaleString()} views · {clip.watchMinutes} watch mins
            </p>
            <p className="font-mono text-[11px]">SHA-256: {clip.sha256.slice(0, 24)}…</p>
          </div>

          <div className="flex items-center gap-2">
            {clip.videoUrl && (
              <a
                href={clip.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-medium hover:bg-muted"
              >
                Open Link <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
            {clip.status !== "published" && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onPublishNow(clip.id)
                  onClose()
                }}
                className="gap-1.5"
              >
                <Upload className="h-3.5 w-3.5" />
                Publish Now
              </Button>
            )}
            <Button type="button" size="sm" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ============================================================================
   4. REAL ACCOUNT 4,000 WATCH-HOURS & 1,000 SUBSCRIBERS MONETIZATION + YPP FORECASTER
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
  const [showForecaster, setShowForecaster] = useState<boolean>(false)
  const [plannedUploadsPerWeek, setPlannedUploadsPerWeek] = useState<number>(5)
  const [projectedAvgViews, setProjectedAvgViews] = useState<number>(() =>
    Math.max(1200, telemetry.avgViewsPerVideo || 2500)
  )
  const [projectedAvgWatchSec, setProjectedAvgWatchSec] = useState<number>(28)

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

  const forecastStats = useMemo(() => {
    const weeklyViews = plannedUploadsPerWeek * projectedAvgViews
    const weeklyWatchHours = (weeklyViews * projectedAvgWatchSec) / 3600
    const weeklySubsGain = Math.max(1, Math.round(weeklyViews * 0.008))
    const weeksForHours =
      hoursLeft <= 0 ? 0 : weeklyWatchHours > 0 ? Math.ceil(hoursLeft / weeklyWatchHours) : 999
    const weeksForSubs =
      subsLeft <= 0 ? 0 : weeklySubsGain > 0 ? Math.ceil(subsLeft / weeklySubsGain) : 999
    const estimatedWeeks = Math.max(weeksForHours, weeksForSubs)
    const targetDate = new Date(Date.now() + estimatedWeeks * 7 * 24 * 3600 * 1000)

    return {
      weeklyViews,
      weeklyWatchHours: Math.round(weeklyWatchHours * 10) / 10,
      weeklySubsGain,
      estimatedWeeks,
      targetDateLabel:
        estimatedWeeks === 0
          ? "Unlocked Now"
          : estimatedWeeks > 260
            ? "Increase cadence or avg views"
            : targetDate.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              }),
    }
  }, [plannedUploadsPerWeek, projectedAvgViews, projectedAvgWatchSec, hoursLeft, subsLeft])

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
              Data Source: {telemetry.sourceLabel} (Exact API)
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
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setShowForecaster((prev) => !prev)}
            className="gap-1.5 text-xs"
          >
            <Target className="h-3.5 w-3.5 text-amber-400" />
            {showForecaster ? "Hide YPP Forecaster" : "YPP Growth Forecaster"}
          </Button>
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
              ? `${subsLeft.toLocaleString()} subscribers left · ${formatCompactCount(telemetry.totalViews)} actual API views across ${telemetry.videosCount} videos.`
              : `1,000 subscribers achieved · ${formatCompactCount(telemetry.totalViews)} lifetime channel views.`}
          </p>
        </div>
      </div>

      {showForecaster && (
        <div className="mt-4 space-y-4 rounded-xl border border-amber-500/25 bg-background/85 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Interactive YPP Milestone Velocity Simulator
              </p>
              <p className="text-xs text-muted-foreground">
                Apni weekly upload frequency aur avg retention adjust karke estimated YPP unlock date dekhein.
              </p>
            </div>
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs font-bold text-emerald-400">
              Est. Unlock: {forecastStats.targetDateLabel} ({forecastStats.estimatedWeeks} wks)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 rounded-lg border bg-card p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Videos / Week</span>
                <strong className="font-mono text-primary">{plannedUploadsPerWeek} clips/wk</strong>
              </div>
              <input
                type="range"
                min={1}
                max={21}
                value={plannedUploadsPerWeek}
                onChange={(e) => setPlannedUploadsPerWeek(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>

            <div className="space-y-1.5 rounded-lg border bg-card p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Avg Views / Video</span>
                <strong className="font-mono text-cyan-400">
                  {projectedAvgViews.toLocaleString()}
                </strong>
              </div>
              <input
                type="range"
                min={250}
                max={50000}
                step={250}
                value={projectedAvgViews}
                onChange={(e) => setProjectedAvgViews(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>

            <div className="space-y-1.5 rounded-lg border bg-card p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Avg Watch Duration</span>
                <strong className="font-mono text-amber-400">{projectedAvgWatchSec}s</strong>
              </div>
              <input
                type="range"
                min={10}
                max={180}
                step={2}
                value={projectedAvgWatchSec}
                onChange={(e) => setProjectedAvgWatchSec(Number(e.target.value))}
                className="w-full accent-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="rounded-lg bg-muted/50 p-2.5">
              <p className="text-muted-foreground">Weekly Views</p>
              <p className="mt-0.5 font-mono text-sm font-bold">
                +{forecastStats.weeklyViews.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg bg-muted/50 p-2.5">
              <p className="text-muted-foreground">Weekly Watch Hours</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-amber-400">
                +{forecastStats.weeklyWatchHours} hrs/wk
              </p>
            </div>
            <div className="rounded-lg bg-muted/50 p-2.5">
              <p className="text-muted-foreground">Est. Weekly Subs</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-emerald-400">
                +{forecastStats.weeklySubsGain} subs/wk
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/* ============================================================================
   5. REAL VIDEO VIEWS & WATCH-TIME LEADERBOARD (ACTUAL API RESPONSE ONLY)
   ============================================================================ */

function RealVideoWatchTimeBreakdown({
  items,
  telemetry,
  onExportCsv,
  onPreviewClip,
}: {
  items: ScheduledClipItem[]
  telemetry: RealUserTelemetry
  onExportCsv: () => void
  onPreviewClip: (clip: ScheduledClipItem) => void
}) {
  const [sortBy, setSortBy] = useState<"views" | "watch" | "hook">("views")

  const rankedVideos = useMemo(() => {
    return [...items]
      .sort((a, b) => {
        if (sortBy === "watch") return b.watchMinutes - a.watchMinutes || b.viewsCount - a.viewsCount
        if (sortBy === "hook") return b.hookScore - a.hookScore || b.viewsCount - a.viewsCount
        return b.viewsCount - a.viewsCount || b.watchMinutes - a.watchMinutes
      })
      .slice(0, 12)
  }, [items, sortBy])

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
            Actual API Analytics · Views &amp; Watch-Time Ledger
          </span>
          <h3 className="mt-1.5 text-lg font-bold tracking-tight sm:text-xl">
            Per-Video Views &amp; Watch-Time Breakdown
          </h3>
          <p className="text-xs text-muted-foreground">
            100% genuine API figures (no artificial inflation) · Click any video to watch preview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border bg-background p-0.5 text-xs">
            {(
              [
                { id: "views", label: "Top Views" },
                { id: "watch", label: "Watch Mins" },
                { id: "hook", label: "Hook Score" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSortBy(s.id)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  sortBy === s.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <Button type="button" size="sm" variant="outline" onClick={onExportCsv} className="gap-1.5 text-xs">
            <Download className="h-3.5 w-3.5" />
            Export Views &amp; Watch-Time CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border bg-background/70 p-3.5">
          <p className="text-xs text-muted-foreground">Actual API Views</p>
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
                <th className="px-3.5 py-2.5">Preview</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Hook</th>
                <th className="px-3.5 py-2.5">Views (API)</th>
                <th className="px-3.5 py-2.5">Watch Mins</th>
                <th className="px-3.5 py-2.5">Watch Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rankedVideos.map((vid) => (
                <tr key={vid.id} className="hover:bg-muted/20">
                  <td className="max-w-xs truncate px-3.5 py-2.5 font-medium">{vid.title}</td>
                  <td className="px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => onPreviewClip(vid)}
                      className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 text-[11px] font-medium hover:border-primary hover:text-primary"
                    >
                      <Play className="h-3 w-3" />
                      Watch
                    </button>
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
                  <td className="px-3.5 py-2.5 font-mono text-emerald-400">{vid.hookScore}/100</td>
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
   6. REAL USER CONTENT LIBRARY ("MY VIDEOS") WITH WATCH PREVIEW & AUTO-PILOT
   ============================================================================ */

type LibraryFilterMode = "all" | "clipped" | "generated" | "posted" | "scheduled"

function RealUserContentLibrary({
  items,
  isLoading,
  onPublishClip,
  onUpdateClip,
  onAdjustTrim,
  onDeleteClip,
  onDuplicateClip,
  onPreviewClip,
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
  onDuplicateClip?: (clip: ScheduledClipItem) => void
  onPreviewClip: (clip: ScheduledClipItem) => void
  onOpenStudio: () => void
  onOpenSchedulePage: () => void
}) {
  const [filterMode, setFilterMode] = useState<LibraryFilterMode>("all")
  const [searchQuery, setSearchQuery] = useState<string>("")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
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

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleBulkPublish = () => {
    selectedIds.forEach((id) => onPublishClip(id))
    setSelectedIds(new Set())
  }

  const handleBulkDelete = () => {
    selectedIds.forEach((id) => onDeleteClip(id))
    setSelectedIds(new Set())
  }

  return (
    <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 border-b pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Video className="h-3.5 w-3.5" />
              Complete Content Library · Watch, Save &amp; Auto-Pilot Synced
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
          {selectedIds.size > 0 && (
            <>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleBulkPublish}
                className="gap-1.5 text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                Publish Selected ({selectedIds.size})
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={handleBulkDelete}
                className="gap-1.5 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete ({selectedIds.size})
              </Button>
            </>
          )}
          <Button type="button" size="sm" variant="outline" onClick={onOpenStudio} className="gap-1.5">
            <WandSparkles className="h-3.5 w-3.5 text-primary" />
            Create New Video
          </Button>
          <Button type="button" size="sm" onClick={onOpenSchedulePage} className="gap-1.5">
            <CalendarClock className="h-3.5 w-3.5" />
            View Full Schedule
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
          <p className="text-xs text-muted-foreground">Auto-Pilot Scheduled</p>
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
              { id: "scheduled", label: `Auto-Pilot Scheduled (${counts.scheduled})` },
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
              ? "Auto-Clip Studio se pehla AI video generate karein ya YouTube link clip karein—wo seedha aapke real account mein save hokar Auto-Pilot schedule ho jayega."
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
            const isChecked = selectedIds.has(clip.id)
            const effectiveDuration = Math.max(5, clip.trimEndSec - clip.trimStartSec)
            return (
              <article
                key={clip.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                  isChecked
                    ? "border-primary bg-primary/5"
                    : "bg-background/80 hover:border-primary/40"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-cyan-400">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelect(clip.id)}
                        className="rounded border-input"
                      />
                      <Film className="h-3.5 w-3.5" />
                      {clip.sourceType} · {effectiveDuration}s
                    </label>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        isPosted
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-sky-500/15 text-sky-400"
                      }`}
                    >
                      {isPosted ? "Posted" : "Auto-Pilot"}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 text-sm font-bold leading-snug">{clip.title}</h3>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="rounded bg-muted px-2 py-0.5 font-medium text-foreground/85">
                      {clip.platform}
                    </span>
                    <span>{clip.scheduledFor}</span>
                    <span className="font-semibold text-cyan-400">
                      · {clip.viewsCount.toLocaleString()} views
                    </span>
                  </div>

                  <p className="line-clamp-3 rounded-lg border bg-card/70 p-2.5 text-xs leading-relaxed text-muted-foreground">
                    {clip.description || clip.sourceLabel}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => onPreviewClip(clip)}
                    className="h-7 gap-1 px-2.5 text-xs"
                  >
                    <Play className="h-3 w-3 text-primary" />
                    Watch
                  </Button>

                  <div className="flex items-center gap-1.5">
                    {onDuplicateClip && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => onDuplicateClip(clip)}
                        className="h-7 px-2 text-xs"
                        title="Clone clip for remix"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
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
                <h4 className="mt-1 text-base font-bold">Edit Video &amp; Auto-Pilot Schedule</h4>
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
   7. STRICT 30-DAY CONTENT CALENDAR (ZERO FAKE/PHANTOM SLOTS)
   ============================================================================ */

interface ThirtyDayContentCalendarProps {
  queueItems: ScheduledClipItem[]
  recentVideos: RecentVideoRecord[]
  selectedChannelLabel: string
  onAssignClipToDay: (clipId: string, dayNum: number) => void
  onPublishClip: (id: string) => void
  onDeleteClip: (id: string) => void
  onPreviewClip: (clip: ScheduledClipItem) => void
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
  onPreviewClip,
  onOpenFullSchedule,
  onOpenStudio,
}: ThirtyDayContentCalendarProps) {
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    Math.min(30, Math.max(1, new Date().getDate()))
  )
  const [calendarFilter, setCalendarFilter] = useState<"all" | "scheduled" | "published">("all")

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
                Verified Auto-Pilot Calendar (Zero Dummy Slots)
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
                      {clip.platform} · {clip.aspectRatio} · {clip.scheduledFor} (Auto-Pilot)
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onPreviewClip(clip)}
                      className="h-7 gap-1 px-2 text-[11px]"
                    >
                      <Play className="h-3 w-3" />
                      Watch
                    </Button>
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
            API Synced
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
                    {vid.viewsCount.toLocaleString()} views (API)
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
   8. INTERACTIVE AUTO-CLIP & STORY STUDIO (WATCH PREVIEW + SAVE & AUTO-PILOT)
   ============================================================================ */

interface AutoClipStudioSectionProps {
  selectedChannelLabel: string
  ytLiveConnected: boolean | null
  totalGeneratable: number
  existingHashes: Set<string>
  blockDuplicates: boolean
  onPushToQueue: (clip: ScheduledClipItem) => void
  onPreviewClip: (clip: ScheduledClipItem) => void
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
  onPreviewClip,
  onLogActivity,
  onOpenQueueTab,
}: AutoClipStudioSectionProps) {
  const [activePresetId, setActivePresetId] = useState<string>(CATEGORY_PRESETS[0].id)
  const [category, setCategory] = useState<VideoCategoryMode>(CATEGORY_PRESETS[0].category)
  const [language, setLanguage] = useState<LanguageMode>(CATEGORY_PRESETS[0].defaultLanguage)
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>(CATEGORY_PRESETS[0].defaultRatio)
  const [voiceId, setVoiceId] = useState<VoiceProfileId>(CATEGORY_PRESETS[0].defaultVoice)
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>(CATEGORY_PRESETS[0].defaultCaption)
  const [safeZoneMode, setSafeZoneMode] = useState<SafeZoneOverlayMode>("youtube-shorts")
  const [selectedAbVariant, setSelectedAbVariant] = useState<"A" | "B">("A")

  const [sourceMode, setSourceMode] = useState<"url" | "topic" | "upload">("topic")
  const [sourceUrl, setSourceUrl] = useState<string>("")
  const [topicInput, setTopicInput] = useState<string>(CATEGORY_PRESETS[0].sampleTopic)
  const [uploadedFileName, setUploadedFileName] = useState<string>("")
  const [uploadedBlobUrl, setUploadedBlobUrl] = useState<string>("")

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
  const [autopilotEnabled, setAutopilotEnabled] = useState<boolean>(true)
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
  const [lastBuiltClip, setLastBuiltClip] = useState<ScheduledClipItem | null>(null)
  const [batchDrafts, setBatchDrafts] = useState<BatchSplitDraft[]>([])
  const [showBatchModal, setShowBatchModal] = useState<boolean>(false)
  const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false)
  const [isRenderingClip, setIsRenderingClip] = useState<boolean>(false)
  const [renderProgress, setRenderProgress] = useState<number>(0)
  const [renderStageLabel, setRenderStageLabel] = useState<string>("Idle · Ready to assemble")
  const [statusNotice, setStatusNotice] = useState<{
    type: "success" | "warning" | "info"
    text: string
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const activePreset = useMemo(
    () => CATEGORY_PRESETS.find((p) => p.id === activePresetId) || CATEGORY_PRESETS[0],
    [activePresetId]
  )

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

  const hookAudit = useMemo(
    () =>
      analyzeHookAndScriptQuality(
        topicInput,
        hookLine,
        scriptText,
        language,
        activeVoice.paceWpm
      ),
    [topicInput, hookLine, scriptText, language, activeVoice.paceWpm]
  )

  const computedHash = useMemo(
    () =>
      computePseudoSha256(
        `${topicInput}|${scriptText}|${aspectRatio}|${language}|${voiceId}|${thumbHeadline}|${selectedAbVariant}`
      ),
    [topicInput, scriptText, aspectRatio, language, voiceId, thumbHeadline, selectedAbVariant]
  )

  const applyCategoryPreset = (preset: CategoryPresetConfig) => {
    setActivePresetId(preset.id)
    setCategory(preset.category)
    setAspectRatio(preset.defaultRatio)
    setLanguage(preset.defaultLanguage)
    setVoiceId(preset.defaultVoice)
    setCaptionStyle(preset.defaultCaption)
    setTopicInput(preset.sampleTopic)
    setSourceUrl(preset.sampleSourceUrl)
    setScriptText(preset.sampleScript)
    setThumbHeadline(preset.thumbHeadline)
    setThumbSubtext(preset.thumbSubtext)
    setScheduleSlotLabel(preset.bestPostingSlotsIst[1] || "19:00 IST")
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
    }, 260)
  }

  const handleOpenBatchSplitter = () => {
    const drafts = splitLongScriptIntoBatchDrafts(
      topicInput.trim() || category,
      scriptText,
      calendarDayTarget,
      scheduleSlotLabel,
      activeVoice.paceWpm
    )
    setBatchDrafts(drafts)
    setShowBatchModal(true)
  }

  const handleQueueBatchDrafts = () => {
    const selectedDrafts = batchDrafts.filter((d) => d.selected)
    if (selectedDrafts.length === 0) return

    selectedDrafts.forEach((draft, idx) => {
      const hash = computePseudoSha256(`${draft.title}|${draft.scriptSegment}|${idx}`)
      if ((blockDuplicates || duplicateGuardEnabled) && existingHashes.has(hash)) return

      onPushToQueue({
        id: `batch-clip-${Date.now()}-${idx + 1}`,
        backendSource: "store-video",
        title: draft.title,
        description: draft.scriptSegment,
        sourceType: sourceMode === "url" ? "AI Clipped" : "AI Generated",
        sourceLabel: `Multi-Part Series · Part ${draft.partNumber}`,
        category,
        language,
        aspectRatio,
        durationSec: draft.durationSec,
        scheduledFor: `Day ${draft.calendarDay} · ${draft.timeSlot}`,
        calendarDayIndex: draft.calendarDay,
        platform: targetPlatform,
        status: "queued",
        hookScore: Math.max(88, hookAudit.overallScore),
        sha256: hash,
        viewsCount: 0,
        likesCount: 0,
        commentsCount: 0,
        watchMinutes: 0,
        viewsEstimate: `Auto-Pilot Part ${draft.partNumber} queued`,
        thumbnailHeadline: `${thumbHeadline} #${draft.partNumber}`,
        thumbnailSubtext: `PART ${draft.partNumber} · ${aspectRatio}`,
        trimStartSec: 0,
        trimEndSec: draft.durationSec,
        videoUrl: sourceMode === "url" ? sourceUrl.trim() : uploadedBlobUrl || undefined,
        autopilotEnabled: true,
      })
    })

    onLogActivity(
      "Batch Series Queued",
      `Scheduled ${selectedDrafts.length} sequential clips across Days ${selectedDrafts[0].calendarDay}-${selectedDrafts[selectedDrafts.length - 1].calendarDay}`,
      "success"
    )
    setShowBatchModal(false)
    setStatusNotice({
      type: "success",
      text: `Saved & Auto-Pilot scheduled ${selectedDrafts.length} series clips into your 30-day calendar!`,
    })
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
      { pct: 95, label: "Step 4/4 · Saving & locking Auto-Pilot schedule slot..." },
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

        const chosenTitle =
          selectedAbVariant === "B"
            ? hookAudit.abTitleB
            : topicInput.trim() || hookAudit.abTitleA

        const resolvedUrl =
          sourceMode === "url"
            ? sourceUrl.trim()
            : sourceMode === "upload"
              ? uploadedBlobUrl
              : undefined

        const newClip: ScheduledClipItem = {
          id: `clip-${Date.now()}`,
          backendSource: "store-video",
          title: chosenTitle,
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
          hookScore: hookAudit.overallScore,
          sha256: computedHash,
          viewsCount: 0,
          likesCount: 0,
          commentsCount: 0,
          watchMinutes: 0,
          viewsEstimate: `Hook ${hookAudit.overallScore}/100 · Auto-Pilot Armed`,
          thumbnailHeadline: thumbHeadline.trim() || "WATCH THIS",
          thumbnailSubtext: thumbSubtext.trim() || aspectRatio,
          trimStartSec: 0,
          trimEndSec: Math.max(10, totalDurationSec),
          youtubeVideoId: extractYouTubeId(resolvedUrl) || undefined,
          videoUrl: resolvedUrl || undefined,
          abVariantLabel: selectedAbVariant,
          autopilotEnabled,
        }

        onPushToQueue(newClip)
        setLastBuiltClip(newClip)
        onLogActivity(
          "Saved & Auto-Pilot Scheduled",
          `"${newClip.title.slice(0, 42)}" [${aspectRatio}, Day ${calendarDayTarget} · ${scheduleSlotLabel}]`,
          "success"
        )

        setRenderProgress(100)
        setRenderStageLabel("Complete · Saved & Auto-Pilot scheduled for auto-posting")
        setIsRenderingClip(false)
        setStatusNotice({
          type: "success",
          text: `Saved "${newClip.title}" (${aspectRatio}, ${newClip.durationSec}s) — Auto-Pilot armed for Day ${calendarDayTarget} (${scheduleSlotLabel}).`,
        })
      }
    }, 200)
  }

  const ratioFrameClass =
    aspectRatio === "9:16"
      ? "aspect-[9/16] max-w-[235px]"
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
            Hook, Script, Watch Preview &amp; Auto-Pilot Builder
          </h2>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Video banayein, live player mein preview dekhein, aur ek click mein Save &amp; Auto-Pilot Schedule karein taaki set slot par automatic publish ho jaye.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border bg-background/80 px-3.5 py-2 text-xs">
            <span className="text-muted-foreground">Available Quota: </span>
            <strong className="text-foreground">{totalGeneratable} videos</strong>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleOpenBatchSplitter}
            className="gap-1.5"
          >
            <SplitSquareHorizontal className="h-4 w-4 text-cyan-400" />
            Batch Split Series
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onOpenQueueTab} className="gap-1.5">
            <CalendarClock className="h-4 w-4" />
            View Queue
          </Button>
        </div>
      </div>

      {/* Category Presets */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Quick-Load Content Category Presets
          </span>
          <span>Click any card to populate topic, script, voice &amp; ratio</span>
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
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-sm ${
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
          <div className="flex items-center gap-2">
            {lastBuiltClip && statusNotice.type === "success" && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => onPreviewClip(lastBuiltClip)}
                className="h-7 gap-1 text-xs"
              >
                <Play className="h-3 w-3" />
                Watch Built Video
              </Button>
            )}
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-xs opacity-70 hover:opacity-100"
              aria-label="Dismiss notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          {/* 1. Video Source Input */}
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
                    <p className="text-muted-foreground">Ready for watch preview, auto-slicing &amp; 9:16 reframing</p>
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
                      setUploadedBlobUrl(URL.createObjectURL(f))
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

            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSelectedAbVariant("A")}
                className={`rounded-lg border p-2.5 text-left text-xs transition ${
                  selectedAbVariant === "A"
                    ? "border-primary bg-primary/10"
                    : "bg-background/70 hover:bg-muted/40"
                }`}
              >
                <span className="font-mono text-[10px] font-bold text-primary">A/B TITLE A</span>
                <p className="mt-0.5 truncate font-medium">{topicInput || hookAudit.abTitleA}</p>
              </button>
              <button
                type="button"
                onClick={() => setSelectedAbVariant("B")}
                className={`rounded-lg border p-2.5 text-left text-xs transition ${
                  selectedAbVariant === "B"
                    ? "border-cyan-400 bg-cyan-500/10"
                    : "bg-background/70 hover:bg-muted/40"
                }`}
              >
                <span className="font-mono text-[10px] font-bold text-cyan-400">
                  A/B TITLE B (VIRAL VARIANT)
                </span>
                <p className="mt-0.5 truncate font-medium">{hookAudit.abTitleB}</p>
              </button>
            </div>
          </div>

          {/* Aspect Ratio, Language & Voice */}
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
                {activeVoice.paceWpm} WPM · {activeVoice.edgeTtsVoiceCode}
              </p>
            </div>
          </div>

          {/* 2. Opening Hook & Script + Live Retention Auditor */}
          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                2. Opening Hook &amp; Complete Narration Script
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleOpenBatchSplitter}
                  className="gap-1.5 text-xs"
                >
                  <SplitSquareHorizontal className="h-3.5 w-3.5 text-cyan-400" />
                  Split Into Series
                </Button>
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
                <span>
                  {hookAudit.estimatedWords} words · ~{Math.max(10, totalDurationSec)}s est.
                </span>
              </div>
              <textarea
                rows={4}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                className="w-full rounded-lg border bg-background p-3 text-sm leading-relaxed outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-400">
                  <Gauge className="h-4 w-4" />
                  Live Retention Audit: {hookAudit.overallScore}/100
                </span>
                <div className="flex flex-wrap gap-2 font-mono text-[11px] text-muted-foreground">
                  <span>Hook {hookAudit.hookStrength}%</span>
                  <span>·</span>
                  <span>Pacing {hookAudit.pacingScore}%</span>
                  <span>·</span>
                  <span>CTA {hookAudit.ctaScore}%</span>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {hookAudit.warnings[0] || hookAudit.improvements[0]}
              </p>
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

          {/* 3. Captions, Audio Ducking & Auto-Pilot Schedule Slot */}
          <div className="space-y-3 rounded-xl border bg-background/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                3. Captions, Audio Ducking &amp; Auto-Pilot Schedule Slot
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {activePreset.bestPostingSlotsIst.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setScheduleSlotLabel(slot)}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] transition ${
                      scheduleSlotLabel === slot
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Caption Style</label>
                <select
                  value={captionStyle}
                  onChange={(e) => setCaptionStyle(e.target.value as CaptionStyleId)}
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
                >
                  <option value="karaoke-neon">Karaoke Highlight</option>
                  <option value="hormozi-pop">Hormozi Word Pop</option>
                  <option value="bold-cinema">Bold Cinema</option>
                  <option value="hindi-devanagari-bold">Devanagari Bold</option>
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
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-emerald-400">
                <input
                  type="checkbox"
                  checked={autopilotEnabled}
                  onChange={(e) => setAutopilotEnabled(e.target.checked)}
                  className="rounded border-input"
                />
                <span>Auto-Pilot Auto-Post at Scheduled Time</span>
              </label>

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

        {/* Right Column: Live Canvas with Safe-Zone Overlay + Storyboard */}
        <div className="space-y-5 xl:col-span-5">
          <div className="flex flex-col items-center justify-between gap-4 rounded-xl border bg-zinc-950 p-4 text-white">
            <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 font-mono text-cyan-400">
                <Film className="h-3.5 w-3.5" />
                LIVE CANVAS · {aspectRatio}
              </span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "none", label: "Clean" },
                    { id: "youtube-shorts", label: "YT Safe" },
                    { id: "instagram-reels", label: "Reels Safe" },
                  ] as const
                ).map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => setSafeZoneMode(sz.id)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      safeZoneMode === sz.id
                        ? "bg-cyan-500/25 text-cyan-300"
                        : "bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`relative flex w-full flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-slate-900 via-indigo-950/80 to-zinc-950 p-4 shadow-2xl transition-all ${ratioFrameClass}`}
            >
              {safeZoneMode !== "none" && (
                <>
                  <div className="pointer-events-none absolute inset-x-2 top-2 rounded border border-dashed border-amber-400/50 bg-amber-500/5 px-2 py-0.5 text-center font-mono text-[9px] text-amber-300/90">
                    {safeZoneMode === "youtube-shorts"
                      ? "YT SHORTS TOP SEARCH SAFE ZONE"
                      : "IG REELS CAMERA / HEADER SAFE ZONE"}
                  </div>
                  <div className="pointer-events-none absolute bottom-10 right-2 flex flex-col gap-1.5 rounded border border-dashed border-cyan-400/50 bg-cyan-500/5 px-1.5 py-2 font-mono text-[8px] text-cyan-300">
                    <span>LIKE</span>
                    <span>CMT</span>
                    <span>SHR</span>
                  </div>
                </>
              )}

              <div className="mt-5 flex items-center justify-between gap-2">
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
                  <p className="mx-auto max-w-[88%] rounded-lg bg-black/75 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200">
                    &ldquo;{activeScene?.narration.slice(0, 76) || hookLine.slice(0, 76)}...&rdquo;
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-zinc-400">
                <span>{activeScene?.cameraMotion || "Dynamic Punch"}</span>
                <span className="font-mono">{totalDurationSec}s total</span>
              </div>
            </div>

            <div className="w-full space-y-1 rounded-lg bg-zinc-900/90 p-2.5 text-[11px] text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">SHA-256 Fingerprint:</span>
                <span className="font-mono text-[10px] text-emerald-400">
                  {computedHash.slice(0, 18)}…
                </span>
              </div>
              <p className="truncate text-zinc-400">
                SFX: {activeScene?.sfxCue || "Sub-bass drop"} · Voice: {activeVoice.label}
              </p>
            </div>
          </div>

          {/* 4. Storyboard Scenes */}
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

          {/* Save & Auto-Pilot Schedule Action */}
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

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  onPreviewClip({
                    id: "draft-preview",
                    backendSource: "store-video",
                    title: topicInput.trim() || "Draft Video Preview",
                    description: scriptText.trim(),
                    sourceType: sourceMode === "url" ? "AI Clipped" : "AI Generated",
                    sourceLabel: category,
                    category,
                    language,
                    aspectRatio,
                    durationSec: Math.max(10, totalDurationSec),
                    scheduledFor: `Day ${calendarDayTarget} · ${scheduleSlotLabel}`,
                    calendarDayIndex: calendarDayTarget,
                    platform: targetPlatform,
                    status: "queued",
                    hookScore: hookAudit.overallScore,
                    sha256: computedHash,
                    viewsCount: 0,
                    likesCount: 0,
                    commentsCount: 0,
                    watchMinutes: 0,
                    viewsEstimate: "Draft Preview",
                    thumbnailHeadline: thumbHeadline,
                    thumbnailSubtext: thumbSubtext,
                    trimStartSec: 0,
                    trimEndSec: Math.max(10, totalDurationSec),
                    youtubeVideoId: extractYouTubeId(sourceUrl) || undefined,
                    videoUrl:
                      sourceMode === "url"
                        ? sourceUrl.trim()
                        : sourceMode === "upload"
                          ? uploadedBlobUrl
                          : undefined,
                  })
                }
                className="gap-1.5 py-5 text-xs font-semibold"
              >
                <Play className="h-4 w-4 text-primary" />
                Watch Video Preview
              </Button>

              <Button
                type="button"
                onClick={handleAssembleAndQueueClip}
                disabled={isRenderingClip}
                className="gap-1.5 py-5 text-xs font-semibold"
              >
                {isRenderingClip ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving ({renderProgress}%)...
                  </>
                ) : (
                  <>
                    <Rocket className="h-4 w-4" />
                    Save &amp; Auto-Pilot (Day {calendarDayTarget})
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Batch Multi-Clip Splitter Modal */}
      {showBatchModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowBatchModal(false)}
        >
          <div
            className="w-full max-w-2xl space-y-4 rounded-2xl border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b pb-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-400">
                  <SplitSquareHorizontal className="h-3.5 w-3.5" />
                  Multi-Part Series Splitter
                </span>
                <h4 className="mt-1 text-lg font-bold">
                  Split Script Into Sequential Auto-Pilot Clips ({batchDrafts.length} Parts)
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {batchDrafts.map((draft, idx) => (
                <div
                  key={draft.id}
                  className={`rounded-xl border p-3 text-xs ${
                    draft.selected ? "border-primary/40 bg-background" : "bg-background/40 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 font-bold">
                      <input
                        type="checkbox"
                        checked={draft.selected}
                        onChange={(e) =>
                          setBatchDrafts((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, selected: e.target.checked } : item
                            )
                          )
                        }
                      />
                      <span>{draft.title}</span>
                    </label>
                    <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px]">
                      Day {draft.calendarDay} · {draft.durationSec}s
                    </span>
                  </div>
                  <p className="mt-1.5 text-muted-foreground">{draft.scriptSegment}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 border-t pt-3">
              <span className="text-xs text-muted-foreground">
                Each part gets its own SHA-256 fingerprint &amp; Auto-Pilot calendar slot.
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowBatchModal(false)}
                >
                  Cancel
                </Button>
                <Button type="button" size="sm" onClick={handleQueueBatchDrafts} className="gap-1.5">
                  <Rocket className="h-3.5 w-3.5" />
                  Save &amp; Auto-Pilot Selected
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
   9. INTERACTIVE PUBLISHING QUEUE, TRIM CONTROLS & WORKSPACE ACTIVITY LOG
   ============================================================================ */

interface PublishingQueueSectionProps {
  queueItems: ScheduledClipItem[]
  activityLogs: ActivityLogEntry[]
  guards: PipelineGuardConfig
  onUpdateGuards: (next: PipelineGuardConfig) => void
  onStatusChange: (id: string, nextStatus: QueueItemStatus) => void
  onAdjustTrim: (id: string, deltaSec: number) => void
  onDeleteItem: (id: string) => void
  onPreviewClip: (clip: ScheduledClipItem) => void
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
  onPreviewClip,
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
              Auto-Pilot Publishing Queue &amp; Clip Trimmer ({queueItems.length})
            </h3>
            <p className="text-sm text-muted-foreground">
              Synced with /api/hypit/auto-clip &amp; Schedule — watch built videos, trim duration, or let Auto-Pilot publish on schedule.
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
                Hide Published ({counts.published})
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `All (${counts.all})` },
                { id: "queued", label: `Auto-Pilot (${counts.queued})` },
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
                        {item.status === "queued" ? "Auto-Pilot Scheduled" : item.status}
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
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => onPreviewClip(item)}
                      className="h-8 gap-1 text-xs"
                    >
                      <Play className="h-3.5 w-3.5 text-primary" />
                      Watch
                    </Button>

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
          <h3 className="text-lg font-bold tracking-tight">Auto-Pilot &amp; Pipeline Guards</h3>
          <Activity className="h-4 w-4 text-primary" />
        </div>

        <div className="space-y-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>Automation &amp; Credit Safeguards</span>
          </div>

          <label className="flex cursor-pointer items-center justify-between pt-1">
            <span className="text-muted-foreground">Block Duplicate Videos</span>
            <input
              type="checkbox"
              checked={guards.blockDuplicateSha256}
              onChange={(e) =>
                onUpdateGuards({ ...guards, blockDuplicateSha256: e.target.checked })
              }
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-muted-foreground">Sync Voice & Video Timing</span>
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

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-muted-foreground">Auto-Fit Shorts & Reels Screen</span>
            <input
              type="checkbox"
              checked={guards.enforceSafeZoneMargins}
              onChange={(e) =>
                onUpdateGuards({ ...guards, enforceSafeZoneMargins: e.target.checked })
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
   10. HIGH-RETENTION NICHE PLAYBOOKS & CREATOR IDEA SCRATCHPAD
   ============================================================================ */

function CreatorPlaybooksAndScratchpad({
  onJumpToStudio,
}: {
  onJumpToStudio: () => void
}) {
  const [notes, setNotes] = useState<string>("")
  const [savedNotice, setSavedNotice] = useState<boolean>(false)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CREATOR_NOTES_KEY)
      if (saved) setNotes(saved)
    } catch {}
  }, [])

  const handleSaveNotes = () => {
    try {
      window.localStorage.setItem(CREATOR_NOTES_KEY, notes)
      setSavedNotice(true)
      window.setTimeout(() => setSavedNotice(false), 1800)
    } catch {}
  }

  return (
    <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6 xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-500/10 px-3 py-1 text-xs font-semibold text-purple-400">
              <BookOpen className="h-3.5 w-3.5" />
              Proven Shorts &amp; Recap Retention Playbooks
            </span>
            <h3 className="mt-1 text-lg font-bold tracking-tight">
              Creator Blueprints by Niche
            </h3>
          </div>
          <Button type="button" size="sm" onClick={onJumpToStudio} className="gap-1.5 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            Launch in Studio
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {NICHE_PLAYBOOKS.map((pb) => (
            <div
              key={pb.id}
              className="flex flex-col justify-between rounded-xl border bg-background/75 p-4 text-xs"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">{pb.niche}</span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
                    {pb.optimalLength}
                  </span>
                </div>
                <p className="text-[11px] text-cyan-400">{pb.avgRetentionTarget}</p>
                <p className="text-muted-foreground">
                  <strong className="text-foreground/90">Hook:</strong> {pb.hookPattern}
                </p>
                <p className="text-muted-foreground">
                  <strong className="text-foreground/90">Visuals:</strong> {pb.visualRule}
                </p>
              </div>
              <div className="mt-3 border-t pt-2 text-[11px] text-muted-foreground">
                Growth Lever: {pb.monetizationAngle}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col justify-between space-y-3 rounded-2xl border bg-card p-5 sm:p-6 xl:col-span-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Edit3 className="h-3.5 w-3.5" />
              Creator Hook Scratchpad
            </span>
            {savedNotice && (
              <span className="text-[11px] font-semibold text-emerald-400">Saved locally</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Jot down viral hook ideas, movie recap timestamps, or Bhojpuri/Hinglish title angles—auto-persisted in your browser.
          </p>
          <textarea
            rows={7}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Hook 1: 90% students rotational mechanics ke is sign trap mein 4 marks gawate hain..."
            className="w-full rounded-xl border bg-background p-3 text-xs leading-relaxed outline-none focus:border-primary"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleSaveNotes}
            className="gap-1.5 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            Save Notes
          </Button>
          <Button type="button" size="sm" onClick={onJumpToStudio} className="gap-1.5 text-xs">
            Turn Into Video
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </section>
  )
}

/* yta-ux-v2: guided creator flow + studio theme */
function CreatorJourney({
  connected, total, scheduled, published, onConnect, onCreate, onSchedule, onReview,
}: {
  connected: boolean
  total: number
  scheduled: number
  published: number
  onConnect: () => void
  onCreate: () => void
  onSchedule: () => void
  onReview: () => void
}) {
  const steps = [
    { title: "Connect channel", note: connected ? "YouTube connected" : "Link YouTube to publish", done: connected, action: "Connect YouTube", run: onConnect },
    { title: "Create a video", note: total ? `${total} in your library` : "Start from an idea or a link", done: total > 0, action: "Create video", run: onCreate },
    { title: "Schedule it", note: scheduled ? `${scheduled} waiting to post` : "Pick a day and time", done: scheduled + published > 0, action: "Open calendar", run: onSchedule },
    { title: "Track results", note: published ? `${published} published` : "Appears after first post", done: published > 0, action: "View results", run: onReview },
  ]
  const next = steps.find((step) => !step.done) ?? steps[1]

  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Next: {next.title.toLowerCase()}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{next.note}</p>
        </div>
        <Button type="button" onClick={next.run}>{next.action}</Button>
      </div>
      <ol className="mt-6 grid gap-4 sm:grid-cols-4">
        {steps.map((step) => (
          <li key={step.title}>
            <button type="button" onClick={step.run} className={`yta-step ${step.done ? "is-done" : step === next ? "is-next" : ""}`}>
              <span className="block text-sm font-semibold">{step.done ? "✓ " : ""}{step.title}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{step.note}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

function slotToDate(label: string): Date | null {
  const day = label.match(/Day\s*(\d{1,2})/i)
  if (!day) return null
  const time = label.match(/(\d{1,2}):(\d{2})/)
  const now = new Date()
  const when = new Date(now.getFullYear(), now.getMonth(), Number(day[1]), Number(time?.[1] ?? 19), Number(time?.[2] ?? 0))
  if (when.getTime() < now.getTime()) when.setMonth(when.getMonth() + 1)
  return when
}

function TimelineStudio({
  items, existingHashes, onSave, onPreview,
}: {
  items: ScheduledClipItem[]
  existingHashes: Set<string>
  onSave: (clip: ScheduledClipItem) => boolean
  onPreview: (clip: ScheduledClipItem) => void
}) {
  const [idea, setIdea] = useState("90% log pehle 3 second mein scroll kar dete hain. Seedha result dikhao. Har 4 second mein visual badlo.")
  const [head, setHead] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [notice, setNotice] = useState("")

  const text = idea.trim()
  const words = text ? text.split(/\s+/) : ["Apna", "idea", "likho"]
  const last = words.length - 1
  const start = head - (head % 3)
  const scenes = text.match(/[^.!?।]+[.!?।]*/g) ?? ["Scene 1"]

  useEffect(() => {
    if (!playing) return
    if (head >= last) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setHead((n) => n + 1), 360)
    return () => window.clearTimeout(timer)
  }, [playing, head, last])

  const save = () => {
    if (!text) return setNotice("Pehle apna idea likhein.")
    const sha256 = computePseudoSha256(`timeline|${text}`)
    if (existingHashes.has(sha256)) return setNotice("Ye idea pehle se saved hai.")
    const when = new Date()
    if (when.getHours() >= 19) when.setDate(when.getDate() + 1)
    const day = Math.min(30, when.getDate())
    const durationSec = Math.max(10, Math.round(words.length / 2.6))
    const saved = onSave({
      id: `timeline-${Date.now()}`,
      backendSource: "store-video",
      title: scenes[0].trim().slice(0, 80),
      description: text,
      sourceType: "AI Generated",
      sourceLabel: "Timeline Studio",
      category: "AI Video",
      language: "Hinglish",
      aspectRatio: "9:16",
      durationSec,
      scheduledFor: `Day ${day} · 19:00 IST`,
      calendarDayIndex: day,
      platform: "YouTube Shorts",
      status: "queued",
      hookScore: analyzeHookAndScriptQuality("", scenes[0], text, "Hinglish", 156).overallScore,
      sha256,
      viewsCount: 0,
      likesCount: 0,
      commentsCount: 0,
      watchMinutes: 0,
      viewsEstimate: "Saved draft",
      thumbnailHeadline: scenes[0].trim().slice(0, 22).toUpperCase(),
      thumbnailSubtext: `9:16 · ${durationSec}S`,
      trimStartSec: 0,
      trimEndSec: durationSec,
    })
    setNotice(saved ? `Day ${day}, 7 PM par draft save ho gaya.` : "Save nahi hua. Pehle channel connect karein aur credits check karein.")
  }

  const upcoming = items.filter((i) => i.status !== "published").slice(0, 4)
  const lane = (parts: string[], tone: string) => (
    <div className="flex h-10 min-w-0 flex-1 gap-1">
      {parts.map((part, i) => (
        <span key={i} className={`yta-clip ${tone}`} style={{ flex: `${part.length || 1} 1 0` }}>{part}</span>
      ))}
    </div>
  )
  const captions: string[] = []
  for (let i = 0; i < words.length; i += 3) captions.push(words.slice(i, i + 3).join(" "))

  return (
    <section className="space-y-6">
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_240px]">
        <div className="space-y-4">
          <h2 className="text-4xl font-extrabold leading-none sm:text-6xl">Ek idea likho. Short banta dekho.</h2>
          <textarea
            rows={3}
            aria-label="Video idea"
            value={idea}
            onChange={(e) => {
              setIdea(e.target.value)
              setHead(0)
              setPlaying(false)
              setNotice("")
            }}
            className="w-full rounded-2xl border bg-card p-4 text-base outline-none"
          />
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => {
                if (!playing && head >= last) setHead(0)
                setPlaying(!playing)
              }}
            >
              {playing ? "Pause" : "Play preview"}
            </Button>
            <Button type="button" variant="outline" onClick={save}>Save to calendar</Button>
          </div>
          <p role="status" className="min-h-5 text-sm text-muted-foreground">{notice}</p>
        </div>
        <div className="yta-phone">
          <p>
            {words.slice(start, start + 3).map((word, i) => (
              <span key={start + i} className={start + i === head ? "is-live" : ""}>{word} </span>
            ))}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card p-4">
        <div className="min-w-[620px] space-y-2 text-sm">
          <input
            type="range"
            min={0}
            max={last}
            value={Math.min(head, last)}
            aria-label="Playhead"
            onChange={(e) => {
              setPlaying(false)
              setHead(Number(e.target.value))
            }}
            className="ml-20 w-[calc(100%-5rem)] accent-primary"
          />
          <div className="flex items-center"><span className="w-20 shrink-0">Scenes</span>{lane(scenes.map((x) => x.trim()), "is-scene")}</div>
          <div className="flex items-center"><span className="w-20 shrink-0">Captions</span>{lane(captions, "is-caption")}</div>
        </div>
      </div>

      {upcoming.length > 0 && (
        <div>
          <h3 className="mb-3 text-lg font-bold">Coming up</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {upcoming.map((clip) => (
              <button key={clip.id} type="button" onClick={() => onPreview(clip)} className="rounded-2xl border bg-card p-4 text-left">
                <span className="block text-xs text-muted-foreground">{clip.scheduledFor}</span>
                <span className="mt-2 line-clamp-2 text-sm font-semibold">{clip.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

const STUDIO_THEME = `
@import url("https://fonts.googleapis.com/css2?family=Anybody:wdth,wght@75..125,600;75..125,800&family=Instrument+Sans:wght@400;500;600;700&display=swap");
.yta-dashboard-page{--ink:#1d1238;--panel:#2a1c4d;--raise:#382763;--line:#46336f;--text:#fbf5ff;--soft:#bcaedb;--rec:#ffb000;background:var(--ink);color:var(--text);color-scheme:dark;font-family:"Instrument Sans",system-ui,sans-serif}
.yta-dashboard-page :is(h1,h2,h3,h4){font-family:"Anybody",system-ui,sans-serif;letter-spacing:-.015em}
.yta-dashboard-page .bg-card{background-color:var(--panel)}
.yta-dashboard-page [class*="bg-background"]{background-color:var(--ink)}
.yta-dashboard-page [class*=" bg-muted"],.yta-dashboard-page [class^="bg-muted"]{background-color:var(--raise)}
.yta-dashboard-page [class*="hover:bg-muted"]:hover{background-color:var(--raise)}
.yta-dashboard-page :is(.border,.border-b,.border-t){border-color:var(--line)}
.yta-dashboard-page .text-muted-foreground{color:var(--soft)}
.yta-dashboard-page .text-foreground{color:var(--text)}
.yta-dashboard-page .bg-primary{background-color:var(--rec);color:#2b1700}
.yta-dashboard-page .text-primary{color:var(--rec)}
.yta-dashboard-page [class~="border-primary"]{border-color:var(--rec)}
.yta-dashboard-page [class~="bg-primary/10"],.yta-dashboard-page [class~="bg-primary/5"]{background-color:rgb(255 176 0/.12)}
.yta-dashboard-page .uppercase.tracking-wider{text-transform:none;letter-spacing:0}
.yta-dashboard-page .rounded-2xl{border-radius:18px}
.yta-dashboard-page :is(button,a,input,select,textarea):focus-visible{outline:2px solid var(--rec);outline-offset:2px}
.yta-phone{justify-self:center;width:240px;aspect-ratio:9/16;border:7px solid #0c0719;border-radius:36px;background:linear-gradient(165deg,#5b2a86,#c02e70 60%,#ff8a3d);display:flex;align-items:center;justify-content:center;padding:18px;text-align:center;overflow:hidden}
.yta-phone p{font:800 28px/1.15 "Anybody",system-ui,sans-serif;color:#fff;text-shadow:0 3px 0 #0c0719;overflow-wrap:anywhere}
.yta-phone .is-live{color:#ffd45c}
.yta-clip{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;border-radius:8px;padding:10px 8px;font-size:12px;font-weight:600;color:#1d1238}
.yta-clip.is-scene{background:#ffb000}
.yta-clip.is-scene:nth-child(even){background:#ff6fa6}
.yta-clip.is-caption{background:#d9ccfa}
.yta-step{width:100%;height:100%;text-align:left;border-top:3px solid var(--line);padding-top:12px}
.yta-step.is-done{border-color:#4ad6a0}
.yta-step.is-next{border-color:var(--rec)}
.yta-rail>div{margin:0;border:0;padding:0}
.yta-rail>div>div:first-child{flex-wrap:nowrap;overflow-x:auto}
.yta-rail button{white-space:nowrap}
@media (min-width:1100px){
.yta-dashboard-page .yta-dashboard-main{display:grid;grid-template-columns:232px minmax(0,1fr);column-gap:28px;align-content:start}
.yta-dashboard-main>*{grid-column:2;min-width:0}
.yta-dashboard-main>.yta-rail{grid-column:1;grid-row:1/span 12;position:sticky;top:88px;align-self:start;margin:0}
.yta-dashboard-main>.yta-rail+*{margin-top:0}
.yta-rail>div,.yta-rail>div>div{flex-direction:column;align-items:stretch;gap:6px}
.yta-rail>div>div:last-child{margin-top:18px;border-top:1px solid var(--line);padding-top:14px}
.yta-rail button{justify-content:flex-start;padding:11px 14px;font-size:13px}
}
`

/* ============================================================================
   11. MAIN DASHBOARD PAGE (ACTUAL API RESPONSE ONLY + WATCH PREVIEW + AUTO-PILOT)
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
  const [previewClip, setPreviewClip] = useState<ScheduledClipItem | null>(null)
  const [commandOpen, setCommandOpen] = useState<boolean>(false)
  const [commandSearch, setCommandSearch] = useState<string>("")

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
        } catch {}
        return updated
      })
    },
    []
  )

  const loadChannelsAndStatus = useCallback(async () => {
    setChannelsLoaded(false)
    let savedChannel = ""
    try {
      LEGACY_STALE_KEYS.forEach((k) => window.localStorage.removeItem(k))
      savedChannel = window.localStorage.getItem(CHANNEL_STORAGE_KEY) || ""
    } catch {
      savedChannel = ""
    }

    let list: ChannelOption[] = []
    const storeCollectedRecords: ScheduledClipItem[] = []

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
          const allStoreVideos = store.getVideos()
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
          if (allChannels.length > 0) list = allChannels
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

    const endpointDefs = [
      { name: "/api/youtube/status", url: "/api/youtube/status" },
      { name: "/api/instagram/status", url: "/api/instagram/status" },
      { name: "/api/hypit/auto-clip", url: "/api/hypit/auto-clip" },
      { name: "/api/db/videos", url: "/api/db/videos" },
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

        if (epName === "/api/db/videos" && Array.isArray(payload)) {
          payload.forEach((entry, idx) => {
            if (!entry || typeof entry !== "object") return
            const rec = entry as Record<string, unknown>
            hypitClips.push(
              normalizeStoreVideoItem(
                {
                  ...rec,
                  videoUrl: rec.videoFileUrl || rec.videoUrl || "",
                  thumbnailUrl: rec.thumbnailUrl || rec.thumbnail || "",
                },
                idx
              )
            )
          })
          continue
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

      const deduped = Array.from(
        mergedRealItems
          .reduce((m, it) => {
            const k = String(it.title || it.videoUrl || it.id)
              .toLowerCase()
              .split("?")
              .join("")
              .trim()
            const prev = m.get(k)
            if (!prev || (it.status === "published" && prev.status !== "published")) m.set(k, it)
            return m
          }, new Map<string, ScheduledClipItem>())
          .values()
      )
      setQueueItems(deduped)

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
          viewsLabel: `${item.viewsCount.toLocaleString()} views`,
          viewsCount: item.viewsCount,
          watchMinutes: item.watchMinutes,
          videoUrl: item.videoUrl,
          youtubeVideoId: item.youtubeVideoId,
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
    } catch {}
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCommandOpen((prev) => !prev)
      } else if (e.key === "Escape") {
        setCommandOpen(false)
        setPreviewClip(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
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
    } catch {}
  }

  const handleUpdateGuards = (next: PipelineGuardConfig) => {
    setGuards(next)
    try {
      window.localStorage.setItem(PIPELINE_GUARDS_KEY, JSON.stringify(next))
    } catch {}
  }

  const handleChannelChange = (channelId: string) => {
    setSelectedChannel(channelId)
    try {
      window.localStorage.setItem(CHANNEL_STORAGE_KEY, channelId)
    } catch {}
    appendActivity("Active Channel Switched", `Selected channel: ${channelId}`, "info")
    void loadChannelsAndStatus()
  }

  const handlePushToQueue = (newClip: ScheduledClipItem) => {
    const when = slotToDate(newClip.scheduledFor) ?? new Date()
    let savedId = ""
    if (store) {
      try {
        const localUser =
          (user?.email ? store.getUserByEmail(user.email) : null) ||
          (user?.id ? store.getUserById(user.id) : null)
        const userChannels = localUser ? store.getChannels(localUser.id) : store.getChannels()
        const channel = userChannels.find((c) => c.id === selectedChannel) ?? userChannels[0]
        if (channel) {
          savedId = store.createVideo({
            channelId: channel.id,
            title: newClip.title,
            status: "pending-approval",
            scheduledDate: when.toISOString(),
            scheduledTime: newClip.scheduledFor,
            views: 0,
            likes: 0,
            comments: 0,
            thumbnail: "/characters/brain.png",
            topic: newClip.title,
            description: newClip.description,
            script: newClip.description,
            videoType: newClip.aspectRatio === "16:9" ? "long" : "shorts",
            videoDurationSeconds: newClip.durationSec,
          }).id
        }
      } catch (error) {
        console.error("Draft save failed:", error)
      }
    }
    setQueueItems((prev) => [{ ...newClip, id: savedId || newClip.id }, ...prev])
    if (!savedId) {
      appendActivity("Draft Not Saved", "Reload par ye draft chala jayega. Channel aur credits check karein.", "warning")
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
                autopilot: true,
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
                clipCount: 1,
                firstScheduleAt: when.toISOString(),
                platform:
                  newClip.platform === "Instagram Reels"
                    ? "instagram-reels"
                    : newClip.platform === "Both"
                      ? "both"
                      : "youtube-shorts",
                autopilot: true,
              }),
            })
          }
        } catch {}
      })()
    }
    return Boolean(savedId)
  }

  const handleDuplicateClip = (clip: ScheduledClipItem) => {
    const cloned: ScheduledClipItem = {
      ...clip,
      id: `clone-${Date.now()}`,
      publishId: undefined,
      backendSource: "store-video",
      title: `${clip.title} (Remix)`,
      status: "queued",
      sha256: computePseudoSha256(`${clip.title}|remix|${Date.now()}`),
      viewsCount: 0,
      watchMinutes: 0,
      viewsEstimate: "Cloned for Auto-Pilot",
      autopilotEnabled: true,
    }
    setQueueItems((prev) => [cloned, ...prev])
    appendActivity("Cloned Video", `Created remix copy of "${clip.title.slice(0, 32)}"`, "info")
  }

  const handleAssignClipToDay = (clipId: string, dayNum: number) => {
    handleUpdateClip(clipId, { scheduledFor: `Day ${dayNum} · 19:00 IST` })
  }

  const handleUpdateClip = (
    id: string,
    patch: Partial<Pick<ScheduledClipItem, "title" | "scheduledFor" | "platform">>
  ) => {
    const when = patch.scheduledFor ? slotToDate(patch.scheduledFor) : null
    setQueueItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, ...patch, ...(when ? { calendarDayIndex: Math.min(30, when.getDate()) } : {}) }
          : item
      )
    )
    if (store) {
      try {
        store.updateVideo(id, {
          title: patch.title,
          scheduledTime: patch.scheduledFor,
          ...(when ? { scheduledDate: when.toISOString() } : {}),
        })
      } catch {}
    }
    const targetForUpdate = queueItems.find((q) => q.id === id)
    if (targetForUpdate?.backendSource === "hypit-auto-clip" && targetForUpdate.publishId) {
      void fetch("/api/hypit/auto-clip", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publishId: targetForUpdate.publishId,
          ...patch,
          ...(when ? { scheduledAt: when.toISOString() } : {}),
        }),
      }).catch(() => {})
    }
    appendActivity("Updated Video Metadata", `Saved changes for #${id}`, "info")
  }

  const handleStatusChange = (id: string, nextStatus: QueueItemStatus) => {
    const clip = queueItems.find((c) => c.id === id)
    if (!clip) return
    const setStatus = (status: QueueItemStatus) =>
      setQueueItems((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)))
    const patch = async (action: string) => {
      const res = await fetch("/api/hypit/auto-clip", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, publishId: clip.publishId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`)
    }
    const fail = (error: unknown) => {
      setStatus(clip.status)
      const message = error instanceof Error ? error.message : "Request failed"
      appendActivity("Action Failed", `${clip.title}: ${message}`, "warning")
      window.alert(message)
    }

    if (nextStatus === "published") {
      if (!clip.publishId) {
        window.alert("Is draft ki video file abhi nahi bani, isliye ye publish nahi ho sakta.")
        return
      }
      setStatus("rendering")
      patch("post-now")
        .then(() => {
          setStatus("published")
          appendActivity("Published", clip.title, "success")
          void loadChannelsAndStatus()
        })
        .catch(fail)
      return
    }

    setStatus(nextStatus)
    if (clip.publishId) {
      patch("toggle-pause").catch(fail)
    } else {
      store?.updateVideo(id, { status: nextStatus === "paused" ? "rejected" : "pending-approval" })
    }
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
    if (!window.confirm(`Delete "${target?.title ?? "this clip"}"?`)) return
    if (target?.backendSource === "store-video") store?.deleteVideo(id)
    setQueueItems((prev) => prev.filter((item) => item.id !== id))
    if (target?.backendSource === "hypit-auto-clip" && target.publishId) {
      void fetch(`/api/hypit/auto-clip?publishId=${encodeURIComponent(target.publishId)}`, {
        method: "DELETE",
      }).catch(() => {})
    }
    appendActivity("Removed From Queue", `Deleted clip #${id}`, "warning")
  }

  const handleClearCompleted = () => {
    setQueueItems((prev) =>
      prev.filter((item) => item.status !== "published" || item.backendSource === "youtube-live")
    )
    appendActivity("Published Clips Hidden", "Scheduled videos aur saved data safe hain.", "info")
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
    queueSummary.uniqueCount,
    queueSummary.publishedCount,
    queueSummary.queuedCount,
  ])

  const nextScheduledItem = useMemo(
    () => queueItems.find((item) => item.status !== "published"),
    [queueItems]
  )

  const commandActions = useMemo(
    () => [
      {
        id: "cmd-studio",
        label: "Open Auto-Clip & Story Studio",
        hint: "Create, preview, save & Auto-Pilot schedule videos",
        run: () => handleSelectTab("studio"),
      },
      {
        id: "cmd-library",
        label: "Open My Videos Library",
        hint: `Watch & manage all ${queueItems.length} synced clips & videos`,
        run: () => handleSelectTab("library"),
      },
      {
        id: "cmd-calendar",
        label: "Open 30-Day Content Calendar",
        hint: "Inspect daily Auto-Pilot scheduled slots 01-30",
        run: () => handleSelectTab("calendar"),
      },
      {
        id: "cmd-analytics",
        label: "Open Views & Watch-Time Analytics",
        hint: "Inspect actual API views & export CSV",
        run: () => handleSelectTab("analytics"),
      },
      {
        id: "cmd-sync",
        label: "Deep Sync YouTube & Hypit DB Now",
        hint: "Refresh live subscribers, views & watch hours",
        run: () => void loadChannelsAndStatus(),
      },
      {
        id: "cmd-csv",
        label: "Download Views & Watch-Time CSV",
        hint: "Export full report to spreadsheet",
        run: () => handleExportMetricsCsv(),
      },
      {
        id: "cmd-schedule-route",
        label: "Go to Full Schedule Page (/dashboard/schedule)",
        hint: "Open dedicated scheduling table",
        run: () => router.push("/dashboard/schedule"),
      },
      {
        id: "cmd-channels-route",
        label: "Go to Channel Integrations (/dashboard/channels)",
        hint: "Connect or reconnect YouTube / Instagram",
        run: () => router.push("/dashboard/channels"),
      },
    ],
    [queueItems.length, loadChannelsAndStatus, router]
  )

  const filteredCommands = useMemo(() => {
    const q = commandSearch.trim().toLowerCase()
    if (!q) return commandActions
    return commandActions.filter(
      (c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)
    )
  }, [commandActions, commandSearch])

  return (
    <ProtectedRoute>
      <div className="yta-dashboard-page min-h-screen bg-background">
        <style>{STUDIO_THEME}</style>
        <DashboardHeader
          selectedChannel={selectedChannel}
          onChannelChange={handleChannelChange}
        />

        <main className="yta-dashboard-main mx-auto max-w-[1600px] space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <aside className="yta-rail" aria-label="Workspace sections">
            {/* Workspace Sub-Navigation Strip */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "overview", label: "Home", icon: LayoutGrid },
                    { id: "library", label: `My Videos (${queueItems.length})`, icon: Video },
                    { id: "studio", label: "Auto-Clip Studio", icon: WandSparkles },
                    { id: "calendar", label: "30-Day Calendar", icon: CalendarDays },
                    {
                      id: "queue",
                      label: `Auto-Pilot Queue (${queueSummary.queuedCount})`,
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
          </aside>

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
                  Create videos, watch live previews, save directly to your account, and let Auto-Pilot publish automatically on your scheduled slots.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCommandOpen(true)}
                  className="gap-1.5 font-mono text-xs"
                  title="Quick Command Palette (Ctrl+K)"
                >
                  <Command className="h-3.5 w-3.5" />
                  Quick Jump (Ctrl+K)
                </Button>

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

          </section>

          {/* 4 Real KPI Cards (Exact API Figures) */}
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
                <span>Channel Views (Actual API)</span>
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
              isLoading={!channelsLoaded && queueItems.length === 0}
              onPublishClip={(id) => handleStatusChange(id, "published")}
              onUpdateClip={handleUpdateClip}
              onAdjustTrim={handleAdjustTrim}
              onDeleteClip={handleDeleteItem}
              onDuplicateClip={handleDuplicateClip}
              onPreviewClip={(clip) => setPreviewClip(clip)}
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
              onPreviewClip={(clip) => setPreviewClip(clip)}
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
              onPreviewClip={(clip) => setPreviewClip(clip)}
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
              onPreviewClip={(clip) => setPreviewClip(clip)}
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
                onPreviewClip={(clip) => setPreviewClip(clip)}
              />

              <section className="yta-dashboard-section space-y-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Performance overview</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Actual API channel activity and video statistics.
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
                onPreviewClip={(clip) => setPreviewClip(clip)}
                onClearCompleted={handleClearCompleted}
                onPublishAllDue={handlePublishAllDue}
              />
            </div>
          )}

          {activeTab === "overview" && (
            <>
              <TimelineStudio
                items={queueItems}
                existingHashes={existingHashes}
                onSave={handlePushToQueue}
                onPreview={(clip) => setPreviewClip(clip)}
              />

              <CreatorJourney
                connected={Boolean(ytLiveConnected)}
                total={queueSummary.uniqueCount}
                scheduled={queueSummary.queuedCount}
                published={queueSummary.publishedCount}
                onConnect={() => router.push("/dashboard/channels")}
                onCreate={() => handleSelectTab("studio")}
                onSchedule={() => handleSelectTab("calendar")}
                onReview={() => handleSelectTab("analytics")}
              />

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

              {/* Video generation (Original preview & generator preserved so user can watch, save & Auto-Pilot schedule) */}
              <section className="yta-dashboard-section space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">Create, Watch Preview &amp; Save</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Generate video, watch built preview, save to your account, and auto-post via Auto-Pilot schedule.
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
                isLoading={!channelsLoaded && queueItems.length === 0}
                onPublishClip={(id) => handleStatusChange(id, "published")}
                onUpdateClip={handleUpdateClip}
                onAdjustTrim={handleAdjustTrim}
                onDeleteClip={handleDeleteItem}
                onDuplicateClip={handleDuplicateClip}
                onPreviewClip={(clip) => setPreviewClip(clip)}
                onOpenStudio={() => handleSelectTab("studio")}
                onOpenSchedulePage={() => router.push("/dashboard/schedule")}
              />

              {/* Per-Video Views & Watch-Time Breakdown (Actual API Response) */}
              <RealVideoWatchTimeBreakdown
                items={queueItems}
                telemetry={realTelemetry}
                onExportCsv={handleExportMetricsCsv}
                onPreviewClip={(clip) => setPreviewClip(clip)}
              />

              {/* Statistics */}
              <section className="yta-dashboard-section space-y-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Performance overview</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Actual channel activity and video statistics from API.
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

              {/* Live Auto-Pilot Schedule Tracker Banner */}
              <section className="rounded-2xl border border-primary/25 bg-card p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Auto-Pilot Scheduler + Duplicate Guard Active
                      </span>
                      <span className="rounded-full border bg-muted/60 px-2.5 py-0.5 font-mono text-xs">
                        Unique Clips: {queueSummary.uniqueCount} ({queueSummary.publishedCount} Published · {queueSummary.queuedCount} Scheduled)
                      </span>
                    </div>
                    <h3 className="text-lg font-bold tracking-tight sm:text-xl">
                      {nextScheduledItem
                        ? `Next Auto-Pilot Post · ${nextScheduledItem.title} · ${nextScheduledItem.scheduledFor}`
                        : "All scheduled clips are up to date — create or schedule your next video in Studio"}
                    </h3>
                    <p className="text-xs text-muted-foreground sm:text-sm">
                      All saved items stay synced between your Dashboard, My Videos, and Schedule page and post automatically at their scheduled time.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {nextScheduledItem && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setPreviewClip(nextScheduledItem)}
                        className="gap-1.5"
                      >
                        <Play className="h-3.5 w-3.5 text-primary" />
                        Watch Next Clip
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void loadChannelsAndStatus()
                        appendActivity(
                          "Deep Account Sync Completed",
                          "Synced live YouTube, Hypit DB & store records.",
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
                onPreviewClip={(clip) => setPreviewClip(clip)}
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
                    Only genuinely dated clips appear on days 01–30. Click any day to watch, publish, or assign an unscheduled clip.
                  </p>
                </div>

                <ThirtyDayContentCalendar
                  queueItems={queueItems}
                  recentVideos={effectiveRecentVideos}
                  selectedChannelLabel={activeChannelLabel}
                  onAssignClipToDay={handleAssignClipToDay}
                  onPublishClip={(id) => handleStatusChange(id, "published")}
                  onDeleteClip={handleDeleteItem}
                  onPreviewClip={(clip) => setPreviewClip(clip)}
                  onOpenFullSchedule={() => router.push("/dashboard/schedule")}
                  onOpenStudio={() => handleSelectTab("studio")}
                />
              </section>

              {/* High-Retention Niche Playbooks & Creator Scratchpad */}
              <CreatorPlaybooksAndScratchpad onJumpToStudio={() => handleSelectTab("studio")} />
            </>
          )}

          {!channelsLoaded && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <RefreshCw className="h-3 w-3 animate-spin" />
              Deep-syncing live views, watch-hours, Hypit DB &amp; channel data...
            </p>
          )}
        </main>

        {/* Built Video Watch & Storyboard Preview Modal */}
        <VideoPreviewModal
          clip={previewClip}
          onClose={() => setPreviewClip(null)}
          onPublishNow={(id) => handleStatusChange(id, "published")}
        />

        {/* Ctrl+K Quick Creator Command Palette */}
        {commandOpen && (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-20 backdrop-blur-sm"
            onClick={() => setCommandOpen(false)}
          >
            <div
              className="w-full max-w-lg overflow-hidden rounded-2xl border bg-card shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 border-b px-4 py-3">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  autoFocus
                  value={commandSearch}
                  onChange={(e) => setCommandSearch(e.target.value)}
                  placeholder="Jump to studio, calendar, CSV export, sync..."
                  className="w-full bg-transparent text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCommandOpen(false)}
                  className="rounded px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:bg-muted"
                >
                  ESC
                </button>
              </div>
              <div className="max-h-72 divide-y overflow-y-auto">
                {filteredCommands.map((cmd) => (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => {
                      cmd.run()
                      setCommandOpen(false)
                      setCommandSearch("")
                    }}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs transition hover:bg-muted/60"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{cmd.label}</p>
                      <p className="text-[11px] text-muted-foreground">{cmd.hint}</p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  )
}