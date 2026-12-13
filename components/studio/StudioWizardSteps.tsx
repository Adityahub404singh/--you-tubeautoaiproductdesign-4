"use client";

import React, { useMemo, useState } from "react";
import {
  Sparkles,
  TrendingUp,
  Volume2,
  Film,
  Clock,
  MonitorSmartphone,
  Subtitles,
  Rocket,
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  Wand2,
  Music,
  Layers,
  LoaderCircle,
  Zap,
  Sliders,
  Eye,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Catalog,
  Category,
  MUSIC_MOOD_CATALOG,
  PLATFORM_TARGETS,
  ScriptCalibrationMetrics,
  Subcategory,
  TrendItem,
  Voice,
} from "./studio-types";

export interface StudioWizardStepsProps {
  step: number;
  catalog: Catalog | null;
  categoryId: string;
  setCategoryId: (id: string) => void;
  subcategoryId: string;
  setSubcategoryId: (id: string) => void;
  category?: Category;
  selectedSubcategory?: Subcategory;
  topic: string;
  setTopic: (t: string) => void;
  trendItems: TrendItem[];
  onDiscoverTrends: () => void;
  onGenerateScript: () => void;
  language: string;
  setLanguage: (lang: string) => void;
  voices: Voice[];
  voiceOptions: Voice[];
  voiceId: string;
  setVoiceId: (id: string) => void;
  voiceStyle: string;
  setVoiceStyle: (style: string) => void;
  onPreviewVoice: () => void;
  voicePreview: string;
  duration: number;
  setDuration: (sec: number) => void;
  aspectRatio: string;
  setAspectRatio: (ar: string) => void;
  captionStyle: string;
  setCaptionStyle: (cs: string) => void;
  musicCategory: string;
  setMusicCategory: (mc: string) => void;
  platform: string;
  setPlatform: (p: string) => void;
  script: string;
  calibration: ScriptCalibrationMetrics;
  busy: boolean;
  onPreviewMetadata: () => void;
  onSaveProject: () => void;
  onQueueRender?: () => void;
  onApplySmartPreset?: (sub: Subcategory) => void;
}

const TOPIC_STARTER_PROMPTS: Record<string, string[]> = {
  psychology: [
    "The 2-Second Eye Contact Rule That Commands Instant Respect",
    "Why High-Value People Never Over-Explain Their Decisions",
    "The Spotlight Effect: Why Nobody Is Actually Judging You",
    "3 Subtle Body Language Tells That Expose Hidden Insecurity",
  ],
  motivation: [
    "The 5 AM Rule Nobody Talks About: Protecting Your Dopamine",
    "Why 99% Quit Right Before Their Compounding Breakthrough",
    "The 90-Minute Deep Work Block That Replaces 6 Hours of Busywork",
  ],
  stoicism: [
    "Marcus Aurelius' 10-Second Trick to Kill Instant Anger",
    "Amor Fati: How to Turn Every Setback Into Unfair Leverage",
    "Why Stoics Practiced Negative Visualization Every Morning",
  ],
  "ai-generated": [
    "What Happens When AI Agents Negotiate Your Salary in 2026",
    "Inside a 24-Hour Autonomous Dark Factory With Zero Human Workers",
    "The Forgotten Mars Signal Scientists Still Cannot Decode",
  ],
  cinematic: [
    "How One Solo Founder Built a Billion-Dollar Empire From a Garage",
    "Inside the World's Most Secretive High-Frequency Trading Floor",
    "The Untold Story Behind History's Greatest Comeback",
  ],
  default: [
    "3 Silent Habits That Separate Top 1% Performers From Everyone Else",
    "The Hidden Mistake Costing Beginners 80% of Their Progress",
    "How Small Daily Systems Compound Into Massive Results in 90 Days",
  ],
};

export function StudioWizardSteps(props: StudioWizardStepsProps) {
  const {
    step,
    catalog,
    categoryId,
    setCategoryId,
    subcategoryId,
    setSubcategoryId,
    category,
    selectedSubcategory,
    topic,
    setTopic,
    trendItems,
    onDiscoverTrends,
    onGenerateScript,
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
    script,
    calibration,
    busy,
    onPreviewMetadata,
    onSaveProject,
    onQueueRender,
    onApplySmartPreset,
  } = props;

  const [categorySearch, setCategorySearch] = useState("");
  const [showAllSubcategories, setShowAllSubcategories] = useState(true);
  const [facelessOnlyFilter, setFacelessOnlyFilter] = useState(false);
  const [genderFilter, setGenderFilter] = useState<string>("all");

  const filteredVoices = useMemo(() => {
    if (genderFilter === "all") return voiceOptions;
    return voiceOptions.filter(
      (v) => v.gender.toLowerCase() === genderFilter.toLowerCase()
    );
  }, [voiceOptions, genderFilter]);

  const starterPrompts = useMemo(() => {
    const key = Object.keys(TOPIC_STARTER_PROMPTS).find(
      (k) => subcategoryId.includes(k) || categoryId.includes(k)
    );
    return TOPIC_STARTER_PROMPTS[key || "default"];
  }, [categoryId, subcategoryId]);

  // STEP 0: ALL 7 CATEGORIES & 87 SUBCATEGORIES VISUAL EXPLORER
  if (step === 0) {
    const allSubcategories = catalog?.subcategories || [];
    const q = categorySearch.trim().toLowerCase();
    const baseSubList = showAllSubcategories
      ? allSubcategories
      : allSubcategories.filter((sub) => category?.subcategoryIds.includes(sub.id));

    const visibleSubcategories = baseSubList.filter((sub) => {
      if (facelessOnlyFilter && !sub.faceless) return false;
      if (!q) return true;
      return (
        sub.name.toLowerCase().includes(q) ||
        sub.id.toLowerCase().includes(q) ||
        sub.visualStyleGuide?.toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-5">
        {/* Search, Faceless Filter & Catalog Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                placeholder="Search all 87 niches (psychology, horror, 3D, luxury...)"
                className="w-full rounded-xl border bg-background py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setFacelessOnlyFilter((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                facelessOnlyFilter
                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-card text-muted-foreground hover:border-primary/40"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Faceless Only
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-xl border bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground">
            <Layers className="h-3.5 w-3.5 text-primary" />
            <span>
              Showing <strong>{visibleSubcategories.length}</strong> of{" "}
              <strong>{allSubcategories.length}</strong> Niches across{" "}
              <strong>{catalog?.categories.length || 0}</strong> Categories
            </span>
          </div>
        </div>

        {/* Category Filter Tabs (All 87 + Each of the 7 Categories) */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAllSubcategories(true)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              showAllSubcategories
                ? "border-primary bg-primary text-primary-foreground shadow-xs"
                : "bg-card hover:border-primary/50"
            }`}
          >
            All Categories ({allSubcategories.length})
          </button>

          {(catalog?.categories || []).map((catItem) => {
            const isActive = !showAllSubcategories && categoryId === catItem.id;
            return (
              <button
                key={catItem.id}
                type="button"
                onClick={() => {
                  setShowAllSubcategories(false);
                  setCategoryId(catItem.id);
                  if (!catItem.subcategoryIds.includes(subcategoryId)) {
                    setSubcategoryId(catItem.subcategoryIds[0] || "");
                  }
                }}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  isActive
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "bg-card hover:border-primary/50"
                }`}
              >
                {catItem.name} ({catItem.subcategoryIds.length})
              </button>
            );
          })}
        </div>

        {/* Visual Card Grid of All 87 Subcategories */}
        <div className="grid max-h-[440px] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {visibleSubcategories.map((sub) => {
            const isSelected = sub.id === subcategoryId;
            const parentCat = catalog?.categories.find((c) =>
              c.subcategoryIds.includes(sub.id)
            );
            return (
              <div
                key={sub.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (parentCat) setCategoryId(parentCat.id);
                  setSubcategoryId(sub.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (parentCat) setCategoryId(parentCat.id);
                    setSubcategoryId(sub.id);
                  }
                }}
                className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-primary bg-primary/10 ring-1 ring-primary shadow-xs"
                    : "bg-card hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-muted px-2 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                      {parentCat?.name || "Studio"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        sub.faceless
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                      }`}
                    >
                      {sub.faceless ? "Faceless" : "Visual Engine"}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold capitalize text-foreground">
                      {sub.name}
                    </span>
                    {isSelected && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {sub.visualStyleGuide}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                  <span>Voice: {sub.defaultVoiceStyle}</span>
                  <span>Caption: {sub.captionPreset}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Subcategory Provenance & 1-Click Auto-Configure Banner */}
        {selectedSubcategory && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/25 bg-muted/40 p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                <span>Active Profile: {selectedSubcategory.name}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {selectedSubcategory.freeModeNote} · Default Voice:{" "}
                <span className="font-mono font-semibold text-foreground">
                  {selectedSubcategory.defaultVoiceStyle}
                </span>{" "}
                · Caption:{" "}
                <span className="font-mono font-semibold text-foreground">
                  {selectedSubcategory.captionPreset}
                </span>
              </p>
            </div>

            {onApplySmartPreset && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => onApplySmartPreset(selectedSubcategory)}
              >
                <Zap className="mr-1.5 h-3.5 w-3.5 text-primary" />
                Auto-Configure Optimal Voice & Captions
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  // STEP 1: TOPIC, TRENDS & SCRIPT GENERATION
  if (step === 1) {
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">
              Video Topic or Working Hook
            </label>
            <span className="font-mono text-xs text-muted-foreground">
              {topic.length}/500
            </span>
          </div>
          <input
            className="w-full rounded-xl border bg-background p-3 text-sm font-medium shadow-xs focus:border-primary focus:outline-none"
            placeholder="e.g., Why 99% of people lose focus after 15 minutes..."
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            maxLength={500}
          />
        </div>

        {/* High-Retention Starter Prompts */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            <span>High-Retention Hook Starters ({selectedSubcategory?.name || "Trending"})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {starterPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setTopic(prompt)}
                className="rounded-full border bg-muted/40 px-3 py-1.5 text-left text-xs transition hover:border-primary hover:bg-primary/10"
              >
                + {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Action Row: Discover Trends + Generate Script */}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onDiscoverTrends}
            disabled={busy}
          >
            <TrendingUp className="mr-2 h-4 w-4 text-primary" />
            Discover Live Trends
          </Button>
          <Button
            type="button"
            onClick={onGenerateScript}
            disabled={busy || !topic.trim()}
          >
            {busy ? (
              <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="mr-2 h-4 w-4" />
            )}
            Generate Script & Auto-Storyboard
          </Button>
        </div>

        {trendItems.length > 0 && (
          <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Live Trend Feed (Click to Use)
            </div>
            <div className="max-h-48 space-y-2 overflow-auto pr-1">
              {trendItems.map((item, index) => (
                <button
                  key={`${item.source}-${index}`}
                  type="button"
                  className="block w-full rounded-lg border bg-background p-2.5 text-left transition hover:border-primary"
                  onClick={() => setTopic(item.title)}
                >
                  <div className="text-sm font-medium">{item.title}</div>
                  <small className="block text-xs text-muted-foreground">
                    {item.source} · {item.fetchedAt}
                  </small>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // STEP 2: LANGUAGE & NEURAL VOICE STUDIO
  if (step === 2) {
    const languages = [...new Set(voices.map((voice) => voice.language))];
    return (
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Language</label>
            <select
              className="w-full rounded-xl border bg-background p-2.5 text-sm"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              {(languages.length ? languages : ["en", "hi"]).map((item) => (
                <option key={item} value={item}>
                  {item.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Voice Gender Filter</label>
            <select
              className="w-full rounded-xl border bg-background p-2.5 text-sm"
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
            >
              <option value="all">All Neural Voices ({voiceOptions.length})</option>
              <option value="male">Male Voices</option>
              <option value="female">Female Voices</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Delivery Prosody</label>
            <select
              className="w-full rounded-xl border bg-background p-2.5 text-sm"
              value={voiceStyle}
              onChange={(event) => setVoiceStyle(event.target.value)}
            >
              {catalog?.voiceStyles.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium">Neural TTS Voice Actor</label>
          <select
            className="w-full rounded-xl border bg-background p-2.5 text-sm"
            value={voiceId || filteredVoices[0]?.id || ""}
            onChange={(event) => setVoiceId(event.target.value)}
          >
            {filteredVoices.map((voice) => (
              <option key={voice.id} value={voice.id} disabled={Boolean(voice.comingSoon)}>
                {voice.name} · {voice.locale} · {voice.gender}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/30 p-3">
          <Button
            type="button"
            variant="outline"
            onClick={onPreviewVoice}
            disabled={busy || !(voiceId || filteredVoices[0]?.id)}
          >
            <Volume2 className="mr-2 h-4 w-4 text-primary" />
            Synthesize 20-Word Sample
          </Button>
          {voicePreview ? (
            <audio controls src={voicePreview} className="h-9 flex-1 min-w-[220px]" />
          ) : (
            <span className="text-xs text-muted-foreground">
              Preview uses Edge-TTS neural synthesis before full render.
            </span>
          )}
        </div>
      </div>
    );
  }

  // STEP 3: VISUAL STYLE & ENGINE PROVENANCE
  if (step === 3) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Film className="h-4 w-4 text-primary" />
          <span>Verified Free-Mode Visual Engines for {selectedSubcategory?.name}</span>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {selectedSubcategory?.visualEngines.map((engine) => (
            <div
              key={engine.id}
              className="flex items-start justify-between rounded-xl border bg-muted/25 p-3.5"
            >
              <div>
                <div className="text-sm font-semibold">{engine.label}</div>
                <div className="font-mono text-xs text-muted-foreground">{engine.id}</div>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {engine.availability}
              </span>
            </div>
          ))}
        </div>

        <details className="rounded-xl border p-3.5" open>
          <summary className="cursor-pointer text-sm font-medium">
            Subcategory Art Direction & Visual Prompt Blueprint
          </summary>
          <div className="mt-3 space-y-1.5">
            <label className="text-xs text-muted-foreground">
              Applied automatically to every scene prompt
            </label>
            <input
              className="w-full rounded-lg border bg-muted/40 p-2.5 text-xs font-mono"
              value={selectedSubcategory?.visualStyleGuide || ""}
              readOnly
            />
          </div>
        </details>
      </div>
    );
  }

  // STEP 4: DURATION & WPM SPEECH CALIBRATION
  if (step === 4) {
    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-sm font-medium">
            <Clock className="h-4 w-4 text-primary" />
            <span>Target Video Duration</span>
          </label>
          <select
            className="w-full rounded-xl border bg-background p-2.5 text-sm"
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
          >
            {catalog?.durationPresets.map((item) => (
              <option key={item.id} value={item.seconds}>
                {item.seconds < 60
                  ? `${item.seconds} seconds (Short-Form)`
                  : `${item.seconds / 60} min (${item.seconds}s)`}
              </option>
            ))}
            <option value={45}>45 seconds (Optimal Viral Short Default)</option>
          </select>
        </div>

        <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 sm:grid-cols-3">
          <div>
            <div className="text-xs text-muted-foreground">Script Word Count</div>
            <div className="text-xl font-bold">{calibration.wordCount} words</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Estimated Narration</div>
            <div className="text-xl font-bold">
              {calibration.estimatedSpeechSec}s{" "}
              <span className="text-xs font-normal text-muted-foreground">
                (@ {calibration.effectiveWpm} WPM)
              </span>
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Pacing Status</div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
              {calibration.pacingStatus === "optimal" ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Optimal Fit</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  <span className="capitalize text-amber-600 dark:text-amber-400">
                    {calibration.pacingStatus.replace("_", " ")}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{calibration.pacingAdvice}</p>
      </div>
    );
  }

  // STEP 5: ASPECT RATIO & RESOLUTION FORMAT
  if (step === 5) {
    const selectedFormat = catalog?.formatPresets.find(
      (preset) => preset.aspectRatio === aspectRatio
    );
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-medium">
          <MonitorSmartphone className="h-4 w-4 text-primary" />
          <span>Select Output Frame Geometry</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {catalog?.formatPresets.map((item) => {
            const active = item.aspectRatio === aspectRatio;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setAspectRatio(item.aspectRatio)}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? "border-primary bg-primary/10 ring-1 ring-primary"
                    : "bg-background hover:border-primary/50"
                }`}
              >
                <div className="text-base font-bold">{item.aspectRatio}</div>
                <div className="font-mono text-xs text-muted-foreground">
                  {item.width} × {item.height} px
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {item.aspectRatio === "9:16"
                    ? "Shorts, Reels & TikTok"
                    : item.aspectRatio === "16:9"
                    ? "YouTube Standard Widescreen"
                    : "Instagram & LinkedIn Feed"}
                </div>
              </button>
            );
          })}
        </div>

        <details className="rounded-xl border p-3 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">
            FFmpeg Encoder & Safe-Zone Spec ({selectedFormat?.width}×{selectedFormat?.height})
          </summary>
          <p className="mt-2">
            H.264 High Profile · yuv420p · 30fps CFR · AAC 48kHz stereo loudness-normalized (-14 LUFS).
          </p>
        </details>
      </div>
    );
  }

  // STEP 6: CAPTIONS & COPYRIGHT-SAFE MUSIC STUDIO
  if (step === 6) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-medium">
              <Subtitles className="h-4 w-4 text-primary" />
              <span>Dynamic Caption Burn-In Style</span>
            </label>
            <select
              className="w-full rounded-xl border bg-background p-2.5 text-sm"
              value={captionStyle}
              onChange={(event) => setCaptionStyle(event.target.value)}
            >
              {catalog?.captionPresets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-medium">
              <Music className="h-4 w-4 text-primary" />
              <span>Copyright-Cleared Audio Bed</span>
            </label>
            <select
              className="w-full rounded-xl border bg-background p-2.5 text-sm"
              value={musicCategory}
              onChange={(event) => setMusicCategory(event.target.value)}
            >
              {MUSIC_MOOD_CATALOG.map((mood) => (
                <option key={mood.id} value={mood.id}>
                  {mood.label} ({mood.bpmRange})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <div className="font-semibold text-emerald-700 dark:text-emerald-300">
              {calibration.copyrightAudit.licenseTier}
            </div>
            <p className="mt-0.5 text-muted-foreground">
              {calibration.copyrightAudit.complianceSummary}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // STEP 7: PLATFORM TARGET, SEO & SAVE
  const activePlatform =
    PLATFORM_TARGETS.find((p) => p.id === platform) || PLATFORM_TARGETS[0];

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-medium">
          <Rocket className="h-4 w-4 text-primary" />
          <span>Target Publishing Platform</span>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {PLATFORM_TARGETS.map((target) => {
            const selected = target.id === platform;
            return (
              <button
                key={target.id}
                type="button"
                onClick={() => {
                  setPlatform(target.id);
                  setAspectRatio(target.recommendedAspect);
                }}
                className={`rounded-xl border p-3.5 text-left transition ${
                  selected
                    ? "border-primary bg-primary/10 ring-1 ring-primary"
                    : "bg-background hover:border-primary/40"
                }`}
              >
                <div className="text-sm font-bold">{target.label}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {target.idealLengthNote} · Recommended: {target.recommendedAspect}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border bg-muted/30 p-3.5 text-xs">
        <div className="font-semibold text-foreground">
          {activePlatform.label} Optimization Spec ({activePlatform.maxDurationNote})
        </div>
        <p className="mt-1 text-muted-foreground">{activePlatform.seoGuidance}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={onPreviewMetadata}
          disabled={busy || !topic.trim()}
        >
          <Sparkles className="mr-2 h-4 w-4 text-primary" />
          Preview SEO & Thumbnail Prompts
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={onSaveProject}
          disabled={busy || !topic.trim()}
        >
          Save Studio Project
        </Button>
        {onQueueRender && (
          <Button
            type="button"
            onClick={onQueueRender}
            disabled={busy || !topic.trim() || !script.trim()}
          >
            <Sliders className="mr-2 h-4 w-4" />
            Queue Full Video Render
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Publishing requires a stored approval in Approvals Queue and an explicit publish action.
      </p>
    </div>
  );
}