"use client"

import React, { useEffect, useState } from "react"
import { Clock, Eye, TrendingUp, Video } from "lucide-react"

export function StatsOverview({ channelId }: { channelId?: string }) {
  const [stats, setStats] = useState({
    videosCount: 0,
    publishedCount: 0,
    totalViews: 0,
    watchHours: 0,
    engagementPct: 0,
    loading: true,
  })

  useEffect(() => {
    let active = true
    async function loadRealStats() {
      try {
        const [ytRes, clipRes] = await Promise.allSettled([
          fetch("/api/youtube/status", { cache: "no-store" }),
          fetch("/api/hypit/auto-clip", { cache: "no-store" }),
        ])

        let views = 0
        let watchHours = 0
        let videosCount = 0
        let publishedCount = 0
        let likes = 0

        if (ytRes.status === "fulfilled" && ytRes.value.ok) {
          const yt = await ytRes.value.json().catch(() => ({}))
          views = Math.max(views, Number(yt?.totalViews || yt?.viewCount || yt?.channel?.viewCount || 0))
          watchHours = Math.max(watchHours, Number(yt?.watchTimeHours || yt?.watchHours || 0))
          videosCount = Math.max(videosCount, Number(yt?.videoCount || yt?.channel?.videoCount || 0))
        }

        if (clipRes.status === "fulfilled" && clipRes.value.ok) {
          const cl = await clipRes.value.json().catch(() => ({}))
          const q = Array.isArray(cl?.queue) ? cl.queue : []
          if (q.length > 0) {
            videosCount = Math.max(videosCount, q.length)
            publishedCount = q.filter((x: any) => ["published", "posted", "live"].includes(String(x?.state || x?.status || "").toLowerCase())).length
            const qViews = q.reduce((s: number, x: any) => s + Number(x?.viewsCount || x?.views || 0), 0)
            const qMins = q.reduce((s: number, x: any) => s + Number(x?.watchMinutes || 0), 0)
            likes = q.reduce((s: number, x: any) => s + Number(x?.likes || x?.likeCount || 0), 0)
            views = Math.max(views, qViews)
            watchHours = Math.max(watchHours, Math.round((qMins / 60) * 100) / 100)
          }
        }

        const engagementPct = views > 0 ? Math.round((likes / views) * 1000) / 10 : 0

        if (active) {
          setStats({
            videosCount,
            publishedCount,
            totalViews: views,
            watchHours,
            engagementPct,
            loading: false,
          })
        }
      } catch {
        if (active) setStats((prev) => ({ ...prev, loading: false }))
      }
    }
    void loadRealStats()
    return () => {
      active = false
    }
  }, [channelId])

  const cards = [
    {
      label: "Live & Queued Videos",
      value: stats.loading ? "..." : String(stats.videosCount),
      sub: `${stats.publishedCount} published on channel`,
      icon: Video,
    },
    {
      label: "Total Real Views",
      value: stats.loading ? "..." : stats.totalViews.toLocaleString(),
      sub: "Synced from YouTube & DB",
      icon: Eye,
    },
    {
      label: "Verified Watch Time",
      value: stats.loading ? "..." : `${stats.watchHours.toLocaleString()} hrs`,
      sub: "Live watch-hour ledger",
      icon: Clock,
    },
    {
      label: "Real Engagement Rate",
      value: stats.loading ? "..." : `${stats.engagementPct}%`,
      sub: stats.totalViews > 0 ? "Likes / Total Views" : "Awaiting channel views",
      icon: TrendingUp,
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon
        return (
          <div key={c.label} className="rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{c.label}</span>
              <Icon className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 text-2xl font-bold">{c.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{c.sub}</p>
          </div>
        )
      })}
    </div>
  )
}
