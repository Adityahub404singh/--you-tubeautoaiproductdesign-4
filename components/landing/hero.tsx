import type { CSSProperties } from "react"
import Link from "next/link"
import { ArrowRight, ArrowDown, Youtube, Instagram, Upload, Play, Check, UserPlus, Link2, Rocket } from "lucide-react"
import { Shell } from "./shell"

const d = (s: string) => ({ "--d": s }) as CSSProperties

const steps = [
  { icon: UserPlus, title: "1. Sign up free", text: "Takes about 30 seconds" },
  { icon: Link2, title: "2. Connect your accounts", text: "YouTube and Instagram" },
  { icon: Rocket, title: "3. Start posting", text: "AI makes and posts daily" },
]

const trust = ["No credit card", "Cancel any time", "Official YouTube and Instagram sign-in"]

const queue = [
  { icon: Youtube, color: "#ff4d4d", title: "Morning routine ideas", sub: "YouTube video, 6:00 PM", status: "Posted", ok: true, delay: "0s" },
  { icon: Instagram, color: "#ff5fa2", title: "Morning routine ideas (Reel)", sub: "Instagram Reel, 6:05 PM", status: "Posted", ok: true, delay: "0.9s" },
  { icon: Youtube, color: "#ff4d4d", title: "Quick tip #12", sub: "YouTube Short, 8:00 PM", status: "Scheduled", ok: false, delay: "1.8s" },
]

export function Hero() {
  return (
    <section className="la-hero la-hero-unicorn relative overflow-hidden py-14 md:py-20">
      <div className="la-aurora-bg" aria-hidden="true">
        <span className="la-orb la-orb-1" />
        <span className="la-orb la-orb-2" />
        <span className="la-orb la-orb-3" />
      </div>
      <Shell>
        <div className="mx-auto max-w-4xl text-center">
          <p className="la-badge-hot la-rise mb-7" style={d("0s")}>
            <span className="la-dot" />
            Free Plan: 10 AI Videos Included · No Credit Card
          </p>

          <h1
            className="la-rise mb-6 text-balance text-4xl font-extrabold leading-[1.05] sm:text-5xl md:text-6xl lg:text-7xl"
            style={d("0.08s")}
          >
            Turn one idea into daily viral videos.{" "}
            <span className="la-grad">Auto-posted everywhere.</span>
          </h1>

          <p className="la-rise mx-auto mb-4 max-w-3xl text-balance text-lg leading-relaxed text-muted-foreground md:text-xl" style={d("0.16s")}>
            Connect YouTube & Instagram once. Our AI writes high-retention hooks, generates synced voiceovers & captions, auto-clips your long videos into Shorts/Reels, and publishes on Auto-Pilot — zero editing, zero camera.
          </p>
          <p className="la-rise mx-auto mb-10 max-w-2xl text-balance text-base leading-relaxed text-muted-foreground" style={d("0.2s")}>
            Already have raw footage or a YouTube link? Drop it in and we'll cut it into ready-to-post 9:16 Shorts & Reels with burned-in captions.
          </p>

          <div className="la-hero-actions la-rise mb-5" style={d("0.28s")}>
            <div className="la-primary-wrap">
              <span className="la-pointer" aria-hidden>
                <span className="la-pointer-label">Start here: go to sign up</span>
                <ArrowDown className="la-pointer-arrow" />
              </span>
              <Link href="/signup?source=hero" className="la-btn la-btn-primary la-btn-lg la-btn-shine">
                Sign up free and connect
                <ArrowRight className="la-nudge h-5 w-5" />
              </Link>
            </div>
            <Link href="/login" className="la-btn la-btn-outline la-btn-lg">
              Log in
            </Link>
          </div>

          <p className="la-rise mb-6 text-sm" style={d("0.34s")}>
            <Link href="#your-video" className="inline-flex items-center gap-2 text-muted-foreground underline underline-offset-4 hover:text-foreground">
              <Upload className="h-4 w-4" />
              Or try it with my own sample video
            </Link>
          </p>

          <ul className="la-rise mb-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground" style={d("0.4s")}>
            {trust.map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Check className="h-4 w-4" style={{ color: "#ff5a66" }} />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="la-steps3 la-rise mx-auto max-w-4xl" style={d("0.46s")}>
          {steps.map((s) => (
            <div key={s.title} className="la-card-hot la-hover flex items-center gap-4 rounded-xl p-4">
              <span className="la-icon-hot shrink-0">
                <s.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-muted-foreground">{s.text}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Product preview */}
        <div className="la-window la-window-glow la-float-slow la-rise mx-auto mt-8 max-w-4xl" style={d("0.55s")}>
          <div className="la-window-bar">
            <span className="la-win-dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className="text-muted-foreground">Today&rsquo;s posting queue (example)</span>
          </div>

          {queue.map((q) => (
            <div key={q.title} className="la-queue-row la-q" style={d(q.delay)}>
              <span className="la-q-icon" style={{ color: q.color }}>
                <q.icon className="h-4 w-4" />
              </span>
              <span className="la-queue-text">
                <b>{q.title}</b>
                <small>{q.sub}</small>
              </span>
              <span className={`la-chip ${q.ok ? "la-chip-ok" : "la-chip-wait"}`}>{q.ok ? "Posted \u2713" : q.status}</span>
            </div>
          ))}

          <div className="la-preview-grid">
            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                <Youtube className="h-5 w-5 text-red-500" />
                YouTube video
                <span className="font-normal text-muted-foreground">16:9</span>
              </div>
              <div className="la-frame la-frame-yt">
                <span className="la-play">
                  <Play className="h-6 w-6 fill-current" />
                </span>
                <span className="la-bar" aria-hidden>
                  <span />
                </span>
              </div>
              <p className="mt-3 text-sm font-medium">Title, description and tags written by AI</p>
              <p className="text-sm text-muted-foreground">Thumbnail with your branding. Scheduled for 6:00 PM daily.</p>
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-sm font-medium">
                <Instagram className="h-5 w-5 text-pink-500" />
                Instagram Reel
                <span className="font-normal text-muted-foreground">9:16</span>
              </div>
              <div className="la-frame la-frame-ig">
                <span className="la-play la-play-sm">
                  <Play className="h-4 w-4 fill-current" />
                </span>
                <span className="la-bar" aria-hidden>
                  <span />
                </span>
              </div>
              <p className="mt-3 text-sm font-medium">Caption and hashtags added</p>
              <p className="text-sm text-muted-foreground">Subtitles on screen. Posted automatically.</p>
            </div>
          </div>
        </div>

        <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-relaxed text-muted-foreground">
          Income is not guaranteed. Results depend on your niche, content quality, audience and the rules of YouTube and
          Instagram.
        </p>
      </Shell>
    </section>
  )
}
