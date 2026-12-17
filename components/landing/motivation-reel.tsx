"use client"

import { useEffect, useState } from "react"
import { Sparkles, Flame, TrendingUp, Youtube, Instagram, Share2 } from "lucide-react"

const QUOTES = [
  {
    platform: "YouTube & Shorts",
    line: "Roz ek video daalna luck nahi, compound growth hai.",
    sub: "AI drafts, clips & schedules — you stay unstoppable.",
    accent: "#ff4d6d",
  },
  {
    platform: "Instagram Reels",
    line: "Pehle 3 second hook, baaki 27 second algorithm ka magic.",
    sub: "Burned-in Hinglish/English captions built automatically.",
    accent: "#ec4899",
  },
  {
    platform: "X & LinkedIn",
    line: "Jitni baar dikhoge, utni jaldi log bharosa karenge.",
    sub: "One topic → multi-platform clips, captions & posting slots.",
    accent: "#38bdf8",
  },
  {
    platform: "Every Creator",
    line: "Perfect video ka wait mat karo. Daily publish karo, AI ko kaam karne do.",
    sub: "Your 30-day Auto-Pilot calendar runs even while you sleep.",
    accent: "#8b5cf6",
  },
]

export function MotivationReel() {
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    const id = setInterval(() => {
      setIdx((prev) => (prev + 1) % QUOTES.length)
    }, 3600)
    return () => clearInterval(id)
  }, [])

  const current = QUOTES[idx]

  return (
    <section className="relative z-10 mx-auto my-8 max-w-5xl px-4">
      <div className="la-vfx-card relative overflow-hidden rounded-2xl border border-white/10 bg-background/70 p-6 backdrop-blur-xl sm:p-8">
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full blur-3xl transition-colors duration-700"
          style={{ background: `${current.accent}33` }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider"
            style={{ borderColor: `${current.accent}66`, color: current.accent }}
          >
            <Flame className="h-3.5 w-3.5" />
            {current.platform}
          </span>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1">
              <Youtube className="h-3.5 w-3.5 text-red-500" /> Shorts
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1">
              <Instagram className="h-3.5 w-3.5 text-pink-500" /> Reels
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1">
              <Share2 className="h-3.5 w-3.5 text-sky-400" /> All Socials
            </span>
          </div>
        </div>

        <div key={idx} className="la-quote-swap mt-5">
          <p className="text-balance text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">
            <Sparkles className="mr-2 inline h-6 w-6 align-text-bottom text-amber-400" />
            &ldquo;{current.line}&rdquo;
          </p>
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground sm:text-base">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            {current.sub}
          </p>
        </div>

        <div className="mt-6 flex items-center gap-2">
          {QUOTES.map((q, i) => (
            <button
              key={q.platform}
              type="button"
              onClick={() => setIdx(i)}
              aria-label={`Show ${q.platform} quote`}
              className="h-1.5 rounded-full transition-all duration-300"
              style={{
                width: i === idx ? 36 : 12,
                background: i === idx ? current.accent : "rgba(255,255,255,0.2)",
              }}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
