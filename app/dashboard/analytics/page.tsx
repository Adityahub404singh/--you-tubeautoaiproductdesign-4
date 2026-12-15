"use client"

import React, { useMemo } from "react"
import { Award, BarChart3, Download, Flame } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useDashboard } from "@/lib/dashboard/dashboard-context"

export default function AnalyticsPage() {
  const { clips, telemetry, exportCsv } = useDashboard()

  const rankedVideos = useMemo(() => {
    return [...clips].sort(
      (a, b) => b.viewsCount - a.viewsCount || b.watchMinutes - a.watchMinutes
    )
  }, [clips])

  const watchPct = Math.min(
    100,
    Math.round((telemetry.watchTimeHours / telemetry.monetizationTargetHours) * 1000) / 10
  )
  const subsPct = Math.min(
    100,
    Math.round((telemetry.subscribers / telemetry.monetizationTargetSubs) * 1000) / 10
  )

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6 lg:flex-row lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-400">
            <BarChart3 className="h-3.5 w-3.5" />
            Verified Telemetry · {telemetry.sourceLabel}
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
            Views &amp; Watch-Time Analytics
          </h1>
        </div>

        <Button type="button" size="sm" variant="outline" onClick={exportCsv} className="gap-1.5">
          <Download className="h-4 w-4" />
          Export CSV Report
        </Button>
      </section>

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <p className="text-xs text-muted-foreground">Lifetime Views</p>
          <p className="mt-1.5 text-2xl font-bold text-cyan-400 sm:text-3xl">
            {telemetry.totalViews.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <p className="text-xs text-muted-foreground">Verified Watch Hours</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-400 sm:text-3xl">
            {telemetry.watchTimeHours.toLocaleString()} hrs
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">YPP Progress: {watchPct}%</p>
        </div>
        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <p className="text-xs text-muted-foreground">Subscribers</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-400 sm:text-3xl">
            {telemetry.subscribers.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">YPP Progress: {subsPct}%</p>
        </div>
        <div className="rounded-2xl border bg-card p-4 sm:p-5">
          <p className="text-xs text-muted-foreground">Avg Views / Video</p>
          <p className="mt-1.5 text-2xl font-bold sm:text-3xl">
            {telemetry.avgViewsPerVideo.toLocaleString()}
          </p>
        </div>
      </div>

      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-bold">Per-Video Views &amp; Watch-Time Ledger</h2>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Award className="h-3.5 w-3.5 text-amber-400" />
            Real API watch minutes shown separately from estimates
          </span>
        </div>

        {rankedVideos.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
            No videos found in your account yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/40 text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5">Video Title</th>
                  <th className="px-3.5 py-2.5">Platform</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5">Views</th>
                  <th className="px-3.5 py-2.5">Real Watch (min)</th>
                  <th className="px-3.5 py-2.5">Est. Watch (min)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rankedVideos.map((vid) => (
                  <tr key={vid.id} className="hover:bg-muted/20">
                    <td className="max-w-xs truncate px-3.5 py-2.5 font-medium">{vid.title}</td>
                    <td className="px-3.5 py-2.5 text-muted-foreground">{vid.platform}</td>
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
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-cyan-400">
                      {vid.viewsCount.toLocaleString()}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-amber-400">
                      {vid.watchMinutes.toLocaleString()}m
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-muted-foreground">
                      {vid.estimatedWatchMinutes > 0 ? `${vid.estimatedWatchMinutes}m` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
