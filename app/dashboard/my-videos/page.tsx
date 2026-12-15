"use client"

import React, { useEffect, useMemo, useState } from "react"
import { ExternalLink, Film, Loader2, RefreshCw, Search, Sparkles, Video } from "lucide-react"
import { fetchUnifiedLiveMedia, type UnifiedMediaItem } from "@/lib/live-media"

export default function MyVideosPage() {
  const [items, setItems] = useState<UnifiedMediaItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [tab, setTab] = useState<"all" | "clipped" | "generated" | "published" | "scheduled" | "failed">("all")

  async function loadAll() {
    setLoading(true)
    const data = await fetchUnifiedLiveMedia()
    setItems(data)
    setLoading(false)
  }

  useEffect(() => {
    void loadAll()
  }, [])

  const counts = useMemo(() => {
    return {
      all: items.length,
      clipped: items.filter((i) => i.sourceType === "ai-clipped").length,
      generated: items.filter((i) => i.sourceType === "ai-generated").length,
      published: items.filter((i) => i.status === "published").length,
      scheduled: items.filter((i) => i.status === "scheduled" || i.status === "queued").length,
      failed: items.filter((i) => i.status === "failed").length,
    }
  }, [items])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (search.trim() && !item.title.toLowerCase().includes(search.toLowerCase())) return false
      if (tab === "clipped") return item.sourceType === "ai-clipped"
      if (tab === "generated") return item.sourceType === "ai-generated"
      if (tab === "published") return item.status === "published"
      if (tab === "scheduled") return item.status === "scheduled" || item.status === "queued"
      if (tab === "failed") return item.status === "failed"
      return true
    })
  }, [items, search, tab])

  const tabs = [
    { key: "all" as const, label: "All videos", count: counts.all },
    { key: "clipped" as const, label: "AI Clipped Shorts", count: counts.clipped },
    { key: "generated" as const, label: "AI Generated", count: counts.generated },
    { key: "published" as const, label: "Live / Posted", count: counts.published },
    { key: "scheduled" as const, label: "Scheduled / Pending", count: counts.scheduled },
    { key: "failed" as const, label: "Failed", count: counts.failed },
  ]

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My Videos & Live Posts</h1>
          <p className="text-sm text-muted-foreground">
            Synced directly with your live YouTube, Instagram, and Auto-Clip studio endpoints.
          </p>
        </div>
        <button
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh Live Data
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search videos or clips..."
          className="w-full rounded-lg border bg-background py-2 pl-9 pr-3 text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-xl border p-4 text-left transition ${
              tab === t.key ? "border-primary bg-primary/5" : "bg-card hover:bg-accent/50"
            }`}
          >
            <div className="text-xs text-muted-foreground">{t.label}</div>
            <div className="mt-1 text-2xl font-bold">{loading ? "..." : t.count}</div>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading live videos...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          No videos found in this category.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div key={item.id} className="flex flex-col justify-between rounded-xl border bg-card p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      item.status === "published"
                        ? "bg-emerald-500/15 text-emerald-600"
                        : item.status === "failed"
                          ? "bg-red-500/15 text-red-600"
                          : "bg-amber-500/15 text-amber-600"
                    }`}
                  >
                    {item.status === "published"
                      ? "Live / Posted"
                      : item.status === "failed"
                        ? "Failed"
                        : "Scheduled / Pending"}
                  </span>
                  <span className="text-xs uppercase text-muted-foreground">{item.platform}</span>
                </div>

                <h3 className="mt-3 line-clamp-2 font-semibold">{item.title}</h3>

                <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    {item.sourceType === "ai-clipped" ? <Sparkles className="h-3.5 w-3.5" /> : <Film className="h-3.5 w-3.5" />}
                    {item.sourceType === "channel-live"
                      ? "Channel Live"
                      : item.sourceType === "ai-clipped"
                        ? "AI Clipped"
                        : "AI Generated"}
                  </span>
                  <span>{item.views.toLocaleString()} views</span>
                </div>
              </div>

              {item.videoUrl && (
                <a
                  href={item.videoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  <Video className="h-3.5 w-3.5" />
                  {item.status === "published" ? "Watch Live Post" : "Preview Clip"}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
