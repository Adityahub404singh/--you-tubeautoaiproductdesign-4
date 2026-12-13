"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Play, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  classifySchedule,
  platformLabel,
  type ScheduleStage,
  type ScheduleStageInfo,
  type Tone,
} from "@/lib/studio-schedule-utils";

export interface ScheduledQueueItem {
  id: string;
  projectId: string;
  platform: string;
  state: string;
  scheduledAt: string | null;
  metadataJson: string;
  project?: {
    id: string;
    topic: string;
    status: string;
  };
}

interface Props {
  items: ScheduledQueueItem[];
  busy: boolean;
  onBuildNow: (publishRecordIds: string[]) => void;
  onCancel: (publishRecordIds: string[]) => void;
  onEdit: (projectId: string) => void;
}

interface Group {
  projectId: string;
  topic: string;
  ids: string[];
  platforms: string[];
  info: ScheduleStageInfo;
  sortTime: number;
}

type Filter = "all" | "upcoming" | "attention" | "overdue";

const STAGE_RANK: Record<ScheduleStage, number> = {
  failed: 0,
  blocked: 1,
  due: 2,
  building: 3,
  waiting: 4,
  "no-time": 5,
  overdue: 6,
};

const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-blue-500/15 text-blue-600 dark:text-blue-300",
  success: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  danger: "bg-red-500/15 text-red-600 dark:text-red-300",
};

const PAGE_SIZE = 6;

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function formatWhen(date: Date | null): string {
  if (!date) return "No time set";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function matchesFilter(stage: ScheduleStage, filter: Filter): boolean {
  switch (filter) {
    case "upcoming":
      return stage === "waiting" || stage === "due" || stage === "building";
    case "attention":
      return stage === "failed" || stage === "blocked" || stage === "no-time";
    case "overdue":
      return stage === "overdue";
    default:
      return true;
  }
}

export function ScheduleQueuePanel({ items, busy, onBuildNow, onCancel, onEdit }: Props) {
  const now = useNow(30000);
  const [filter, setFilter] = useState<Filter>("all");
  const [showAll, setShowAll] = useState(false);

  const groups = useMemo<Group[]>(() => {
    const map = new Map<string, Group>();
    for (const item of items) {
      const info = classifySchedule(item, now);
      const existing = map.get(item.projectId);
      if (!existing) {
        map.set(item.projectId, {
          projectId: item.projectId,
          topic: item.project?.topic || "Scheduled video",
          ids: [item.id],
          platforms: [item.platform],
          info,
          sortTime: info.publishAt ? info.publishAt.getTime() : Number.MAX_SAFE_INTEGER,
        });
        continue;
      }
      existing.ids.push(item.id);
      if (!existing.platforms.includes(item.platform)) existing.platforms.push(item.platform);
      if (STAGE_RANK[info.stage] < STAGE_RANK[existing.info.stage]) existing.info = info;
      if (info.publishAt) existing.sortTime = Math.min(existing.sortTime, info.publishAt.getTime());
    }
    return Array.from(map.values()).sort((a, b) => {
      const rank = STAGE_RANK[a.info.stage] - STAGE_RANK[b.info.stage];
      return rank !== 0 ? rank : a.sortTime - b.sortTime;
    });
  }, [items, now]);

  const counts = useMemo(() => {
    const c = { upcoming: 0, attention: 0, overdue: 0 };
    for (const g of groups) {
      if (matchesFilter(g.info.stage, "upcoming")) c.upcoming++;
      else if (matchesFilter(g.info.stage, "attention")) c.attention++;
      else if (matchesFilter(g.info.stage, "overdue")) c.overdue++;
    }
    return c;
  }, [groups]);

  const filtered = groups.filter((g) => matchesFilter(g.info.stage, filter));
  const visible = showAll ? filtered : filtered.slice(0, PAGE_SIZE);
  const overdueIds = groups.filter((g) => g.info.stage === "overdue").flatMap((g) => g.ids);

  function handleClearOverdue() {
    if (overdueIds.length === 0) return;
    const ok = window.confirm(
      `Cancel ${overdueIds.length} missed schedule(s)? Their projects stay saved in My Projects.`
    );
    if (ok) onCancel(overdueIds);
  }

  if (items.length === 0) return null;

  const FILTERS: Array<{ id: Filter; label: string; count: number }> = [
    { id: "all", label: "All", count: groups.length },
    { id: "upcoming", label: "Upcoming", count: counts.upcoming },
    { id: "attention", label: "Needs attention", count: counts.attention },
    { id: "overdue", label: "Missed", count: counts.overdue },
  ];

  return (
    <Card className="border-blue-500/30 bg-blue-500/5">
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-blue-500" />
            <div>
              <CardTitle className="text-base">Scheduled Videos ({groups.length})</CardTitle>
              <p className="text-xs text-muted-foreground">
                Each video is built about 25 minutes before its publish time. Then it waits for your
                approval.
              </p>
            </div>
          </div>
          {overdueIds.length > 0 && (
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={handleClearOverdue}>
              <Trash2 className="mr-1.5 h-3.5 w-3.5 text-destructive" />
              Clear {groups.filter((g) => g.info.stage === "overdue").length} missed
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id);
                setShowAll(false);
              }}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                filter === f.id
                  ? "bg-primary text-primary-foreground"
                  : "border bg-background hover:border-primary/40"
              }`}
            >
              {f.label} ({f.count})
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5">
        {visible.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">Nothing in this list.</p>
        )}

        {visible.map((group) => {
          const { info } = group;
          const canBuild = info.stage !== "building";
          return (
            <div
              key={group.projectId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background p-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="truncate text-sm font-bold">{group.topic}</div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${TONE_CLASS[info.tone]}`}
                  >
                    {info.label}
                  </span>
                  {group.platforms.map((p) => (
                    <span key={p} className="rounded-full border px-2 py-0.5 text-muted-foreground">
                      {platformLabel(p)}
                    </span>
                  ))}
                  <span className="text-muted-foreground">Posts {formatWhen(info.publishAt)}</span>
                </div>
                <p className="text-xs text-muted-foreground">{info.hint}</p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button type="button" size="sm" variant="ghost" onClick={() => onEdit(group.projectId)}>
                  Edit
                </Button>
                {canBuild && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => onBuildNow(group.ids)}
                  >
                    <Play className="mr-1.5 h-3.5 w-3.5 text-primary" />
                    {info.stage === "failed" ? "Retry now" : "Build now"}
                  </Button>
                )}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onCancel(group.ids)}
                  title="Cancel this schedule"
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </div>
            </div>
          );
        })}

        {filtered.length > PAGE_SIZE && (
          <div className="text-center">
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Show fewer" : `Show all ${filtered.length}`}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}