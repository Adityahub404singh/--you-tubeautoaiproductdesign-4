"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  Film,
  FolderOpen,
  Layers,
  Loader2,
  Palette,
  PlusCircle,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  Tv,
  Video,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Catalog,
  ProjectRecord,
  Scene,
  SeoMetadataPreview,
  Voice,
} from "@/components/studio/studio-types";
import {
  autoBuildScenesFromScript,
  calibrateScriptMetrics,
  clearStudioDraftFromLocal,
  loadStudioDraftFromLocal,
  saveStudioDraftToLocal,
} from "@/components/studio/studio-engine-utils";
import {
  enrichSceneVisualPrompt,
  pickNextCategoryTopic,
  resolveCategoryBlueprint,
} from "@/lib/studio-category-presets";
import { ProjectsDrawer } from "@/components/studio/ProjectsDrawer";
import { StudioEditorWorkspace } from "@/components/studio/StudioEditorWorkspace";
import { RenderStatusCard, type RenderJobView } from "@/components/studio/RenderStatusCard";
import {
  ScheduleQueuePanel,
  type ScheduledQueueItem,
} from "@/components/studio/ScheduleQueuePanel";
import { StudioGuide } from "@/components/studio/StudioGuide";
import { describeRenderStatus } from "@/lib/studio-schedule-utils";

const HEARTBEAT_MS = 60_000;
const POLL_MS = 2_500;
const POLL_MAX_MS = 20 * 60 * 1000;
const MIN_SCHEDULE_LEAD_MS = 2 * 60 * 1000;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function classifyStatusTone(msg: string): "success" | "error" | "busy" | "info" {
  const lower = msg.toLowerCase();
  if (
    lower.includes("fail") ||
    lower.includes("error") ||
    lower.includes("could not") ||
    lower.includes("stopped") ||
    lower.includes("unavailable") ||
    lower.includes("already passed")
  ) {
    return "error";
  }
  if (
    lower.includes("ready") ||
    lower.includes("saved") ||
    lower.includes("scheduled!") ||
    lower.includes("completed")
  ) {
    return "success";
  }
  if (
    lower.includes("writing") ||
    lower.includes("building") ||
    lower.includes("auto-preparing") ||
    lower.includes("generating")
  ) {
    return "busy";
  }
  return "info";
}

export default function StudioWizardPage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  const [selectedCategoryTab, setSelectedCategoryTab] = useState<string>("all");
  const [nicheSearch, setNicheSearch] = useState("");
  const [showAllNiches, setShowAllNiches] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [topic, setTopic] = useState("");

  const [language, setLanguage] = useState("en");
  const [voiceId, setVoiceId] = useState("");
  const [voiceStyle, setVoiceStyle] = useState("natural");
  const [duration, setDuration] = useState(45);
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [captionStyle, setCaptionStyle] = useState("minimal");
  const [musicCategory, setMusicCategory] = useState("ambient");
  const [platform, setPlatform] = useState("youtube-shorts");

  const [script, setScript] = useState("");
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [voicePreview, setVoicePreview] = useState("");
  const [history, setHistory] = useState<ProjectRecord[]>([]);
  const [scheduledItems, setScheduledItems] = useState<ScheduledQueueItem[]>([]);
  const [projectsDrawerOpen, setProjectsDrawerOpen] = useState(false);
  const [metadataPreview, setMetadataPreview] = useState<SeoMetadataPreview | null>(null);
  const [activeRenderJob, setActiveRenderJob] = useState<RenderJobView | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string>("");

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRenderJobRef = useRef<RenderJobView | null>(null);
  const initialAutoGenRef = useRef(false);
  const nicheSectionRef = useRef<HTMLDivElement | null>(null);
  const editorSectionRef = useRef<HTMLDivElement | null>(null);
  const scheduleSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activeRenderJobRef.current = activeRenderJob;
  }, [activeRenderJob]);

  const refreshLists = useCallback(async () => {
    try {
      const [projectsRes, scheduleRes] = await Promise.all([
        fetch("/api/studio/projects"),
        fetch("/api/studio/schedule"),
      ]);
      if (projectsRes.ok) {
        const pData = await projectsRes.json();
        setHistory(pData.projects || []);
      }
      if (scheduleRes.ok) {
        const sData = await scheduleRes.json();
        setScheduledItems(sData.scheduled || []);
      }
    } catch {
      // Ignore refresh errors
    }
  }, []);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const startPollingRenderJob = useCallback(
    (jobId: string) => {
      stopPolling();
      const startedAt = Date.now();
      pollTimerRef.current = setInterval(async () => {
        if (Date.now() - startedAt > POLL_MAX_MS) {
          stopPolling();
          setStatus(
            "This is taking longer than usual. You can leave this page. Check My Projects or Approvals in a few minutes."
          );
          return;
        }
        try {
          const res = await fetch(`/api/studio/renders/${encodeURIComponent(jobId)}`);
          if (!res.ok) return;
          const data = await res.json();
          const job = data.job as RenderJobView | undefined;
          if (!job) return;
          setActiveRenderJob(job);
          if (describeRenderStatus(job.status).terminal) {
            stopPolling();
            void refreshLists();
            setStatus(
              job.status === "completed"
                ? "1080p HD Video is ready! Watch it below, then click Open Approvals to publish."
                : job.errorMessage || "The build stopped. Click Retry to try again."
            );
          }
        } catch {
          // Ignore transient network errors
        }
      }, POLL_MS);
    },
    [refreshLists, stopPolling]
  );

  const generateForTopicAndCategory = useCallback(
    async (params: {
      targetTopic: string;
      targetCategoryId: string;
      targetSubcategoryId: string;
      targetSubcategoryName?: string;
      visualStyleGuide?: string;
      announceLabel?: string;
    }) => {
      const cleanTopic = params.targetTopic.trim();
      if (!cleanTopic) return;
      const bp = resolveCategoryBlueprint(params.targetCategoryId, params.targetSubcategoryName);

      setBusy(true);
      setStatus(
        params.announceLabel ||
          `AI is writing a viral hook, full script, and ${params.targetSubcategoryName || "category"} visuals...`
      );
      try {
        const response = await fetch("/api/videos/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            topic: cleanTopic,
            category: params.targetCategoryId,
            subcategory: params.targetSubcategoryId,
            language,
            targetDurationSeconds: duration,
            mode: duration <= 90 ? "shorts" : "long",
            hookInstruction: bp.hookFormula,
            visualStyle: bp.visualDirection,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          if (data.script) setScript(data.script);
          setStatus(data.error || "Script generation failed. Please try again.");
          return;
        }
        const nextScript = data.script || "";
        setScript(nextScript);

        const rawScenes: Scene[] =
          Array.isArray(data.scenes) && data.scenes.length > 0
            ? data.scenes
            : autoBuildScenesFromScript(nextScript, cleanTopic, params.visualStyleGuide);

        const enrichedScenes: Scene[] = rawScenes.map((scene, idx) => ({
          ...scene,
          visualDirection: enrichSceneVisualPrompt({
            narration: scene.narration || scene.text || cleanTopic,
            existingPrompt: scene.visualDirection || scene.visualPrompt,
            categoryId: params.targetCategoryId,
            subcategoryName: params.targetSubcategoryName,
            visualStyleGuide: params.visualStyleGuide,
            sceneIndex: idx,
          }),
        }));

        setScenes(enrichedScenes);
        setStatus(
          `Ready! Hook, script & ${enrichedScenes.length} category-styled visuals are pre-filled. Edit anything you want and click "Create Video Now".`
        );
      } catch {
        setStatus("Could not generate right now. Click 'Generate Plan' to retry.");
      } finally {
        setBusy(false);
      }
    },
    [duration, language]
  );

  // Initial load + draft restore + auto-seed first video
  useEffect(() => {
    const saved = loadStudioDraftFromLocal();
    const hasSavedDraft = Boolean(saved && (saved.topic || saved.script));
    if (hasSavedDraft && saved) {
      if (saved.categoryId) setCategoryId(saved.categoryId);
      if (saved.subcategoryId) setSubcategoryId(saved.subcategoryId);
      setTopic(saved.topic || "");
      setLanguage(saved.language || "en");
      if (saved.voiceId) setVoiceId(saved.voiceId);
      setVoiceStyle(saved.voiceStyle || "natural");
      setDuration(saved.duration || 45);
      setAspectRatio(saved.aspectRatio || "9:16");
      setCaptionStyle(saved.captionStyle || "minimal");
      setMusicCategory(saved.musicCategory || "ambient");
      setPlatform(saved.platform || "youtube-shorts");
      setScript(saved.script || "");
      setScenes(saved.scenes || []);
      if (saved.savedAt) setLastSavedAt(saved.savedAt);
    }

    Promise.all([
      fetch("/api/studio/catalog").then((r) => r.json()),
      fetch("/api/voiceover").then((r) => (r.ok ? r.json() : { voices: [] })),
      fetch("/api/studio/projects").then((r) => (r.ok ? r.json() : { projects: [] })),
      fetch("/api/studio/schedule").then((r) => (r.ok ? r.json() : { scheduled: [] })),
    ])
      .then(([catalogData, voiceData, projectsData, scheduleData]) => {
        const loaded = catalogData.catalog as Catalog;
        setCatalog(loaded);
        const defaultCatId = loaded.categories[0]?.id || "";
        const defaultSubId = loaded.categories[0]?.subcategoryIds[0] || "";
        const effCatId = (hasSavedDraft && saved?.categoryId) || defaultCatId;
        const effSubId = (hasSavedDraft && saved?.subcategoryId) || defaultSubId;
        setCategoryId(effCatId);
        setSubcategoryId(effSubId);

        const loadedVoices: Voice[] = voiceData.voices || [];
        setVoices(loadedVoices);
        if (loadedVoices[0]?.id) setVoiceId((prev) => prev || loadedVoices[0].id);
        setHistory(projectsData.projects || []);
        setScheduledItems(scheduleData.scheduled || []);

        if (!hasSavedDraft && !initialAutoGenRef.current && effSubId) {
          initialAutoGenRef.current = true;
          const subObj = loaded.subcategories.find((s) => s.id === effSubId);
          const autoTopic = pickNextCategoryTopic(effCatId, subObj?.name);
          setTopic(autoTopic);
          void generateForTopicAndCategory({
            targetTopic: autoTopic,
            targetCategoryId: effCatId,
            targetSubcategoryId: effSubId,
            targetSubcategoryName: subObj?.name,
            visualStyleGuide: subObj?.visualStyleGuide,
            announceLabel: `Auto-preparing a ready-to-edit "${subObj?.name || "Studio"}" video with viral hook & visuals...`,
          });
        }
      })
      .catch(() => setStatus("Studio is temporarily unavailable. Please refresh in a minute."));

    return () => stopPolling();
  }, [generateForTopicAndCategory, stopPolling]);

  // Scheduler heartbeat
  useEffect(() => {
    let inFlight = false;

    async function tick() {
      if (inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        const res = await fetch("/api/studio/cron", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ forceImmediate: false }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if ((data.triggeredCount || 0) > 0 || (data.reconciledCount || 0) > 0) {
          await refreshLists();
        }
        if ((data.triggeredCount || 0) > 0) {
          setStatus(
            `Auto-scheduler started ${data.triggeredCount} video build${data.triggeredCount === 1 ? "" : "s"}. Check the Scheduled Videos list.`
          );
          const first = data.triggered?.[0];
          if (first?.jobId && !activeRenderJobRef.current) {
            setActiveRenderJob({
              id: first.jobId,
              projectId: first.projectId,
              status: "queued",
              stage: "scheduled-build",
              progress: 0,
            });
            startPollingRenderJob(first.jobId);
          }
        }
      } catch {
        // Ignore
      } finally {
        inFlight = false;
      }
    }

    const first = setTimeout(() => void tick(), 5_000);
    const timer = setInterval(() => void tick(), HEARTBEAT_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refreshLists, startPollingRenderJob]);

  // Auto-save draft locally
  useEffect(() => {
    if (!topic && !script) return;
    const savedAt = new Date().toLocaleTimeString();
    setLastSavedAt(savedAt);
    saveStudioDraftToLocal({
      savedAt,
      step: 0,
      categoryId,
      subcategoryId,
      topic,
      language,
      voiceId,
      voiceStyle,
      duration,
      aspectRatio,
      captionStyle,
      musicCategory,
      platform,
      script,
      scenes,
    });
  }, [
    categoryId,
    subcategoryId,
    topic,
    language,
    voiceId,
    voiceStyle,
    duration,
    aspectRatio,
    captionStyle,
    musicCategory,
    platform,
    script,
    scenes,
  ]);

  const selectedSubcategory = catalog?.subcategories.find((s) => s.id === subcategoryId);
  const totalNiches = catalog?.subcategories.length ?? 0;
  const voiceOptions = useMemo(() => voices.filter((v) => v.language === language), [voices, language]);

  const calibration = useMemo(
    () =>
      calibrateScriptMetrics({
        script,
        topic,
        targetDurationSec: duration,
        voiceStyle,
        musicCategory,
      }),
    [script, topic, duration, voiceStyle, musicCategory]
  );

  const visibleNiches = useMemo(() => {
    const all = catalog?.subcategories || [];
    const byCategory =
      selectedCategoryTab === "all"
        ? all
        : all.filter((sub) => {
            const cat = catalog?.categories.find((c) => c.id === selectedCategoryTab);
            return cat?.subcategoryIds.includes(sub.id);
          });

    const q = nicheSearch.trim().toLowerCase();
    const searched = q
      ? byCategory.filter((s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))
      : byCategory;

    return showAllNiches || q ? searched : searched.slice(0, 8);
  }, [catalog, selectedCategoryTab, nicheSearch, showAllNiches]);

  const renderStatus = activeRenderJob ? describeRenderStatus(activeRenderJob.status) : null;
  const rendering = Boolean(renderStatus?.spinning);
  const rendered = activeRenderJob?.status === "completed";
  const wordCount = countWords(script);
  const statusTone = classifyStatusTone(status);

  const activeBlueprint = useMemo(
    () => resolveCategoryBlueprint(categoryId, selectedSubcategory?.name),
    [categoryId, selectedSubcategory?.name]
  );

  const workflowSteps = useMemo(
    () => [
      {
        id: "niche",
        label: "1. Pick Niche",
        done: Boolean(subcategoryId),
        detail: selectedSubcategory?.name || "Choose style",
        onClick: () => nicheSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      },
      {
        id: "script",
        label: "2. Script & Scenes",
        done: wordCount >= 8 && scenes.length > 0,
        detail: wordCount >= 8 ? `${wordCount} words · ${scenes.length} scenes` : "Auto-generate hook",
        onClick: () => editorSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      },
      {
        id: "render",
        label: "3. Build 1080p",
        done: rendered,
        detail: rendering
          ? `Rendering ${activeRenderJob?.progress ?? 0}%`
          : rendered
            ? "HD Video Ready"
            : "Ready to build",
        onClick: () => editorSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      },
      {
        id: "publish",
        label: "4. Schedule / Post",
        done: scheduledItems.length > 0,
        detail: scheduledItems.length > 0 ? `${scheduledItems.length} in queue` : "Queue or publish",
        onClick: () =>
          scheduleSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      },
    ],
    [
      subcategoryId,
      selectedSubcategory?.name,
      wordCount,
      scenes.length,
      rendered,
      rendering,
      activeRenderJob?.progress,
      scheduledItems.length,
    ]
  );

  function handleSelectCategory(sub: {
    id: string;
    name: string;
    defaultVoiceStyle?: string;
    captionPreset?: string;
    visualStyleGuide?: string;
  }) {
    const parent = catalog?.categories.find((c) => c.subcategoryIds.includes(sub.id));
    const nextCatId = parent?.id || categoryId;
    if (parent) setCategoryId(parent.id);
    setSubcategoryId(sub.id);
    if (sub.defaultVoiceStyle) setVoiceStyle(sub.defaultVoiceStyle);
    if (sub.captionPreset) setCaptionStyle(sub.captionPreset);

    setActiveProjectId(null);
    setActiveRenderJob(null);
    setMetadataPreview(null);

    const nextTopic = pickNextCategoryTopic(nextCatId, sub.name, topic);
    setTopic(nextTopic);
    void generateForTopicAndCategory({
      targetTopic: nextTopic,
      targetCategoryId: nextCatId,
      targetSubcategoryId: sub.id,
      targetSubcategoryName: sub.name,
      visualStyleGuide: sub.visualStyleGuide,
      announceLabel: `Selected "${sub.name}" — auto-generating viral hook, script & visuals...`,
    });
  }

  function handleGenerateNextForCategory() {
    setActiveProjectId(null);
    setActiveRenderJob(null);
    setMetadataPreview(null);
    const nextTopic = pickNextCategoryTopic(categoryId, selectedSubcategory?.name, topic);
    setTopic(nextTopic);
    void generateForTopicAndCategory({
      targetTopic: nextTopic,
      targetCategoryId: categoryId,
      targetSubcategoryId: subcategoryId,
      targetSubcategoryName: selectedSubcategory?.name,
      visualStyleGuide: selectedSubcategory?.visualStyleGuide,
      announceLabel: `Creating next "${selectedSubcategory?.name || "Studio"}" video idea with hook & visuals...`,
    });
  }

  async function generateScript() {
    const effTopic = topic.trim() || pickNextCategoryTopic(categoryId, selectedSubcategory?.name);
    if (!topic.trim()) setTopic(effTopic);
    await generateForTopicAndCategory({
      targetTopic: effTopic,
      targetCategoryId: categoryId,
      targetSubcategoryId: subcategoryId,
      targetSubcategoryName: selectedSubcategory?.name,
      visualStyleGuide: selectedSubcategory?.visualStyleGuide,
    });
  }

  async function previewVoice() {
    setBusy(true);
    try {
      const sample = (script || topic).split(/\s+/).slice(0, 20).join(" ");
      const response = await fetch("/api/voiceover", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: sample,
          language,
          voiceId: voiceId || voiceOptions[0]?.id,
          voiceStyle,
          translateHindi: false,
          isShorts: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Voice preview unavailable.");
      setVoicePreview(data.audioUrl);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Voice preview unavailable.");
    } finally {
      setBusy(false);
    }
  }

  function ensureScenes(): Scene[] {
    if (scenes.length > 0) {
      return scenes.map((scene, idx) => ({
        ...scene,
        visualDirection: enrichSceneVisualPrompt({
          narration: scene.narration || scene.text || topic,
          existingPrompt: scene.visualDirection || scene.visualPrompt,
          categoryId,
          subcategoryName: selectedSubcategory?.name,
          visualStyleGuide: selectedSubcategory?.visualStyleGuide,
          sceneIndex: idx,
        }),
      }));
    }
    if (!script.trim()) return [];
    const built = autoBuildScenesFromScript(script, topic, selectedSubcategory?.visualStyleGuide).map(
      (scene, idx) => ({
        ...scene,
        visualDirection: enrichSceneVisualPrompt({
          narration: scene.narration || scene.text || topic,
          existingPrompt: scene.visualDirection || scene.visualPrompt,
          categoryId,
          subcategoryName: selectedSubcategory?.name,
          visualStyleGuide: selectedSubcategory?.visualStyleGuide,
          sceneIndex: idx,
        }),
      })
    );
    setScenes(built);
    return built;
  }

  const saveProject = useCallback(
    async (overrideScenes?: Scene[]): Promise<string | null> => {
      if (!topic.trim()) return null;
      setBusy(true);
      try {
        const response = await fetch("/api/studio/projects", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: activeProjectId || undefined,
            topic,
            categoryId,
            subcategoryId,
            language,
            targetDurationSec: duration,
            formatPresetId:
              catalog?.formatPresets.find((p) => p.aspectRatio === aspectRatio)?.id || "vertical-1080",
            settings: {
              voiceId: voiceId || voiceOptions[0]?.id || "",
              voiceStyle,
              captionStyle,
              musicCategory,
              platform,
              aspectRatio,
              quality: "1080p",
              videoBitrate: "5000k",
              scenes: overrideScenes ?? scenes,
              script,
            },
            status: "draft",
          }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not save project.");
        clearStudioDraftFromLocal();
        setActiveProjectId(data.project.id);
        setHistory((prev) => [data.project, ...prev.filter((p) => p.id !== data.project.id)]);
        setStatus("Saved! You can reopen and edit it anytime from My Projects.");
        return data.project.id as string;
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Save failed.");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [
      activeProjectId,
      topic,
      categoryId,
      subcategoryId,
      language,
      duration,
      catalog?.formatPresets,
      aspectRatio,
      voiceId,
      voiceOptions,
      voiceStyle,
      captionStyle,
      musicCategory,
      platform,
      scenes,
      script,
    ]
  );

  // Power-user keyboard shortcuts (Ctrl+S save draft, Esc close drawer)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!busy && topic.trim()) void saveProject();
      }
      if (e.key === "Escape" && projectsDrawerOpen) {
        setProjectsDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, topic, saveProject, projectsDrawerOpen]);

  async function handleRenderNow() {
    if (!topic.trim() || countWords(script) < 8) {
      await generateScript();
      return;
    }
    const normalizedScenes = ensureScenes();
    const savedId = await saveProject(normalizedScenes);
    if (!savedId) return;

    setBusy(true);
    try {
      const res = await fetch("/api/studio/renders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId: savedId,
          payload: {
            topic,
            script,
            scenes: normalizedScenes,
            category: categoryId,
            subcategory: subcategoryId,
            language,
            voiceId: voiceId || voiceOptions[0]?.id || "",
            voiceStyle,
            aspectRatio,
            captionStyle,
            musicCategory,
            platform,
            targetDurationSec: duration,
            quality: "1080p",
            videoBitrate: "5000k",
            audioBitrate: "192k",
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start the video build.");
      setActiveRenderJob(data.job);
      setStatus("Building your 1080p HD video now. Progress is shown below.");
      startPollingRenderJob(data.job.id);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not start the video build.");
    } finally {
      setBusy(false);
    }
  }

  async function handleScheduleVideo(params: {
    scheduledFor: string;
    platform: string;
    autoRender: boolean;
    autoPublish: boolean;
  }) {
    const when = new Date(params.scheduledFor);
    if (Number.isNaN(when.getTime())) {
      setStatus("Please choose a valid date and time.");
      return;
    }
    if (when.getTime() < Date.now() + MIN_SCHEDULE_LEAD_MS) {
      setStatus("That time has already passed. Please pick a time at least 2 minutes from now.");
      return;
    }
    if (!topic.trim() || countWords(script) < 8) {
      setStatus('Before scheduling, click "Generate Plan" so your video has a script.');
      return;
    }

    const normalizedScenes = ensureScenes();
    const savedId = await saveProject(normalizedScenes);
    if (!savedId) return;

    const duplicate = scheduledItems.some(
      (item) =>
        item.projectId === savedId &&
        item.platform === params.platform &&
        item.scheduledAt &&
        Math.abs(new Date(item.scheduledAt).getTime() - when.getTime()) < 60_000
    );
    if (duplicate) {
      setStatus("This video is already scheduled for that time and channel.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/studio/schedule", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projectId: savedId, ...params }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not set the schedule.");

      await refreshLists();
      setStatus(
        `Scheduled! We will build "${topic}" in 1080p HD about 25 minutes before ${when.toLocaleString("en-IN")}.`
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Scheduling failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBuildScheduledNow(publishRecordIds: string[]) {
    if (publishRecordIds.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/studio/cron", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ publishRecordIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start the build.");
      await refreshLists();

      if ((data.triggeredCount || 0) > 0 && data.triggered?.[0]?.jobId) {
        const first = data.triggered[0];
        setActiveRenderJob({
          id: first.jobId,
          projectId: first.projectId,
          status: "queued",
          stage: "scheduled-build",
          progress: 0,
        });
        startPollingRenderJob(first.jobId);
        setStatus(`Started building "${first.topic}" in 1080p HD.`);
      } else if ((data.reconciledCount || 0) > 0) {
        setStatus("That video was already built. Open Approvals to publish it.");
      } else {
        setStatus(data.skipped?.[0]?.detail || "Nothing to build right now.");
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not start the build.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelSchedules(publishRecordIds: string[]) {
    if (publishRecordIds.length === 0) return;
    setBusy(true);
    try {
      await Promise.all(
        publishRecordIds.map((id) =>
          fetch(`/api/studio/schedule?publishRecordId=${encodeURIComponent(id)}`, {
            method: "DELETE",
          })
        )
      );
      await refreshLists();
      setStatus(
        publishRecordIds.length === 1
          ? "Schedule cancelled. Your project is still saved."
          : `${publishRecordIds.length} schedules cancelled. Your projects are still saved.`
      );
    } catch {
      setStatus("Could not cancel. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadProject(projectId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/studio/projects?projectId=${encodeURIComponent(projectId)}`);
      const data = await res.json();
      if (!res.ok || !data.project) throw new Error("Project not found.");
      const proj = data.project;
      let settings: Record<string, unknown> = {};
      try {
        settings = proj.settingsJson ? JSON.parse(proj.settingsJson) : {};
      } catch {
        settings = {};
      }

      setActiveProjectId(proj.id);
      if (proj.categoryId) setCategoryId(proj.categoryId);
      if (proj.subcategoryId) setSubcategoryId(proj.subcategoryId);
      setTopic(proj.topic || "");
      if (proj.language) setLanguage(proj.language);
      if (proj.targetDurationSec) setDuration(proj.targetDurationSec);
      if (typeof settings.voiceId === "string") setVoiceId(settings.voiceId);
      if (typeof settings.voiceStyle === "string") setVoiceStyle(settings.voiceStyle);
      if (typeof settings.captionStyle === "string") setCaptionStyle(settings.captionStyle);
      if (typeof settings.musicCategory === "string") setMusicCategory(settings.musicCategory);
      if (typeof settings.platform === "string") setPlatform(settings.platform);
      if (typeof settings.aspectRatio === "string") setAspectRatio(settings.aspectRatio);
      setScript(typeof settings.script === "string" ? settings.script : "");
      setScenes(Array.isArray(settings.scenes) ? (settings.scenes as Scene[]) : []);
      setStatus(`Opened "${proj.topic}". Edit anything you like, then click Create Video Now.`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setStatus("Could not open this project.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRetryRender() {
    const job = activeRenderJob;
    if (!job) return;

    const scheduledForJob = scheduledItems.filter((item) => item.projectId === job.projectId);
    if (scheduledForJob.length > 0) {
      await handleBuildScheduledNow(scheduledForJob.map((item) => item.id));
      return;
    }
    if (job.projectId === activeProjectId || !activeProjectId) {
      await handleRenderNow();
      return;
    }
    await handleLoadProject(job.projectId);
    setStatus('Project opened. Click "Create Video Now" to try again.');
  }

  async function handleDeleteProject(projectId: string) {
    try {
      const res = await fetch(`/api/studio/projects?projectId=${encodeURIComponent(projectId)}`, {
        method: "DELETE",
      });
      if (!res.ok) return;
      setHistory((prev) => prev.filter((p) => p.id !== projectId));
      if (activeProjectId === projectId) setActiveProjectId(null);
      setStatus("Project deleted.");
    } catch {
      setStatus("Could not delete the project.");
    }
  }

  async function handleBulkDeleteFailed() {
    const failedIds = history.filter((p) => p.status === "failed").map((p) => p.id);
    if (failedIds.length === 0) return;
    const ok = window.confirm(
      `Delete ${failedIds.length} failed project(s)? This cannot be undone.`
    );
    if (!ok) return;
    await Promise.all(
      failedIds.map((id) =>
        fetch(`/api/studio/projects?projectId=${encodeURIComponent(id)}`, { method: "DELETE" })
      )
    );
    setHistory((prev) => prev.filter((p) => p.status !== "failed"));
    setStatus(`Removed ${failedIds.length} failed project(s).`);
  }

  async function previewMetadata() {
    setBusy(true);
    try {
      const res = await fetch("/api/studio/seo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          topic,
          script,
          category: selectedSubcategory?.name,
          subcategoryId,
          platform,
          durationSec: duration,
        }),
      });
      const data = await res.json();
      if (res.ok) setMetadataPreview(data);
    } finally {
      setBusy(false);
    }
  }

  function handleNewVideo() {
    stopPolling();
    clearStudioDraftFromLocal();
    handleGenerateNextForCategory();
  }

  return (
    <main className="relative mx-auto max-w-7xl space-y-6 overflow-x-clip p-4 md:p-8">
      {/* Subtle Ambient Background Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden opacity-40"
      >
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-primary/20 blur-3xl animate-pulse" />
        <div
          className="absolute -right-24 top-1/3 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl animate-pulse"
          style={{ animationDelay: "1.2s" }}
        />
      </div>

      {/* HERO COMMAND HEADER */}
      <header className="group relative overflow-hidden rounded-3xl border border-border/80 bg-card/90 p-5 shadow-lg backdrop-blur-md transition-all duration-300 md:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent"
        />

        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                1080p HD Engine Live
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Zap className="h-3 w-3" />
                Auto-Hook &amp; Visuals
              </span>

              {lastSavedAt && (
                <span className="inline-flex items-center gap-1 rounded-full border bg-muted/50 px-2.5 py-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  Draft saved {lastSavedAt}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-primary-foreground shadow-md transition-transform duration-300 group-hover:scale-105">
                <Film className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">
                  My Video Studio
                </h1>
                <p className="text-xs text-muted-foreground md:text-sm">
                  Generate hooks, AI scripts, synced scenes, voiceovers &amp; 1080p videos in one workspace.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl transition-all hover:-translate-y-0.5 hover:border-primary/50"
              onClick={() => setProjectsDrawerOpen(true)}
            >
              <FolderOpen className="mr-1.5 h-4 w-4 text-primary" />
              My Projects ({history.length})
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl transition-all hover:-translate-y-0.5 hover:border-primary/50"
              onClick={() => router.push("/dashboard/studio/planner")}
            >
              <Calendar className="mr-1.5 h-4 w-4 text-primary" />
              Calendar
            </Button>
            <Button
              type="button"
              disabled={busy}
              className="rounded-xl shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg"
              onClick={handleNewVideo}
            >
              {busy ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <PlusCircle className="mr-1.5 h-4 w-4" />
              )}
              New Auto-Video
            </Button>
          </div>
        </div>

        {/* LIVE TELEMETRY STRIP */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border bg-background/60 p-3 transition-all hover:border-primary/30">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Video className="h-3.5 w-3.5 text-primary" />
              Saved Projects
            </div>
            <div className="mt-1 text-lg font-bold tabular-nums">{history.length}</div>
          </div>
          <div className="rounded-2xl border bg-background/60 p-3 transition-all hover:border-primary/30">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-emerald-500" />
              Scheduled Queue
            </div>
            <div className="mt-1 text-lg font-bold tabular-nums">{scheduledItems.length}</div>
          </div>
          <div className="rounded-2xl border bg-background/60 p-3 transition-all hover:border-primary/30">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Cpu className="h-3.5 w-3.5 text-amber-500" />
              Script &amp; Scenes
            </div>
            <div className="mt-1 text-lg font-bold tabular-nums">
              {wordCount}w <span className="text-xs font-medium text-muted-foreground">/ {scenes.length}s</span>
            </div>
          </div>
          <div className="rounded-2xl border bg-background/60 p-3 transition-all hover:border-primary/30">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Tv className="h-3.5 w-3.5 text-sky-500" />
              Format Target
            </div>
            <div className="mt-1 text-lg font-bold tabular-nums">
              {aspectRatio} <span className="text-xs font-medium text-muted-foreground">· {duration}s</span>
            </div>
          </div>
        </div>

        {/* INTERACTIVE WORKFLOW STEPPER */}
        <div className="mt-4 grid gap-2 sm:grid-cols-4">
          {workflowSteps.map((step, idx) => (
            <button
              key={step.id}
              type="button"
              onClick={step.onClick}
              className={`group/step flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                step.done
                  ? "border-emerald-500/35 bg-emerald-500/10"
                  : "border-border/70 bg-background/50 hover:border-primary/40"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  {step.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold">
                      {idx + 1}
                    </span>
                  )}
                  <span className="truncate">{step.label}</span>
                </div>
                <p className="mt-0.5 truncate pl-5 text-[11px] text-muted-foreground">
                  {step.detail}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/step:translate-x-0.5" />
            </button>
          ))}
        </div>

        <div className="mt-4">
          <StudioGuide
            hasTopic={topic.trim().length >= 4}
            hasScript={wordCount >= 8}
            hasScenes={scenes.length > 0}
            rendering={rendering}
            rendered={rendered}
            scheduledCount={scheduledItems.length}
            selectedNicheName={selectedSubcategory?.name}
            busy={busy}
            onGenerateNextForCategory={handleGenerateNextForCategory}
          />
        </div>
      </header>

      {/* ANIMATED STATUS BANNER */}
      {status && (
        <div
          role="status"
          className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm transition-all duration-300 ${
            statusTone === "error"
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : statusTone === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : statusTone === "busy"
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-primary/30 bg-primary/10 text-foreground"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {statusTone === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : statusTone === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : statusTone === "busy" ? (
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <Activity className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{status}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatus("")}
            className="shrink-0 rounded-lg p-1 text-muted-foreground transition hover:bg-background/50 hover:text-foreground"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* LIVE RENDER PROGRESS */}
      {activeRenderJob && (
        <div className="transition-all duration-300">
          <RenderStatusCard
            job={activeRenderJob}
            onRetry={() => void handleRetryRender()}
            onOpenApprovals={() => router.push("/admin/approvals")}
            onDismiss={() => {
              stopPolling();
              setActiveRenderJob(null);
            }}
          />
        </div>
      )}

      {/* SCHEDULE QUEUE */}
      <div ref={scheduleSectionRef}>
        <ScheduleQueuePanel
          items={scheduledItems}
          busy={busy}
          onBuildNow={(ids) => void handleBuildScheduledNow(ids)}
          onCancel={(ids) => void handleCancelSchedules(ids)}
          onEdit={(projectId) => void handleLoadProject(projectId)}
        />
      </div>

      {/* STEP 1: NICHE PICKER */}
      <div ref={nicheSectionRef}>
        <Card className="overflow-hidden rounded-3xl border-border/80 shadow-md">
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                  <Rocket className="h-3.5 w-3.5" />
                  Step 1 · Click Any Category (AI Auto-Writes Hook, Script &amp; Visuals)
                </span>
                <CardTitle className="flex flex-wrap items-center gap-2 text-xl font-extrabold">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <span>Pick a Niche</span>
                  {selectedSubcategory && (
                    <span className="rounded-full border border-primary/25 bg-primary/10 px-3 py-0.5 text-xs font-semibold capitalize text-primary">
                      {selectedSubcategory.name}
                    </span>
                  )}
                </CardTitle>
              </div>

              <div className="flex w-full items-center gap-2 sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    value={nicheSearch}
                    onChange={(e) => setNicheSearch(e.target.value)}
                    placeholder={`Search ${totalNiches || ""} styles...`}
                    className="w-full rounded-xl border bg-background py-2 pl-8 pr-8 text-xs outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                  {nicheSearch && (
                    <button
                      type="button"
                      onClick={() => setNicheSearch("")}
                      className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground"
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={handleGenerateNextForCategory}
                  className="shrink-0 rounded-xl"
                  title="Generate next topic for current category"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                </Button>
              </div>
            </div>

            {/* CATEGORY TABS */}
            <div className="flex flex-wrap gap-1.5 pt-3">
              <button
                type="button"
                onClick={() => setSelectedCategoryTab("all")}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  selectedCategoryTab === "all"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "border bg-background hover:border-primary/40 hover:bg-muted/50"
                }`}
              >
                All ({totalNiches})
              </button>
              {(catalog?.categories || []).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryTab(cat.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    selectedCategoryTab === cat.id
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "border bg-background hover:border-primary/40 hover:bg-muted/50"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {!catalog && (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-2xl border bg-muted/40"
                  />
                ))}
              </div>
            )}

            {catalog && visibleNiches.length === 0 && (
              <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                No style matches &ldquo;{nicheSearch}&rdquo;. Try clearing your search filter.
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {visibleNiches.map((sub) => {
                const active = sub.id === subcategoryId;
                const parent = catalog?.categories.find((c) => c.subcategoryIds.includes(sub.id));
                return (
                  <button
                    key={sub.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSelectCategory(sub)}
                    className={`group/card relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60 ${
                      active
                        ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                        : "bg-background hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {parent?.name}
                      </span>
                      {active && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                      )}
                    </div>
                    <div className="mt-1.5 text-sm font-bold capitalize tracking-tight group-hover/card:text-primary">
                      {sub.name}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ACTIVE BLUEPRINT STRIP */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-muted/30 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Wand2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <strong className="text-foreground">Look:</strong> {activeBlueprint.colorGrade}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <strong className="text-foreground">Camera:</strong>{" "}
                  {activeBlueprint.cameraMovement}
                </span>
              </div>
              {!nicheSearch && totalNiches > 8 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-xl"
                  onClick={() => setShowAllNiches((v) => !v)}
                >
                  <Layers className="mr-1.5 h-3.5 w-3.5" />
                  {showAllNiches ? "Show fewer" : `Show all ${totalNiches} styles`}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* STEP 2 & 3: MAIN EDITOR WORKSPACE */}
      <div ref={editorSectionRef}>
        <StudioEditorWorkspace
          catalog={catalog}
          topic={topic}
          setTopic={setTopic}
          script={script}
          setScript={setScript}
          scenes={scenes}
          setScenes={setScenes}
          language={language}
          setLanguage={setLanguage}
          voices={voices}
          voiceOptions={voiceOptions}
          voiceId={voiceId}
          setVoiceId={setVoiceId}
          voiceStyle={voiceStyle}
          setVoiceStyle={setVoiceStyle}
          onPreviewVoice={previewVoice}
          voicePreview={voicePreview}
          duration={duration}
          setDuration={setDuration}
          aspectRatio={aspectRatio}
          setAspectRatio={setAspectRatio}
          captionStyle={captionStyle}
          setCaptionStyle={setCaptionStyle}
          musicCategory={musicCategory}
          setMusicCategory={setMusicCategory}
          platform={platform}
          setPlatform={setPlatform}
          visualStyleGuide={selectedSubcategory?.visualStyleGuide}
          calibration={calibration}
          metadataPreview={metadataPreview}
          busy={busy}
          onGenerateScript={generateScript}
          onPreviewMetadata={previewMetadata}
          onSaveDraft={() => void saveProject()}
          onRenderNow={() => void handleRenderNow()}
          onScheduleVideo={(params) => void handleScheduleVideo(params)}
          onStatus={setStatus}
        />
      </div>

      <ProjectsDrawer
        open={projectsDrawerOpen}
        onClose={() => setProjectsDrawerOpen(false)}
        projects={history}
        activeProjectId={activeProjectId}
        onLoadProject={(id) => void handleLoadProject(id)}
        onDeleteProject={(id) => void handleDeleteProject(id)}
        onBulkDeleteFailed={() => void handleBulkDeleteFailed()}
      />
    </main>
  );
}