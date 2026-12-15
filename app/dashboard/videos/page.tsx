"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  Clapperboard,
  Film,
  Loader2,
  Plus,
  Save,
  Search,
  Video,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useDashboard } from "@/lib/dashboard/dashboard-context"
import type { ClipPlatform, ScheduledClipItem } from "@/lib/dashboard/types"

type FilterMode = "all" | "posted" | "scheduled" | "clipped" | "generated"

export default function VideosLibraryPage() {
  const {
    clips,
    loading,
    changeStatus,
    updateClip,
    adjustTrim,
    deleteClip,
  } = useDashboard()

  const [filterMode, setFilterMode] = useState<FilterMode>("all")
  const [platformFilter, setPlatformFilter] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [editingItem, setEditingItem] = useState<ScheduledClipItem | null>(null)
  const [draftTitle, setDraftTitle] = useState("")
  const [draftSchedule, setDraftSchedule] = useState("")
  const [draftPlatform, setDraftPlatform] = useState<ClipPlatform>("YouTube Shorts")

  const counts = useMemo(
    () => ({
      total: clips.length,
      posted: clips.filter((c) => c.status === "published").length,
      scheduled: clips.filter((c) => c.status !== "published").length,
      clipped: clips.filter((c) => c.sourceType === "AI Clipped").length,
      generated: clips.filter((c) => c.sourceType === "AI Generated").length,
    }),
    [clips]
  )

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return clips.filter((item) => {
      const tabOk =
        filterMode === "all"
          ? true
          : filterMode === "posted"
            ? item.status === "published"
            : filterMode === "scheduled"
              ? item.status !== "published"
              : filterMode === "clipped"
                ? item.sourceType === "AI Clipped"
                : item.sourceType === "AI Generated"

      const platOk =
        platformFilter === "all" ||
        item.platform.toLowerCase().includes(platformFilter.toLowerCase())

      const textOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q)

      return tabOk && platOk && textOk
    })
  }, [clips, filterMode, platformFilter, searchQuery])

  const openEditor = (clip: ScheduledClipItem) => {
    setEditingItem(clip)
    setDraftTitle(clip.title)
    setDraftSchedule(clip.scheduledFor)
    setDraftPlatform(clip.platform)
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6 lg:flex-row lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Video className="h-3.5 w-3.5" />
            Content Library · {counts.total} Videos
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">My Videos</h1>
        </div>

        <Button asChild size="sm" className="gap-1.5">
          <Link href="/dashboard/create">
            <Plus className="h-4 w-4" />
            Create Video
          </Link>
        </Button>
      </section>

      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All (${counts.total})` },
              { id: "posted", label: `Published (${counts.posted})` },
              { id: "scheduled", label: `Scheduled (${counts.scheduled})` },
              { id: "clipped", label: `AI Clipped (${counts.clipped})` },
              { id: "generated", label: `AI Generated (${counts.generated})` },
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1">
            {[
              { id: "all", label: "All Platforms" },
              { id: "YouTube", label: "YouTube" },
              { id: "Instagram", label: "Instagram" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlatformFilter(p.id)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                  platformFilter === p.id
                    ? "border-purple-500/50 bg-purple-500/15 text-purple-300"
                    : "bg-background text-muted-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs lg:w-56">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search videos..."
              className="w-full bg-transparent outline-none"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading your videos...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed bg-card p-6 text-center">
          <Clapperboard className="mb-2 h-6 w-6 text-muted-foreground" />
          <p className="text-sm font-semibold">No videos match this filter</p>
          <Button asChild size="sm" className="mt-3 gap-1.5">
            <Link href="/dashboard/create">Create New Video</Link>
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
                className="flex flex-col justify-between rounded-2xl border bg-card p-4 transition hover:border-primary/40"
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
                    <span className="rounded bg-muted px-2 py-0.5 font-medium text-foreground">
                      {clip.platform}
                    </span>
                    <span>{clip.scheduledFor}</span>
                  </div>

                  {clip.description && (
                    <p className="line-clamp-2 rounded-lg border bg-background/70 p-2.5 text-xs text-muted-foreground">
                      {clip.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
                  <span className="rounded-md bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-400">
                    Hook {clip.hookScore}/100
                  </span>

                  <div className="flex items-center gap-1.5">
                    {!isPosted && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => changeStatus(clip.id, "published")}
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
            <div className="flex items-start justify-between border-b pb-3">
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
                    onChange={(e) => setDraftPlatform(e.target.value as ClipPlatform)}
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
                  onClick={() => adjustTrim(editingItem.id, -2)}
                >
                  -2s Trim
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => adjustTrim(editingItem.id, 2)}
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
                    updateClip(editingItem.id, {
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
                      changeStatus(editingItem.id, "published")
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
                    deleteClip(editingItem.id)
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
    </div>
  )
}
