"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
  Zap,
  Eye,
  PackageCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Scene,
  ScriptCalibrationMetrics,
  SeoMetadataPreview,
} from "./studio-types";
import {
  autoBuildScenesFromScript,
  generateSrtFromScenes,
} from "./studio-engine-utils";

export interface StudioSceneAndInspectorProps {
  topic: string;
  script: string;
  setScript: (value: string) => void;
  scenes: Scene[];
  setScenes: React.Dispatch<React.SetStateAction<Scene[]>>;
  validation: string[];
  captionStyle: string;
  aspectRatio: string;
  visualStyleGuide?: string;
  calibration: ScriptCalibrationMetrics;
  metadataPreview: SeoMetadataPreview | null;
  onStatus: (msg: string) => void;
}

const THUMBNAIL_PALETTES = [
  { id: "gold-noir", label: "Gold Noir", bg1: "#090d16", bg2: "#1e1b4b", accent: "#f59e0b" },
  { id: "crimson-shock", label: "Crimson Shock", bg1: "#14070b", bg2: "#450a0a", accent: "#ef4444" },
  { id: "cyber-cyan", label: "Cyber Cyan", bg1: "#04131c", bg2: "#083344", accent: "#38bdf8" },
  { id: "emerald-wealth", label: "Emerald Wealth", bg1: "#051711", bg2: "#064e3b", accent: "#10b981" },
];

export function StudioSceneAndInspector({
  topic,
  script,
  setScript,
  scenes,
  setScenes,
  validation,
  captionStyle,
  aspectRatio,
  visualStyleGuide,
  calibration,
  metadataPreview,
  onStatus,
}: StudioSceneAndInspectorProps) {
  const [previewSceneIdx, setPreviewSceneIdx] = useState(0);
  const [thumbHeadline, setThumbHeadline] = useState("");
  const [thumbSubBadge, setThumbSubBadge] = useState("WATCH THIS FIRST");
  const [thumbPaletteId, setThumbPaletteId] = useState("gold-noir");
  const [thumbLayout, setThumbLayout] = useState<"subject-first" | "split-contrast" | "cinematic">("subject-first");
  const [showSafeZone, setShowSafeZone] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!thumbHeadline && topic) {
      const shortWords = topic.split(/\s+/).slice(0, 4).join(" ").toUpperCase();
      setThumbHeadline(shortWords);
    }
  }, [topic, thumbHeadline]);

  // Render live 1280x720 2-layer thumbnail preview on HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette =
      THUMBNAIL_PALETTES.find((p) => p.id === thumbPaletteId) || THUMBNAIL_PALETTES[0];
    const w = canvas.width;
    const h = canvas.height;

    // Layer 1: Background gradient & geometric depth
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, palette.bg1);
    grad.addColorStop(1, palette.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Glow radial orb
    const radial = ctx.createRadialGradient(w * 0.72, h * 0.45, 30, w * 0.72, h * 0.45, 420);
    radial.addColorStop(0, `${palette.accent}55`);
    radial.addColorStop(1, "transparent");
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);

    if (thumbLayout === "split-contrast") {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(w * 0.5, 0, w * 0.5, h);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();
    }

    // Subtle grid texture
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Layer 2: High-contrast focal frame & typography
    ctx.fillStyle = palette.accent;
    ctx.fillRect(72, 110, 320, 44);
    ctx.fillStyle = "#090d16";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText((thumbSubBadge || "INSIGHT").toUpperCase().slice(0, 24), 88, 139);

    // Main 4-word headline wrapped into 2-3 punchy lines
    const headlineWords = (thumbHeadline || topic || "THE HIDDEN RULE")
      .toUpperCase()
      .split(/\s+/)
      .slice(0, 6);
    const lines: string[] = [];
    for (let i = 0; i < headlineWords.length; i += 2) {
      lines.push(headlineWords.slice(i, i + 2).join(" "));
    }

    ctx.font = "900 84px sans-serif";
    lines.slice(0, 3).forEach((line, idx) => {
      const yPos = 265 + idx * 98;
      ctx.fillStyle = "rgba(0,0,0,0.72)";
      ctx.fillText(line, 76, yPos + 5);
      ctx.fillStyle = idx === 1 ? palette.accent : "#ffffff";
      ctx.fillText(line, 72, yPos);
    });

    // Right focal visual badge
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(w - 430, 130, 340, 460);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(w - 430, 130, 340, 460);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px monospace";
    ctx.fillText("98% RETENTION", w - 375, 355);
    ctx.fillStyle = palette.accent;
    ctx.font = "600 18px sans-serif";
    ctx.fillText("2-LAYER THUMBNAIL SPEC", w - 375, 395);

    if (showSafeZone) {
      ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      ctx.strokeRect(48, 48, w - 96, h - 96);
      ctx.setLineDash([]);
    }
  }, [thumbHeadline, thumbSubBadge, thumbPaletteId, thumbLayout, showSafeZone, topic]);

  function handleDownloadThumbnailPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `thumbnail-${(topic || "studio").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}.png`;
    a.click();
    onStatus("Downloaded 1280×720 HD Thumbnail PNG.");
  }

  function handleDownloadSrt() {
    const activeScenes =
      scenes.length > 0
        ? scenes
        : autoBuildScenesFromScript(script, topic, visualStyleGuide);
    const srt = generateSrtFromScenes(activeScenes);
    if (!srt) {
      onStatus("Add script or scenes first to export .SRT captions.");
      return;
    }
    const blob = new Blob([srt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(topic || "studio-captions")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40)}.srt`;
    anchor.click();
    URL.revokeObjectURL(url);
    onStatus("Exported timed .SRT caption file.");
  }

  function handleExportProductionBundle() {
    const activeScenes =
      scenes.length > 0
        ? scenes
        : autoBuildScenesFromScript(script, topic, visualStyleGuide);
    const bundle = {
      exportedAt: new Date().toISOString(),
      topic,
      aspectRatio,
      captionStyle,
      calibration,
      script,
      scenes: activeScenes,
      srtCaptions: generateSrtFromScenes(activeScenes),
      seoAndThumbnails: metadataPreview,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `production-bundle-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onStatus("Exported complete JSON Production Bundle (Script + Scenes + SRT + SEO).");
  }

  function handleAutoSplitScenes() {
    const generated = autoBuildScenesFromScript(script, topic, visualStyleGuide);
    if (generated.length === 0) {
      onStatus("Enter a script first so scenes can be auto-generated.");
      return;
    }
    setScenes(generated);
    setPreviewSceneIdx(0);
    onStatus(`Auto-split script into ${generated.length} timed storyboard scenes.`);
  }

  function handleSharpenHook() {
    if (!script.trim()) return;
    const sentences = script.split(/(?<=[.!?।])\s+/);
    const hook = `Stop scrolling for 3 seconds — most people completely miss this about ${topic || "this"}:`;
    const updated = [hook, ...sentences.slice(1)].join(" ");
    setScript(updated);
    onStatus("Upgraded opening 3-second pattern-interrupt hook.");
  }

  function handlePunchyShortLines() {
    if (!script.trim()) return;
    const formatted = script
      .split(/(?<=[.!?।])\s+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .join("\n\n");
    setScript(formatted);
    onStatus("Formatted script into high-retention rhythmic beats.");
  }

  const activePreviewScene = scenes[previewSceneIdx] || scenes[0];
  const firstHookLine =
    activePreviewScene?.onScreenText ||
    activePreviewScene?.narration ||
    script.split(/[.!?।]/)[0] ||
    topic ||
    "Your Hook Caption Appears Here";

  return (
    <div className="space-y-6">
      {/* Script & Storyboard Workstation */}
      {script && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                <span>Script, Retention Telemetry & Storyboard Editor</span>
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Hook Retention Score:{" "}
                <strong className="text-foreground">{calibration.hookScore}/100</strong> ·{" "}
                {calibration.wordCount} words · ~{calibration.estimatedSpeechSec}s @{" "}
                {calibration.effectiveWpm} WPM
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleSharpenHook}>
                <Zap className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                Sharpen 3s Hook
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={handlePunchyShortLines}>
                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" />
                Rhythmic Beats
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={handleAutoSplitScenes}>
                <Wand2 className="mr-1.5 h-3.5 w-3.5" />
                Auto-Split Scenes
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={handleDownloadSrt}>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export .SRT
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(script);
                  onStatus("Script copied to clipboard.");
                }}
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                Copy
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-5">
              {/* Script Editor Column */}
              <div className="space-y-3 lg:col-span-3">
                <Textarea
                  rows={10}
                  value={script}
                  onChange={(event) => setScript(event.target.value)}
                  aria-label="Generated script"
                  className="font-sans text-sm leading-relaxed"
                />

                {validation.map((item) => (
                  <p key={item} className="text-xs font-medium text-destructive">
                    • {item}
                  </p>
                ))}

                <div className="rounded-xl border bg-muted/30 p-3 text-xs">
                  <span className="font-semibold text-primary">Hook Diagnostic: </span>
                  <span className="text-muted-foreground">{calibration.hookFeedback}</span>
                </div>
              </div>

              {/* Live Frame & Caption Preview Simulator */}
              <div className="flex flex-col items-center justify-center rounded-xl border bg-zinc-950 p-4 text-white lg:col-span-2">
                <div className="mb-2 flex w-full items-center justify-between text-[11px] text-zinc-400">
                  <span>Live Caption Frame ({aspectRatio})</span>
                  <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono uppercase">
                    {captionStyle}
                  </span>
                </div>

                <div
                  className={`relative flex items-center justify-center overflow-hidden rounded-lg border border-zinc-800 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-4 text-center shadow-inner ${
                    aspectRatio === "9:16"
                      ? "aspect-[9/16] w-48"
                      : aspectRatio === "1:1"
                      ? "aspect-square w-56"
                      : "aspect-video w-full"
                  }`}
                >
                  <div className="space-y-2">
                    <span className="inline-block rounded bg-primary/20 px-2 py-0.5 font-mono text-[10px] text-primary">
                      SCENE {Math.min(previewSceneIdx + 1, Math.max(1, scenes.length))}
                    </span>
                    <p
                      className={`leading-tight ${
                        captionStyle === "bold-pop" || captionStyle === "kinetic"
                          ? "text-base font-black uppercase tracking-wide text-amber-300 drop-shadow"
                          : "text-sm font-bold text-white"
                      }`}
                    >
                      {firstHookLine}
                    </p>
                  </div>
                </div>

                {scenes.length > 1 && (
                  <div className="mt-3 flex flex-wrap justify-center gap-1">
                    {scenes.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPreviewSceneIdx(idx)}
                        className={`h-6 w-6 rounded text-xs font-mono ${
                          previewSceneIdx === idx
                            ? "bg-primary text-primary-foreground"
                            : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Scene-by-Scene Storyboard Cards */}
            <div className="space-y-3 border-t pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Layers className="h-4 w-4 text-primary" />
                  <span>Scene-by-Scene Storyboard ({scenes.length} Scenes)</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setScenes((prev) => [
                      ...prev,
                      {
                        narration: "",
                        visualDirection: visualStyleGuide || "Cinematic dynamic B-roll",
                        onScreenText: "",
                        transition: "cut",
                        durationSec: 6,
                      },
                    ])
                  }
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Scene
                </Button>
              </div>

              {scenes.map((scene, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-xl border bg-muted/20 p-3.5 md:grid-cols-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Scene {index + 1} Narration</span>
                      <span className="font-mono text-muted-foreground">
                        ~{scene.durationSec || 6}s
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      className="w-full rounded-lg border bg-background p-2 text-sm"
                      value={scene.narration}
                      onChange={(event) =>
                        setScenes((items) =>
                          items.map((entry, i) =>
                            i === index ? { ...entry, narration: event.target.value } : entry
                          )
                        )
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">
                        Visual Direction & Prompt
                      </label>
                      <input
                        className="w-full rounded-lg border bg-background p-2 text-sm"
                        value={scene.visualDirection || ""}
                        onChange={(event) =>
                          setScenes((items) =>
                            items.map((entry, i) =>
                              i === index
                                ? { ...entry, visualDirection: event.target.value }
                                : entry
                            )
                          )
                        }
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        placeholder="On-screen kinetic text..."
                        className="min-w-[160px] flex-1 rounded-lg border bg-background px-2.5 py-1 text-xs"
                        value={scene.onScreenText || ""}
                        onChange={(event) =>
                          setScenes((items) =>
                            items.map((entry, i) =>
                              i === index
                                ? { ...entry, onScreenText: event.target.value }
                                : entry
                            )
                          )
                        }
                      />
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={index === 0}
                          onClick={() =>
                            setScenes((items) => {
                              const next = [...items];
                              [next[index - 1], next[index]] = [next[index], next[index - 1]];
                              return next;
                            })
                          }
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={index === scenes.length - 1}
                          onClick={() =>
                            setScenes((items) => {
                              const next = [...items];
                              [next[index + 1], next[index]] = [next[index], next[index + 1]];
                              return next;
                            })
                          }
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setScenes((items) => items.filter((_, i) => i !== index))
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Interactive 2-Layer Visual Thumbnail Canvas & SEO Inspector */}
      {(metadataPreview || topic.trim().length > 0) && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-primary" />
              <span>2-Layer Visual Thumbnail Studio & Platform SEO Pack</span>
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadThumbnailPng}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download Thumbnail PNG
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleExportProductionBundle}
              >
                <PackageCheck className="mr-1.5 h-3.5 w-3.5" />
                Export Full Production Pack
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Live Interactive Canvas Thumbnail Generator */}
            <div className="grid gap-4 rounded-xl border bg-muted/20 p-4 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Layer 2 Bold Headline (Max 4 Words)
                  </label>
                  <input
                    type="text"
                    value={thumbHeadline}
                    onChange={(e) => setThumbHeadline(e.target.value)}
                    placeholder="THE HIDDEN RULE"
                    className="w-full rounded-lg border bg-background p-2 text-xs font-bold uppercase"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Upper Badge Tag</label>
                  <input
                    type="text"
                    value={thumbSubBadge}
                    onChange={(e) => setThumbSubBadge(e.target.value)}
                    className="w-full rounded-lg border bg-background p-2 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Layout</label>
                    <select
                      value={thumbLayout}
                      onChange={(e) =>
                        setThumbLayout(
                          e.target.value as "subject-first" | "split-contrast" | "cinematic"
                        )
                      }
                      className="w-full rounded-lg border bg-background p-2 text-xs"
                    >
                      <option value="subject-first">Subject-First</option>
                      <option value="split-contrast">Split Contrast</option>
                      <option value="cinematic">Cinematic Detail</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Color Theme</label>
                    <select
                      value={thumbPaletteId}
                      onChange={(e) => setThumbPaletteId(e.target.value)}
                      className="w-full rounded-lg border bg-background p-2 text-xs"
                    >
                      {THUMBNAIL_PALETTES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSafeZone((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium"
                >
                  <Eye className="h-3.5 w-3.5 text-primary" />
                  {showSafeZone ? "Hide Mobile Safe-Zone" : "Show Mobile Safe-Zone"}
                </button>
              </div>

              <div className="flex flex-col items-center justify-center lg:col-span-7">
                <canvas
                  ref={canvasRef}
                  width={1280}
                  height={720}
                  className="aspect-video w-full rounded-xl border bg-black shadow-md"
                />
                <span className="mt-1.5 text-[11px] text-muted-foreground">
                  Live 1280×720 16:9 Canvas Composite · Ready for PNG Export
                </span>
              </div>
            </div>

            {/* AI Thumbnail Concepts & SEO JSON Metadata */}
            {metadataPreview && (
              <>
                <div className="grid gap-3 md:grid-cols-3">
                  {metadataPreview.thumbnailConcepts.map((concept) => (
                    <div
                      key={concept.id}
                      className="rounded-xl border bg-muted/25 p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span className="uppercase text-primary">{concept.layout}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                          {concept.aspectRatio}
                        </span>
                      </div>
                      <p className="text-muted-foreground">{concept.prompt}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Platform SEO JSON Metadata
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          JSON.stringify(metadataPreview.seo, null, 2)
                        );
                        onStatus("SEO metadata JSON copied.");
                      }}
                    >
                      <Copy className="mr-1.5 h-3.5 w-3.5" />
                      Copy JSON
                    </Button>
                  </div>
                  <pre className="max-h-60 overflow-auto rounded-xl border bg-muted/40 p-3 text-xs">
                    {JSON.stringify(metadataPreview.seo, null, 2)}
                  </pre>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}