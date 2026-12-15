"use client"

import React, { useMemo, useState } from "react"
import Link from "next/link"
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useDashboard } from "@/lib/dashboard/dashboard-context"
import type { QueueItemStatus } from "@/lib/dashboard/types"

export default function CalendarAndQueuePage() {
  const {
    clips,
    activeChannelLabel,
    assignToDay,
    changeStatus,
    publishAllDue,
    adjustTrim,
    deleteClip,
    clearPublished,
  } = useDashboard()

  const [selectedDay, setSelectedDay] = useState<number>(() =>
    Math.min(31, Math.max(1, new Date().getDate()))
  )
  const [statusFilter, setStatusFilter] = useState<"all" | QueueItemStatus>("all")
  const [searchTerm, setSearchTerm] = useState("")

  const { dayMap, unscheduledItems } = useMemo(() => {
    const map = new Map<number, typeof clips>()
    for (let d = 1; d <= 31; d++) map.set(d, [])
    const unscheduled: typeof clips = []

    clips.forEach((item) => {
      if (
        typeof item.calendarDayIndex === "number" &&
        item.calendarDayIndex >= 1 &&
        item.calendarDayIndex <= 31
      ) {
        map.get(item.calendarDayIndex)!.push(item)
      } else {
        unscheduled.push(item)
      }
    })
    return { dayMap: map, unscheduledItems: unscheduled }
  }, [clips])

  const selectedDayItems = dayMap.get(selectedDay) || []

  const filteredQueue = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return clips.filter((item) => {
      const stOk = statusFilter === "all" || item.status === statusFilter
      const qOk =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.platform.toLowerCase().includes(q)
      return stOk && qOk
    })
  }, [clips, statusFilter, searchTerm])

  const counts = useMemo(
    () => ({
      all: clips.length,
      queued: clips.filter((i) => i.status === "queued").length,
      ready: clips.filter((i) => i.status === "ready").length,
      published: clips.filter((i) => i.status === "published").length,
      paused: clips.filter((i) => i.status === "paused").length,
    }),
    [clips]
  )

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6 lg:flex-row lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {activeChannelLabel} · Schedule &amp; Queue
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
            Publishing Calendar &amp; Queue
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {counts.ready > 0 && (
            <Button type="button" size="sm" variant="secondary" onClick={publishAllDue}>
              Publish Due ({counts.ready})
            </Button>
          )}
          <Button asChild size="sm" className="gap-1.5">
            <Link href="/dashboard/create">
              <Plus className="h-4 w-4" />
              Schedule New Clip
            </Link>
          </Button>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Monthly Schedule Grid (Days 01 – 31)</h2>
          <span className="text-xs text-muted-foreground">
            {unscheduledItems.length} unscheduled clip(s)
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 md:grid-cols-10">
          {Array.from({ length: 31 }, (_, idx) => idx + 1).map((dayNum) => {
            const list = dayMap.get(dayNum) || []
            const isSelected = dayNum === selectedDay
            const allPublished = list.length > 0 && list.every((i) => i.status === "published")

            return (
              <button
                key={dayNum}
                type="button"
                onClick={() => setSelectedDay(dayNum)}
                className={`flex flex-col justify-between rounded-xl border p-2 text-left transition ${
                  isSelected
                    ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                    : list.length > 0
                      ? "bg-background hover:border-foreground/30"
                      : "bg-background/40 opacity-75 hover:opacity-100"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold">
                    {String(dayNum).padStart(2, "0")}
                  </span>
                  {list.length > 0 && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        allPublished ? "bg-emerald-400" : "bg-amber-400"
                      }`}
                    />
                  )}
                </div>
                <span className="mt-1.5 truncate text-[10px] text-muted-foreground">
                  {list.length > 0 ? `${list.length} post${list.length > 1 ? "s" : ""}` : "Open"}
                </span>
              </button>
            )
          })}
        </div>

        <div className="space-y-3 rounded-xl border bg-background/70 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
            <CalendarDays className="h-4 w-4 text-primary" />
            <span>
              Day {String(selectedDay).padStart(2, "0")} · {selectedDayItems.length} Scheduled
            </span>
          </div>

          {selectedDayItems.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
              <span>No clip scheduled for Day {String(selectedDay).padStart(2, "0")}.</span>
              {unscheduledItems.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => assignToDay(unscheduledItems[0].id, selectedDay)}
                  className="h-7 text-xs"
                >
                  Assign &ldquo;{unscheduledItems[0].title.slice(0, 24)}…&rdquo; to Day{" "}
                  {selectedDay}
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
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-cyan-400">
                      {clip.platform}
                    </span>
                    <p className="mt-1 truncate font-semibold">{clip.title}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {clip.status !== "published" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => changeStatus(clip.id, "published")}
                        className="h-7 px-2.5 text-[11px]"
                      >
                        Publish
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteClip(clip.id)}
                      className="rounded border border-red-500/20 bg-red-500/10 p-1 text-red-400 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold">Publishing Queue ({clips.length})</h2>
            <p className="text-xs text-muted-foreground">
              Trim duration, pause, or publish individual clips immediately.
            </p>
          </div>
          {counts.published > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearPublished}
              className="text-xs text-muted-foreground"
            >
              Clear Published View
            </Button>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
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
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  statusFilter === tab.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground"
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
              placeholder="Search queue..."
              className="w-full bg-transparent outline-none"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredQueue.map((item) => {
            const effectiveDuration = Math.max(5, item.trimEndSec - item.trimStartSec)
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border bg-background/70 p-4 md:flex-row md:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-full border px-2 py-0.5 font-semibold capitalize">
                      {item.status}
                    </span>
                    <span className="rounded bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                      {item.platform}
                    </span>
                    <span className="font-mono text-muted-foreground">{item.aspectRatio}</span>
                    {item.calendarDayIndex && (
                      <span className="text-muted-foreground">Day {item.calendarDayIndex}</span>
                    )}
                  </div>
                  <p className="truncate text-sm font-bold">{item.title}</p>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {effectiveDuration}s
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {item.scheduledFor}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <div className="inline-flex items-center rounded-lg border bg-card">
                    <button
                      type="button"
                      onClick={() => adjustTrim(item.id, -2)}
                      className="px-2 py-1 text-xs hover:bg-muted"
                    >
                      -2s
                    </button>
                    <span className="px-2 font-mono text-[11px] text-muted-foreground">Trim</span>
                    <button
                      type="button"
                      onClick={() => adjustTrim(item.id, 2)}
                      className="px-2 py-1 text-xs hover:bg-muted"
                    >
                      +2s
                    </button>
                  </div>

                  {item.status !== "published" && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => changeStatus(item.id, "published")}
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
                      onClick={() => changeStatus(item.id, "paused")}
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
                      onClick={() => changeStatus(item.id, "queued")}
                      className="h-8 gap-1 text-xs"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Resume
                    </Button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => deleteClip(item.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
