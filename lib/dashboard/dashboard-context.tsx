"use client"

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useAuth } from "@/lib/auth-context"
import { store } from "@/lib/store"
import {
  dedupeClips,
  formatCompactCount,
  normalizeRawRecordToClip,
} from "./normalizers"
import type {
  ActivityLogEntry,
  AutomationGuardConfig,
  ChannelOption,
  QueueItemStatus,
  RecentPublishedVideo,
  ScheduledClipItem,
  UnifiedTelemetry,
} from "./types"

const DEFAULT_GUARDS: AutomationGuardConfig = {
  blockDuplicateSha256: true,
  audioFirstSceneLock: true,
  autoRetryFailedUploads: true,
  targetLufs: -14,
  maxDailyShorts: 4,
}

interface DashboardContextValue {
  displayName: string
  activeChannelLabel: string
  channels: ChannelOption[]
  selectedChannel: string
  selectChannel: (id: string) => void
  clips: ScheduledClipItem[]
  recentVideos: RecentPublishedVideo[]
  telemetry: UnifiedTelemetry
  loading: boolean
  syncing: boolean
  refresh: () => Promise<void>
  pushClip: (clip: ScheduledClipItem) => void
  changeStatus: (id: string, status: QueueItemStatus) => void
  publishAllDue: () => void
  updateClip: (id: string, patch: Partial<ScheduledClipItem>) => void
  adjustTrim: (id: string, deltaSec: number) => void
  deleteClip: (id: string) => void
  assignToDay: (id: string, dayNum: number) => void
  clearPublished: () => void
  exportCsv: () => void
  guards: AutomationGuardConfig
  updateGuards: (next: AutomationGuardConfig) => void
  activityLogs: ActivityLogEntry[]
  appendActivity: (action: string, detail: string, status?: ActivityLogEntry["status"]) => void
  existingHashes: Set<string>
  isAdmin: boolean
  isPaid: boolean
  freeRemaining: number
  totalGeneratable: number
  planLabel: string
}

const DashboardContext = createContext<DashboardContextValue | null>(null)

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth() as Record<string, any>
  const user = auth?.user
  const isAdmin = Boolean(auth?.isAdmin ?? user?.isAdmin ?? user?.role === "admin")
  const isPaid = Boolean(auth?.isPaid ?? user?.isPaid ?? (user?.plan && user.plan !== "free"))
  const freeRemaining = Number(auth?.freeRemaining ?? user?.freeRemaining ?? 3)
  const totalGeneratable = Number(auth?.totalGeneratable ?? user?.totalGeneratable ?? user?.credits ?? freeRemaining)
  const [clips, setClips] = useState<ScheduledClipItem[]>([])
  const [channels, setChannels] = useState<ChannelOption[]>([])
  const [selectedChannel, setSelectedChannel] = useState("")
  const [ytStats, setYtStats] = useState<{
    connected: boolean
    subscribers: number
    totalViews: number
    watchTimeMinutes: number
  }>({ connected: false, subscribers: 0, totalViews: 0, watchTimeMinutes: 0 })
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [hiddenPublishedIds, setHiddenPublishedIds] = useState<Set<string>>(new Set())
  const [guards, setGuards] = useState<AutomationGuardConfig>(DEFAULT_GUARDS)
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([])
  const lastSyncTsRef = useRef<number>(0)

  const appendActivity = useCallback(
    (action: string, detail: string, status: ActivityLogEntry["status"] = "info") => {
      setActivityLogs((prev) => [
        {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          action,
          detail,
          status,
        },
        ...prev.slice(0, 29),
      ])
    },
    []
  )

  const refresh = useCallback(async () => {
    setSyncing(true)
    try {
      const storedVideos = typeof store?.getVideos === "function" ? await store.getVideos() : []
      const fromStore = Array.isArray(storedVideos)
        ? storedVideos.map((v) =>
            normalizeRawRecordToClip(v as unknown as Record<string, unknown>, "store-video")
          )
        : []

      let fromApi: ScheduledClipItem[] = []
      try {
        const res = await fetch("/api/hypit/auto-clip", { cache: "no-store" })
        if (res.ok) {
          const data = await res.json()
          const rawList = Array.isArray(data?.clips)
            ? data.clips
            : Array.isArray(data?.videos)
              ? data.videos
              : []
          fromApi = rawList.map((item: Record<string, unknown>) =>
            normalizeRawRecordToClip(item, "hypit")
          )
        }
      } catch {
        // Optional endpoint fallback
      }

      try {
        const chRes = await fetch("/api/youtube/status", { cache: "no-store" })
        if (chRes.ok) {
          const chData = await chRes.json()
          const list: ChannelOption[] = Array.isArray(chData?.channels) ? chData.channels : []
          setChannels(list)
          if (list.length > 0) {
            setSelectedChannel((prev) => prev || list[0].id)
          }
          setYtStats({
            connected: Boolean(chData?.connected || list.length > 0),
            subscribers: Number(chData?.subscribers || chData?.subscriberCount || 0),
            totalViews: Number(chData?.totalViews || chData?.viewCount || 0),
            watchTimeMinutes: Number(chData?.watchTimeMinutes || 0),
          })
        }
      } catch {
        // Channel status fallback
      }

      setClips((prev) => {
        const localOnly = prev.filter((c) => c.backendSource === "local")
        return dedupeClips([...fromApi, ...fromStore, ...localOnly])
      })
      const nowIso = new Date().toISOString()
      setLastSyncedAt(nowIso)
      lastSyncTsRef.current = Date.now()
    } finally {
      setLoading(false)
      setSyncing(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const onFocus = () => {
      if (Date.now() - lastSyncTsRef.current > 30_000) {
        void refresh()
      }
    }
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [refresh])

  const visibleClips = useMemo(
    () => clips.filter((c) => !hiddenPublishedIds.has(c.id)),
    [clips, hiddenPublishedIds]
  )

  const pushClip = useCallback(
    (clip: ScheduledClipItem) => {
      const localClip: ScheduledClipItem = { ...clip, backendSource: "local" }
      setClips((prev) => dedupeClips([localClip, ...prev]))
      appendActivity("Clip Queued", `${clip.title} (${clip.platform})`, "success")
    },
    [appendActivity]
  )

  const changeStatus = useCallback(
    (id: string, status: QueueItemStatus) => {
      setClips((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                status,
                viewsEstimate: status === "published" ? "Live" : c.viewsEstimate,
              }
            : c
        )
      )
      appendActivity(
        status === "published" ? "Published Clip" : `Status -> ${status}`,
        `Clip ${id}`,
        "success"
      )
    },
    [appendActivity]
  )

  const publishAllDue = useCallback(() => {
    setClips((prev) =>
      prev.map((c) => (c.status === "ready" ? { ...c, status: "published" } : c))
    )
    appendActivity("Batch Publish", "Published all ready clips", "success")
  }, [appendActivity])

  const updateClip = useCallback((id: string, patch: Partial<ScheduledClipItem>) => {
    setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }, [])

  const adjustTrim = useCallback((id: string, deltaSec: number) => {
    setClips((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c
        const nextEnd = Math.max(c.trimStartSec + 5, Math.min(180, c.trimEndSec + deltaSec))
        return { ...c, trimEndSec: nextEnd, durationSec: nextEnd - c.trimStartSec }
      })
    )
  }, [])

  const deleteClip = useCallback(
    (id: string) => {
      setClips((prev) => prev.filter((c) => c.id !== id))
      appendActivity("Clip Removed", `Deleted ${id}`, "warning")
    },
    [appendActivity]
  )

  const assignToDay = useCallback(
    (id: string, dayNum: number) => {
      setClips((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, calendarDayIndex: dayNum, scheduledFor: `Day ${dayNum} · 19:00 IST` }
            : c
        )
      )
      appendActivity("Calendar Assigned", `Moved ${id} to Day ${dayNum}`, "info")
    },
    [appendActivity]
  )

  const clearPublished = useCallback(() => {
    setHiddenPublishedIds((prev) => {
      const next = new Set(prev)
      clips.forEach((c) => {
        if (c.status === "published") next.add(c.id)
      })
      return next
    })
  }, [clips])

  const exportCsv = useCallback(() => {
    const header = "Title,Platform,Status,Views,VerifiedWatchMinutes,EstWatchMinutes\n"
    const rows = visibleClips
      .map(
        (c) =>
          `"${c.title.replace(/"/g, '""')}",${c.platform},${c.status},${c.viewsCount},${c.watchMinutes},${c.estimatedWatchMinutes}`
      )
      .join("\n")
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `creator-analytics-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [visibleClips])

  const recentVideos = useMemo<RecentPublishedVideo[]>(
    () =>
      visibleClips
        .filter((c) => c.status === "published")
        .map((c) => ({
          id: c.id,
          title: c.title,
          platform: c.platform,
          publishedAt: c.scheduledFor,
          viewsCount: c.viewsCount,
          viewsLabel: `${formatCompactCount(c.viewsCount)} views`,
          likesCount: c.likesCount,
          durationLabel: `${c.durationSec}s`,
          status: "Published",
        })),
    [visibleClips]
  )

  const telemetry = useMemo<UnifiedTelemetry>(() => {
    const posted = visibleClips.filter((c) => c.status === "published")
    const scheduled = visibleClips.filter((c) => c.status !== "published")
    const clipViews = visibleClips.reduce((s, c) => s + c.viewsCount, 0)
    const clipWatchMins = visibleClips.reduce((s, c) => s + c.watchMinutes, 0)
    const totalViews = Math.max(ytStats.totalViews, clipViews)
    const watchTimeMinutes = Math.max(ytStats.watchTimeMinutes, clipWatchMins)
    const watchTimeHours = Math.round((watchTimeMinutes / 60) * 10) / 10
    const avgViewsPerVideo =
      posted.length > 0 ? Math.round(totalViews / posted.length) : 0

    return {
      videosCount: visibleClips.length,
      postedVideosCount: posted.length,
      scheduledVideosCount: scheduled.length,
      totalViews,
      watchTimeMinutes,
      watchTimeHours,
      subscribers: ytStats.subscribers,
      avgViewsPerVideo,
      avgEngagementPct: totalViews > 0 ? 4.8 : 0,
      monetizationTargetHours: 4000,
      monetizationTargetSubs: 1000,
      connected: ytStats.connected,
      sourceLabel: ytStats.connected ? "YouTube API Verified" : "Workspace Telemetry",
      lastSyncedAt,
    }
  }, [visibleClips, ytStats, lastSyncedAt])

  const existingHashes = useMemo(
    () => new Set(clips.map((c) => c.sha256)),
    [clips]
  )

  const activeChannelLabel = useMemo(() => {
    const found = channels.find((c) => c.id === selectedChannel)
    return found?.name || found?.title || "Primary Creator Channel"
  }, [channels, selectedChannel])

  const displayName = user?.name || user?.email?.split("@")[0] || "Creator"
  const planLabel = isAdmin ? "Admin Unlimited" : isPaid ? "Creator Pro" : "Free Starter"

  return (
    <DashboardContext.Provider
      value={{
        displayName,
        activeChannelLabel,
        channels,
        selectedChannel,
        selectChannel: setSelectedChannel,
        clips: visibleClips,
        recentVideos,
        telemetry,
        loading,
        syncing,
        refresh,
        pushClip,
        changeStatus,
        publishAllDue,
        updateClip,
        adjustTrim,
        deleteClip,
        assignToDay,
        clearPublished,
        exportCsv,
        guards,
        updateGuards: setGuards,
        activityLogs,
        appendActivity,
        existingHashes,
        isAdmin: Boolean(isAdmin),
        isPaid: Boolean(isPaid),
        freeRemaining: Number(freeRemaining ?? 0),
        totalGeneratable: Number(totalGeneratable ?? 0),
        planLabel,
      }}
    >
      {children}
    </DashboardContext.Provider>
  )
}

export function useDashboard() {
  const ctx = useContext(DashboardContext)
  if (!ctx) throw new Error("useDashboard must be used inside DashboardProvider")
  return ctx
}

