"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Sparkles,
  Plus,
  Trash2,
  ArrowUpRight,
  Download,
  CheckCircle2,
  Clock,
  Layers,
  Filter,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Catalog,
  PLATFORM_TARGETS,
  ProjectRecord,
} from "@/components/studio/studio-types";
import { saveStudioDraftToLocal } from "@/components/studio/studio-engine-utils";

const PLANNER_STORAGE_KEY = "studio_zenith_content_planner_v2";

type PlannerSlotStatus = "planned" | "scripted" | "rendered" | "scheduled";

interface ContentPlanSlot {
  id: string;
  scheduledDate: string;
  timeSlot: string;
  categoryId: string;
  subcategoryId: string;
  topic: string;
  hookAngle: string;
  platform: string;
  aspectRatio: string;
  durationSec: number;
  language: string;
  status: PlannerSlotStatus;
}

const ANGLE_TEMPLATES: Record<string, string[]> = {
  psychology: [
    "The 3-Second Silence Rule That Shifts Power in Any Room",
    "Why High-Status People Never Defend Themselves Immediately",
    "The Benjamin Franklin Effect: Make Anyone Like You Instantly",
    "How Your Brain Tricks You Into Procrastinating Important Work",
    "The Spotlight Effect: Why Nobody Remembers Your Embarrassing Moments",
    "3 Subtle Body Language Signals That Expose Hidden Insecurity",
    "The Zeigarnik Loop: Why Unfinished Tasks Drain 40% of Your Focus",
  ],
  motivation: [
    "The 90-Minute Deep Work Block That Replaces 6 Hours of Busywork",
    "Why Motivation Fails After Day 4 (And What Replaces It)",
    "The Compounding 1% Rule Nobody Actually Follows",
    "How to Reset Your Dopamine Baseline in 48 Hours",
    "Stop Consuming Strategy — Execute Your Ugly Version One Today",
    "The 2-Minute Friction Rule to Kill Phone Addiction",
    "Why Top Performers Audit Their Calendar Every Sunday Night",
  ],
  default: [
    "3 Hidden Patterns Beginners Miss in Their First 90 Days",
    "The Counter-Intuitive Rule That Doubles Your Output",
    "Stop Making This Common Mistake — Do This Instead",
    "A 45-Second Breakdown of How Top Creators Structure Hooks",
    "The Checklist Every Serious Builder Reviews Before Publishing",
    "Why Simple Systems Always Beat Complex Tools Long-Term",
    "One Mental Model That Changes How You Solve Hard Problems",
  ],
};

function formatDateOffset(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

export default function StudioContentPlannerPage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [savedProjects, setSavedProjects] = useState<ProjectRecord[]>([]);
  const [slots, setSlots] = useState<ContentPlanSlot[]>([]);
  const [statusMessage, setStatusMessage] = useState("");

  // Batch generator controls
  const [batchCategoryId, setBatchCategoryId] = useState("");
  const [batchSubcategoryId, setBatchSubcategoryId] = useState("");
  const [batchPlatform, setBatchPlatform] = useState("youtube-shorts");
  const [batchLanguage, setBatchLanguage] = useState("en");
  const [batchDays, setBatchDays] = useState(7);

  // Manual slot form
  const [newTopic, setNewTopic] = useState("");
  const [newDate, setNewDate] = useState(() => formatDateOffset(1));
  const [newTime, setNewTime] = useState("19:00");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PLANNER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSlots(parsed);
      }
    } catch {
      // Ignore storage error
    }

    Promise.all([
      fetch("/api/studio/catalog").then((r) => r.json()),
      fetch("/api/studio/projects").then((r) => (r.ok ? r.json() : { projects: [] })),
    ])
      .then(([catData, projData]) => {
        const loaded = catData.catalog as Catalog;
        setCatalog(loaded);
        const firstCat = loaded.categories[0]?.id || "psychology";
        setBatchCategoryId(firstCat);
        setBatchSubcategoryId(loaded.categories[0]?.subcategoryIds[0] || "");
        setSavedProjects(projData.projects || []);
      })
      .catch(() => setStatusMessage("Catalog metadata temporarily unavailable."));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(slots));
    } catch {
      // Ignore storage quota
    }
  }, [slots]);

  const activeCategory = catalog?.categories.find((c) => c.id === batchCategoryId);

  const filteredSlots = useMemo(() => {
    const sorted = [...slots].sort((a, b) =>
      `${a.scheduledDate} ${a.timeSlot}`.localeCompare(`${b.scheduledDate} ${b.timeSlot}`)
    );
    if (statusFilter === "all") return sorted;
    return sorted.filter((s) => s.status === statusFilter);
  }, [slots, statusFilter]);

  const metrics = useMemo(() => {
    return {
      total: slots.length,
      planned: slots.filter((s) => s.status === "planned").length,
      scripted: slots.filter((s) => s.status === "scripted").length,
      rendered: slots.filter((s) => s.status === "rendered" || s.status === "scheduled").length,
    };
  }, [slots]);

  function handleGenerateBatchPlan() {
    const pool =
      ANGLE_TEMPLATES[batchCategoryId.toLowerCase()] || ANGLE_TEMPLATES.default;
    const platformSpec =
      PLATFORM_TARGETS.find((p) => p.id === batchPlatform) || PLATFORM_TARGETS[0];
    const existingTopics = new Set(slots.map((s) => s.topic.toLowerCase()));

    const generated: ContentPlanSlot[] = [];
    for (let i = 0; i < batchDays; i++) {
      const candidateTopic = pool[i % pool.length];
      const uniqueTopic = existingTopics.has(candidateTopic.toLowerCase())
        ? `${candidateTopic} (Part ${i + 1})`
        : candidateTopic;

      generated.push({
        id: `plan_${Date.now()}_${i}`,
        scheduledDate: formatDateOffset(i + 1),
        timeSlot: i % 2 === 0 ? "18:30" : "20:00",
        categoryId: batchCategoryId || "psychology",
        subcategoryId: batchSubcategoryId || "mindset",
        topic: uniqueTopic,
        hookAngle: "Pattern-interrupt curiosity hook + 45s loop",
        platform: platformSpec.id,
        aspectRatio: platformSpec.recommendedAspect,
        durationSec: platformSpec.id === "youtube-long" ? 180 : 45,
        language: batchLanguage,
        status: "planned",
      });
    }

    setSlots((prev) => [...prev, ...generated]);
    setStatusMessage(`Generated ${generated.length}-day non-repetitive content batch.`);
  }

  function handleAddManualSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!newTopic.trim()) return;
    const platformSpec =
      PLATFORM_TARGETS.find((p) => p.id === batchPlatform) || PLATFORM_TARGETS[0];

    const slot: ContentPlanSlot = {
      id: `plan_${Date.now()}`,
      scheduledDate: newDate,
      timeSlot: newTime,
      categoryId: batchCategoryId || "psychology",
      subcategoryId: batchSubcategoryId || "mindset",
      topic: newTopic.trim(),
      hookAngle: "Custom creator premise",
      platform: platformSpec.id,
      aspectRatio: platformSpec.recommendedAspect,
      durationSec: platformSpec.id === "youtube-long" ? 180 : 45,
      language: batchLanguage,
      status: "planned",
    };

    setSlots((prev) => [slot, ...prev]);
    setNewTopic("");
    setStatusMessage("Added custom slot to Studio Content Planner.");
  }

  function handleOpenInStudio(slot: ContentPlanSlot) {
    saveStudioDraftToLocal({
      savedAt: new Date().toLocaleTimeString(),
      step: 1,
      categoryId: slot.categoryId,
      subcategoryId: slot.subcategoryId,
      topic: slot.topic,
      language: slot.language,
      voiceId: "",
      voiceStyle: "natural",
      duration: slot.durationSec,
      aspectRatio: slot.aspectRatio,
      captionStyle: "minimal",
      musicCategory: "ambient",
      platform: slot.platform,
      script: "",
      scenes: [],
    });
    router.push("/dashboard/studio");
  }

  function handleCycleStatus(id: string) {
    const order: PlannerSlotStatus[] = ["planned", "scripted", "rendered", "scheduled"];
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.id !== id) return slot;
        const nextIdx = (order.indexOf(slot.status) + 1) % order.length;
        return { ...slot, status: order[nextIdx] };
      })
    );
  }

  function handleExportCsv() {
    const header = "Date,Time,Category,Subcategory,Platform,AspectRatio,DurationSec,Status,Topic\n";
    const rows = filteredSlots
      .map(
        (s) =>
          `"${s.scheduledDate}","${s.timeSlot}","${s.categoryId}","${s.subcategoryId}","${s.platform}","${s.aspectRatio}",${s.durationSec},"${s.status}","${s.topic.replace(/"/g, '""')}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `studio-content-plan-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage("Exported content schedule as CSV.");
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border bg-card p-6 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Calendar className="h-3.5 w-3.5" />
            <span>Studio Zenith · Multi-Platform Content Calendar</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Content Planner & Batch Scheduler</h1>
          <p className="text-sm text-muted-foreground">
            Plan 7-to-14 day publishing sprints and send any topic directly into the Studio Wizard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={handleExportCsv} disabled={slots.length === 0}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          <Button type="button" onClick={() => router.push("/dashboard/studio")}>
            Open Studio Wizard
            <ArrowUpRight className="ml-1.5 h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Telemetry Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs text-muted-foreground">Total Queued Slots</div>
            <div className="mt-1 text-2xl font-bold">{metrics.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs text-muted-foreground">Planned Ideas</div>
            <div className="mt-1 text-2xl font-bold text-amber-500">{metrics.planned}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs text-muted-foreground">Scripted / In Progress</div>
            <div className="mt-1 text-2xl font-bold text-primary">{metrics.scripted}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs text-muted-foreground">Rendered & Scheduled</div>
            <div className="mt-1 text-2xl font-bold text-emerald-500">{metrics.rendered}</div>
          </CardContent>
        </Card>
      </div>

      {/* Batch Content Sprint Generator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-4 w-4 text-primary" />
            <span>Auto-Generate Batch Publishing Sprint</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <label className="text-xs font-medium">Category</label>
              <select
                className="w-full rounded-lg border bg-background p-2 text-sm"
                value={batchCategoryId}
                onChange={(e) => {
                  const next = catalog?.categories.find((c) => c.id === e.target.value);
                  setBatchCategoryId(e.target.value);
                  setBatchSubcategoryId(next?.subcategoryIds[0] || "");
                }}
              >
                {catalog?.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Subcategory</label>
              <select
                className="w-full rounded-lg border bg-background p-2 text-sm"
                value={batchSubcategoryId}
                onChange={(e) => setBatchSubcategoryId(e.target.value)}
              >
                {activeCategory?.subcategoryIds.map((subId) => {
                  const sub = catalog?.subcategories.find((s) => s.id === subId);
                  return (
                    <option key={subId} value={subId}>
                      {sub?.name || subId}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Target Platform</label>
              <select
                className="w-full rounded-lg border bg-background p-2 text-sm"
                value={batchPlatform}
                onChange={(e) => setBatchPlatform(e.target.value)}
              >
                {PLATFORM_TARGETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.recommendedAspect})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Language</label>
              <select
                className="w-full rounded-lg border bg-background p-2 text-sm"
                value={batchLanguage}
                onChange={(e) => setBatchLanguage(e.target.value)}
              >
                <option value="en">English (EN)</option>
                <option value="hi">Hindi (HI)</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Sprint Length</label>
              <select
                className="w-full rounded-lg border bg-background p-2 text-sm"
                value={batchDays}
                onChange={(e) => setBatchDays(Number(e.target.value))}
              >
                <option value={3}>3-Day Mini Sprint</option>
                <option value={7}>7-Day Weekly Plan</option>
                <option value={14}>14-Day Bi-Weekly Plan</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={handleGenerateBatchPlan}>
              <Layers className="mr-2 h-4 w-4" />
              Generate {batchDays}-Day Schedule
            </Button>
            {slots.length > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSlots([]);
                  setStatusMessage("Cleared all planner slots.");
                }}
              >
                Clear All
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Add Single Custom Slot */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Custom Scheduled Video</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddManualSlot} className="grid gap-3 md:grid-cols-12">
            <input
              type="text"
              placeholder="Enter custom video topic or hook..."
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              className="rounded-lg border bg-background p-2.5 text-sm md:col-span-6"
            />
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="rounded-lg border bg-background p-2.5 text-sm md:col-span-2"
            />
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="rounded-lg border bg-background p-2.5 text-sm md:col-span-2"
            />
            <Button type="submit" className="md:col-span-2" disabled={!newTopic.trim()}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Slot
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Scheduled Queue List */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">Scheduled Production Queue ({filteredSlots.length})</CardTitle>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <select
              className="rounded-lg border bg-background px-2.5 py-1.5 text-xs"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="planned">Planned</option>
              <option value="scripted">Scripted</option>
              <option value="rendered">Rendered</option>
              <option value="scheduled">Scheduled</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {filteredSlots.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              No scheduled videos yet. Click <strong>Generate 7-Day Schedule</strong> above or add a custom topic.
            </div>
          ) : (
            filteredSlots.map((slot) => (
              <div
                key={slot.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-background p-4 shadow-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 font-mono font-semibold">
                      <Clock className="h-3 w-3 text-primary" />
                      {slot.scheduledDate} · {slot.timeSlot}
                    </span>
                    <span className="rounded bg-primary/10 px-2 py-0.5 font-medium text-primary">
                      {slot.categoryId} / {slot.subcategoryId}
                    </span>
                    <span className="rounded border px-2 py-0.5 font-mono text-[11px]">
                      {slot.platform} · {slot.aspectRatio} · {slot.durationSec}s
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-foreground">{slot.topic}</div>
                  <div className="text-xs text-muted-foreground">{slot.hookAngle}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCycleStatus(slot.id)}
                    title="Click to cycle workflow status"
                    className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-3 py-1 text-xs font-semibold uppercase tracking-wide hover:border-primary"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {slot.status}
                  </button>

                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleOpenInStudio(slot)}
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    Load in Studio
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSlots((prev) => prev.filter((item) => item.id !== slot.id))}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {savedProjects.length > 0 && (
        <details className="rounded-xl border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold">
            Existing Studio Database Drafts ({savedProjects.length})
          </summary>
          <div className="mt-3 space-y-2">
            {savedProjects.slice(0, 8).map((proj) => (
              <div key={proj.id} className="flex items-center justify-between rounded border px-3 py-2 text-xs">
                <span className="truncate font-medium">{proj.topic}</span>
                <span className="font-mono uppercase text-muted-foreground">{proj.status}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {statusMessage && (
        <div role="status" className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
          {statusMessage}
        </div>
      )}
    </main>
  );
}