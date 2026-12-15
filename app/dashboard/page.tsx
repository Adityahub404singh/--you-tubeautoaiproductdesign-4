"use client"

import React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  Plus,
  RefreshCw,
  Users,
  Video,
  WandSparkles,
  Youtube,
  Zap,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useDashboard } from "@/lib/dashboard/dashboard-context"
import { formatCompactCount, formatRelativeTime } from "@/lib/dashboard/normalizers"
import YouTubeConnect from "@/components/YouTubeConnect"
import VideoGenerateUpload from "@/components/VideoGenerateUpload"

export default function DashboardHomePage() {
  const router = useRouter()
  const {
    displayName,
    activeChannelLabel,
    telemetry,
    clips,
    recentVideos,
    syncing,
    refresh,
    changeStatus,
    isAdmin,
    isPaid,
    freeRemaining,
    totalGeneratable,
  } = useDashboard()

  const upcomingClips = clips.filter((c) => c.status !== "published").slice(0, 4)
  const showFreeLimit = !isAdmin && !isPaid && freeRemaining <= 3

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
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6 lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{activeChannelLabel}</span>
            <span>·</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                telemetry.connected
                  ? "bg-emerald-500/10 text-emerald-400"
                  : "bg-amber-500/10 text-amber-400"
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {telemetry.connected ? "YouTube Live" : "Not Connected"}
            </span>
            <span>·</span>
            <span>Synced {formatRelativeTime(telemetry.lastSyncedAt)}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {displayName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            disabled={syncing}
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync Live"}
          </Button>
          <Button asChild size="sm" className="gap-1.5">
            <Link href="/dashboard/create">
              <Plus className="h-4 w-4" />
              Create Video
            </Link>
          </Button>
        </div>
      </section>

      {showFreeLimit && (
        <section
          className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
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
              <p className="text-sm font-semibold">
                {freeRemaining === 0
                  ? "Free video limit reached"
                  : `${freeRemaining} free video${freeRemaining === 1 ? "" : "s"} remaining`}
              </p>
              <p className="text-xs text-muted-foreground">
                Upgrade your plan to unlock additional generation credits ({totalGeneratable} available).
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => router.push("/upgrade")}>
            <Zap className="mr-1.5 h-3.5 w-3.5" />
            View Plans
          </Button>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Videos</span>
            <Video className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold sm:text-3xl">{telemetry.videosCount}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {telemetry.postedVideosCount} posted · {telemetry.scheduledVideosCount} scheduled
          </p>
        </div>

        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Lifetime Views</span>
            <Eye className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-cyan-400 sm:text-3xl">
            {formatCompactCount(telemetry.totalViews)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Avg {telemetry.avgViewsPerVideo.toLocaleString()} / video
          </p>
        </div>

        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Watch Time</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-400 sm:text-3xl">
            {telemetry.watchTimeHours.toLocaleString()} hrs
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {telemetry.watchTimeMinutes.toLocaleString()} verified mins
          </p>
        </div>

        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Subscribers</span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-400 sm:text-3xl">
            {telemetry.subscribers.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {telemetry.avgEngagementPct}% engagement
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-primary/20 bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-400">
              <Award className="h-3.5 w-3.5" />
              YPP Monetization Goal (4,000 Hrs · 1,000 Subs)
            </span>
            <span className="rounded-full border bg-background px-2.5 py-0.5 font-mono text-[11px] text-emerald-400">
              {telemetry.sourceLabel}
            </span>
          </div>
          {!telemetry.connected && (
            <Button
              type="button"
              size="sm"
              onClick={() => router.push("/dashboard/channels")}
              className="gap-1.5 text-xs"
            >
              <Youtube className="h-3.5 w-3.5" />
              Connect YouTube
            </Button>
          )}
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          <div className="space-y-1.5 rounded-xl border bg-background/70 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Public Watch Time</span>
              <span className="font-mono font-bold text-amber-400">
                {telemetry.watchTimeHours.toLocaleString()} / 4,000 hrs ({watchPct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all"
                style={{ width: `${Math.max(watchPct > 0 ? 3 : 0, watchPct)}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {hoursLeft > 0 ? `${hoursLeft.toLocaleString()} hrs remaining` : "Target unlocked!"}
            </p>
          </div>

          <div className="space-y-1.5 rounded-xl border bg-background/70 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Subscribers</span>
              <span className="font-mono font-bold text-cyan-400">
                {telemetry.subscribers.toLocaleString()} / 1,000 subs ({subsPct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-primary transition-all"
                style={{ width: `${Math.max(subsPct > 0 ? 3 : 0, subsPct)}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {subsLeft > 0 ? `${subsLeft.toLocaleString()} subs left` : "1,000 subs achieved!"}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="space-y-3 rounded-2xl border bg-card p-5 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Quick Video Generator</h2>
              <p className="text-xs text-muted-foreground">
                Generate immediately or open the full storyboard &amp; auto-clip studio.
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
              <Link href="/dashboard/create">
                <WandSparkles className="h-3.5 w-3.5 text-primary" />
                Open Full Studio
              </Link>
            </Button>
          </div>
          <VideoGenerateUpload />
        </section>

        <section className="space-y-3 rounded-2xl border bg-card p-5 xl:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Connected Channels</h2>
              <p className="text-xs text-muted-foreground">YouTube &amp; Instagram OAuth</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => router.push("/dashboard/channels")}
              className="text-xs"
            >
              Manage
              <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </div>
          <YouTubeConnect />
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold">
                Up Next in Queue ({telemetry.scheduledVideosCount})
              </h3>
              <p className="text-xs text-muted-foreground">Ready to publish or scheduled</p>
            </div>
            <Button asChild variant="outline" size="sm" className="text-xs">
              <Link href="/dashboard/calendar">Open Queue</Link>
            </Button>
          </div>

          {upcomingClips.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
              No queued clips right now. Create a new clip in Studio.
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingClips.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border bg-background/70 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        {item.platform}
                      </span>
                      <span className="text-muted-foreground">{item.scheduledFor}</span>
                    </div>
                    <p className="mt-1 truncate font-semibold">{item.title}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => changeStatus(item.id, "published")}
                    className="h-7 shrink-0 px-2.5 text-[11px]"
                  >
                    Publish Now
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold">
                Recently Published ({recentVideos.length})
              </h3>
              <p className="text-xs text-muted-foreground">Live posts on your channel</p>
            </div>
            <Button asChild variant="outline" size="sm" className="text-xs">
              <Link href="/dashboard/videos">All Videos</Link>
            </Button>
          </div>

          {recentVideos.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
              No published videos yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentVideos.slice(0, 4).map((vid) => (
                <div
                  key={vid.id}
                  className="flex items-center justify-between gap-3 rounded-xl border bg-background/70 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                        {vid.platform}
                      </span>
                      <span className="text-muted-foreground">{vid.publishedAt}</span>
                    </div>
                    <p className="mt-1 truncate font-semibold">{vid.title}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-cyan-400">
                    {vid.viewsLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
