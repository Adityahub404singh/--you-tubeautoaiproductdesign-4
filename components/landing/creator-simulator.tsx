"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Calculator, Clock, Eye, Flame, Rocket, TrendingUp } from "lucide-react"

export function CreatorSimulator() {
  const [postsPerDay, setPostsPerDay] = useState(2)
  const [platforms, setPlatforms] = useState(2)
  const [avgViewsPerPost, setAvgViewsPerPost] = useState(2500)

  const monthlyVideos = postsPerDay * 30 * platforms
  const estimatedMonthlyReach = monthlyVideos * avgViewsPerPost
  const hoursSaved = Math.round(monthlyVideos * 1.4)

  const formatNum = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
    return String(n)
  }

  return (
    <section className="relative z-10 mx-auto my-14 max-w-6xl px-4">
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-background/80 p-6 shadow-2xl backdrop-blur-xl sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/40 bg-sky-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <Calculator className="h-3.5 w-3.5" />
              Interactive Auto-Pilot Simulator
            </span>
            <h2 className="mt-3 text-3xl font-extrabold sm:text-4xl">
              Calculate your <span className="la-grad">daily content compound</span>
            </h2>
          </div>
          <Link href="/signup?source=simulator" className="la-btn la-btn-primary la-btn-shine">
            Start Free <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div className="space-y-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm font-medium">
                <span>Videos / Shorts per day</span>
                <span className="rounded-md bg-rose-500/20 px-2.5 py-0.5 text-rose-300">{postsPerDay} / day</span>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                value={postsPerDay}
                onChange={(e) => setPostsPerDay(Number(e.target.value))}
                className="w-full accent-rose-500"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-sm font-medium">
                <span>Active platforms (YT, IG, etc.)</span>
                <span className="rounded-md bg-violet-500/20 px-2.5 py-0.5 text-violet-300">{platforms} platforms</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                value={platforms}
                onChange={(e) => setPlatforms(Number(e.target.value))}
                className="w-full accent-violet-500"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-sm font-medium">
                <span>Avg views per video (conservative)</span>
                <span className="rounded-md bg-sky-500/20 px-2.5 py-0.5 text-sky-300">{formatNum(avgViewsPerPost)} views</span>
              </div>
              <input
                type="range"
                min={500}
                max={25000}
                step={500}
                value={avgViewsPerPost}
                onChange={(e) => setAvgViewsPerPost(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <div className="flex items-center justify-between rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-rose-300">Monthly Output</p>
                <p className="mt-1 text-3xl font-extrabold">{monthlyVideos}</p>
                <p className="text-xs text-muted-foreground">Auto-posted videos</p>
              </div>
              <Flame className="h-9 w-9 text-rose-400" />
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-violet-500/30 bg-violet-500/10 p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">Projected Reach</p>
                <p className="mt-1 text-3xl font-extrabold">{formatNum(estimatedMonthlyReach)}</p>
                <p className="text-xs text-muted-foreground">Monthly impressions</p>
              </div>
              <Eye className="h-9 w-9 text-violet-400" />
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">Time Saved</p>
                <p className="mt-1 text-3xl font-extrabold">{hoursSaved} hrs</p>
                <p className="text-xs text-muted-foreground">Zero manual editing</p>
              </div>
              <Clock className="h-9 w-9 text-emerald-400" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
