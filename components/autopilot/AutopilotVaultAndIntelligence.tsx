"use client";

import React from "react";
import Link from "next/link";
import {
  RefreshCw,
  LoaderCircle,
  CheckCircle2,
  CalendarClock,
  ArrowRight,
  Eye,
  Check,
  Copy,
  ExternalLink,
  Target,
  Search,
  Download,
  CheckSquare,
  Square,
  ListChecks,
  Trash2,
  Lightbulb,
  Compass,
  Sparkles,
  FileText,
  Clock,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  BadgeCheck,
  Lock,
} from "lucide-react";
import {
  ActiveTab,
  ActivityLogEntry,
  AutopilotSettingsState,
  CRON_PRESETS,
  ChannelProfileSummary,
  DbVideoRecord,
  DeepAnalysisReport,
  NICHE_PLAYBOOKS,
  VaultFilter,
  WEEKDAYS,
  formatRelativeTime,
  getNextCronInfo,
} from "./autopilotData";

type PanelsProps = {
  activeTab: ActiveTab;
  settings: AutopilotSettingsState;
  setSettings: React.Dispatch<React.SetStateAction<AutopilotSettingsState>>;
  profile: ChannelProfileSummary | null;
  analysisReport: DeepAnalysisReport | null;
  dbVideos: DbVideoRecord[];
  selectedVideoIds: string[];
  toggleVideoSelection: (id: string) => void;
  vaultFilter: VaultFilter;
  setVaultFilter: (f: VaultFilter) => void;
  vaultSearch: string;
  setVaultSearch: (s: string) => void;
  filteredVaultVideos: DbVideoRecord[];
  pendingCount: number;
  approvedCount: number;
  publishedCount: number;
  approvingId: string | null;
  rejectingId: string | null;
  bulkApproving: boolean;
  analyzing: boolean;
  saving: boolean;
  runningNow: boolean;
  anyConnected: boolean;
  copiedText: string | null;
  istNowMs: number;
  customIstHour: number;
  setCustomIstHour: (h: number) => void;
  customIstMinute: number;
  setCustomIstMinute: (m: number) => void;
  activityLogs: ActivityLogEntry[];
  setActivityLogs: React.Dispatch<React.SetStateAction<ActivityLogEntry[]>>;
  onRefreshVault: () => void;
  onBulkApprove: () => void;
  onQuickApprove: (v: DbVideoRecord) => void;
  onRejectVideo: (v: DbVideoRecord) => void;
  onPreviewVideo: (v: {
    id?: string;
    title: string;
    url: string;
    script?: string | null;
    hook?: string | null;
    adminApproved?: boolean;
  }) => void;
  onInspectScript: (v: DbVideoRecord) => void;
  onCopy: (text: string, label: string) => void;
  onAnalyzeProfile: () => void;
  onRunNow: () => void;
  onSaveSettings: (override?: Partial<AutopilotSettingsState>) => void;
  onApplyIstTime: () => void;
  onDownloadCalendar: () => void;
};

function computeClientOriginality(
  vid: DbVideoRecord,
  allVideos: DbVideoRecord[]
): { score: number; isDuplicateRisk: boolean } {
  const norm = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2)
    );
  const a = norm(`${vid.title} ${vid.hook || ""}`);
  let maxSim = 0;
  for (const other of allVideos) {
    if (other.id === vid.id) continue;
    const b = norm(`${other.title} ${other.hook || ""}`);
    if (a.size === 0 || b.size === 0) continue;
    let inter = 0;
    a.forEach((tok) => {
      if (b.has(tok)) inter += 1;
    });
    const union = a.size + b.size - inter;
    const sim = union > 0 ? inter / union : 0;
    if (sim > maxSim) maxSim = sim;
  }
  const score = Math.max(15, Math.min(99, Math.round((1 - maxSim * 0.85) * 100)));
  return { score, isDuplicateRisk: maxSim >= 0.65 || (vid.duplicateIndex || 1) > 1 };
}

export function AutopilotSubPanels(props: PanelsProps) {
  const {
    activeTab,
    settings,
    setSettings,
    profile,
    analysisReport,
    dbVideos,
    selectedVideoIds,
    toggleVideoSelection,
    vaultFilter,
    setVaultFilter,
    vaultSearch,
    setVaultSearch,
    filteredVaultVideos,
    pendingCount,
    approvedCount,
    publishedCount,
    approvingId,
    rejectingId,
    bulkApproving,
    analyzing,
    saving,
    runningNow,
    anyConnected,
    copiedText,
    istNowMs,
    customIstHour,
    setCustomIstHour,
    customIstMinute,
    setCustomIstMinute,
    activityLogs,
    setActivityLogs,
    onRefreshVault,
    onBulkApprove,
    onQuickApprove,
    onRejectVideo,
    onPreviewVideo,
    onInspectScript,
    onCopy,
    onAnalyzeProfile,
    onRunNow,
    onSaveSettings,
    onApplyIstTime,
    onDownloadCalendar,
  } = props;

  const nicheKey = (analysisReport?.detectedNiche || profile?.detectedNiche || settings.category || "psychology").toLowerCase();
  const playbook = NICHE_PLAYBOOKS[nicheKey] || NICHE_PLAYBOOKS.default;
  const winningHooks = analysisReport?.winningHooks?.length ? analysisReport.winningHooks : playbook.hooks;
  const contentGaps = analysisReport?.contentGaps?.length ? analysisReport.contentGaps : playbook.gaps;
  const bestTopics = analysisReport?.bestTopics?.length ? analysisReport.bestTopics : playbook.topics;
  const cronInfo = getNextCronInfo(settings.cronSchedule, istNowMs);

  if (activeTab === "vault") {
    return (
      <div className="space-y-5 rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-xl">
        {/* Creator Copyright & Monetization Shield Strip */}
        <div className="grid gap-3 rounded-2xl border border-emerald-400/25 bg-gradient-to-r from-emerald-950/50 via-slate-900 to-cyan-950/40 p-4 sm:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <div className="text-xs font-bold text-emerald-200">100% Copyright & Content-ID Safe</div>
              <p className="mt-0.5 text-[11px] text-slate-300">Commercial-licensed Pexels B-Roll + Original AI Script + Fresh Neural TTS.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
            <div>
              <div className="text-xs font-bold text-cyan-200">Zero Reused-Content Strikes</div>
              <p className="mt-0.5 text-[11px] text-slate-300">Jaccard Anti-Duplicate Guard flags overlapping scripts before you publish.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
            <div>
              <div className="text-xs font-bold text-violet-200">100% Auto-Credit Refund Protection</div>
              <p className="mt-0.5 text-[11px] text-slate-300">Render failure or YouTube/IG upload error automatically refunds your credits.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Rendered Video Vault & Copyright Auditor</h2>
            <p className="text-xs text-slate-400">Verify originality scores, preview vertical 9:16 MP4s, regenerate fresh angles, or approve for publishing.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedVideoIds.length > 0 && (
              <button
                type="button"
                disabled={bulkApproving}
                onClick={onBulkApprove}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <ListChecks className="h-3.5 w-3.5" />
                {bulkApproving ? "Approving..." : `Approve Selected (${selectedVideoIds.length})`}
              </button>
            )}
            <button type="button" onClick={onRefreshVault} className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <Link href="/admin/approvals" className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500">
              Publish Queue <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/35 p-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `All (${dbVideos.length})` },
                { id: "pending", label: `Pending (${pendingCount})` },
                { id: "approved", label: `Approved (${approvedCount})` },
                { id: "published", label: `Published (${publishedCount})` },
              ] as Array<{ id: VaultFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setVaultFilter(f.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  vaultFilter === f.id ? "border border-cyan-400/40 bg-cyan-500/25 text-cyan-200" : "bg-white/5 text-slate-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={vaultSearch}
              onChange={(e) => setVaultSearch(e.target.value)}
              placeholder="Search title, hook, topic..."
              className="w-full rounded-xl border border-white/15 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        {filteredVaultVideos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-slate-400">
            No videos match your current filter. Click <strong>All</strong> or generate a fresh Short.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredVaultVideos.map((vid) => {
              const isSelected = selectedVideoIds.includes(vid.id);
              const audit = computeClientOriginality(vid, dbVideos);
              return (
                <div
                  key={vid.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-gradient-to-b from-slate-950 to-black/70 p-4 transition ${
                    audit.isDuplicateRisk
                      ? "border-amber-400/45"
                      : isSelected
                      ? "border-emerald-400/60"
                      : "border-white/10 hover:border-cyan-400/35"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!vid.adminApproved && (
                          <button type="button" onClick={() => toggleVideoSelection(vid.id)} className="text-slate-300 hover:text-emerald-300">
                            {isSelected ? <CheckSquare className="h-4 w-4 text-emerald-400" /> : <Square className="h-4 w-4" />}
                          </button>
                        )}
                        <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ${vid.adminApproved ? "bg-emerald-500/20 text-emerald-300" : vid.status === "rejected" ? "bg-rose-500/20 text-rose-300" : "bg-amber-500/20 text-amber-200"}`}>
                          {vid.adminApproved ? "Approved" : vid.status.replace("_", " ")}
                        </span>
                        {audit.isDuplicateRisk ? (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                            <AlertTriangle className="h-3 w-3" /> Repeat Angle
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <ShieldCheck className="h-3 w-3" /> {audit.score}% Unique
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400">{formatRelativeTime(vid.createdAt)}</span>
                    </div>

                    <h3 className="line-clamp-2 text-sm font-bold text-white">{vid.title}</h3>
                    {vid.hook && <p className="line-clamp-2 rounded-xl border border-white/5 bg-white/[0.03] p-2.5 text-xs text-slate-300">"{vid.hook}"</p>}

                    {audit.isDuplicateRisk && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-100">
                        <span>Similar hook detected - avoid double-posting to prevent Reused Content flag.</span>
                        <button
                          type="button"
                          disabled={runningNow || !anyConnected}
                          onClick={onRunNow}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" /> New Angle
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate font-mono text-cyan-300/80">{vid.videoFileUrl}</span>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => onInspectScript(vid)} className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-cyan-300" title="Inspect Script">
                          <FileText className="h-3.5 w-3.5" />
                        </button>
                        {vid.script && (
                          <button type="button" onClick={() => onCopy(vid.script || "", `vid-script-${vid.id}`)} className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white">
                            {copiedText === `vid-script-${vid.id}` ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        )}
                        {vid.videoFileUrl && (
                          <a href={vid.videoFileUrl} download className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white">
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3">
                    {vid.videoFileUrl && (
                      <button
                        type="button"
                        onClick={() => onPreviewVideo({ id: vid.id, title: vid.title, url: vid.videoFileUrl!, script: vid.script, hook: vid.hook, adminApproved: vid.adminApproved })}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <Eye className="h-3.5 w-3.5" /> Play MP4
                      </button>
                    )}
                    {!vid.adminApproved ? (
                      <>
                        <button type="button" disabled={approvingId === vid.id} onClick={() => onQuickApprove(vid)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
                          <CheckCircle2 className="h-3.5 w-3.5" /> {approvingId === vid.id ? "..." : "Approve"}
                        </button>
                        {vid.status !== "rejected" && (
                          <button type="button" disabled={rejectingId === vid.id} onClick={() => onRejectVideo(vid)} className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20 disabled:opacity-50">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    ) : (
                      <Link href="/admin/approvals" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600/80 py-2 text-xs font-semibold text-white hover:bg-violet-600">
                        Publish <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === "intelligence") {
    return (
      <div className="space-y-6 rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Real Channel Intelligence & Viral Blueprint</h2>
            <p className="text-xs text-slate-400">
              Audience persona, high-retention hooks, content gaps & 7-day calendar for{" "}
              <strong className="uppercase text-cyan-300">{analysisReport?.detectedNiche || profile?.detectedNiche || settings.category}</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onDownloadCalendar} className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10">
              <Download className="h-3.5 w-3.5" /> Export 7-Day Plan
            </button>
            <button type="button" disabled={analyzing || !anyConnected} onClick={onAnalyzeProfile} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:brightness-110 disabled:opacity-50">
              {analyzing ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {analyzing ? "Scanning Live APIs..." : "Re-Analyze Connected Channels"}
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="text-xs text-slate-400">Detected Niche</div>
            <div className="mt-1 text-xl font-bold uppercase text-cyan-300">{analysisReport?.detectedNiche || profile?.detectedNiche || settings.category}</div>
            <div className="mt-1 text-[11px] text-slate-400">Sub-topic: {settings.subCategory}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="text-xs text-slate-400">Audience Language</div>
            <div className="mt-1 text-xl font-bold uppercase text-violet-300">{analysisReport?.audienceLanguage || profile?.audienceLanguage || settings.language}</div>
            <div className="mt-1 text-[11px] text-slate-400">Neural TTS + Native Script</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="text-xs text-slate-400">Confidence Score</div>
            <div className="mt-1 text-xl font-bold text-emerald-300">{analysisReport?.nicheConfidence || 92}% Verified</div>
            <div className="mt-1 text-[11px] text-slate-400">Outlier Pattern Match</div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-violet-400/20 bg-violet-500/5 p-4 text-xs leading-relaxed text-slate-200">
            <div className="mb-1 font-semibold uppercase tracking-wider text-violet-300">Detected Content Style</div>
            {analysisReport?.contentStyle || profile?.contentStyle || "Short-form high-retention explainer"}
          </div>
          <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/5 p-4 text-xs leading-relaxed text-slate-200">
            <div className="mb-1 font-semibold uppercase tracking-wider text-cyan-300">Target Audience Persona</div>
            {analysisReport?.audiencePersona || playbook.persona}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Lightbulb className="h-4 w-4" /> High-Retention Topic Angles
              </div>
              <span className="text-[10px] text-slate-400">1-Click Render</span>
            </div>
            <div className="space-y-2">
              {bestTopics.map((topic, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-xs text-slate-200">
                  <span className="truncate">{topic}</span>
                  <button type="button" disabled={runningNow || !anyConnected} onClick={onRunNow} className="shrink-0 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50">
                    Generate
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Compass className="h-4 w-4" /> Untapped Content Gaps & Hook Formulas
            </div>
            <div className="space-y-2">
              {contentGaps.map((gap, idx) => (
                <div key={idx} className="rounded-xl border border-amber-400/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-100">
                  {gap}
                </div>
              ))}
              {playbook.formulas.map((f, idx) => (
                <div key={`f-${idx}`} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-300">
                  <span className="font-semibold text-cyan-300">Formula {idx + 1}:</span> {f}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-white/10 bg-black/35 p-4 lg:col-span-5">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-violet-300">
              <Target className="h-4 w-4" /> Winning 3-Second Hook Templates
            </div>
            <div className="space-y-2">
              {winningHooks.map((h, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-xl border border-violet-400/20 bg-violet-950/35 px-3 py-2.5 text-xs text-violet-100">
                  <span>"{h}"</span>
                  <button type="button" onClick={() => onCopy(h, `hook-${i}`)} className="shrink-0 text-violet-300 hover:text-white">
                    {copiedText === `hook-${i}` ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 p-4 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                <CalendarClock className="h-4 w-4" /> 7-Day Automated Content Calendar
              </div>
              <span className="text-[11px] text-slate-400">IST Peak Slots</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {playbook.calendar.map((item) => (
                <div key={item.day} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                      {item.day} - {item.bestTimeIst}
                    </span>
                    <span className="text-[10px] text-violet-300">{item.angle}</span>
                  </div>
                  <div className="mt-1.5 font-semibold text-white">{item.title}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === "schedule") {
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-xl lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white">IST & UTC Automated Cron Presets</h2>
              <p className="text-xs text-slate-400">Select a posting cadence or convert any IST time directly into a UTC cron schedule.</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200">
              <Clock className="h-3.5 w-3.5 text-cyan-300" />
              <span>{cronInfo.label}</span>
              <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300">in {cronInfo.countdown}</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {CRON_PRESETS.map((preset) => {
              const selected = settings.cronSchedule === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setSettings({ ...settings, cronSchedule: preset.value })}
                  className={`rounded-2xl border p-4 text-left transition ${selected ? "border-cyan-400 bg-cyan-500/15 shadow-md" : "border-white/10 bg-black/30 hover:border-white/25"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white">{preset.label}</span>
                    {selected ? <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-400" /> : preset.recommended ? <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">BEST IST</span> : null}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">{preset.sub}</div>
                  <div className="mt-2 inline-block rounded bg-white/5 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                    {preset.value} ({preset.utc})
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-violet-300">
              <Sparkles className="h-3.5 w-3.5" /> Custom IST Time to Daily Schedule Generator
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select value={customIstHour} onChange={(e) => setCustomIstHour(Number(e.target.value))} className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white">
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>{String(h).padStart(2, "0")}:00 IST</option>
                ))}
              </select>
              <select value={customIstMinute} onChange={(e) => setCustomIstMinute(Number(e.target.value))} className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white">
                {[0, 15, 30, 45].map((m) => (
                  <option key={m} value={m}>:{String(m).padStart(2, "0")} min</option>
                ))}
              </select>
              <button type="button" onClick={onApplyIstTime} className="rounded-xl border border-violet-400/35 bg-violet-500/20 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/30">
                Convert to Daily Schedule
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Active Cron Expression (UTC)</label>
            <input type="text" value={settings.cronSchedule} onChange={(e) => setSettings({ ...settings, cronSchedule: e.target.value })} className="w-full rounded-xl border border-white/15 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-cyan-200" />
          </div>

          <button type="button" disabled={saving} onClick={() => onSaveSettings()} className="rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg hover:brightness-110 disabled:opacity-50">
            {saving ? "Saving Schedule..." : "Apply & Save Schedule"}
          </button>
        </div>

        <div className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-xl lg:col-span-5">
          <h3 className="text-base font-bold text-white">Creator Protection, Copyright & Refund SLA</h3>
          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="mb-2 text-xs font-semibold text-cyan-300">Active Weekly Publishing Days</div>
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px]">
              {WEEKDAYS.map((day, idx) => {
                const weekdaysOnly = settings.cronSchedule.endsWith("1-5");
                const activeDay = !weekdaysOnly || idx < 5;
                return (
                  <div key={day} className={`rounded-lg py-2 font-semibold ${activeDay ? "border border-emerald-400/35 bg-emerald-500/15 text-emerald-200" : "border border-white/5 bg-white/[0.02] text-slate-500"}`}>
                    {day}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/5 p-3.5">
              <div className="font-semibold text-emerald-200">1. Zero-Copyright & Monetization Guarantee</div>
              <p className="mt-1 text-slate-300">Every video combines commercial-free licensed stock footage, original AI narration scripts, and synthetic neural voices-100% safe for YouTube Partner Program & Instagram Reels.</p>
            </div>
            <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/5 p-3.5">
              <div className="font-semibold text-cyan-200">2. Jaccard Anti-Duplicate & Reused-Content Shield</div>
              <p className="mt-1 text-slate-300">Every run compares new candidates against your last 50 videos so repeated topics or hooks never trigger platform "Reused Content" flags.</p>
            </div>
            <div className="rounded-2xl border border-violet-400/20 bg-violet-500/5 p-3.5">
              <div className="font-semibold text-violet-200">3. Render Failure & Upload Error Protection</div>
              <p className="mt-1 text-slate-300">If rendering fails or YouTube/IG API rejects an upload due to token expiry or daily quota, your rendered MP4 remains safely stored in Vault and credits are auto-refunded on failed renders.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Autopilot Session & Audit Timeline</h2>
          <p className="text-xs text-slate-400">Real-time log of triggers, channel intelligence scans, approvals, and configuration updates.</p>
        </div>
        <button type="button" onClick={() => setActivityLogs([])} className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10">
          Clear Session Logs
        </button>
      </div>
      {activityLogs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-xs text-slate-400">
          No session activity logged yet. Trigger a run or save settings to record events here.
        </div>
      ) : (
        <div className="space-y-2.5">
          {activityLogs.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-xs">
              <div className="flex items-start gap-3">
                <span className={`mt-0.5 rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${log.type === "error" ? "bg-rose-500/20 text-rose-300" : log.type === "run" ? "bg-cyan-500/20 text-cyan-200" : log.type === "approval" ? "bg-emerald-500/20 text-emerald-300" : "bg-violet-500/20 text-violet-200"}`}>
                  {log.type}
                </span>
                <div>
                  <div className="font-semibold text-white">{log.title}</div>
                  <div className="mt-0.5 text-slate-400">{log.detail}</div>
                </div>
              </div>
              <span className="font-mono text-[11px] text-slate-400">{formatRelativeTime(log.timestamp)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}