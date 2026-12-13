import { Card, CardContent } from "@/components/ui/card"
import { Shell } from "./shell"
import { SectionCTA } from "./section-cta"

const steps = [
  { number: "01", title: "Connect your accounts", description: "Link your YouTube channel with Google sign-in and your Instagram Business or Creator account. Connect one or both.", time: "About 2 minutes" },
  { number: "02", title: "Describe your content", description: "Share your niche, language, tone and goals. Optionally add a sample video for AI to follow, or clips for AI to cut.", time: "About 3 minutes" },
  { number: "03", title: "Review your 30-day plan", description: "AI builds a calendar of video ideas. Edit, remove or add topics and pick the posting time before anything goes live.", time: "At your pace" },
  { number: "04", title: "AI creates and posts", description: "Each day AI writes the script, makes the video with voiceover and subtitles, then posts to YouTube, Instagram or both.", time: "Automatic, daily" },
  { number: "05", title: "Track and improve", description: "See views, likes and growth in one dashboard. AI uses what works to improve your next videos.", time: "Always on" },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 border-y border-border bg-secondary/20 py-20 md:py-28">
      <Shell>
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <h2 className="mb-4 text-3xl font-bold md:text-4xl lg:text-5xl">How it works</h2>
          <p className="text-lg leading-relaxed text-muted-foreground">Set up in 5 steps. After that, your channels post on their own.</p>
        </div>
        <div className="la-steps">
          {steps.map((s) => (
            <Card key={s.number} className="la-hover border-border bg-card">
              <CardContent className="p-5">
                <div className="mb-3 text-4xl font-bold text-accent/30">{s.number}</div>
                <h3 className="mb-2 font-semibold">{s.title}</h3>
                <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{s.description}</p>
                <p className="text-xs font-medium">{s.time}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      <SectionCTA source="how-it-works" title="Ready for step 1?" text="Sign up is free and takes about 30 seconds." />
      </Shell>
    </section>
  )
}
