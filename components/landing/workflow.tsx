"use client"

import { useState } from "react"
import { FileText, Video, LayoutGrid, CalendarDays, Mic, Captions, Palette, Layers, Youtube, Instagram, BarChart3 } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Shell } from "./shell"
import { SectionCTA } from "./section-cta"

type Item = { icon: LucideIcon; title: string; text: string }
type Tab = { id: string; label: string; heading: string; intro: string; items: Item[] }

const tabs: Tab[] = [
  {
    id: "create",
    label: "Create",
    heading: "From a blank page to a video plan.",
    intro: "Give a topic and direction, or begin with footage you already own. We build the story, narration and visuals around your goal.",
    items: [
      { icon: FileText, title: "AI-assisted scripts", text: "Turn a topic into a script with a hook, a clear flow and a strong ending." },
      { icon: Video, title: "Your own video footage", text: "Bring a sample clip or existing footage and use it as the base for new videos." },
      { icon: LayoutGrid, title: "Scene planning", text: "Organise the story into scenes and match visuals to each part of the message." },
      { icon: CalendarDays, title: "30-day content calendar", text: "One brief plans a month of ideas. Edit any day before it is made." },
    ],
  },
  {
    id: "polish",
    label: "Polish",
    heading: "Make it look and sound finished.",
    intro: "Add voice, subtitles and your brand so every video feels like it belongs to your channel.",
    items: [
      { icon: Mic, title: "Voiceover", text: "Pick from 50+ AI voices in 50+ languages, or clone your own voice." },
      { icon: Captions, title: "Subtitles", text: "On-screen subtitles that match the voiceover, so videos work on mute." },
      { icon: Palette, title: "Branding", text: "Your logo, colors, intro and outro added to every video." },
      { icon: Layers, title: "Two formats", text: "A 16:9 version for YouTube and a 9:16 version for Shorts and Reels." },
    ],
  },
  {
    id: "publish",
    label: "Publish",
    heading: "Send it to the right place at the right time.",
    intro: "Publish straight to your connected accounts. Review first, or let it post on its own.",
    items: [
      { icon: Youtube, title: "YouTube publishing", text: "Title, description, tags, thumbnail and upload time set for each video." },
      { icon: Instagram, title: "Instagram Reels", text: "Caption, hashtags and cover frame ready, posted to your connected account." },
      { icon: CalendarDays, title: "Scheduling", text: "Pick daily times, or schedule many videos at once on Pro and Creator plans." },
      { icon: BarChart3, title: "Analytics", text: "See what is working on both platforms and use it to plan the next videos." },
    ],
  },
]

export function Workflow() {
  const [active, setActive] = useState(tabs[0].id)
  const tab = tabs.find((t) => t.id === active) ?? tabs[0]

  return (
    <section className="py-20 md:py-28">
      <Shell>
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-3 text-sm font-medium text-accent">One connected workflow</p>
          <h2 className="mb-4 text-balance text-3xl font-bold md:text-4xl lg:text-5xl">
            Everything between your idea and your next upload
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Planning, video creation and publishing tools in one place, for YouTube and Instagram.
          </p>
        </div>

        <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-card p-4 md:p-6">
          <div role="tablist" aria-label="Workflow steps" className="mb-6 inline-flex gap-1 rounded-full border border-border bg-secondary/40 p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active === t.id}
                aria-controls={`panel-${t.id}`}
                onClick={() => setActive(t.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  active === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`}>
            <h3 className="mb-2 text-2xl font-semibold md:text-3xl">{tab.heading}</h3>
            <p className="mb-6 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">{tab.intro}</p>
            <div className="grid gap-3 md:grid-cols-2">
              {tab.items.map((it) => (
                <div key={it.title} className="flex items-start gap-4 rounded-xl border border-border bg-background/50 p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-secondary">
                    <it.icon className="h-5 w-5 text-accent" />
                  </span>
                  <div>
                    <p className="font-medium">{it.title}</p>
                    <p className="text-sm leading-relaxed text-muted-foreground">{it.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      <SectionCTA source="workflow" title="See it work on your own channel" text="Create your free account and make your first video." />
      </Shell>
    </section>
  )
}
