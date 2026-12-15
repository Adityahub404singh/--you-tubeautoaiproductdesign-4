import type {
  ClipPlatform,
  QueueItemStatus,
  ScheduledClipItem,
  VideoCategoryMode,
} from "./types"

export function computePseudoSha256(seed: string): string {
  const clean = seed.trim() || "hypit-default-seed"
  let h1 = 0xdeadbeef ^ clean.length
  let h2 = 0x41c6ce57 ^ clean.length
  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  const partA = (h1 >>> 0).toString(16).padStart(8, "0")
  const partB = (h2 >>> 0).toString(16).padStart(8, "0")
  return `${partA}${partB}${partA.split("").reverse().join("")}${partB.split("").reverse().join("")}`
}

export function formatCompactCount(num: number): string {
  const n = Math.max(0, Math.round(num || 0))
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toLocaleString()
}

export function formatRelativeTime(isoOrDate: string | null): string {
  if (!isoOrDate) return "Just now"
  const ts = Date.parse(isoOrDate)
  if (Number.isNaN(ts)) return isoOrDate
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 30) return "Just now"
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return new Date(ts).toLocaleDateString()
}

function normalizePlatform(raw: unknown): ClipPlatform {
  const val = String(raw || "").toLowerCase()
  if (val.includes("both")) return "Both"
  if (val.includes("insta") || val.includes("reel")) return "Instagram Reels"
  return "YouTube Shorts"
}

function normalizeStatus(raw: unknown): QueueItemStatus {
  const val = String(raw || "").toLowerCase()
  if (val === "published" || val === "posted" || val === "live" || val === "completed") return "published"
  if (val === "paused" || val === "draft") return "paused"
  if (val === "rendering" || val === "processing") return "rendering"
  if (val === "ready") return "ready"
  return "queued"
}

export function normalizeRawRecordToClip(
  raw: Record<string, unknown>,
  backendSource: "hypit" | "store-video" | "local" = "store-video"
): ScheduledClipItem {
  const id = String(raw.id || raw._id || `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
  const title = String(raw.title || raw.topic || "Untitled AI Short").trim()
  const platform = normalizePlatform(raw.platform || raw.destination)
  const status = normalizeStatus(raw.status)
  const durationSec = Math.max(5, Number(raw.durationSec || raw.duration || 30))
  const viewsCount = Math.max(0, Number(raw.viewsCount || raw.views || 0))
  const likesCount = Math.max(0, Number(raw.likesCount || raw.likes || 0))
  const commentsCount = Math.max(0, Number(raw.commentsCount || raw.comments || 0))
  const watchMinutes = Math.max(0, Number(raw.watchMinutes || raw.watchTimeMinutes || 0))
  const estimatedWatchMinutes =
    watchMinutes > 0 ? 0 : Math.round((viewsCount * Math.min(durationSec, 45) * 0.65) / 60)

  const rawDate = raw.scheduledFor || raw.scheduledAt || raw.publishedAt || raw.createdAt
  const parsedTs = rawDate ? Date.parse(String(rawDate)) : NaN
  const dayFromRaw = Number(raw.calendarDayIndex)
  const calendarDayIndex =
    Number.isFinite(dayFromRaw) && dayFromRaw >= 1 && dayFromRaw <= 31
      ? dayFromRaw
      : !Number.isNaN(parsedTs)
        ? new Date(parsedTs).getDate()
        : null

  return {
    id,
    backendSource,
    publishId: raw.publishId ? String(raw.publishId) : undefined,
    title,
    description: raw.description ? String(raw.description) : raw.script ? String(raw.script) : "",
    sourceType: String(raw.sourceType || "").toLowerCase().includes("clip")
      ? "AI Clipped"
      : "AI Generated",
    sourceLabel: String(raw.sourceLabel || backendSource),
    category: (raw.category as VideoCategoryMode) || "AI Video",
    language: (raw.language as "Hinglish" | "Hindi" | "English") || "Hinglish",
    aspectRatio: (raw.aspectRatio as "9:16" | "16:9" | "1:1") || "9:16",
    durationSec,
    scheduledFor: raw.scheduledFor ? String(raw.scheduledFor) : "Today · 19:00 IST",
    scheduledTs: Number.isNaN(parsedTs) ? null : parsedTs,
    calendarDayIndex,
    platform,
    status,
    hookScore: Math.min(100, Math.max(60, Number(raw.hookScore || 92))),
    sha256: raw.sha256 ? String(raw.sha256) : computePseudoSha256(`${title}|${platform}`),
    viewsCount,
    likesCount,
    commentsCount,
    watchMinutes,
    estimatedWatchMinutes,
    viewsEstimate: viewsCount > 0 ? formatCompactCount(viewsCount) : status === "published" ? "0" : "Queued",
    thumbnailHeadline: String(raw.thumbnailHeadline || title.slice(0, 22).toUpperCase()),
    thumbnailSubtext: String(raw.thumbnailSubtext || platform),
    trimStartSec: Math.max(0, Number(raw.trimStartSec || 0)),
    trimEndSec: Math.max(5, Number(raw.trimEndSec || durationSec)),
    videoUrl: raw.videoUrl ? String(raw.videoUrl) : undefined,
    thumbnailUrl: raw.thumbnailUrl ? String(raw.thumbnailUrl) : undefined,
    rawCreatedAt: raw.createdAt ? String(raw.createdAt) : undefined,
  }
}

export function dedupeClips(items: ScheduledClipItem[]): ScheduledClipItem[] {
  const map = new Map<string, ScheduledClipItem>()
  for (const item of items) {
    const cleanTitle = item.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
    const key = item.publishId ? `pub:${item.publishId}` : `t:${cleanTitle}::${item.platform}`
    const existing = map.get(key)
    if (!existing) {
      map.set(key, item)
    } else {
      const winner =
        item.status === "published" && existing.status !== "published" ? item : existing
      map.set(key, {
        ...winner,
        viewsCount: Math.max(existing.viewsCount, item.viewsCount),
        likesCount: Math.max(existing.likesCount, item.likesCount),
        commentsCount: Math.max(existing.commentsCount, item.commentsCount),
        watchMinutes: Math.max(existing.watchMinutes, item.watchMinutes),
        estimatedWatchMinutes: Math.max(existing.estimatedWatchMinutes, item.estimatedWatchMinutes),
      })
    }
  }
  return Array.from(map.values())
}
