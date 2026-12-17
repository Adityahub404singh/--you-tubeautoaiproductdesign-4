"use client"

import { Play, Sparkles, Youtube, Instagram, Share2 } from "lucide-react"

export function CreatorEngineShowcase() {
  return (
    <section
      id="creator-engine"
      className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 py-14 sm:px-6 lg:py-20"
    >
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left: Clean Headline + Waveform + 3 Platform Cards */}
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-rose-300">
            <Sparkles className="h-3.5 w-3.5 text-rose-400" />
            Auto-Pilot Creator Engine
          </div>

          <h2 className="text-3xl font-extrabold leading-[1.15] tracking-tight text-white sm:text-4xl lg:text-[42px]">
            Stop editing at 2 AM.{" "}
            <span className="bg-gradient-to-r from-rose-400 via-fuchsia-400 to-sky-400 bg-clip-text text-transparent">
              Let AI run your content.
            </span>
          </h2>

          {/* Compact Audio Waveform Pill */}
          <div className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] px-4">
            {[28, 52, 76, 40, 88, 60, 95, 48, 72, 36, 84, 54, 68, 32, 78, 44].map((h, idx) => (
              <span
                key={idx}
                style={{ height: `${Math.max(18, Math.round(h * 0.34))}px` }}
                className="w-1 rounded-full bg-gradient-to-t from-rose-500 to-sky-400 opacity-85"
              />
            ))}
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-rose-400/40 hover:bg-white/[0.05]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-300">
                <Youtube className="h-4 w-4 text-rose-400" />
                YouTube &amp; Shorts
              </div>
              <p className="mt-1.5 text-sm font-semibold text-white">
                Roz upload karo. Compound growth khud bolega.
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Script, voiceover, captions &amp; thumbnail ? sab AI ready rakhta hai.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-fuchsia-400/40 hover:bg-white/[0.05]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-fuchsia-300">
                <Instagram className="h-4 w-4 text-fuchsia-400" />
                Instagram Reels
              </div>
              <p className="mt-1.5 text-sm font-semibold text-white">
                Pehle 3 second hook, baaki algorithm ka magic.
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Auto-cropped 9:16 Reels with bold Hinglish &amp; English subtitles.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-sky-400/40 hover:bg-white/[0.05]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
                <Share2 className="h-4 w-4 text-sky-400" />
                X &amp; LinkedIn
              </div>
              <p className="mt-1.5 text-sm font-semibold text-white">
                Har platform par dikho, bina burn-out ke.
              </p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Ek idea ko multiple formats mein Auto-Pilot schedule karo.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Balanced Orbital Visual Card */}
        <div className="lg:col-span-6">
          <div className="relative flex aspect-square max-h-[460px] w-full items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-950/60 via-zinc-950 to-rose-950/40 p-8 shadow-2xl">
            <div className="pointer-events-none absolute h-64 w-64 rounded-full bg-rose-500/15 blur-3xl" />
            <div className="pointer-events-none absolute h-56 w-56 rotate-45 rounded-full border border-sky-400/30" />
            <div className="pointer-events-none absolute h-72 w-72 -rotate-12 rounded-full border border-dashed border-rose-400/35" />

            <div className="relative z-10 flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-lg backdrop-blur-md">
              <Play className="ml-1 h-9 w-9 fill-current text-white" />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function ProAssetsShowcase() {
  return <CreatorEngineShowcase />
}
