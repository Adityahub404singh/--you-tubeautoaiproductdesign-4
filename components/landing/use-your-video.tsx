import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Upload, Wand2, Scissors, Check, ArrowRight, ShieldCheck } from "lucide-react"

const modes = [
  {
    icon: Wand2,
    title: "AI makes everything",
    description: "Tell us your niche and tone. AI writes the script, adds a voiceover and footage, and posts it.",
    best: "Best if you do not want to film anything",
    points: [
      "No camera, no editing",
      "A new video every day",
      "Stock footage, music and subtitles",
      "Your logo and colors added",
    ],
  },
  {
    icon: Upload,
    title: "Upload a sample video",
    description:
      "Upload one video you like or one of your own. AI studies its style, pacing and format, then makes new videos in the same style.",
    best: "Best if you want to keep your own look",
    points: [
      "Matches your tone and editing style",
      "Reuses your intro, outro and logo",
      "New topics every day from your calendar",
      "Works for YouTube and Instagram",
    ],
  },
  {
    icon: Scissors,
    title: "Turn my videos into clips",
    description:
      "Upload long videos or raw clips. AI finds the best moments and turns them into Shorts and Reels with subtitles.",
    best: "Best if you already film your own content",
    points: [
      "Auto-cut into short clips",
      "Auto-resize to 9:16 with subtitles",
      "Title, caption and hashtags added",
      "Posted on a schedule you set",
    ],
  },
]

const uploadSteps = [
  { title: "Upload", text: "Drag a file in from your phone or computer. MP4, MOV and WebM work." },
  { title: "Choose what to do", text: "Pick: follow this style, or cut this into clips." },
  { title: "Check the preview", text: "See the first result and change the voice, subtitles or branding." },
  { title: "Schedule", text: "Send it to YouTube, Instagram or both, now or later." },
]

export function UseYourVideo() {
  return (
    <section id="your-video" className="container px-4 py-24 lg:px-8">
      <div className="mx-auto max-w-2xl text-center mb-16">
        <h2 className="text-3xl font-bold md:text-4xl lg:text-5xl mb-4 text-balance">
          Use your own video, or start from zero
        </h2>
        <p className="text-lg text-muted-foreground leading-relaxed">
          You choose how much AI does. Upload a sample video any time, or let AI handle it all.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3 max-w-6xl mx-auto">
        {modes.map((m) => (
          <Card key={m.title} className="bg-card border-border">
            <CardContent className="p-6 flex h-full flex-col">
              <m.icon className="h-10 w-10 mb-4 text-accent" />
              <h3 className="text-xl font-semibold mb-2">{m.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">{m.description}</p>
              <ul className="space-y-2 mb-4">
                {m.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                    {pt}
                  </li>
                ))}
              </ul>
              <p className="mt-auto text-sm font-medium">{m.best}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mx-auto mt-12 max-w-6xl">
        <h3 className="mb-6 text-center text-xl font-semibold">What happens after you upload</h3>
        <ol className="grid gap-4 md:grid-cols-4">
          {uploadSteps.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-border bg-card p-4">
              <p className="mb-1 font-semibold">{i + 1}. {s.title}</p>
              <p className="text-sm text-muted-foreground leading-relaxed">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-border bg-secondary/30 p-6 text-center">
        <div className="mb-3 flex items-center justify-center gap-2 font-medium">
          <ShieldCheck className="h-5 w-5 text-accent" />
          Your videos stay yours
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed mb-4">
          Uploaded videos are private to your account and are only used to make your content. Upload is available on
          Starter, Pro and Creator plans.
        </p>
        <Button asChild>
          <Link href="/signup">
            Upload a Sample Video
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>
    </section>
  )
}
