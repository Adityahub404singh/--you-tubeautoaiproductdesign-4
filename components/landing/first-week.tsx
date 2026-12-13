import { UserPlus, Link2, CalendarCheck, Rocket } from "lucide-react"
import { Shell } from "./shell"
import { SectionCTA } from "./section-cta"

const days = [
  { icon: UserPlus, when: "Day 1", title: "Sign up and connect", text: "Create your free account in about 30 seconds. Connect your YouTube channel and Instagram account with the official sign-in." },
  { icon: Link2, when: "Day 2", title: "Add your niche or sample video", text: "Tell us your topic and language, or add a sample video for AI to follow. Pick the time you want to post." },
  { icon: CalendarCheck, when: "Day 3", title: "Approve your 30-day plan", text: "Look through the ideas AI planned for you. Change anything you like, or approve the full month in one go." },
  { icon: Rocket, when: "Day 4 to 7", title: "Videos post on their own", text: "Each day a new video is made and posted to YouTube, Instagram or both. Check your dashboard to see how they do." },
]

export function FirstWeek() {
  return (
    <section className="py-20 md:py-28">
      <Shell>
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className="mb-4 text-balance text-3xl font-bold md:text-4xl lg:text-5xl">Your first week with us</h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            A simple path from sign up to a channel that posts every day.
          </p>
        </div>
        <div className="la-grid-4">
          {days.map((d) => (
            <div key={d.when} className="la-hover rounded-2xl border border-border bg-card p-5">
              <div className="mb-4 flex items-center gap-3">
                <span className="la-icon-hot">
                  <d.icon className="h-5 w-5" />
                </span>
                <span className="text-sm font-semibold">{d.when}</span>
              </div>
              <h3 className="mb-2 font-semibold">{d.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{d.text}</p>
            </div>
          ))}
        </div>
        <SectionCTA
          source="first-week"
          title="Start your first week today"
          text="It is free to start. No credit card needed."
        />
      </Shell>
    </section>
  )
}
