"use client"

import React, { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileVideo,
  Film,
  Languages,
  Lightbulb,
  Link2,
  Loader2,
  Maximize2,
  Mic2,
  Rocket,
  Tv,
  UploadCloud,
  Wand2,
  WandSparkles,
  X,
  Youtube,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { useDashboard } from "@/lib/dashboard/dashboard-context"
import { computePseudoSha256 } from "@/lib/dashboard/normalizers"
import type {
  AspectRatioMode,
  ClipPlatform,
  LanguageMode,
  ScheduledClipItem,
  VideoCategoryMode,
} from "@/lib/dashboard/types"

type VoiceProfileId = "aarav-energetic" | "kavya-storyteller" | "kabir-deep" | "riya-explain"
type CaptionStyleId = "karaoke-neon" | "bold-cinema" | "clean-minimal"

interface StorySceneItem {
  id: string
  order: number
  title: string
  narration: string
  durationSec: number
  cameraMotion: string
}

const CATEGORY_PRESETS: Array<{
  id: string
  category: VideoCategoryMode
  badge: string
  tagline: string
  defaultRatio: AspectRatioMode
  defaultLanguage: LanguageMode
  sampleTopic: string
  sampleScript: string
  thumbHeadline: string
  thumbSubtext: string
}> = [
  {
    id: "preset-kinetic",
    category: "Kinetic Typography",
    badge: "HIGH RETENTION",
    tagline: "Punchy animated words, bold contrast, and fast beat cuts.",
    defaultRatio: "9:16",
    defaultLanguage: "Hinglish",
    sampleTopic: "3 habits that separate top 1% creators from everyone else",
    sampleScript:
      "90% log pehle 3 second mein scroll kar dete hain kyunki unka hook weak hota hai. Pehla rule: seedha result dikhao, background story baad mein. Dusra rule: har 4 second mein visual ya text shift karo. Teesra rule: end mein ek clear takeaway chhodo jo log save karein.",
    thumbHeadline: "TOP 1% RULE",
    thumbSubtext: "STOP SCROLLING NOW",
  },
  {
    id: "preset-cinematic",
    category: "Cinematic",
    badge: "VISUAL STORY",
    tagline: "Atmospheric visuals, slow camera motion, and calm voiceover.",
    defaultRatio: "16:9",
    defaultLanguage: "English",
    sampleTopic: "Why quiet morning routines build unstoppable creative focus",
    sampleScript:
      "Before the notifications start ringing, the world feels unhurried. Great creative work rarely happens in panic; it happens in deliberate blocks of uninterrupted attention. Protect the first ninety minutes of your day and watch your output compound.",
    thumbHeadline: "QUIET FOCUS",
    thumbSubtext: "90-MIN DEEP EDGE",
  },
  {
    id: "preset-ai-video",
    category: "AI Video",
    badge: "AUTOMATED PIPELINE",
    tagline: "Turn long podcasts, links, or raw ideas into multi-clip batches.",
    defaultRatio: "9:16",
    defaultLanguage: "Hinglish",
    sampleTopic: "How one AI video workflow replaces 4 hours of manual cutting",
    sampleScript:
      "Ek lamba video edit karne mein pehle 4 ghante lagte hain—trimming, captions, resizing, aur scheduling. Ab aap source link ya prompt dete ho, scenes lock hote hain, karaoke captions sync hote hain, aur clips queue mein schedule ho jaate hain.",
    thumbHeadline: "4 HRS -> 5 MINS",
    thumbSubtext: "AI CLIP ENGINE",
  },
  {
    id: "preset-jee-study",
    category: "JEE & Study Shorts",
    badge: "STUDENT FAVORITE",
    tagline: "Crisp concept breakdowns, formula traps, and exam speed tips.",
    defaultRatio: "9:16",
    defaultLanguage: "Hinglish",
    sampleTopic: "Rotational mechanics ka sabse common sign mistake jo marks katwata hai",
    sampleScript:
      "Exam hall mein sabse zyada silly mistakes sign convention aur torque axis choose karne mein hoti hain. Pehle reference frame fix karo, phir free-body diagram banao. Ye 15-second check aapke 4 marks bacha sakta hai.",
    thumbHeadline: "4 MARKS TRAP",
    thumbSubtext: "TORQUE AXIS FIX",
  },
  {
    id: "preset-finance-tech",
    category: "Finance & Tech",
    badge: "SHARABLE INSIGHT",
    tagline: "Clear breakdowns of compounding, software tools, and smart habits.",
    defaultRatio: "1:1",
    defaultLanguage: "English",
    sampleTopic: "Why consistency beats timing in index investing and skill building",
    sampleScript:
      "Trying to time every dip usually means missing the strongest recovery days. Whether you are compounding capital or shipping code every week, staying in the game longer beats chasing perfection once.",
    thumbHeadline: "STAY IN THE GAME",
    thumbSubtext: "COMPOUNDING EDGE",
  },
  {
    id: "preset-recap",
    category: "Movie & Story Recap",
    badge: "NARRATIVE ARC",
    tagline: "Cliffhanger hooks, chapter beats, and dramatic pacing.",
    defaultRatio: "9:16",
    defaultLanguage: "Hindi",
    sampleTopic: "Ek chhota sa faisla kaise poori kahani ka climax badal deta hai",
    sampleScript:
      "Sabko laga khel yahin khatam ho gaya, lekin asli twist abhi baaki tha. Jab har raasta band dikhta hai, tabhi hero ek aisa kadam uthata hai jo kisi ne expect nahi kiya tha.",
    thumbHeadline: "ASLI TWIST",
    thumbSubtext: "CLIMAX BREAKDOWN",
  },
]

const VOICE_PROFILES: Array<{
  id: VoiceProfileId
  label: string
}> = [
  { id: "aarav-energetic", label: "Aarav (High-Energy Creator)" },
  { id: "kavya-storyteller", label: "Kavya (Warm Storyteller)" },
  { id: "kabir-deep", label: "Kabir (Deep Documentary)" },
  { id: "riya-explain", label: "Riya (Clear Mentor)" },
]

function buildScenesFromScript(script: string, language: LanguageMode): StorySceneItem[] {
  const clean = script.trim() || "Create a high-retention short video."
  const sentences = clean
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const chunks: string[] = []
  if (sentences.length >= 3) {
    const third = Math.ceil(sentences.length / 3)
    chunks.push(sentences.slice(0, third).join(" "))
    chunks.push(sentences.slice(third, third * 2).join(" "))
    chunks.push(sentences.slice(third * 2).join(" "))
  } else {
    const words = clean.split(/\s+/).filter(Boolean)
    const size = Math.max(6, Math.ceil(words.length / 3))
    for (let i = 0; i < 3; i++) chunks.push(words.slice(i * size, (i + 1) * size).join(" ") || clean)
  }

  const wpm = language === "Hindi" ? 140 : 158
  const titles = [
    "01 · Viral Hook & Pattern Interrupt",
    "02 · Core Insight & Visual Proof",
    "03 · Payoff, Takeaway & CTA",
  ]
  const motions = ["Dynamic Punch", "Parallax Drift", "Slow Zoom In"]

  return [0, 1, 2].map((idx) => {
    const narration = chunks[idx] || clean
    const words = Math.max(8, narration.split(/\s+/).filter(Boolean).length)
    return {
      id: `scene-${idx + 1}`,
      order: idx + 1,
      title: titles[idx],
      narration,
      durationSec: Math.max(8, Math.min(45, Math.round((words / wpm) * 60))),
      cameraMotion: motions[idx],
    }
  })
}

export default function CreateStudioPage() {
  const router = useRouter()
  const {
    activeChannelLabel,
    telemetry,
    totalGeneratable,
    existingHashes,
    guards,
    pushClip,
    appendActivity,
  } = useDashboard()

  const [activePresetId, setActivePresetId] = useState(CATEGORY_PRESETS[0].id)
  const [category, setCategory] = useState<VideoCategoryMode>(CATEGORY_PRESETS[0].category)
  const [language, setLanguage] = useState<LanguageMode>(CATEGORY_PRESETS[0].defaultLanguage)
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>(CATEGORY_PRESETS[0].defaultRatio)
  const [voiceId, setVoiceId] = useState<VoiceProfileId>(VOICE_PROFILES[0].id)
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>("karaoke-neon")

  const [sourceMode, setSourceMode] = useState<"topic" | "url" | "upload">("topic")
  const [sourceUrl, setSourceUrl] = useState("")
  const [topicInput, setTopicInput] = useState(CATEGORY_PRESETS[0].sampleTopic)
  const [uploadedFileName, setUploadedFileName] = useState("")

  const [hookLine, setHookLine] = useState("3 seconds mein retention lock karo—ye raha exact framework.")
  const [scriptText, setScriptText] = useState(CATEGORY_PRESETS[0].sampleScript)
  const [thumbHeadline, setThumbHeadline] = useState(CATEGORY_PRESETS[0].thumbHeadline)
  const [thumbSubtext, setThumbSubtext] = useState(CATEGORY_PRESETS[0].thumbSubtext)

  const [karaokeEnabled, setKaraokeEnabled] = useState(true)
  const [targetPlatform, setTargetPlatform] = useState<ClipPlatform>("YouTube Shorts")
  const [scheduleSlotLabel, setScheduleSlotLabel] = useState("19:00 IST")
  const [calendarDayTarget, setCalendarDayTarget] = useState(() =>
    Math.min(30, Math.max(1, new Date().getDate()))
  )

  const [scenes, setScenes] = useState<StorySceneItem[]>(() =>
    buildScenesFromScript(CATEGORY_PRESETS[0].sampleScript, CATEGORY_PRESETS[0].defaultLanguage)
  )
  const [activeSceneId, setActiveSceneId] = useState(scenes[0]?.id || "scene-1")
  const [isGeneratingScript, setIsGeneratingScript] = useState(false)
  const [isRenderingClip, setIsRenderingClip] = useState(false)
  const [renderProgress, setRenderProgress] = useState(0)
  const [notice, setNotice] = useState<{ type: "success" | "warning" | "info"; text: string } | null>(
    null
  )

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const activeScene = useMemo(
    () => scenes.find((s) => s.id === activeSceneId) || scenes[0],
    [scenes, activeSceneId]
  )
  const totalDurationSec = useMemo(
    () => scenes.reduce((sum, sc) => sum + sc.durationSec, 0),
    [scenes]
  )
  const computedHash = useMemo(
    () =>
      computePseudoSha256(
        `${topicInput}|${scriptText}|${aspectRatio}|${language}|${voiceId}|${thumbHeadline}`
      ),
    [topicInput, scriptText, aspectRatio, language, voiceId, thumbHeadline]
  )

  const applyPreset = (preset: (typeof CATEGORY_PRESETS)[number]) => {
    setActivePresetId(preset.id)
    setCategory(preset.category)
    setAspectRatio(preset.defaultRatio)
    setLanguage(preset.defaultLanguage)
    setTopicInput(preset.sampleTopic)
    setScriptText(preset.sampleScript)
    setThumbHeadline(preset.thumbHeadline)
    setThumbSubtext(preset.thumbSubtext)
    const next = buildScenesFromScript(preset.sampleScript, preset.defaultLanguage)
    setScenes(next)
    setActiveSceneId(next[0]?.id || "scene-1")
    setNotice({
      type: "info",
      text: `Loaded "${preset.category}" template (${preset.defaultRatio} · ${preset.defaultLanguage}).`,
    })
  }

  const handleGenerateScript = () => {
    const baseTopic = topicInput.trim() || "High-retention creator video"
    setIsGeneratingScript(true)
    setNotice(null)

    window.setTimeout(() => {
      const hook =
        language === "Hindi"
          ? `Yeh 3 baatein agar aapne "${baseTopic.slice(0, 38)}" mein samajh li, to reach rukegi nahi.`
          : language === "English"
            ? `Most creators miss this exact shift in "${baseTopic.slice(0, 38)}"—watch till the end.`
            : `Agar aap "${baseTopic.slice(0, 38)}" pe kaam kar rahe ho, to ye 3 steps skip mat karna.`

      const script =
        language === "Hindi"
          ? `Sabse pehle hook: ${hook} Pehla kadam yeh hai ki bina bhatke seedha mukhya point par aayein. Dusra kadam yeh hai ki har 4 second mein drishya aur captions ko update rakhein. Teesra kadam: ant mein ek spasht nishkarsh dein jisse log video ko save aur share karein.`
          : language === "English"
            ? `Opening hook: ${hook} Step one is leading with the concrete outcome before explaining the backstory. Step two is pairing short, high-contrast captions with deliberate pacing shifts every few seconds. Step three is closing with one memorable takeaway viewers bookmark.`
            : `Pehle 3 second ka hook: ${hook} Step 1 mein seedha core value dikhao taaki viewer scroll na kare. Step 2 mein word-by-word captions aur dynamic framing se attention hold rakho. Step 3 mein ek crisp takeaway do jisse audience comment aur share kare.`

      setHookLine(hook)
      setScriptText(script)
      const next = buildScenesFromScript(script, language)
      setScenes(next)
      setActiveSceneId(next[0]?.id || "scene-1")
      setIsGeneratingScript(false)
      setNotice({ type: "success", text: `Generated ${language} hook & 3 audio-locked scenes.` })
      appendActivity("Hook & Script Synthesized", `${category} · ${language}`, "success")
    }, 260)
  }

  const handleAssemble = () => {
    if (isRenderingClip) return

    if (guards.blockDuplicateSha256 && existingHashes.has(computedHash)) {
      setNotice({
        type: "warning",
        text: `Duplicate Guard blocked assembly: SHA-256 ${computedHash.slice(0, 12)}… already exists.`,
      })
      return
    }

    setIsRenderingClip(true)
    setRenderProgress(25)

    window.setTimeout(() => setRenderProgress(70), 220)
    window.setTimeout(() => {
      const isClipped = sourceMode === "url" || sourceMode === "upload"
      const sourceDesc =
        sourceMode === "url"
          ? sourceUrl.trim() || "YouTube Link"
          : sourceMode === "upload"
            ? uploadedFileName || "MP4 File"
            : "Topic Prompt"

      const newClip: ScheduledClipItem = {
        id: `clip-${Date.now()}`,
        backendSource: "store-video",
        title: topicInput.trim() || `${category} Clip (${aspectRatio})`,
        description: scriptText.trim(),
        sourceType: isClipped ? "AI Clipped" : "AI Generated",
        sourceLabel: `${sourceDesc.slice(0, 32)} · ${category}`,
        category,
        language,
        aspectRatio,
        durationSec: Math.max(10, totalDurationSec),
        scheduledFor: `Day ${calendarDayTarget} · ${scheduleSlotLabel}`,
        scheduledTs: null,
        calendarDayIndex: Math.max(1, Math.min(31, calendarDayTarget)),
        platform: targetPlatform,
        status: "queued",
        hookScore: 95,
        sha256: computedHash,
        viewsCount: 0,
        likesCount: 0,
        commentsCount: 0,
        watchMinutes: 0,
        estimatedWatchMinutes: 0,
        viewsEstimate: "Queued",
        thumbnailHeadline: thumbHeadline.trim() || "WATCH THIS",
        thumbnailSubtext: thumbSubtext.trim() || aspectRatio,
        trimStartSec: 0,
        trimEndSec: Math.max(10, totalDurationSec),
        videoUrl: sourceMode === "url" ? sourceUrl.trim() || undefined : undefined,
      }

      pushClip(newClip)
      setRenderProgress(100)
      setIsRenderingClip(false)
      setNotice({
        type: "success",
        text: `Queued "${newClip.title}" (${aspectRatio}, ${newClip.durationSec}s) on Day ${calendarDayTarget}.`,
      })
    }, 520)
  }

  const ratioFrameClass =
    aspectRatio === "9:16"
      ? "aspect-[9/16] max-w-[230px]"
      : aspectRatio === "16:9"
        ? "aspect-video max-w-[360px]"
        : "aspect-square max-w-[260px]"

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6 lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <WandSparkles className="h-3.5 w-3.5" />
              Auto-Clip &amp; Story Studio
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-0.5 text-xs text-muted-foreground">
              <Tv className="h-3.5 w-3.5" />
              {activeChannelLabel}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Create &amp; Schedule Short Video
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border bg-background px-3.5 py-2 text-xs">
            Credits: <strong>{totalGeneratable} available</strong>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push("/dashboard/calendar")}
            className="gap-1.5"
          >
            <CalendarClock className="h-4 w-4" />
            View Calendar
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {CATEGORY_PRESETS.map((preset) => {
          const isSelected = preset.id === activePresetId
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                isSelected
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "bg-card hover:border-foreground/25"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase text-primary">{preset.badge}</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                    {preset.defaultRatio}
                  </span>
                </div>
                <p className="text-sm font-semibold">{preset.category}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{preset.tagline}</p>
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                <span>{preset.defaultLanguage}</span>
                <span className="inline-flex items-center gap-0.5">
                  Load <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            notice.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : notice.type === "warning"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                : "border-sky-500/30 bg-sky-500/10 text-sky-300"
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          <div className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                1. Video Source
              </span>
              <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-xs">
                {(
                  [
                    { id: "topic", label: "Topic Idea", icon: Lightbulb },
                    { id: "url", label: "YouTube URL", icon: Youtube },
                    { id: "upload", label: "MP4 File", icon: UploadCloud },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSourceMode(m.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
                        sourceMode === m.id
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {sourceMode === "url" && (
              <div className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2">
                <Link2 className="h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            )}

            {sourceMode === "upload" && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed bg-background p-3">
                <div className="flex items-center gap-2 text-xs">
                  <FileVideo className="h-4 w-4 text-primary" />
                  <span>{uploadedFileName || "Select an MP4 file"}</span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/*"
                  className="hidden"
                  onChange={(e) => setUploadedFileName(e.target.files?.[0]?.name || "")}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose MP4
                </Button>
              </div>
            )}

            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Video title or topic..."
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-2xl border bg-card p-4 sm:grid-cols-3 sm:p-5">
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Maximize2 className="h-3.5 w-3.5 text-primary" />
                Aspect Ratio
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(["9:16", "16:9", "1:1"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      aspectRatio === r
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Languages className="h-3.5 w-3.5 text-primary" />
                Language
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(["Hinglish", "Hindi", "English"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      language === lang
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Mic2 className="h-3.5 w-3.5 text-primary" />
                Voice Profile
              </span>
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value as VoiceProfileId)}
                className="w-full rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
              >
                {VOICE_PROFILES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                2. Hook &amp; Script ({totalDurationSec}s est.)
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleGenerateScript}
                disabled={isGeneratingScript}
                className="gap-1.5"
              >
                {isGeneratingScript ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                AI Hook + Script
              </Button>
            </div>

            <input
              type="text"
              value={hookLine}
              onChange={(e) => setHookLine(e.target.value)}
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm font-medium outline-none focus:border-primary"
            />

            <textarea
              rows={4}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              className="w-full rounded-lg border bg-background p-3 text-sm leading-relaxed outline-none focus:border-primary"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={thumbHeadline}
                onChange={(e) => setThumbHeadline(e.target.value)}
                placeholder="Thumbnail Headline"
                className="rounded-lg border bg-background px-3 py-1.5 text-xs font-bold uppercase outline-none"
              />
              <input
                type="text"
                value={thumbSubtext}
                onChange={(e) => setThumbSubtext(e.target.value)}
                placeholder="Thumbnail Subtext"
                className="rounded-lg border bg-background px-3 py-1.5 text-xs uppercase outline-none"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              3. Platform &amp; Calendar Slot
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                value={captionStyle}
                onChange={(e) => setCaptionStyle(e.target.value as CaptionStyleId)}
                className="rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
              >
                <option value="karaoke-neon">Karaoke Highlight</option>
                <option value="bold-cinema">Bold Cinema</option>
                <option value="clean-minimal">Clean Minimalist</option>
              </select>

              <select
                value={targetPlatform}
                onChange={(e) => setTargetPlatform(e.target.value as ClipPlatform)}
                className="rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
              >
                <option value="YouTube Shorts">YouTube Shorts</option>
                <option value="Instagram Reels">Instagram Reels</option>
                <option value="Both">YouTube + Instagram</option>
              </select>

              <input
                type="number"
                min={1}
                max={31}
                value={calendarDayTarget}
                onChange={(e) =>
                  setCalendarDayTarget(Math.max(1, Math.min(31, Number(e.target.value) || 1)))
                }
                className="rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
              />

              <input
                type="text"
                value={scheduleSlotLabel}
                onChange={(e) => setScheduleSlotLabel(e.target.value)}
                className="rounded-lg border bg-background px-2.5 py-2 text-xs font-medium outline-none"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={karaokeEnabled}
                onChange={(e) => setKaraokeEnabled(e.target.checked)}
              />
              <span>Enable word-level karaoke captions</span>
            </label>
          </div>
        </div>

        <div className="space-y-5 xl:col-span-5">
          <div className="flex flex-col items-center gap-4 rounded-2xl border bg-zinc-950 p-4 text-white">
            <div className="flex w-full items-center justify-between text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 font-mono text-cyan-400">
                <Film className="h-3.5 w-3.5" />
                LIVE CANVAS · {aspectRatio}
              </span>
              <span>
                {totalDurationSec}s · {telemetry.connected ? "Channel Ready" : "Offline"}
              </span>
            </div>

            <div
              className={`flex w-full flex-col justify-between rounded-2xl border border-white/15 bg-gradient-to-br from-slate-900 via-indigo-950/80 to-zinc-950 p-4 shadow-2xl ${ratioFrameClass}`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-cyan-300">
                  {category}
                </span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                  {language}
                </span>
              </div>

              <div className="my-auto space-y-2 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                  {thumbSubtext}
                </p>
                <p className="text-xl font-black uppercase leading-tight">{thumbHeadline}</p>
                {karaokeEnabled && (
                  <p className="mx-auto max-w-[92%] rounded-lg bg-black/65 px-2.5 py-1.5 text-[11px] text-cyan-200">
                    &ldquo;{activeScene?.narration.slice(0, 76) || hookLine.slice(0, 76)}...&rdquo;
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-zinc-400">
                <span>{activeScene?.cameraMotion}</span>
                <span className="font-mono">{activeScene?.durationSec}s</span>
              </div>
            </div>

            <div className="flex w-full items-center justify-between rounded-lg bg-zinc-900 px-3 py-2 text-[11px] text-zinc-400">
              <span>SHA-256 Guard:</span>
              <span className="font-mono text-emerald-400">{computedHash.slice(0, 18)}…</span>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border bg-card p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              4. Audio-Locked Storyboard Scenes
            </span>
            <div className="space-y-2">
              {scenes.map((sc) => (
                <div
                  key={sc.id}
                  onClick={() => setActiveSceneId(sc.id)}
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    sc.id === activeScene?.id ? "border-primary bg-primary/5" : "bg-background"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{sc.title}</span>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() =>
                          setScenes((prev) =>
                            prev.map((x) =>
                              x.id === sc.id
                                ? { ...x, durationSec: Math.max(5, x.durationSec - 2) }
                                : x
                            )
                          )
                        }
                        className="rounded border px-1.5 py-0.5 hover:bg-muted"
                      >
                        -2s
                      </button>
                      <span className="w-8 text-center font-mono font-semibold">
                        {sc.durationSec}s
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setScenes((prev) =>
                            prev.map((x) =>
                              x.id === sc.id
                                ? { ...x, durationSec: Math.min(90, x.durationSec + 2) }
                                : x
                            )
                          )
                        }
                        className="rounded border px-1.5 py-0.5 hover:bg-muted"
                      >
                        +2s
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={sc.narration}
                    onChange={(e) =>
                      setScenes((prev) =>
                        prev.map((x) => (x.id === sc.id ? { ...x, narration: e.target.value } : x))
                      )
                    }
                    className="mt-2 w-full rounded-md border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                  />
                </div>
              ))}
            </div>

            <Button
              type="button"
              onClick={handleAssemble}
              disabled={isRenderingClip}
              className="w-full gap-2 py-5 text-sm font-semibold"
            >
              {isRenderingClip ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Assembling ({renderProgress}%)...
                </>
              ) : (
                <>
                  <Rocket className="h-4 w-4" />
                  Assemble &amp; Queue {aspectRatio} Clip (Day {calendarDayTarget})
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
