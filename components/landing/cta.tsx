import Link from "next/link"
import { ArrowRight, ArrowDown, Youtube, Instagram, Check } from "lucide-react"
import { Shell } from "./shell"

const points = [
  "Sign up in about 30 seconds",
  "Connect YouTube and Instagram",
  "Add a sample video or pick your niche",
  "Posting starts on your schedule",
]

export function CTA() {
  return (
    <section className="py-20 md:py-28">
      <Shell>
        <div className="la-card-hot mx-auto max-w-4xl rounded-3xl px-6 py-12 text-center md:px-12 md:py-16">
          <div className="mb-6 flex items-center justify-center gap-3" style={{ color: "#ff5a66" }}>
            <Youtube className="h-7 w-7" />
            <Instagram className="h-7 w-7" />
          </div>
          <h2 className="mb-4 text-balance text-3xl font-extrabold md:text-4xl lg:text-5xl">
            Your channel should be posting while you sleep
          </h2>
          <p className="mx-auto mb-8 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Create your free account, connect YouTube and Instagram, and start your first sample video today.
          </p>

          <ul className="mx-auto mb-8 grid max-w-xl gap-2 text-left text-sm sm:grid-cols-2">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "#ff5a66" }} />
                {p}
              </li>
            ))}
          </ul>

          <div className="la-hero-actions">
            <div className="la-primary-wrap">
              <span className="la-pointer" aria-hidden>
                <span className="la-pointer-label">Go to sign up</span>
                <ArrowDown className="la-pointer-arrow" />
              </span>
              <Link href="/signup?source=final" className="la-btn la-btn-primary la-btn-lg">
                Sign up free
                <ArrowRight className="la-nudge h-5 w-5" />
              </Link>
            </div>
            <Link href="/login" className="la-btn la-btn-outline la-btn-lg">
              I already have an account
            </Link>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">No credit card required. 10 free videos every month. Cancel any time.</p>
        </div>
      </Shell>
    </section>
  )
}
