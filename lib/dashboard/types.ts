export type ClipPlatform = "YouTube Shorts" | "Instagram Reels" | "Both"
export type QueueItemStatus = "queued" | "rendering" | "ready" | "published" | "paused"
export type AspectRatioMode = "9:16" | "16:9" | "1:1"
export type LanguageMode = "Hinglish" | "Hindi" | "English"
export type VideoCategoryMode =
  | "Kinetic Typography"
  | "Cinematic"
  | "AI Video"
  | "JEE & Study Shorts"
  | "Finance & Tech"
  | "Movie & Story Recap"

export interface ScheduledClipItem {
  id: string
  backendSource?: "hypit" | "store-video" | "local"
  publishId?: string
  title: string
  description?: string
  sourceType: "AI Clipped" | "AI Generated"
  sourceLabel: string
  category: VideoCategoryMode
  language: LanguageMode
  aspectRatio: AspectRatioMode
  durationSec: number
  scheduledFor: string
  scheduledTs: number | null
  calendarDayIndex: number | null
  platform: ClipPlatform
  status: QueueItemStatus
  hookScore: number
  sha256: string
  viewsCount: number
  likesCount: number
  commentsCount: number
  watchMinutes: number
  estimatedWatchMinutes: number
  viewsEstimate: string
  thumbnailHeadline: string
  thumbnailSubtext: string
  trimStartSec: number
  trimEndSec: number
  videoUrl?: string
  thumbnailUrl?: string
  rawCreatedAt?: string
}

export interface RecentPublishedVideo {
  id: string
  title: string
  platform: string
  publishedAt: string
  viewsCount: number
  viewsLabel: string
  likesCount: number
  durationLabel: string
  status: "Published" | "Processing"
}

export interface ActivityLogEntry {
  id: string
  timestamp: string
  action: string
  detail: string
  status: "success" | "info" | "warning"
}

export interface AutomationGuardConfig {
  blockDuplicateSha256: boolean
  audioFirstSceneLock: boolean
  autoRetryFailedUploads: boolean
  targetLufs: number
  maxDailyShorts: number
}

export interface UnifiedTelemetry {
  videosCount: number
  postedVideosCount: number
  scheduledVideosCount: number
  totalViews: number
  watchTimeMinutes: number
  watchTimeHours: number
  subscribers: number
  avgViewsPerVideo: number
  avgEngagementPct: number
  monetizationTargetHours: number
  monetizationTargetSubs: number
  connected: boolean
  sourceLabel: string
  lastSyncedAt: string | null
}

export interface ChannelOption {
  id: string
  name?: string
  title?: string
}
