export interface UnifiedMediaItem {
  id: string
  title: string
  platform: "youtube" | "instagram" | "both"
  sourceType: "ai-clipped" | "ai-generated" | "channel-live"
  status: "published" | "scheduled" | "queued" | "failed"
  videoUrl: string
  thumbnailUrl?: string
  youtubeVideoId?: string
  instagramMediaId?: string
  scheduledAt?: string
  publishedAt?: string
  views: number
  likes: number
}

function extractArray(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
  if (!payload || typeof payload !== "object") return []
  const obj = payload as Record<string, unknown>
  const nestedChannel = (obj.channel && typeof obj.channel === "object" ? obj.channel : {}) as Record<string, unknown>
  const nestedData = (obj.data && typeof obj.data === "object" ? obj.data : {}) as Record<string, unknown>

  const candidates = [
    obj.videos,
    obj.recentVideos,
    obj.uploads,
    obj.media,
    obj.reels,
    obj.posts,
    obj.queue,
    obj.clips,
    obj.items,
    obj.projects,
    obj.schedules,
    nestedChannel.videos,
    nestedChannel.recentVideos,
    nestedData.videos,
    nestedData.items,
    nestedData.media,
  ]

  for (const list of candidates) {
    if (Array.isArray(list)) {
      return list.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
    }
  }
  return []
}

function isVerifiedLivePost(raw: Record<string, unknown>, fromLiveChannelEndpoint: boolean): boolean {
  if (fromLiveChannelEndpoint) return true
  const state = String(raw.state || raw.status || "").toLowerCase()
  const url = String(raw.videoUrl || raw.url || raw.permalink || raw.watchUrl || "")
  const hasPlatformId = Boolean(
    raw.youtubeVideoId ||
      raw.ytVideoId ||
      raw.instagramMediaId ||
      raw.igMediaId ||
      raw.publishedVideoId ||
      /youtube\.com\/(watch|shorts)|youtu\.be\/|instagram\.com\/(reel|p)\//i.test(url)
  )
  return (state === "published" || state === "posted" || state === "live") && hasPlatformId
}

export async function fetchUnifiedLiveMedia(): Promise<UnifiedMediaItem[]> {
  const endpoints = [
    { key: "yt", url: "/api/youtube/status", isChannelLive: true, defaultPlatform: "youtube" as const },
    { key: "ig", url: "/api/instagram/status", isChannelLive: true, defaultPlatform: "instagram" as const },
    { key: "clip", url: "/api/hypit/auto-clip", isChannelLive: false, defaultPlatform: "youtube" as const },
    { key: "proj", url: "/api/studio/projects", isChannelLive: false, defaultPlatform: "youtube" as const },
    { key: "sched", url: "/api/studio/schedule", isChannelLive: false, defaultPlatform: "youtube" as const },
  ]

  const results = await Promise.allSettled(
    endpoints.map(async (ep) => {
      const res = await fetch(ep.url, { cache: "no-store" })
      if (!res.ok) return { ep, rows: [] as Record<string, unknown>[] }
      const json = await res.json().catch(() => ({}))
      return { ep, rows: extractArray(json) }
    })
  )

  const byKey = new Map<string, UnifiedMediaItem>()

  for (const r of results) {
    if (r.status !== "fulfilled") continue
    const { ep, rows } = r.value

    rows.forEach((raw, idx) => {
      const ytId = String(raw.youtubeVideoId || raw.ytVideoId || (ep.key === "yt" ? raw.id || raw.videoId || "" : ""))
      const igId = String(raw.instagramMediaId || raw.igMediaId || (ep.key === "ig" ? raw.id || raw.mediaId || "" : ""))
      const rawId = String(raw.id || raw._id || raw.clipId || raw.file || `${ep.key}_${idx}`)
      const rawUrl = String(
        raw.videoUrl ||
          raw.url ||
          raw.permalink ||
          (ytId ? `https://www.youtube.com/watch?v=${ytId}` : "") ||
          (raw.file ? `/api/hypit/stream?file=${encodeURIComponent(String(raw.file))}` : "")
      )
      const title = String(raw.title || raw.caption || raw.name || raw.topic || `Clip ${idx + 1}`).trim()
      const rawState = String(raw.state || raw.status || "").toLowerCase()

      const live = isVerifiedLivePost(raw, ep.isChannelLive)
      const status: UnifiedMediaItem["status"] = live
        ? "published"
        : rawState === "failed" || rawState === "error"
          ? "failed"
          : raw.scheduledAt || raw.scheduleTime || rawState === "scheduled"
            ? "scheduled"
            : "queued"

      const platRaw = String(raw.platform || ep.defaultPlatform).toLowerCase()
      const platform: UnifiedMediaItem["platform"] =
        platRaw.includes("both") || (ytId && igId)
          ? "both"
          : platRaw.includes("insta") || igId || ep.key === "ig"
            ? "instagram"
            : "youtube"

      const sourceType: UnifiedMediaItem["sourceType"] = ep.isChannelLive
        ? "channel-live"
        : ep.key === "clip" || String(raw.type || "").toLowerCase().includes("clip")
          ? "ai-clipped"
          : "ai-generated"

      const dedupeKey = ytId ? `yt:${ytId}` : igId ? `ig:${igId}` : `${ep.key}:${rawId}`
      const existing = byKey.get(dedupeKey)

      const item: UnifiedMediaItem = {
        id: existing?.id || rawId,
        title: title || existing?.title || "Untitled Video",
        platform: existing && existing.platform !== platform ? "both" : platform,
        sourceType: existing?.sourceType || sourceType,
        status: existing?.status === "published" || status === "published" ? "published" : status,
        videoUrl: rawUrl || existing?.videoUrl || "",
        thumbnailUrl: String(raw.thumbnailUrl || raw.thumbnail || raw.coverUrl || existing?.thumbnailUrl || "") || undefined,
        youtubeVideoId: ytId || existing?.youtubeVideoId,
        instagramMediaId: igId || existing?.instagramMediaId,
        scheduledAt: String(raw.scheduledAt || raw.scheduleTime || existing?.scheduledAt || "") || undefined,
        publishedAt: String(raw.publishedAt || raw.postedAt || raw.createdAt || existing?.publishedAt || "") || undefined,
        views: Math.max(Number(raw.viewsCount || raw.views || raw.viewCount || 0), existing?.views || 0),
        likes: Math.max(Number(raw.likes || raw.likeCount || 0), existing?.likes || 0),
      }

      byKey.set(dedupeKey, item)
    })
  }

  return Array.from(byKey.values())
}
