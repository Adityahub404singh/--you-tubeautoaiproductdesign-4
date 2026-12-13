"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, FolderOpen, Layers, PlusCircle, Search, Sparkles, Wand2 } from "lucide-react";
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
import { ScheduleQueuePanel, type ScheduledQueueItem } from "@/components/studio/ScheduleQueuePanel";
import { StudioGuide } from "@/components/studio/StudioGuide";
import { describeRenderStatus } from "@/lib/studio-schedule-utils";

const HEARTBEAT_MS = 60_000;
const POLL_MS = 2_500;
const POLL_MAX_MS = 20 * 60 * 1000;
const MIN_SCHEDULE_LEAD_MS = 2 * 60 * 1000;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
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
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRenderJobRef = useRef<RenderJobView | null>(null);
  const initialAutoGenRef = useRef(false);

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

  // Core generator: builds viral hook + script + category-enriched scene visuals in one step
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
          `Ready! Hook, script & ${enrichedScenes.length} category-styled visuals are pre-filled. Just edit anything you want and click "Create Video Now".`
        );
      } catch {
        setStatus("Could not generate right now. Click 'Generate Plan' to retry.");
      } finally {
        setBusy(false);
      }
    },
    [duration, language]
  );

  // Load saved draft + catalog + lists once; if empty, auto-generate first category video so user never starts blank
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

        // Auto-populate a ready-to-edit video on first visit if user has no draft yet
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
    saveStudioDraftToLocal({
      savedAt: new Date().toLocaleTimeString(),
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

  // Clicking a category card automatically picks a topic for that category and generates hook + script + visuals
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
    const effTopic =
      topic.trim() || pickNextCategoryTopic(categoryId, selectedSubcategory?.name);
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
          fetch(`/api/studio/schedule?publishRecordId=${encodeURIComponent(id)}`, { method: "DELETE" })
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
    const ok = window.confirm(`Delete ${failedIds.length} failed project(s)? This cannot be undone.`);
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

  const activeBlueprint = useMemo(
    () => resolveCategoryBlueprint(categoryId, selectedSubcategory?.name),
    [categoryId, selectedSubcategory?.name]
  );

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <header className="space-y-4 rounded-2xl border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                1080p HD Engine Ready
              </span>
              <span className="text-xs text-muted-foreground">Auto-Hook &amp; Visuals Active</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">My Video Studio</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="button" variant="outline" onClick={() => setProjectsDrawerOpen(true)}>
              <FolderOpen className="mr-1.5 h-4 w-4 text-primary" />
              My Projects ({history.length})
            </Button>
            <Button type="button" variant="outline" onClick={() => router.push("/dashboard/studio/planner")}>
              <Calendar className="mr-1.5 h-4 w-4 text-primary" />
              Schedule Calendar
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={handleNewVideo}>
              <PlusCircle className="mr-1.5 h-4 w-4" />
              New Auto-Video
            </Button>
          </div>
        </div>

        <StudioGuide
          hasTopic={topic.trim().length >= 4}
          hasScript={countWords(script) >= 8}
          hasScenes={scenes.length > 0}
          rendering={rendering}
          rendered={rendered}
          scheduledCount={scheduledItems.length}
          selectedNicheName={selectedSubcategory?.name}
          busy={busy}
          onGenerateNextForCategory={handleGenerateNextForCategory}
        />
      </header>

      {status && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm font-medium"
        >
          <span>{status}</span>
          <button
            type="button"
            onClick={() => setStatus("")}
            className="shrink-0 text-xs text-muted-foreground hover:text-foreground"
            aria-label="Dismiss message"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeRenderJob && (
        <RenderStatusCard
          job={activeRenderJob}
          onRetry={() => void handleRetryRender()}
          onOpenApprovals={() => router.push("/admin/approvals")}
          onDismiss={() => {
            stopPolling();
            setActiveRenderJob(null);
          }}
        />
      )}

      <ScheduleQueuePanel
        items={scheduledItems}
        busy={busy}
        onBuildNow={(ids) => void handleBuildScheduledNow(ids)}
        onCancel={(ids) => void handleCancelSchedules(ids)}
        onEdit={(projectId) => void handleLoadProject(projectId)}
      />

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Step 1 · Click Any Category (AI Auto-Writes Hook, Script &amp; Visuals)
              </span>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>
                  Pick a Niche{" "}
                  {selectedSubcategory && (
                    <span className="ml-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary capitalize">
                      {selectedSubcategory.name}
                    </span>
                  )}
                </span>
              </CardTitle>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={nicheSearch}
                onChange={(e) => setNicheSearch(e.target.value)}
                placeholder={`Search ${totalNiches || ""} styles...`}
                className="w-full rounded-xl border bg-background py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryTab("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                selectedCategoryTab === "all"
                  ? "bg-primary text-primary-foreground"
                  : "border bg-background hover:border-primary/40"
              }`}
            >
              All ({totalNiches})
            </button>
            {(catalog?.categories || []).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryTab(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  selectedCategoryTab === cat.id
                    ? "bg-primary text-primary-foreground"
                    : "border bg-background hover:border-primary/40"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {!catalog && <p className="text-sm text-muted-foreground">Loading styles...</p>}
          {catalog && visibleNiches.length === 0 && (
            <p className="text-sm text-muted-foreground">No style matches your search.</p>
          )}
          <div className="grid gap-2.5 sm:grid-cols-4">
            {visibleNiches.map((sub) => {
              const active = sub.id === subcategoryId;
              const parent = catalog?.categories.find((c) => c.subcategoryIds.includes(sub.id));
              return (
                <button
                  key={sub.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleSelectCategory(sub)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active ? "border-primary bg-primary/10 ring-1 ring-primary" : "bg-background hover:border-primary/40"
                  }`}
                >
                  <div className="text-[10px] uppercase text-muted-foreground">{parent?.name}</div>
                  <div className="mt-1 text-sm font-bold capitalize">{sub.name}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/25 px-3 py-2 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Wand2 className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>
                <strong className="text-foreground">Active Category Look:</strong>{" "}
                {activeBlueprint.colorGrade} · {activeBlueprint.cameraMovement}
              </span>
            </div>
            {!nicheSearch && totalNiches > 8 && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setShowAllNiches((v) => !v)}>
                <Layers className="mr-1.5 h-3.5 w-3.5" />
                {showAllNiches ? "Show fewer" : `Show all ${totalNiches} styles`}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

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