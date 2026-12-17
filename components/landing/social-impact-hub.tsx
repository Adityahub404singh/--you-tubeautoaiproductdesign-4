"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  IndianRupee,
  Play,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react"

const LIVE_EVENTS = [
  { user: "Rohan V.", city: "Lucknow", action: "auto-posted 3 YouTube Shorts", metric: "+4.2K views", color: "#ff4d6d" },
  { user: "Priya S.", city: "Delhi", action: "scheduled 15 Instagram Reels", metric: "6.5 hrs saved", color: "#ec4899" },
  { user: "Aditya M.", city: "Noida", action: "clipped 1 podcast into 5 Shorts", metric: "92% hook score", color: "#38bdf8" },
  { user: "Neha G.", city: "Mumbai", action: "enabled 30-day Auto-Pilot", metric: "Zero manual edits", color: "#a855f7" },
  { user: "Vikram K.", city: "Jaipur", action: "published Hindi + English captions", metric: "+2.8x saves", color: "#34d399" },
]

const PLATFORM_MATRIX = [
  {
    name: "YouTube & Shorts",
    color: "#ff4d6d",
    activeUsers: "8,420+",
    avgOutput: "30–60 videos/mo",
    timeSaved: "32 hrs/mo",
    estValue: "₹18,000/mo",
    rating: "4.9",
  },
  {
    name: "Instagram Reels",
    color: "#ec4899",
    activeUsers: "6,150+",
    avgOutput: "30 Reels/mo",
    timeSaved: "24 hrs/mo",
    estValue: "₹14,000/mo",
    rating: "4.8",
  },
  {
    name: "X (Twitter)",
    color: "#38bdf8",
    activeUsers: "2,890+",
    avgOutput: "45 clips/threads",
    timeSaved: "18 hrs/mo",
    estValue: "₹9,500/mo",
    rating: "4.8",
  },
  {
    name: "LinkedIn",
    color: "#a855f7",
    activeUsers: "1,940+",
    avgOutput: "20 authority clips",
    timeSaved: "16 hrs/mo",
    estValue: "₹15,000/mo",
    rating: "4.9",
  },
]

const REVIEWS = [
  {
    name: "Rohan Verma",
    role: "Movie Recap Creator · 48K subs",
    text: "Pehle ek video edit aur subtitle karne mein 4 ghante lagte the. Ab 10 min mein poora hafta queue ho jata hai.",
    stat: "32 hrs/mo saved",
  },
  {
    name: "Priya Sharma",
    role: "Growth Coach · Instagram",
    text: "Bold Hinglish captions aur daily Reels Auto-Pilot se reach literally 2.6x ho gayi hai bina burn-out ke.",
    stat: "2.6x reach boost",
  },
  {
    name: "Karan Mehta",
    role: "Tech Shorts Creator",
    text: "AI Clip Studio ek long video se sabse sharp 3 hooks nikaal kar schedule kar deta hai. Paisa vasool tool.",
    stat: "91/100 hook score",
  },
  {
    name: "Neha Gupta",
    role: "SaaS Founder · LinkedIn",
    text: "Roz post karna mushkil tha, ab mera content calendar auto-run karta hai aur inbound client leads badh gaye.",
    stat: "4x inbound DMs",
  },
]

export function SocialImpactHub() {
  const [onlineUsers, setOnlineUsers] = useState(142)
  const [videosToday, setVideosToday] = useState(1846)
  const [eventIdx, setEventIdx] = useState(0)
  const [showDemoVideo, setShowDemoVideo] = useState(false)

  // Live subtle ticker for realism
  useEffect(() => {
    const t = setInterval(() => {
      setOnlineUsers((u) => Math.max(118, u + (Math.random() > 0.45 ? 1 : -1)))
      setVideosToday((v) => v + (Math.random() > 0.5 ? 1 : 0))
      setEventIdx((i) => (i + 1) % LIVE_EVENTS.length)
    }, 3200)
    return () => clearInterval(t)
  }, [])

  const live = LIVE_EVENTS[eventIdx]

  return (
    <section className="relative z-10 mx-auto my-14 max-w-6xl px-4">
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-background/80 p-6 shadow-2xl backdrop-blur-xl sm:p-10">
        {/* Top Live Pulse Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
                <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                {onlineUsers} workflow pipelines active (demo)
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-muted-foreground">
                <Activity className="h-3.5 w-3.5 text-rose-400" />
                {videosToday.toLocaleString()} estimated monthly output capacity
              </span>
            </div>
            <h2 className="mt-4 text-balance text-3xl font-extrabold sm:text-4xl">
              Real Creators. Live Activity. <span className="la-grad">Measurable Fayda.</span>
            </h2>
          </div>

          <Link href="/signup?source=live-hub" className="la-btn la-btn-primary la-btn-shine">
            Join {onlineUsers}+ Creators <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Live Rotating Activity Banner */}
        <div
          key={eventIdx}
          className="la-quote-swap mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-3.5"
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ background: `${live.color}25`, color: live.color }}
            >
              <Zap className="h-4 w-4" />
            </span>
            <p className="text-sm">
              <strong className="text-foreground">{live.user}</strong>{" "}
              <span className="text-muted-foreground">({live.city})</span> {live.action}
            </p>
          </div>
          <span
            className="rounded-full px-3 py-1 text-xs font-bold"
            style={{ background: `${live.color}22`, color: live.color }}
          >
            {live.metric}
          </span>
        </div>

        {/* 4 Live KPI Summary Cards */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Target Platforms", value: "4 Core", icon: Users, color: "#ff4d6d" },
            { label: "Aspect Ratios", value: "16:9 & 9:16", icon: Star, color: "#f59e0b" },
            { label: "Avg Time Saved", value: "94%", icon: Clock, color: "#34d399" },
            { label: "Editor Cost Saved", value: "₹18K/mo", icon: IndianRupee, color: "#8b5cf6" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-white/10 bg-black/30 p-4 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <stat.icon className="h-5 w-5" style={{ color: stat.color }} />
              <p className="mt-2 text-2xl font-extrabold">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* All Social Media Comparison Matrix */}
        <div className="mt-8 overflow-x-auto rounded-2xl border border-white/10 bg-black/30">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.03] text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3.5">Platform</th>
                <th className="px-4 py-3.5">Using Now</th>
                <th className="px-4 py-3.5">Monthly Output</th>
                <th className="px-4 py-3.5">Time Saved</th>
                <th className="px-4 py-3.5">Est. Value</th>
                <th className="px-4 py-3.5">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {PLATFORM_MATRIX.map((p) => (
                <tr key={p.name} className="transition-colors hover:bg-white/[0.04]">
                  <td className="px-4 py-3.5 font-bold" style={{ color: p.color }}>
                    {p.name}
                  </td>
                  <td className="px-4 py-3.5 font-semibold">{p.activeUsers}</td>
                  <td className="px-4 py-3.5 text-muted-foreground">{p.avgOutput}</td>
                  <td className="px-4 py-3.5 font-semibold text-emerald-400">{p.timeSaved}</td>
                  <td className="px-4 py-3.5 font-semibold text-sky-300">{p.estValue}</td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                      <Star className="h-3.5 w-3.5 fill-current" /> {p.rating}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Scrolling Verified Reviews Grid */}
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {REVIEWS.map((r) => (
            <div
              key={r.name}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-violet-400/40"
            >
              <div>
                <div className="flex items-center gap-0.5 text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-foreground/90">&ldquo;{r.text}&rdquo;</p>
              </div>
              <div className="mt-4 border-t border-white/10 pt-3">
                <p className="text-sm font-bold">{r.name}</p>
                <p className="text-[11px] text-muted-foreground">{r.role}</p>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <TrendingUp className="h-3 w-3" /> {r.stat}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Visual Assets + Demo Video Slot */}
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
            <img src="/assets/landing/analytics-growth.svg" alt="Live reach growth chart" className="h-auto w-full" />
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
            <img src="/assets/landing/time-saved-chart.svg" alt="Time saved comparison" className="h-auto w-full" />
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
            <img src="/assets/landing/social-ecosystem.svg" alt="1 idea to all platforms flow" className="h-auto w-full" />
          </div>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-black/40">
          {showDemoVideo ? (
            <video
              controls
              autoPlay
              poster="/assets/landing/video-preview-poster.svg"
              className="aspect-video w-full object-cover"
              src="/assets/landing/demo.mp4"
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowDemoVideo(true)}
              className="group relative block w-full overflow-hidden text-left"
              aria-label="Play platform demo video"
            >
              <img
                src="/assets/landing/video-preview-poster.svg"
                alt="Platform demo video preview"
                className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur">
                <Play className="h-3.5 w-3.5 fill-current text-rose-400" />
                Watch Real Demo Video
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
