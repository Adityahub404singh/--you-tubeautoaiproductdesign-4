"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Camera,
  CheckCircle2,
  Eye,
  Film,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  UserCheck,
  Volume2,
  Wand2,
} from "lucide-react";

export type StudioCustomization = {
  aspectRatio: "9:16" | "16:9" | "1:1";
  visualMode: "faceless-cinematic" | "user-face-overlay" | "kinetic-typography" | "documentary-broll";
  captionStyle: "karaoke-yellow" | "bold-white" | "neon-cyber" | "minimal-sub";
  musicMood: "dark-synth" | "cinematic-tension" | "energetic-viral" | "calm-lofi" | "none";
  hookFormula: "curiosity-gap" | "contrarian-truth" | "3-signs-list" | "story-cliffhanger";
  voiceId: string;
  voiceSpeed: number;
  voicePitchHz: number;
  userFaceUrl: string;
  userFaceLayout: "bottom-right-circle" | "top-split-screen" | "full-presenter-card";
  userFaceLabel: string;
  customNextTitle: string;
  customNextHook: string;
};

export const DEFAULT_STUDIO_CUSTOMIZATION: StudioCustomization = {
  aspectRatio: "9:16",
  visualMode: "faceless-cinematic",
  captionStyle: "karaoke-yellow",
  musicMood: "cinematic-tension",
  hookFormula: "curiosity-gap",
  voiceId: "hi-aarav-deep",
  voiceSpeed: 0,
  voicePitchHz: 150,
  userFaceUrl: "",
  userFaceLayout: "bottom-right-circle",
  userFaceLabel: "Creator Presenter",
  customNextTitle: "",
  customNextHook: "",
};

export type BlueprintResponse = {
  nextVideoNumber: number;
  channelName: string;
  blueprint: {
    title: string;
    whyChosen: string;
    hook: string;
    beats: { time: string; narration: string; visual: string }[];
    scores: {
      overall: number;
      hookStrength: number;
      retentionPacing: number;
      seoCtr: number;
      copyrightSafety: number;
    };
    estimatedViews: string;
    bestPostSlot: string;
  };
};

const VOICE_CATALOG = [
  { id: "hi-aarav-deep", name: "Aarav Studio Deep (Hindi Bass & Authority)", lang: "hi-IN (Devanagari Best)", pitch: 148, badge: "Best Hindi Male" },
  { id: "hi-ananya-warm", name: "Ananya Studio (Hindi Clear Storyteller)", lang: "hi-IN (Devanagari Best)", pitch: 172, badge: "Best Hindi Female" },
  { id: "multi-andrew-pro", name: "Andrew Multilingual (Hinglish + English Ultra-Real)", lang: "Hinglish / EN / HI", pitch: 155, badge: "Ultra Natural" },
  { id: "multi-ava-pro", name: "Ava Multilingual (Hinglish + English Expressive)", lang: "Hinglish / EN / HI", pitch: 175, badge: "Viral Shorts" },
  { id: "hinglish-kabir", name: "Kabir Indian Pro (Indian English & Hinglish)", lang: "en-IN", pitch: 155, badge: "Tech & Facts" },
  { id: "en-ryan-cinematic", name: "Ryan Cinematic (Deep Documentary English)", lang: "en-US", pitch: 145, badge: "Documentary" },
];

export function VideoBasisAndQualityCard({
  category,
  subCategory,
  language,
  cronLabel,
  studio,
  onChangeStudio,
  onSaveStudio,
  onOpenVoiceTab,
  onOpenFaceTab,
  onGenerateWithBlueprint,
  runningNow,
}: {
  category: string;
  subCategory: string;
  language: string;
  cronLabel: string;
  studio: StudioCustomization;
  onChangeStudio: (patch: Partial<StudioCustomization>) => void;
  onSaveStudio: () => void;
  onOpenVoiceTab: () => void;
  onOpenFaceTab: () => void;
  onGenerateWithBlueprint: () => void;
  runningNow: boolean;
}) {
  const [variant, setVariant] = useState(0);
  const [bpData, setBpData] = useState<BlueprintResponse | null>(null);
  const [loadingBp, setLoadingBp] = useState(false);
  const [listeningHook, setListeningHook] = useState(false);
  const hookAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingBp(true);
    fetch(
      `/api/autopilot/blueprint?category=${encodeURIComponent(category)}&subCategory=${encodeURIComponent(
        subCategory
      )}&language=${encodeURIComponent(language)}&variant=${variant}`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((d) => {
        if (!active || !d?.ok) return;
        setBpData(d as BlueprintResponse);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingBp(false);
      });
    return () => {
      active = false;
    };
  }, [category, subCategory, language, variant]);

  const activeTitle = studio.customNextTitle.trim() || bpData?.blueprint.title || "Loading next viral topic...";
  const activeHook = studio.customNextHook.trim() || bpData?.blueprint.hook || "Loading 3-second viral hook...";
  const scores = bpData?.blueprint.scores || {
    overall: 96,
    hookStrength: 97,
    retentionPacing: 95,
    seoCtr: 94,
    copyrightSafety: 100,
  };

  async function listenToThisHook() {
    setListeningHook(true);
    try {
      const res = await fetch("/api/voice-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voiceId: studio.voiceId,
          text: activeHook,
          rate: studio.voiceSpeed,
          pitchHz: studio.voicePitchHz,
        }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        if (hookAudioRef.current) {
          hookAudioRef.current.pause();
          hookAudioRef.current.src = url;
          await hookAudioRef.current.play();
        }
      } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(activeHook));
      }
    } catch {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(activeHook));
      }
    } finally {
      setListeningHook(false);
    }
  }

  return (
    <div className="space-y-5 rounded-3xl border border-cyan-400/30 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 p-6 shadow-2xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Eye className="h-3 w-3" /> Next Auto-Video #{bpData?.nextVideoNumber ?? 1} Blueprint
            </span>
            <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              AI Virality &amp; Quality Score: {scores.overall}/100
            </span>
            {bpData?.blueprint?.estimatedViews && (
              <span className="rounded-md border border-violet-400/30 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
                Est. Reach: {bpData.blueprint.estimatedViews}
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-lg font-bold text-white">
            Agle Video Ka Live Preview: Kis Base Par Banega, Kya Banega &amp; Kitna Achha Hai
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeStudio({ customNextTitle: "", customNextHook: "" });
              setVariant((v) => v + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingBp ? "animate-spin" : ""}`} />
            New Topic Idea
          </button>

          <button
            type="button"
            onClick={onOpenVoiceTab}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            <AudioLines className="h-3.5 w-3.5" /> Voice Studio
          </button>

          <button
            type="button"
            onClick={onOpenFaceTab}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
          >
            <UserCheck className="h-3.5 w-3.5" />
            {studio.userFaceUrl ? "My Face Active ✓" : "Add My Face"}
          </button>
        </div>
      </div>

      {/* 3-Column Live Blueprint */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Column 1: Kis Base Par Ban Raha Hai */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/45 p-4 lg:col-span-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
            1. Kis Base Par Ban Raha Hai?
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="text-[11px] text-slate-400">Channel &amp; Niche Match</div>
            <div className="mt-0.5 text-sm font-bold text-white capitalize">
              {bpData?.channelName || "Channel"} · {category} ({subCategory.replace(/_/g, " ")})
            </div>
            <div className="mt-1 text-[11px] text-cyan-300">
              Language: {language.toUpperCase()} · Slot: {cronLabel}
            </div>
          </div>

          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
            <strong>Data Reason:</strong>{" "}
            {bpData?.blueprint.whyChosen ||
              "Aapke niche aur peak audience timing ke hisaab se high-CTR topic select kiya gaya hai."}
          </div>
        </div>

        {/* Column 2: Kya Banega (Editable Title, Hook & Scene Plan + Voice Listen) */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/45 p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
              2. Kya Banega (Editable Title, Hook &amp; Scenes)
            </span>
            <button
              type="button"
              disabled={listeningHook}
              onClick={() => void listenToThisHook()}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30"
            >
              <Volume2 className="h-3 w-3" /> {listeningHook ? "Playing..." : "Listen Hook"}
            </button>
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-slate-400">Video Title (Click to Edit)</label>
            <input
              value={activeTitle}
              onChange={(e) => onChangeStudio({ customNextTitle: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs font-bold text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-slate-400">3-Second Viral Hook (Click to Edit)</label>
            <textarea
              rows={2}
              value={activeHook}
              onChange={(e) => onChangeStudio({ customNextHook: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase text-slate-400">4-Beat Visual Storyboard</div>
            {(bpData?.blueprint.beats || []).map((b, idx) => (
              <div key={idx} className="rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1.5 text-[11px]">
                <span className="font-mono font-bold text-cyan-300">{b.time}:</span>{" "}
                <span className="text-slate-200">{b.narration}</span>
              </div>
            ))}
          </div>
          <audio ref={hookAudioRef} className="hidden" />
        </div>

        {/* Column 3: Kitna Achha Hai (4 Quality Bars + Generate Now) */}
        <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-white/10 bg-black/45 p-4 lg:col-span-3">
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              3. Kitna Achha Hai? (Quality Audit)
            </div>

            {[
              { label: "Hook Retention Power", val: scores.hookStrength },
              { label: "Pacing & Watch-Time", val: scores.retentionPacing },
              { label: "Title & SEO CTR", val: scores.seoCtr },
              { label: "SHA-256 & Copyright Safe", val: scores.copyrightSafety },
            ].map((m) => (
              <div key={m.label}>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">{m.label}</span>
                  <span className="font-bold text-emerald-300">{m.val}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                    style={{ width: `${m.val}%` }}
                  />
                </div>
              </div>
            ))}

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-[11px] text-slate-300">
              <div>
                <strong>Format:</strong> {studio.aspectRatio} · {studio.visualMode}
              </div>
              <div>
                <strong>Face Mode:</strong> {studio.userFaceUrl ? "Your Photo Overlay ✓" : "AI Visual Scenes"}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={runningNow}
            onClick={onGenerateWithBlueprint}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 px-3 py-2.5 text-xs font-bold text-slate-950 shadow-lg hover:brightness-110 disabled:opacity-50"
          >
            {runningNow ? "Rendering Video..." : "Approve & Generate This Video"}
          </button>
        </div>
      </div>

      {/* Bottom Quick Studio Controls */}
      <div className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-300">Aspect Ratio</label>
          <select
            value={studio.aspectRatio}
            onChange={(e) => onChangeStudio({ aspectRatio: e.target.value as StudioCustomization["aspectRatio"] })}
            className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            <option value="9:16">9:16 Vertical (Shorts/Reels)</option>
            <option value="16:9">16:9 Landscape (YouTube)</option>
            <option value="1:1">1:1 Square Feed</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-300">Visual / Face Mode</label>
          <select
            value={studio.visualMode}
            onChange={(e) => onChangeStudio({ visualMode: e.target.value as StudioCustomization["visualMode"] })}
            className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            <option value="faceless-cinematic">Faceless Cinematic AI</option>
            <option value="user-face-overlay">My Face / Photo Overlay</option>
            <option value="kinetic-typography">Kinetic Text &amp; Motion</option>
            <option value="documentary-broll">Documentary B-Roll</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-300">Hook Formula</label>
          <select
            value={studio.hookFormula}
            onChange={(e) => onChangeStudio({ hookFormula: e.target.value as StudioCustomization["hookFormula"] })}
            className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            <option value="curiosity-gap">Curiosity Gap (3-Sec Shock)</option>
            <option value="contrarian-truth">Contrarian Truth (Myth Buster)</option>
            <option value="3-signs-list">3 Signs / Rules Countdown</option>
            <option value="story-cliffhanger">Mini Story Cliffhanger</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-300">Caption Style</label>
          <select
            value={studio.captionStyle}
            onChange={(e) => onChangeStudio({ captionStyle: e.target.value as StudioCustomization["captionStyle"] })}
            className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
          >
            <option value="karaoke-yellow">Karaoke Yellow Highlight</option>
            <option value="bold-white">Bold Cinema White</option>
            <option value="neon-cyber">Neon Cyan Pop</option>
            <option value="minimal-sub">Clean Minimal Subtitles</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={onSaveStudio}
            className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-3 py-2 text-xs font-bold text-white shadow-md hover:brightness-110"
          >
            Apply Studio Options
          </button>
        </div>
      </div>
    </div>
  );
}

export function VoiceStudioPanel({
  studio,
  onChangeStudio,
  onSaveStudio,
}: {
  studio: StudioCustomization;
  onChangeStudio: (patch: Partial<StudioCustomization>) => void;
  onSaveStudio: () => void;
}) {
  const [sampleText, setSampleText] = useState(
    "नमस्ते क्रिएटर्स! आज हम जानेंगे तीन ऐसे साइकोलॉजी सीक्रेट्स जो पहले चार सेकंड में लोगों का भरोसा जीत लेते हैं।"
  );
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState("");
  const [vsConnected, setVsConnected] = useState(false);
  const [clonedVoices, setClonedVoices] = useState<{ id: string; name: string; language: string }[]>([]);

  useEffect(() => {
    fetch("/api/voice-preview", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.voiceStudioConnected) {
          setVsConnected(true);
          if (Array.isArray(d.clonedVoices)) setClonedVoices(d.clonedVoices);
        }
      })
      .catch(() => {});
  }, []);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  async function playVoiceSample() {
    setPlaying(true);
    setStatus("");
    try {
      const res = await fetch("/api/voice-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voiceId: studio.voiceId,
          text: sampleText,
          rate: studio.voiceSpeed,
          pitchHz: studio.voicePitchHz,
        }),
      });
      if (!res.ok) throw new Error("Server audio fallback");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = url;
        await audioRef.current.play();
        setStatus("Voice sample playing! Pasand aaye to Apply Voice to Autopilot dabayein.");
      }
    } catch {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(sampleText);
        utter.rate = 1 + studio.voiceSpeed * 0.08;
        window.speechSynthesis.speak(utter);
        setStatus("Playing via Browser Neural Speech Engine.");
      } else {
        setStatus("Audio playback unavailable.");
      }
    } finally {
      setPlaying(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/85 p-6 lg:col-span-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15">
            <AudioLines className="h-5 w-5 text-sky-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">AI Neural Voice Studio (Live Audio Preview)</h2>
            <p className="text-xs text-slate-400">
              Voice chunein, speed adjust karein, aur turant play karke sun lein.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-2.5 text-xs">
          <span className="font-semibold text-emerald-200">
            {vsConnected
              ? "VoiceStudio.sh Local Engine (Port 8080) Connected + Microsoft Neural TTS Ready"
              : "Microsoft Neural TTS Engine (hi-IN-Madhur / Swara) Active"}
          </span>
          {vsConnected && (
            <a
              href="http://127.0.0.1:8080"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-200 hover:bg-emerald-500/30"
            >
              Open VoiceStudio.sh ↗
            </a>
          )}
        </div>

        {clonedVoices.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
              Your VoiceStudio.sh Cloned &amp; Saved Voices
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {clonedVoices.map((cv) => {
                const active = studio.voiceId === cv.id;
                return (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => onChangeStudio({ voiceId: cv.id })}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? "border-violet-400 bg-violet-500/20 text-white"
                        : "border-white/10 bg-black/35 text-slate-300 hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{cv.name}</span>
                      <span className="rounded bg-violet-500/25 px-1.5 py-0.5 text-[10px] text-violet-200">
                        VoiceStudio.sh
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">{cv.language}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          {VOICE_CATALOG.map((v) => {
            const active = studio.voiceId === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onChangeStudio({ voiceId: v.id, voicePitchHz: v.pitch })}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? "border-cyan-400 bg-cyan-500/15 text-white"
                    : "border-white/10 bg-black/35 text-slate-300 hover:bg-white/5"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{v.name}</span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-cyan-200">{v.badge}</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">Language: {v.lang}</div>
              </button>
            );
          })}
        </div>

        <div className="space-y-2 pt-2">
          <label className="text-xs font-semibold text-slate-300">Live Voice Test Script</label>
          <textarea
            rows={3}
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            className="w-full rounded-2xl border border-white/15 bg-slate-950 p-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={playing}
              onClick={() => void playVoiceSample()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-500 disabled:opacity-50"
            >
              {playing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
              Generate &amp; Play Voice
            </button>

            <button
              type="button"
              onClick={onSaveStudio}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <CheckCircle2 className="h-4 w-4" /> Apply Voice to Autopilot
            </button>
          </div>
          <audio ref={audioRef} controls className="mt-2 h-9 w-full" />
          {status && <p className="text-xs text-emerald-300">{status}</p>}
        </div>
      </div>

      <div className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/85 p-6 lg:col-span-5">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-violet-400" />
          <h3 className="text-base font-bold text-white">Voice Pacing &amp; Energy</h3>
        </div>
        <div>
          <div className="flex justify-between text-xs text-slate-300">
            <span>Narration Speed</span>
            <span className="font-mono text-cyan-300">{studio.voiceSpeed > 0 ? `+${studio.voiceSpeed}` : studio.voiceSpeed}</span>
          </div>
          <input
            type="range"
            min={-3}
            max={4}
            step={1}
            value={studio.voiceSpeed}
            onChange={(e) => onChangeStudio({ voiceSpeed: Number(e.target.value) })}
            className="mt-2 w-full accent-cyan-500"
          />
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4 text-xs leading-relaxed text-slate-300">
          <strong>Pro Tip:</strong> Shorts &amp; Reels ke liye <strong>+1 ya +2 speed</strong> aur{" "}
          <strong>Aarav / Ananya Neural</strong> voice sabse zyada retention deti hai.
        </div>
      </div>
    </div>
  );
}

export function FaceAvatarStudioPanel({
  studio,
  onChangeStudio,
  onSaveStudio,
}: {
  studio: StudioCustomization;
  onChangeStudio: (patch: Partial<StudioCustomization>) => void;
  onSaveStudio: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");

  async function onUploadFace(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadMsg("");
    try {
      const fd = new FormData();
      fd.append("face", file);
      const res = await fetch("/api/autopilot/face-upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      onChangeStudio({
        userFaceUrl: data.url,
        visualMode: "user-face-overlay",
      });
      setUploadMsg("Face photo server par save ho gayi! Ab aapke videos me aapka face overlay dikhega.");
    } catch (err) {
      setUploadMsg(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 rounded-3xl border border-white/10 bg-slate-900/85 p-6 lg:col-span-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15">
            <UserCheck className="h-5 w-5 text-violet-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Apne Face Ke Saath Video Banwayein (Creator Face Studio)</h2>
            <p className="text-xs text-slate-400">
              Apni clear photo upload karein—AI har video me aapka presenter face overlay lagayega.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-black/40 p-4">
          {studio.userFaceUrl ? (
            <img
              src={studio.userFaceUrl}
              alt="Creator Face"
              className="h-20 w-20 rounded-full border-2 border-cyan-400 object-cover shadow-lg"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full border border-dashed border-white/25 bg-white/5 text-slate-400">
              <Camera className="h-7 w-7" />
            </div>
          )}

          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-500">
              {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              {uploading ? "Uploading..." : studio.userFaceUrl ? "Change Face Photo" : "Upload Your Photo / Selfie"}
              <input type="file" accept="image/*" onChange={(e) => void onUploadFace(e)} className="hidden" />
            </label>
            <p className="text-[11px] text-slate-400">JPG, PNG ya WebP (Max 6 MB, front-facing photo best hai)</p>
            {uploadMsg && <p className="text-xs text-emerald-300">{uploadMsg}</p>}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Face Frame Layout</label>
            <select
              value={studio.userFaceLayout}
              onChange={(e) =>
                onChangeStudio({ userFaceLayout: e.target.value as StudioCustomization["userFaceLayout"] })
              }
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2.5 text-xs text-white"
            >
              <option value="bottom-right-circle">Corner Presenter Bubble (Bottom-Right)</option>
              <option value="top-split-screen">50/50 Split-Screen (Top Face + Bottom B-Roll)</option>
              <option value="full-presenter-card">Full Talking Presenter Card</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Presenter Name Badge</label>
            <input
              value={studio.userFaceLabel}
              onChange={(e) => onChangeStudio({ userFaceLabel: e.target.value })}
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              placeholder="e.g. Rudra Pratap Singh"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <span className="flex items-center gap-1.5 text-xs text-emerald-300">
            <ShieldCheck className="h-4 w-4" /> Face photo securely saved in your workspace
          </span>
          <button
            type="button"
            onClick={onSaveStudio}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg"
          >
            <Wand2 className="h-4 w-4" /> Save Face Mode to Autopilot
          </button>
        </div>
      </div>

      {/* Live 9:16 Preview Frame */}
      <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-slate-900/85 p-6 lg:col-span-5">
        <div className="mb-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
          Live 9:16 Video Frame Preview
        </div>
        <div className="relative h-80 w-48 overflow-hidden rounded-3xl border-2 border-cyan-400/40 bg-gradient-to-b from-slate-800 via-slate-900 to-black shadow-2xl">
          {studio.userFaceLayout === "top-split-screen" && (
            <div className="flex h-1/2 w-full items-center justify-center border-b border-white/15 bg-violet-950/40">
              {studio.userFaceUrl ? (
                <img src={studio.userFaceUrl} alt="Preview" className="h-full w-full object-cover" />
              ) : (
                <span className="text-[11px] text-slate-400">Your Face Top Half</span>
              )}
            </div>
          )}

          {studio.userFaceLayout === "full-presenter-card" && studio.userFaceUrl && (
            <img src={studio.userFaceUrl} alt="Preview" className="absolute inset-0 h-full w-full object-cover opacity-85" />
          )}

          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 rounded-lg bg-black/75 px-2 py-1.5 text-center text-[11px] font-extrabold text-yellow-300">
            “3 SIGN JO LOG PEHLE 4 SEC ME NOTICE KARTE HAIN”
          </div>

          {studio.userFaceLayout === "bottom-right-circle" && (
            <div className="absolute bottom-3 right-3 h-16 w-16 overflow-hidden rounded-full border-2 border-cyan-400 bg-slate-800 shadow-lg">
              {studio.userFaceUrl ? (
                <img src={studio.userFaceUrl} alt="Bubble" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-center text-[9px] text-slate-300">
                  Your Face
                </div>
              )}
            </div>
          )}

          <div className="absolute bottom-3 left-3 rounded bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
            @{studio.userFaceLabel || "Creator"}
          </div>
        </div>
      </div>
    </div>
  );
}