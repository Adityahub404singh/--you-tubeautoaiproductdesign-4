"use client";
import { useState } from "react";
import Image from "next/image";
import { Loader2, Zap } from "lucide-react";

export default function VideoGenerateUpload() {
  const [step, setStep] = useState("idle");
  const [stepDetail, setStepDetail] = useState("");
  const [result, setResult] = useState(null);
  const [form, setForm] = useState({ title: "", caption: "", tags: "viral,trending", category: "psychology", videoType: "shorts" });

  const CATS = [
    { id: "psychology", label: "🔤 Psychology" }, { id: "motivation", label: "🔤 Motivation" }, { id: "stoicism", label: "🔤 Stoicism" },
    { id: "quotes", label: "🔤 Quotes" }, { id: "businesslessons", label: "🔤 Business" }, { id: "storytelling", label: "🔤 Story" },
    { id: "startupstories", label: "🎬 Startups" }, { id: "luxury", label: "🎬 Luxury" }, { id: "history", label: "🎬 History" },
    { id: "pov", label: "🤖 AI POV" }, { id: "horror", label: "🤖 AI Horror" }, { id: "ainews", label: "🤖 AI News" }
  ];

  const handleGenerate = async () => {
    if (!form.title) return alert("Please enter a topic/title!");
    setStep("generating"); setResult(null);

    try {
      setStepDetail("Activating AI Brain for Viral Script...");
      const aiRes = await fetch("/api/videos/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: form.title, mode: form.videoType, category: form.category, language: "Hindi" })
      });
      const aiData = await aiRes.json();
      if (!aiRes.ok) throw new Error(aiData.error || "AI failed to write script");

      setStepDetail("Synthesizing Neural Voice...");
      const voiceRes = await fetch("/api/voiceover", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: aiData.script, title: aiData.title, category: form.category, isShorts: form.videoType === "shorts" })
      });
      const voiceData = await voiceRes.json();
      if (!voiceRes.ok || !voiceData.audioUrl) throw new Error(voiceData.error || "Voiceover generation failed.");

      const thumbnailRes = await fetch("/api/thumbnail", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: aiData.title, boldText: aiData.thumbnail?.boldText, category: form.category, videoType: form.videoType }),
      });
      const thumbnailData = await thumbnailRes.json();
      if (!thumbnailRes.ok || !thumbnailData.thumbnailUrl) throw new Error(thumbnailData.error || "Thumbnail generation failed.");

      setStepDetail("Zenith Engine Rendering Video...");
      const g = await fetch("/api/video/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioUrl: voiceData.audioUrl || "",
          thumbnailUrl: thumbnailData.thumbnailUrl,
          title: aiData.title,
          script: aiData.script,
          pexelsQuery: aiData.pexelsQuery,
          videoType: form.videoType,
          category: form.category
        }),
      });
      const gd = await g.json();
      if (!gd.success) throw new Error(gd.message || gd.error || `Render failed${gd.errorCategory ? ` (${gd.errorCategory})` : ""}`);
      setResult({ video: gd, thumbnailUrl: thumbnailData.thumbnailUrl, script: aiData.script });
      setStep("done"); setStepDetail("Video ready for your review. Nothing was uploaded.");

    } catch(err) {
      setResult({ error: err.message });
      setStep("error");
    }
  };

  const isLoading = step === "generating";

  return (
    <div className="p-6 bg-black/40 backdrop-blur-md rounded-2xl border border-white/10 mt-8 shadow-[0_0_30px_rgba(168,85,247,0.1)]">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-purple-500/20 rounded-lg"><Zap className="h-5 w-5 text-purple-400" /></div>
        <h2 className="text-xl font-bold text-white tracking-wide">Quick Deploy Engine</h2>
      </div>

      <div className="space-y-4 mb-6">
        <input className="w-full p-4 bg-white/5 border border-white/10 text-white rounded-xl text-sm focus:ring-2 focus:ring-purple-500 outline-none transition-all" placeholder="Enter viral topic (e.g. 3 Sigma rules)" value={form.title} onChange={e => setForm({...form, title: e.target.value})} />

        <div className="grid grid-cols-2 gap-4">
          <select className="p-4 bg-white/5 border border-white/10 text-white rounded-xl text-sm outline-none focus:ring-2 focus:ring-purple-500 [&>option]:bg-zinc-900" value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
            {CATS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <select className="p-4 bg-white/5 border border-white/10 text-white rounded-xl text-sm outline-none focus:ring-2 focus:ring-purple-500 [&>option]:bg-zinc-900" value={form.videoType} onChange={e => setForm({...form, videoType: e.target.value})}>
            <option value="shorts">Vertical (Shorts/Reels)</option>
            <option value="long">Landscape (Long Form)</option>
          </select>
        </div>
      </div>

      {isLoading && (
        <div className="mb-6 p-5 bg-purple-900/20 rounded-xl border border-purple-500/30 flex items-center gap-4">
          <Loader2 className="h-6 w-6 text-purple-400 animate-spin" />
          <div>
            <p className="text-sm font-bold text-purple-300">{step === "generating" ? "Synthesizing Video..." : "Deploying to Networks..."}</p>
            <p className="text-xs text-purple-400/70 mt-1">{stepDetail}</p>
          </div>
        </div>
      )}

      <button onClick={handleGenerate} disabled={isLoading} className="w-full bg-gradient-to-r from-purple-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 disabled:opacity-50 text-white py-4 rounded-xl font-extrabold text-sm uppercase tracking-widest transition-all hover:scale-[1.02] shadow-lg">
        {step === "idle" ? "Generate for Review" : isLoading ? "Processing..." : step === "done" ? "Generate Another" : "Retry Engine"}
      </button>

      {step === "done" && result && (
        <div className="mt-6 space-y-3 rounded-xl border border-white/10 bg-white/5 p-4">
          <p className="text-sm text-emerald-300">Ready for review. No platform upload was started.</p>
          <a className="text-sm text-cyan-300 underline" href={result.video.videoUrl} target="_blank" rel="noreferrer">Preview generated video</a>
          <Image className="max-h-64 w-auto rounded-lg" src={result.thumbnailUrl} alt="Generated video thumbnail" width={form.videoType === "shorts" ? 540 : 640} height={form.videoType === "shorts" ? 960 : 360} unoptimized />
        </div>
      )}
      {step === "error" && result?.error && <div className="mt-6 p-4 bg-red-950/40 border border-red-900/50 rounded-xl text-red-400 text-sm">{result.error}</div>}
    </div>
  );
}
