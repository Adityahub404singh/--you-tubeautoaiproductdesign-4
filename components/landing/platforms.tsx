import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Youtube, Instagram, Check } from "lucide-react"
import { Shell } from "./shell"
import { SectionCTA } from "./section-cta"

const platforms = [
  {
    icon: Youtube,
    iconClass: "text-red-500",
    name: "YouTube",
    tagline: "Long videos and Shorts, published on your schedule.",
    details: "Connect your channel with Google sign-in. We ask only for permission to upload videos and read your stats.",
    points: [
      "Full HD videos and vertical Shorts from the same idea",
      "AI-written title, description, tags and chapters",
      "Thumbnail made with your logo and colors",
      "Daily or custom upload time, planned up to 30 days ahead",
      "Subtitles and voiceover in 50+ languages",
      "Public, unlisted or private upload",
      "Playlist selection for each video",
      "Views, watch time and subscriber growth in your dashboard",
    ],
  },
  {
    icon: Instagram,
    iconClass: "text-pink-500",
    name: "Instagram",
    tagline: "Reels that are ready to post, with captions that fit.",
    details: "Connect an Instagram Business or Creator account linked to a Facebook Page. Instagram requires this for auto-posting.",
    points: [
      "Every video resized to 9:16 for Reels",
      "AI-written caption, hashtags and call to action",
      "Burned-in subtitles so people can watch on mute",
      "Cover frame chosen for you",
      "Auto-post at the time your audience is most active",
      "Same video can go to YouTube and Instagram together",
      "Hashtag sets matched to your niche",
      "Views, likes and reach in your dashboard",
    ],
  },
]

const flow = [
  "You give one idea or add one video",
  "AI makes a 16:9 and a 9:16 version",
  "Each gets its own title, caption and tags",
  "Both are posted at the times you set",
]

export function Platforms() {
  return (
    <section id="platform" className="scroll-mt-20 border-y border-border bg-secondary/20 py-20 md:py-28">
      <Shell>
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <h2 className="mb-4 text-balance text-3xl font-bold md:text-4xl lg:text-5xl">Built for YouTube and Instagram</h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Create once. We format, caption and publish it the right way for each platform.
          </p>
        </div>

        <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2">
          {platforms.map((p) => (
            <Card key={p.name} className="border-border bg-card">
              <CardContent className="p-6 md:p-8">
                <div className="mb-2 flex items-center gap-3">
                  <p.icon className={`h-8 w-8 ${p.iconClass}`} />
                  <h3 className="text-2xl font-semibold">{p.name}</h3>
                </div>
                <p className="mb-2 font-medium">{p.tagline}</p>
                <p className="mb-6 text-sm leading-relaxed text-muted-foreground">{p.details}</p>
                <ul className="space-y-3">
                  {p.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-3">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                      <span className="text-sm leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
                <Link href={`/signup?platform=${p.name.toLowerCase()}`} className="la-btn la-btn-primary mt-6">
                  Sign up and connect {p.name}
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mx-auto mt-8 max-w-5xl rounded-2xl border border-border bg-card p-6">
          <p className="mb-4 font-semibold">How one video reaches both platforms</p>
          <ol className="la-flow">
            {flow.map((step, i) => (
              <li key={step} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-foreground">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      <SectionCTA source="platform" title="Connect YouTube and Instagram in 2 minutes" text="Sign up free, connect your accounts and schedule your first posts." />
      </Shell>
    </section>
  )
}
