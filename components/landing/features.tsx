import { Calendar, Zap, Globe, Video, Mic, BarChart3, Upload, Captions, Layers } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Shell } from "./shell"
import { SectionCTA } from "./section-cta"

const features = [
  { icon: Calendar, title: "30-day content calendar", description: "One brief plans a month of videos for your niche. Edit any day, or leave it as is." },
  { icon: Zap, title: "Fully automated", description: "AI writes the script, makes the video and publishes to YouTube and Instagram for you." },
  { icon: Upload, title: "Use your own video", description: "Add a sample video or clips. We match your style, or cut them into Shorts and Reels." },
  { icon: Layers, title: "One video, two platforms", description: "Get a 16:9 version for YouTube and a 9:16 version for Reels from a single idea." },
  { icon: Captions, title: "Captions and subtitles", description: "Titles, descriptions, hashtags and on-screen subtitles written for each platform." },
  { icon: Globe, title: "Multi-language", description: "Create content in 50+ languages with native voiceovers, including Hindi and English." },
  { icon: Video, title: "Professional videos", description: "HD videos with stock footage, subtitles, music and your own branding." },
  { icon: Mic, title: "AI voice cloning", description: "Clone your own voice or choose from 50+ professional AI voices." },
  { icon: BarChart3, title: "Analytics dashboard", description: "See views, likes and growth for all your YouTube and Instagram accounts in one place." },
]

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-20 md:py-28">
      <Shell>
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <h2 className="mb-4 text-balance text-3xl font-bold md:text-4xl lg:text-5xl">Everything you need to run both channels</h2>
          <p className="text-lg leading-relaxed text-muted-foreground">From the first idea to the published post, each step is handled.</p>
        </div>
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Card key={f.title} className="la-hover border-border bg-card">
              <CardContent className="p-6">
                <f.icon className="mb-4 h-9 w-9 text-accent" />
                <h3 className="mb-2 text-lg font-semibold">{f.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{f.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      <SectionCTA source="features" title="Get all of this, free to start" text="Sign up in 30 seconds. No credit card needed." />
      </Shell>
    </section>
  )
}
