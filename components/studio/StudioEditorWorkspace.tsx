"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Clock,
  Copy,
  Download,
  LoaderCircle,
  MonitorSmartphone,
  Music,
  Play,
  Plus,
  Rocket,
  Save,
  Sparkles,
  Subtitles,
  Trash2,
  Volume2,
  Wand2,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Catalog,
  MUSIC_MOOD_CATALOG,
  PLATFORM_TARGETS,
  Scene,
  ScriptCalibrationMetrics,
  SeoMetadataPreview,
  Voice,
} from "./studio-types";
import {
  autoBuildScenesFromScript,
  generateSrtFromScenes,
} from "./studio-engine-utils";

interface StudioEditorWorkspaceProps {
  catalog: Catalog | null;
  topic: string;
  setTopic: (v: string) => void;
  script: string;
  setScript: (v: string) => void;
  scenes: Scene[];
  setScenes: React.Dispatch<React.SetStateAction<Scene[]>>;
  language: string;
  setLanguage: (v: string) => void;
  voices: Voice[];
  voiceOptions: Voice[];
  voiceId: string;
  setVoiceId: (v: string) => void;
  voiceStyle: string;
  setVoiceStyle: (v: string) => void;
  onPreviewVoice: () => void;
  voicePreview: string;
  duration: number;
  setDuration: (v: number) => void;
  aspectRatio: string;
  setAspectRatio: (v: string) => void;
  captionStyle: string;
  setCaptionStyle: (v: string) => void;
  musicCategory: string;
  setMusicCategory: (v: string) => void;
  platform: string;
  setPlatform: (v: string) => void;
  visualStyleGuide?: string;
  calibration: ScriptCalibrationMetrics;
  metadataPreview: SeoMetadataPreview | null;
  busy: boolean;
  onGenerateScript: () => void;
  onPreviewMetadata: () => void;
  onSaveDraft: () => void;
  onRenderNow: () => void;
  onScheduleVideo: (params: {
    scheduledFor: string;
    platform: string;
    autoRender: boolean;
    autoPublish: boolean;
  }) => void;
  onStatus: (msg: string) => void;
}

const THUMB_THEMES = [
  { id: "gold", label: "Gold Noir", bg1: "#090d16", bg2: "#1e1b4b", accent: "#f59e0b" },
  { id: "crimson", label: "Crimson Shock", bg1: "#14070b", bg2: "#450a0a", accent: "#ef4444" },
  { id: "cyan", label: "Cyber Cyan", bg1: "#04131c", bg2: "#083344", accent: "#38bdf8" },
  { id: "emerald", label: "Emerald Growth", bg1: "#051711", bg2: "#064e3b", accent: "#10b981" },
];

function getDefaultScheduleDateTime(): string {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function StudioEditorWorkspace(props: StudioEditorWorkspaceProps) {
  const {
    catalog,
    topic,
    setTopic,
    script,
    setScript,
    scenes,
    setScenes,
    language,
    setLanguage,
    voices,
    voiceOptions,
    voiceId,
    setVoiceId,
    voiceStyle,
    setVoiceStyle,
    onPreviewVoice,
    voicePreview,
    duration,
    setDuration,
    aspectRatio,
    setAspectRatio,
    captionStyle,
    setCaptionStyle,
    musicCategory,
    setMusicCategory,
    platform,
    setPlatform,
    visualStyleGuide,
    calibration,
    metadataPreview,
    busy,
    onGenerateScript,
    onPreviewMetadata,
    onSaveDraft,
    onRenderNow,
    onScheduleVideo,
    onStatus,
  } = props;

  const [activeEditorTab, setActiveEditorTab] = useState<"script" | "scenes" | "thumbnail">("script");
  const [thumbHeadline, setThumbHeadline] = useState("");
  const [thumbThemeId, setThumbThemeId] = useState("gold");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [scheduledFor, setScheduledFor] = useState(getDefaultScheduleDateTime);
  const [autoRender, setAutoRender] = useState(true);
  const [autoPublish, setAutoPublish] = useState(false);

  useEffect(() => {
    if (!thumbHeadline && topic) {
      setThumbHeadline(topic.split(/\s+/).slice(0, 4).join(" ").toUpperCase());
    }
  }, [topic, thumbHeadline]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const theme = THUMB_THEMES.find((t) => t.id === thumbThemeId) || THUMB_THEMES[0];
    const w = canvas.width;
    const h = canvas.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = theme.accent;
    ctx.fillRect(72, 110, 290, 42);
    ctx.fillStyle = "#090d16";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("WATCH THIS FIRST", 88, 138);

    const words = (thumbHeadline || topic || "YOUR VIDEO TITLE")
      .toUpperCase()
      .split(/\s+/)
      .slice(0, 6);
    const lines: string[] = [];
    for (let i = 0; i < words.length; i += 2) {
      lines.push(words.slice(i, i + 2).join(" "));
    }

    ctx.font = "900 84px sans-serif";
    lines.slice(0, 3).forEach((line, idx) => {
      const y = 265 + idx * 98;
      ctx.fillStyle = "rgba(0,0,0,0.75)";
      ctx.fillText(line, 76, y + 5);
      ctx.fillStyle = idx === 1 ? theme.accent : "#ffffff";
      ctx.fillText(line, 72, y);
    });
  }, [thumbHeadline, thumbThemeId, topic, activeEditorTab]);

  function handleDownloadThumbnail() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `thumbnail-${Date.now()}.png`;
    a.click();
    onStatus("Thumbnail PNG downloaded.");
  }

  function handleDownloadSrt() {
    const list =
      scenes.length > 0
        ? scenes
        : autoBuildScenesFromScript(script, topic, visualStyleGuide);
    const srt = generateSrtFromScenes(list);
    if (!srt) {
      onStatus("Write or generate a script first.");
      return;
    }
    const blob = new Blob([srt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `captions-${Date.now()}.srt`;
    a.click();
    URL.revokeObjectURL(url);
    onStatus("Subtitles (.SRT) downloaded.");
  }

  const languages = [...new Set(voices.map((v) => v.language))];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* LEFT 7 COLUMNS: Stage 02 Unified Editor */}
      <Card className="lg:col-span-7">
        <CardHeader className="space-y-3 border-b pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Stage 02 · Edit Everything
              </span>
              <CardTitle className="text-lg">Script, Scenes & Thumbnail Editor</CardTitle>
            </div>
            <div className="flex items-center gap-1 rounded-xl border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => setActiveEditorTab("script")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeEditorTab === "script"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Script ({calibration.wordCount}w)
              </button>
              <button
                type="button"
                onClick={() => setActiveEditorTab("scenes")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeEditorTab === "scenes"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Scenes ({scenes.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveEditorTab("thumbnail")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeEditorTab === "thumbnail"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Thumbnail & Tags
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">
              Video Topic / Working Title
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Type what video you want to create (e.g., 3 Psychology Rules)..."
                className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2 text-sm font-semibold"
              />
              <Button
                type="button"
                onClick={onGenerateScript}
                disabled={busy || !topic.trim()}
              >
                {busy ? (
                  <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="mr-1.5 h-4 w-4" />
                )}
                {script ? "Regenerate" : "Generate Plan"}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {activeEditorTab === "script" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (!script.trim()) return;
                    const s = script.split(/(?<=[.!?।])\s+/);
                    setScript(
                      [
                        `Stop scrolling — here is what nobody tells you about ${topic || "this"}:`,
                        ...s.slice(1),
                      ].join(" ")
                    );
                    onStatus("Upgraded opening hook.");
                  }}
                  disabled={!script.trim()}
                >
                  <Zap className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                  Upgrade Opening Hook
                </Button>

                <div className="flex items-center gap-1.5">
                  <Button type="button" size="sm" variant="ghost" onClick={handleDownloadSrt}>
                    <Download className="mr-1 h-3.5 w-3.5" />
                    .SRT
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard?.writeText(script);
                      onStatus("Script copied.");
                    }}
                  >
                    <Copy className="mr-1 h-3.5 w-3.5" />
                    Copy
                  </Button>
                </div>
              </div>

              <Textarea
                rows={12}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                placeholder="Click 'Generate Plan' above or type/paste your script here to edit..."
                className="text-sm leading-relaxed"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3.5 py-2.5 text-xs">
                <span>
                  Estimated Speech: <strong>~{calibration.estimatedSpeechSec}s</strong> (Target:{" "}
                  {duration}s)
                </span>
                <span className="font-semibold text-primary">
                  Hook Score: {calibration.hookScore}/100
                </span>
              </div>
            </div>
          )}

          {activeEditorTab === "scenes" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const built = autoBuildScenesFromScript(script, topic, visualStyleGuide);
                    setScenes(built);
                    onStatus(`Created ${built.length} scenes from your script.`);
                  }}
                  disabled={!script.trim()}
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" />
                  Sync Scenes from Script
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    setScenes((prev) => [
                      ...prev,
                      {
                        narration: "",
                        visualDirection: visualStyleGuide || "Cinematic dynamic visual",
                        onScreenText: "",
                        durationSec: 5,
                      },
                    ])
                  }
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Scene
                </Button>
              </div>

              {scenes.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  No scenes yet. Generate a script or click{" "}
                  <strong>Sync Scenes from Script</strong>.
                </div>
              ) : (
                <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                  {scenes.map((scene, idx) => (
                    <div key={idx} className="space-y-2 rounded-xl border bg-muted/20 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Scene {idx + 1}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              setScenes((prev) => {
                                const next = [...prev];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                return next;
                              })
                            }
                            className="rounded border bg-background p-1 disabled:opacity-40"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === scenes.length - 1}
                            onClick={() =>
                              setScenes((prev) => {
                                const next = [...prev];
                                [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                return next;
                              })
                            }
                            className="rounded border bg-background p-1 disabled:opacity-40"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setScenes((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="rounded border bg-background p-1 text-destructive"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        placeholder="Voiceover text for this scene..."
                        value={scene.narration}
                        onChange={(e) =>
                          setScenes((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, narration: e.target.value } : s
                            )
                          )
                        }
                        className="w-full rounded-lg border bg-background p-2 text-xs"
                      />

                      <input
                        type="text"
                        placeholder="Visual prompt / background..."
                        value={scene.visualDirection || ""}
                        onChange={(e) =>
                          setScenes((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, visualDirection: e.target.value } : s
                            )
                          )
                        }
                        className="w-full rounded-lg border bg-background p-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeEditorTab === "thumbnail" && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Thumbnail Bold Text</label>
                  <input
                    type="text"
                    value={thumbHeadline}
                    onChange={(e) => setThumbHeadline(e.target.value)}
                    className="w-full rounded-lg border bg-background p-2 text-xs font-bold uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Thumbnail Color Theme</label>
                  <select
                    value={thumbThemeId}
                    onChange={(e) => setThumbThemeId(e.target.value)}
                    className="w-full rounded-lg border bg-background p-2 text-xs"
                  >
                    {THUMB_THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                className="aspect-video w-full rounded-xl border bg-black"
              />

              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={handleDownloadThumbnail}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download Thumbnail PNG
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={onPreviewMetadata}
                  disabled={busy || !topic.trim()}
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" />
                  Generate Title & Hashtags
                </Button>
              </div>

              {metadataPreview && (
                <pre className="max-h-44 overflow-auto rounded-xl border bg-muted/30 p-3 text-xs">
                  {JSON.stringify(metadataPreview.seo, null, 2)}
                </pre>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* RIGHT 5 COLUMNS: Voice/Format + Stage 03 Build & Auto-Schedule */}
      <div className="space-y-6 lg:col-span-5">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Voice, Format & Style</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="flex items-center gap-1 text-xs font-medium">
                  <MonitorSmartphone className="h-3.5 w-3.5 text-primary" />
                  Video Size
                </label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value)}
                  className="w-full rounded-lg border bg-background p-2 text-xs"
                >
                  <option value="9:16">9:16 Vertical (Shorts/Reels)</option>
                  <option value="16:9">16:9 Horizontal (YouTube)</option>
                  <option value="1:1">1:1 Square (Feed)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1 text-xs font-medium">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  Duration
                </label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full rounded-lg border bg-background p-2 text-xs"
                >
                  <option value={30}>30 Seconds</option>
                  <option value={45}>45 Seconds</option>
                  <option value={60}>60 Seconds</option>
                  <option value={180}>3 Minutes</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-medium">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-lg border bg-background p-2 text-xs"
                >
                  {(languages.length ? languages : ["en", "hi"]).map((lang) => (
                    <option key={lang} value={lang}>
                      {lang.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Voice Tone</label>
                <select
                  value={voiceStyle}
                  onChange={(e) => setVoiceStyle(e.target.value)}
                  className="w-full rounded-lg border bg-background p-2 text-xs"
                >
                  {(catalog?.voiceStyles || [{ id: "natural" }]).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">AI Voice Actor</label>
              <div className="flex gap-2">
                <select
                  value={voiceId || voiceOptions[0]?.id || ""}
                  onChange={(e) => setVoiceId(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border bg-background p-2 text-xs"
                >
                  {voiceOptions.map((v) => (
                    <option key={v.id} value={v.id} disabled={Boolean(v.comingSoon)}>
                      {v.name} ({v.gender})
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onPreviewVoice}
                  disabled={busy || !topic.trim()}
                >
                  <Volume2 className="mr-1 h-3.5 w-3.5" />
                  Listen
                </Button>
              </div>
              {voicePreview && (
                <audio controls src={voicePreview} className="mt-2 h-8 w-full" />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="flex items-center gap-1 text-xs font-medium">
                  <Subtitles className="h-3.5 w-3.5 text-primary" />
                  Captions
                </label>
                <select
                  value={captionStyle}
                  onChange={(e) => setCaptionStyle(e.target.value)}
                  className="w-full rounded-lg border bg-background p-2 text-xs"
                >
                  {(catalog?.captionPresets || [{ id: "minimal" }]).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="flex items-center gap-1 text-xs font-medium">
                  <Music className="h-3.5 w-3.5 text-primary" />
                  Music Mood
                </label>
                <select
                  value={musicCategory}
                  onChange={(e) => setMusicCategory(e.target.value)}
                  className="w-full rounded-lg border bg-background p-2 text-xs"
                >
                  {MUSIC_MOOD_CATALOG.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* STAGE 03: BUILD NOW OR AUTO-SCHEDULE */}
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Stage 03 · Build & Schedule
            </span>
            <CardTitle className="flex items-center gap-2 text-base">
              <Rocket className="h-4 w-4 text-primary" />
              <span>Create Now or Set Auto-Schedule</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={onSaveDraft}
                disabled={busy || !topic.trim()}
              >
                <Save className="mr-1.5 h-4 w-4" />
                Save Draft
              </Button>
              <Button
                type="button"
                onClick={onRenderNow}
                disabled={busy || !topic.trim() || !script.trim()}
              >
                <Play className="mr-1.5 h-4 w-4" />
                Create Video Now
              </Button>
            </div>

            <div className="space-y-3 rounded-xl border bg-background p-3.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <CalendarClock className="h-4 w-4 text-primary" />
                  Schedule Auto-Build & Post
                </span>
                <span className="text-[10px] font-normal text-muted-foreground">IST</span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Publish Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    className="w-full rounded-lg border bg-background p-2 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Channel
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => {
                      setPlatform(e.target.value);
                      const spec = PLATFORM_TARGETS.find((p) => p.id === e.target.value);
                      if (spec) setAspectRatio(spec.recommendedAspect);
                    }}
                    className="w-full rounded-lg border bg-background p-2 text-xs"
                  >
                    {PLATFORM_TARGETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoRender}
                    onChange={(e) => setAutoRender(e.target.checked)}
                  />
                  <span>Auto-render 25 mins before publish time</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoPublish}
                    onChange={(e) => setAutoPublish(e.target.checked)}
                  />
                  <span>Queue for auto-publish after approval</span>
                </label>
              </div>

              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled={busy || !topic.trim() || !scheduledFor}
                onClick={() =>
                  onScheduleVideo({
                    scheduledFor,
                    platform,
                    autoRender,
                    autoPublish,
                  })
                }
              >
                <CalendarClock className="mr-1.5 h-4 w-4 text-primary" />
                Set Schedule ({scheduledFor.replace("T", " ")})
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}